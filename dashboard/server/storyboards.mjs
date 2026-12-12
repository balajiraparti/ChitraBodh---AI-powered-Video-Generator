import {projectBrief} from './project-brief.mjs';
import {touchOwner} from './lifecycle-guard.mjs';
import {batchWorkerAvailable} from './worker-availability.mjs';
import {randomUUID,createHash} from 'node:crypto';
import {ObjectId} from 'mongodb';
import {z} from 'zod';
import {reserve} from './auth.mjs';
import {checkedStoryboard,storyboardHash,storyboardEstimate,scopeCandidate} from '../../src/storyboard.ts';
import {narratorChoices} from './narrators.mjs';
import {receipt} from './generations.mjs';

const TWO_HOURS=7200000;
export const STORYBOARD_RETENTION_MS=7*86400000;
const fail=(status,error)=>({status,error});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
export const topicFingerprint=(topic,brief={})=>{const normalized=topic.normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase();return hash(brief.audience||brief.notes?[normalized,brief.audience??'',brief.notes??'']:normalized);};
export const matchesDraft=(head,project)=>head.topic===project.topic&&(head.audience??'')===(project.audience??'')&&(head.notes??'')===(project.notes??'')&&head.settings?.voiceCatalogId===project.voiceCatalogId&&head.settings?.captions===project.captions;
const revision=z.number().int().positive();
const editSchema=z.object({expectedRevision:revision,scope:z.enum(['scene','storyboard']),sceneId:z.string().max(40).optional(),feedback:z.string().trim().min(1).refine(s=>[...s].length<=1000).optional(),narration:z.string().min(20).max(1300).optional()}).strict().refine(v=>(v.feedback!==undefined)!==(v.narration!==undefined)).refine(v=>v.scope==='scene'?!!v.sceneId:!v.sceneId&&!v.narration);
export const storyboardSchemas={start:z.object({expectedProjectRevision:revision}).strict(),edit:editSchema,apply:z.object({expectedRevision:revision,operationId:z.uuid()}).strict(),discard:z.object({expectedRevision:revision,operationId:z.uuid()}).strict(),cancel:z.object({operationId:z.uuid()}).strict(),generate:z.object({expectedRevision:revision,planHash:z.string().length(64),confirmed:z.literal(true)}).strict()};
export async function readStoryboard(store,ownerId,id){
 await recoverExpiredStoryboards(store,ownerId);
 const head=await store.storyboardHeads.findOne({_id:id,ownerId});
 if(!head)return fail(404,'STORYBOARD_NOT_FOUND');
 if(head.plan&&head.expiresAt<=new Date())return fail(410,'STORYBOARD_EXPIRED');
 const project=await store.projects.findOne({_id:head.projectId,ownerId});
 if(!project||['deleting','deleted'].includes(project.status))return fail(404,'PROJECT_NOT_FOUND');
 const operation=head.operationId?await store.storyboardOperations.findOne({_id:head.operationId,ownerId}):null;
 const active=await store.jobs.findOne({ownerId,active:true},{projection:{_id:1}});
 const candidate=operation?.state==='succeeded'&&operation.candidateState==='pending'?operation.plan:null;
 return {status:200,data:{id:head._id,projectId:head.projectId,revision:head.revision,planHash:head.planHash,plan:head.plan??null,settings:head.settings,topic:head.topic,expiresAt:head.expiresAt,serverNow:new Date(),stale:project.status!=='draft'||!matchesDraft(head,project),state:head.state,operation:operation?{id:operation._id,state:operation.state,error:operation.safeError??null}:null,candidate,candidateId:candidate?operation._id:null,activeJobId:active?._id??null}};
}
export async function storyboardCommand(store,ownerId,id,action,key,body){
 const parsed=storyboardSchemas[action]?.safeParse(body);
 if(!parsed?.success||!z.uuid().safeParse(key).success)return fail(400,'INVALID_REQUEST');
 const args=parsed.data,commandId=hash([ownerId,key]),signature=hash([id,action,args]);
 const prior=await store.storyboardReceipts.findOne({_id:commandId});
 if(prior)return prior.signature===signature?prior.result:fail(409,'KEY_REUSED');
 if(['start','edit'].includes(action)){
  const ids=ObjectId.isValid(ownerId)?[ownerId,new ObjectId(ownerId)]:[ownerId];
  // All authenticated creators can plan and edit; retain the account-existence check.
  if(!await store.db.collection('user').findOne({_id:{$in:ids}},{projection:{_id:1}}))return fail(401,'SIGN_IN_REQUIRED');
  await recoverExpiredStoryboards(store,ownerId);
  if(!await reserve(store.limits||store.db.collection('auth_limits'),'storyboard:'+ownerId,6,60000))return fail(429,'RATE_LIMITED');
  try{await store.db.collection('storyboardAdmissions').updateOne({_id:ownerId},{$setOnInsert:{sequence:0}},{upsert:true});}catch(error){if(error.code!==11000)throw error;}
 }
 try{return await store.client.withSession(session=>session.withTransaction(async()=>{
  await touchOwner(store,ownerId,session);
  const opts={session};
  const replay=await store.storyboardReceipts.findOne({_id:commandId},opts);
  if(replay)return replay.signature===signature?replay.result:fail(409,'KEY_REUSED');
  const project=await store.projects.findOne({_id:id,ownerId},opts);
  if(!project||['deleting','deleted'].includes(project.status))return fail(404,'PROJECT_NOT_FOUND');
  const head=await store.storyboardHeads.findOne({_id:id,ownerId},opts),now=new Date();
  // Share a write with draft deletion so concurrent admission cannot write-skew.
  if(action==='start'&&project.status==='draft')await store.projects.updateOne({_id:id,ownerId,status:'draft'},{$inc:{lifecycleFence:1}},opts);
  if(head&&project.status==='draft'&&head.projectRevision!==project.revision&&matchesDraft(head,project)){
   await store.storyboardHeads.updateOne({_id:id,ownerId,revision:head.revision},{$set:{projectRevision:project.revision}},opts);
   head.projectRevision=project.revision;
  }
  if(action!=='start'){
   if(!head)return fail(404,'STORYBOARD_NOT_FOUND');
   if(head.expiresAt<=now)return fail(410,'STORYBOARD_EXPIRED');
   if(args.expectedRevision!==undefined&&head.revision!==args.expectedRevision)return fail(409,'STORYBOARD_CHANGED');
  }
  let result;
  if(action==='start'||action==='edit'){
   if(project.status!=='draft')return fail(409,'DRAFT_CHANGED');
   if(action==='start'&&project.revision!==args.expectedProjectRevision)return fail(409,'DRAFT_CHANGED');
   if(action==='edit'&&(head.projectRevision!==project.revision||!head.plan))return fail(409,'DRAFT_CHANGED');
   if(head?.pendingCandidateId&&head.expiresAt>now)return fail(409,'RESOLVE_CHANGES_FIRST');
   // Serialize admission per owner: queue cap and duplicate lookup must be atomic across tabs.
   await store.db.collection('storyboardAdmissions').updateOne({_id:ownerId},{$inc:{sequence:1}},opts);
   const busy=await store.storyboardOperations.findOne({ownerId,boardId:id,active:true},opts);
   if(busy)return {status:409,error:'STORYBOARD_BUSY',data:{storyboardId:busy.boardId}};
   const topicHash=topicFingerprint(project.topic,project);
   if(action==='start'){
    const activePlans=await store.storyboardOperations.find({ownerId,active:true},opts).toArray();
    const legacyPlans=await store.storyboardHeads.find({ownerId,topicHash:{$exists:false},plan:{$ne:null},expiresAt:{$gt:now}},opts).toArray();
    const duplicate=activePlans.find(row=>topicFingerprint(row.topic,row)===topicHash)
     ||await store.storyboardHeads.findOne({ownerId,topicHash,plan:{$ne:null},expiresAt:{$gt:now}},opts)
     ||legacyPlans.find(row=>typeof row.topic==='string'&&topicFingerprint(row.topic,row)===topicHash);
    if(duplicate)return {status:409,error:'IDEA_ALREADY_SUBMITTED',data:{storyboardId:duplicate.boardId||duplicate._id}};
   }
   if(await store.storyboardOperations.countDocuments({ownerId,active:true},opts)>=15)return fail(409,'STORYBOARD_QUEUE_FULL');
   const worker=await store.workerSlots.findOne({_id:'storyboard-health',heartbeatAt:{$gt:new Date(+now-45000)}},opts);
   if(!worker&&!await batchWorkerAvailable(store,'storyboard',now,opts))return fail(503,'STORYBOARD_WORKER_UNAVAILABLE');
   if(args.sceneId&&!head.plan.scenes.some(s=>s.id===args.sceneId))return fail(422,'SCENE_NOT_FOUND');
   const opId=randomUUID(),baseRevision=(head?.revision||0),expiresAt=action==='start'?(head?.plan&&head.expiresAt>now?head.expiresAt:new Date(+now+STORYBOARD_RETENTION_MS)):head.expiresAt;
   const op={_id:opId,ownerId,projectId:id,boardId:id,baseRevision,projectRevision:project.revision,action,args,boardExpiresAt:head?.plan&&head.expiresAt>now?head.expiresAt:null,sourcePlan:action==='edit'?head.plan:null,topicHash,...projectBrief(project),topic:project.topic,expiresAt:new Date(+now+TWO_HOURS),state:'queued',active:true,fence:0,attempts:0,createdAt:now,deadline:new Date(+now+TWO_HOURS),leaseUntil:new Date(0)};
   await store.storyboardOperations.insertOne(op,opts);
   if(action==='start')await store.storyboardHeads.updateOne({_id:id},{$set:{ownerId,projectId:id,projectRevision:project.revision,revision:baseRevision,topicHash,...projectBrief(project),topic:project.topic,settings:{voiceCatalogId:project.voiceCatalogId,captions:project.captions},state:'planning',plan:null,planHash:null,operationId:opId,pendingCandidateId:null,expiresAt}}, {...opts,upsert:true});
   else await store.storyboardHeads.updateOne({_id:id,revision:baseRevision},{$set:{operationId:opId}},opts);
   result={status:202,data:{storyboardId:id,operationId:opId}};
  }else if(action==='cancel'){
   const stopped=await store.storyboardOperations.updateOne({_id:args.operationId,ownerId,boardId:id,active:true},{$set:{active:false,state:'cancelled',expiresAt:new Date(+now+TWO_HOURS)},$unset:{sourcePlan:'',args:''}},opts);
   if(stopped.modifiedCount&&head.operationId===args.operationId)await store.storyboardHeads.updateOne({_id:id},{$set:{state:head.plan?'editable':'cancelled'}},opts);
   result={status:200,data:{cancelled:!!stopped.modifiedCount}};
  }else if(action==='apply'||action==='discard'){
   const candidate=await store.storyboardOperations.findOne({_id:args.operationId,ownerId,boardId:id,state:'succeeded',candidateState:'pending',expiresAt:{$gt:now}},opts);
   if(!candidate||head.pendingCandidateId!==candidate._id||candidate.baseRevision!==head.revision)return fail(409,'CANDIDATE_CHANGED');
   if(project.revision!==head.projectRevision)return fail(409,'DRAFT_CHANGED');
   const fields={pendingCandidateId:null};
   if(action==='apply'){
    fields.plan=checkedStoryboard(candidate.plan);fields.planHash=storyboardHash(fields.plan,head.settings);fields.revision=head.revision+1;
    await store.storyboardSnapshots.insertOne({_id:randomUUID(),ownerId,boardId:id,revision:fields.revision,plan:fields.plan,...projectBrief(head),topic:head.topic,settings:head.settings,createdAt:now,expiresAt:head.expiresAt},opts);
   }
   await store.storyboardHeads.updateOne({_id:id,revision:head.revision},{$set:fields},opts);
   await store.storyboardOperations.updateOne({_id:candidate._id},{$set:{candidateState:action==='apply'?'applied':'discarded'},$unset:{plan:''}},opts);
   result={status:200,data:{revision:fields.revision??head.revision}};
  }else if(action==='generate'){
   if(!head.plan||head.state!=='editable'||head.planHash!==args.planHash)return fail(409,'STORYBOARD_CHANGED');
   if(head.pendingCandidateId||await store.storyboardOperations.findOne({boardId:id,active:true},opts))return fail(409,'RESOLVE_CHANGES_FIRST');
   if(project.status!=='draft'||project.revision!==head.projectRevision)return fail(409,'DRAFT_CHANGED');
   const active=await store.jobs.findOne({ownerId,active:true},opts);if(active)return fail(409,'ACTIVE_JOB_EXISTS');
   if(!narratorChoices().some(v=>v.id===head.settings.voiceCatalogId&&v.available))return fail(422,'VOICE_UNAVAILABLE');
   const plan=checkedStoryboard(head.plan);if(storyboardHash(plan,head.settings)!==head.planHash)return fail(409,'STORYBOARD_CHANGED');
   await store.storyboardHeads.updateOne({_id:id,revision:head.revision},{$inc:{approvals:1}},opts);
   const job={_id:randomUUID(),ownerId,projectId:id,versionId:randomUUID(),key,signature,planHash:head.planHash,storyboardRevision:head.revision,kind:'storyboard',active:true,state:'queued',createdAt:now};
   await store.approvedStoryboards.insertOne({_id:job.versionId,ownerId,jobId:job._id,plan,settings:head.settings,planHash:head.planHash,sourceRevision:head.revision,schemaVersion:1},opts);
   await store.jobs.insertOne(job,opts);
   await store.versions.insertOne({_id:job.versionId,ownerId,projectId:id,number:1,topic:head.topic,...projectBrief(project),settingsSnapshot:head.settings,state:'pending',createdAt:now},opts);
   await store.projects.updateOne({_id:id,revision:head.projectRevision},{$set:{status:'generating',activeJobId:job._id,updatedAt:now},$inc:{revision:1}},opts);
   result={status:202,data:receipt(job)};
  }
  await store.storyboardReceipts.insertOne({_id:commandId,ownerId,projectId:id,signature,result,expiresAt:new Date(+now+2*86400000)},opts);
  return result;
 }));}catch(e){if(e.code!==11000)throw e;const receipt=await store.storyboardReceipts.findOne({_id:commandId});return receipt?(receipt.signature===signature?receipt.result:fail(409,'KEY_REUSED')):fail(409,'STORYBOARD_BUSY');}
}

