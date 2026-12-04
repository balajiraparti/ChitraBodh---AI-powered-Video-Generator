import {touchOwner} from './lifecycle-guard.mjs';
import {z} from 'zod';
import {publicationEligibility,publicationView} from './publications.mjs';
import {publicationTiming,timingInput} from './publication-timing.mjs';
const revision=z.number().int().positive();
const edit=z.object({expectedRevision:revision,...timingInput.shape,description:z.string().max(8800).refine(v=>[...v].length<=2200).optional(),confirmed:z.literal(true)}).strict();
const cancel=z.object({expectedRevision:revision}).strict();
async function activePublication(store,owner,id){
  const row=await store.publishJobs.findOne({_id:id,ownerId:owner});
  if(!row||row.projectDeleted)return null;
  if(await store.projects?.findOne({_id:row.projectId,ownerId:owner,status:{$in:['deleting','deleted']}}))return null;
  return row;
}
export async function readPublication(store,owner,id){
  const row=await activePublication(store,owner,id);
  return row?{status:200,data:publicationView(row)}:{status:404};
}
export async function checkPublication(store,owner,id,now=new Date()){
  const row=await activePublication(store,owner,id);
  if(!row)return {status:404};
  // Read-only provider reconciliation is queued; this action NEVER publishes again.
  if(['outcome_unknown','needs_attention'].includes(row.state))await store.publishJobs.updateOne({_id:row._id,state:row.state},{$set:{state:'outcome_unknown',nextRunAt:now}});
  return {status:202,data:publicationView((await store.publishJobs.findOne({_id:row._id,ownerId:owner}))??row)};
}
export async function managePublication(store,owner,id,action,body,now=new Date()){
  if(!['edit','cancel','resume'].includes(action)||!(action==='cancel'?cancel:edit).safeParse(body).success)return {status:400,error:'INVALID_REQUEST'};
  return store.client.withSession(session=>session.withTransaction(async()=>{
    await touchOwner(store,owner,session);
    const row=await store.publishJobs.findOne({_id:id,ownerId:owner},{session});
    if(!row)return {status:404,error:'NOT_FOUND'};
    if((row.revision??1)!==body.expectedRevision)return {status:409,error:'STALE_PUBLICATION'};
    // A live worker owns the preparation window. Never change payloads under it.
    if(+row.leaseUntil>+now||row.dispatchIntentAt||!['scheduled','queued','needs_reconnection'].includes(row.state))return {status:409,error:'PUBLICATION_LOCKED'};
    if(action==='resume'&&row.state!=='needs_reconnection')return {status:409,error:'PUBLICATION_LOCKED'};
    if(action==='edit'&&row.state==='needs_reconnection')return {status:409,error:'RECONNECT_REQUIRED'};
    let fields;
    if(action==='cancel')fields={state:'cancelled',duplicateBlocked:false,safeError:null};
    else{
      const connection=await store.instagramConnections.findOne({_id:owner},{session});
      if(connection?.accountId!==row.accountIdSnapshot)return {status:422,error:'SAME_ACCOUNT_REQUIRED'};
      const e=await publicationEligibility(store,owner,row.artifactId,connection?.connectionId,now,session);
      if(e.reason)return {status:422,error:e.reason};
      const timing=publicationTiming(body,row.mediaExpiresAt,now);if(timing.error)return {status:422,error:timing.error};
      const payload=await store.publishPayloads.findOne({_id:id,expiresAt:{$gt:now}},{session});
      if(!payload)return {status:410,error:'MEDIA_EXPIRED'};
      await store.instagramConnections.updateOne({_id:owner,revision:connection.revision},{$inc:{publishGuard:1}},{session});
      await store.artifacts.updateOne({_id:row.artifactId},{$inc:{publishGuard:1}},{session});
      await store.projects.updateOne({_id:row.projectId},{$inc:{publishGuard:1}},{session});
      if(body.description!==undefined)await store.publishPayloads.updateOne({_id:id},{$set:{description:body.description}},{session});
      fields={...timing,state:body.mode==='schedule'?'scheduled':'queued',nextRunAt:timing.dueAt,connectionId:connection.connectionId,connectionEpoch:connection.dispatchEpoch,safeError:null};
    }
    await store.mediaGrants.deleteMany({publishJobId:id},{session});
    const updated=await store.publishJobs.findOneAndUpdate({_id:id,ownerId:owner,fence:row.fence,state:row.state},{$set:{...fields,revision:body.expectedRevision+1,leaseUntil:new Date(0)},$inc:{fence:1},$unset:{containerId:'',leaseOwner:''}},{session,returnDocument:'after'});
    if(!updated)throw Error('PUBLICATION_CONFLICT');
    return {status:200,data:publicationView(updated)};
  }));
}
