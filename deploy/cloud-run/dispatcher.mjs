import {randomUUID} from 'node:crypto';

export const roles={generation:{limit:5,timeout:1500},storyboard:{limit:20,timeout:360},publishing:{limit:60,timeout:120},cleanup:{limit:48,timeout:180}};
export function deploymentOpen(env,now=new Date()){
 const until=Date.parse(env.WORKERS_ENABLED_UNTIL||'');
 return Number.isFinite(until)&&+now<until;
}
export async function googleRequest(path,{method='GET',body}={}){
 const tokenResponse=await fetch('http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token',{
  headers:{'Metadata-Flavor':'Google'},signal:AbortSignal.timeout(5000)});
 if(!tokenResponse.ok)throw Error('Cloud identity unavailable');
 const {access_token}=await tokenResponse.json();
 const response=await fetch('https://run.googleapis.com/v2/'+path,{method,
  headers:{Authorization:`Bearer ${access_token}`,'Content-Type':'application/json'},
  ...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error(`Cloud Run request failed (${response.status})`);
 return response.json();
}
export async function executionActive(request,name){
 let pageToken;
 for(let page=0;page<10;page++){
  const result=await request(name+'/executions?pageSize=100'+(pageToken?'&pageToken='+encodeURIComponent(pageToken):''));
  if((result.executions||[]).some(e=>!e.completionTime&&!e.deleteTime))return true;
  pageToken=result.nextPageToken;if(!pageToken)return false;
 }
 throw Error('Execution history could not be verified');
}
export async function pendingWork(store,role,now){
 if(role==='generation')return !!await store.jobs.findOne({active:true},{projection:{_id:1}});
 if(role==='storyboard')return !!await store.storyboardOperations.findOne({active:true},{projection:{_id:1}});
 if(role==='publishing')return !!await store.publishJobs.findOne({state:{$in:['scheduled','queued','preparing','processing','publishing','outcome_unknown','needs_reconnection']},nextRunAt:{$lte:now},leaseUntil:{$lte:now}},{projection:{_id:1}});
 // Expiry/deletion cleanup must run independently of new video submissions.
 return true;
}
export async function dispatch(store,env,request=googleRequest,now=new Date()){
 const control=store.db.collection('cloudRunControl');
 if(!deploymentOpen(env,now)){
  await store.workerSlots.deleteOne({_id:'cloud-run-health'});
  return {status:'paused',reason:'deployment-window-ended'};
 }
 if(!/^[a-z][a-z0-9-]+$/.test(env.GCP_PROJECT||'')||!/^[-a-z0-9]+$/.test(env.GCP_REGION||''))throw Error('Cloud Run configuration missing');
 const healthy=[],launched=[],blocked=[];
 for(const [role,limits] of Object.entries(roles)){
  const name=`projects/${env.GCP_PROJECT}/locations/${env.GCP_REGION}/jobs/chitrabodh-${role}`;
  try{
   // Includes pending/reconciling executions; task parallelism alone does not
   // limit concurrent executions of a Job.
   const active=await executionActive(request,name);
   const day=now.toISOString().slice(0,10),budgetId=`budget:${day}:${role}`;
   const usage=await control.findOne({_id:budgetId});
   if((usage?.count||0)>=limits.limit){blocked.push(role);if(active)healthy.push(role);continue;}
   healthy.push(role);
   if(active||!await pendingWork(store,role,now))continue;
   const lockId='launch:'+role,token=randomUUID();
   try{await control.updateOne({_id:lockId},{$setOnInsert:{until:new Date(0)}},{upsert:true});}catch(error){if(error.code!==11000)throw error;}
   const lock=await control.findOneAndUpdate({_id:lockId,until:{$lte:now}},{$set:{token,until:new Date(+now+(role==='cleanup'?1800000:90000))}},{returnDocument:'after'});
   if(!lock)continue;
   // No refund on ambiguous provider response: conservatively count the call.
   try{await control.updateOne({_id:budgetId},{$setOnInsert:{count:0,expiresAt:new Date(+now+3*86400000)}},{upsert:true});}catch(error){if(error.code!==11000)throw error;}
   const permit=await control.findOneAndUpdate({_id:budgetId,count:{$lt:limits.limit}},{$inc:{count:1}},{returnDocument:'after'});
   if(!permit){blocked.push(role);continue;}
   await request(name+':run',{method:'POST',body:{}});
   launched.push(role);
  }catch(error){
   const index=healthy.indexOf(role);if(index>=0)healthy.splice(index,1);
   console.error(JSON.stringify({event:'dispatch_failed',role,message:String(error.message).slice(0,160)}));
  }
 }
 const available=healthy.filter(role=>!blocked.includes(role));
 await store.workerSlots.updateOne({_id:'cloud-run-health'},{$set:{heartbeatAt:now,validUntil:new Date(Math.min(+now+150000,Date.parse(env.WORKERS_ENABLED_UNTIL))),roles:available}},{upsert:true});
 return {status:'checked',launched,blocked,available};
}