// Admission and reads must recover expired work even when no worker is available.
// settle uses the operation fence and a transaction, preserving plans and rejecting late results.
export async function recoverExpiredStoryboards(store,ownerId,now=new Date()){
 const expired=await store.storyboardOperations.find({ownerId,active:true,deadline:{$lte:now}}).toArray();
 for(const op of expired)await settle(store,op,null,'Planning timed out. Your saved idea is safe; try again.');
 return expired.length;
}

export async function processStoryboard(store,infer){
 const now=new Date();
 // Timeout and crash recovery release the owner lock even when a provider never returns.
 const expired=await store.storyboardOperations.find({active:true,$or:[{deadline:{$lte:now}},{state:'running',leaseUntil:{$lte:now},attempts:{$gte:2}}]}).toArray();
 for(const op of expired)await settle(store,op,null,'The storyboard request timed out. Your saved plan is unchanged.');
 const op=await store.storyboardOperations.findOneAndUpdate({active:true,deadline:{$gt:now},attempts:{$lt:2},$or:[{state:'queued'},{state:'running',leaseUntil:{$lte:now}}]},[{$set:{state:'running',deadline:{$cond:[{$eq:['$state','queued']},new Date(+now+300000),'$deadline']},leaseUntil:new Date(+now+60000),expiresAt:new Date(+now+TWO_HOURS),fence:{$add:['$fence',1]},attempts:{$add:['$attempts',1]}}}],{sort:{createdAt:1,_id:1},returnDocument:'after'});
 if(!op)return false;
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(new DOMException('Planning deadline exceeded','TimeoutError')),Math.max(1,+op.deadline-Date.now()));
 let pulse=Promise.resolve();
 const timer=setInterval(()=>{pulse=pulse.then(async()=>{
  const ok=await store.storyboardOperations.updateOne({_id:op._id,active:true,fence:op.fence,leaseUntil:{$gt:new Date()}},{$set:{leaseUntil:new Date(Date.now()+60000)}});
  if(!ok.matchedCount)controller.abort();
 }).catch(()=>controller.abort());},15000);
 try{
  const limits=store.limits||store.db.collection('auth_limits');
  // Each provider HTTP call shares this daily pool with brainstorming.
  const reserveCall=async()=>{if(!await reserve(limits,'brainstorm:global:day',60,86400000))throw Error('Provider budget reached');};
  const plan=checkedStoryboard(await infer(op,controller.signal,reserveCall));
  const candidate=op.action==='edit'?scopeCandidate(op.sourcePlan,plan,op.args.scope==='scene'?op.args.sceneId:undefined,op.args.narration):plan;
  controller.signal.throwIfAborted();await settle(store,op,candidate);
 }catch(error){
 const {safeDiagnostic,validationCategory,failureMessages}=await import('../../scripts/generation-diagnostics.mjs');
 console.error(JSON.stringify({event:'storyboard_failed',operationId:op._id,...safeDiagnostic(error,'Planning scenes'),category:validationCategory(error)}));
 const diagnostic=safeDiagnostic(error,'Planning scenes');
 await settle(store,op,null,diagnostic.code==='GENERATION_FAILED'?'Could not prepare these scenes. Your saved plan is unchanged. Try again.':failureMessages[diagnostic.code]);
 }
 finally{clearInterval(timer);clearTimeout(timeout);await pulse;}
 return true;
}
async function settle(store,op,plan,error){
 return store.client.withSession(session=>session.withTransaction(async()=>{
  const now=new Date(),opts={session};
  const filter={_id:op._id,active:true,fence:op.fence};
  if(plan)filter.leaseUntil={$gt:now};
  const current=await store.storyboardOperations.findOne(filter,opts);if(!current)return;
  const head=await store.storyboardHeads.findOne({_id:op.boardId,ownerId:op.ownerId,operationId:op._id},opts);
  const project=await store.projects.findOne({_id:op.projectId,ownerId:op.ownerId,status:'draft',revision:op.projectRevision},opts);
  if(!head||!project||head.revision!==op.baseRevision||(head.plan&&head.expiresAt<=now)){plan=null;error='The saved idea changed or this storyboard expired. Reopen your idea.';}
  if(plan&&op.deadline<=now){plan=null;error='Planning timed out. Your saved idea is safe; try again.';}
  const expiresAt=plan&&op.action==='start'?(op.boardExpiresAt||new Date(+now+STORYBOARD_RETENTION_MS)):head?.expiresAt||new Date(+now+TWO_HOURS);
  const done={active:false,state:plan?'succeeded':'failed',safeError:error??null,expiresAt};
  if(plan&&op.action==='edit'){done.plan=plan;done.candidateState='pending';}
  await store.storyboardOperations.updateOne(filter,{$set:done,$unset:{sourcePlan:'',args:''}},opts);
  if(!head)return;
  const fields={state:head.plan?'editable':plan?'editable':'failed'};
  if(plan&&op.action==='start'){
   Object.assign(fields,{plan,planHash:storyboardHash(plan,head.settings),revision:head.revision+1,expiresAt});
   await store.storyboardSnapshots.insertOne({_id:randomUUID(),ownerId:op.ownerId,boardId:head._id,revision:fields.revision,plan,...projectBrief(head),topic:head.topic,settings:head.settings,createdAt:now,expiresAt},opts);
  }else if(plan)fields.pendingCandidateId=op._id;
  await store.storyboardHeads.updateOne({_id:head._id,operationId:op._id},{$set:fields},opts);
 }));
}
export async function loadApprovedStoryboard(store,job){
 const row=await store.approvedStoryboards.findOne({_id:job.versionId,jobId:job._id,ownerId:job.ownerId});
 if(!row||row.schemaVersion!==1||row.planHash!==storyboardHash(checkedStoryboard(row.plan),row.settings))throw Error('Approved storyboard unavailable');
 return row.plan;
}
