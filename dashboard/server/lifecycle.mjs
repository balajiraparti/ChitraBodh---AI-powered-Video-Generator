import {randomUUID,createHash} from 'node:crypto';
import {ObjectId} from 'mongodb';
import {z} from 'zod';
import {touchOwner} from './lifecycle-guard.mjs';

const projectInput=z.object({confirmed:z.literal(true),expectedRevision:z.number().int().positive()}).strict();
const accountInput=z.object({confirmed:z.literal(true)}).strict();
const identityIds=id=>ObjectId.isValid(id)?[id,new ObjectId(id)]:[id];
export const deletionView=row=>({id:row._id,state:row.state,scope:row.scope,projectId:row.projectId??null,statusUrl:'/api/v1/deletions/'+row._id});
export function recentSession(createdAt,now=new Date()){
 const age=+now-+new Date(createdAt);return Number.isFinite(age)&&age>=0&&age<=5*60000;
}
async function markProject(store,ownerId,project,session,now){
 const opts={session},filter={ownerId,projectId:project._id};
 await store.projects.updateOne({_id:project._id,ownerId},{$set:{status:'deleting',deletedAt:now,updatedAt:now},$inc:{revision:1},$unset:{topic:'',voiceCatalogId:'',captions:'',initialDigest:''}},opts);
 await store.jobs.updateMany({...filter,active:true,state:'queued'},{$set:{state:'cancelled',active:false,cancelRequested:true,finishedAt:now}},opts);
 await store.jobs.updateMany({...filter,active:true},{$set:{cancelRequested:true}},opts);
 await store.storyboardOperations.updateMany(filter,{$set:{active:false,state:'cancelled'},$inc:{fence:1},$unset:{plan:'',sourcePlan:'',args:'',topic:''}},opts);
 await store.storyboardHeads.deleteMany({ownerId,projectId:project._id},opts);
 await store.storyboardSnapshots.deleteMany({ownerId,boardId:project._id},opts);
 await store.artifacts.updateMany({...filter,state:{$ne:'deleted'}},{$set:{expiresAt:now}},opts);
 // Fence both preparation and dispatch. A dispatched request may already exist
 // on Instagram; never label an uncertain remote outcome as safely cancelled.
 await store.publishJobs.updateMany({...filter,state:{$in:['publishing','outcome_unknown','needs_attention']}},{$set:{state:'needs_attention',projectDeleted:true,safeError:'Project deleted. Check Instagram for any already dispatched post.',leaseUntil:new Date(0)},$inc:{fence:1}},opts);
 await store.publishJobs.updateMany({...filter,state:{$in:['queued','scheduled','preparing','processing','needs_reconnection']}},{$set:{state:'cancelled',projectDeleted:true,duplicateBlocked:false,leaseUntil:new Date(0)},$inc:{fence:1}},opts);
 await store.publishJobs.updateMany({...filter,projectDeleted:{$ne:true}},{$set:{projectDeleted:true}},opts);
 for await(const post of store.publishJobs.find(filter,opts)){
  await store.mediaGrants.deleteMany({publishJobId:post._id},opts);
  await store.publishPayloads.deleteOne({_id:post._id},opts);
 }
}
export async function requestProjectDeletion(store,ownerId,projectId,key,body){
 if(!projectInput.safeParse(body).success||!z.uuid().safeParse(key).success)return {status:400,error:'INVALID_REQUEST'};
 return store.client.withSession(session=>session.withTransaction(async()=>{
  await touchOwner(store,ownerId,session);
  const opts={session},prior=await store.lifecycleJobs.findOne({ownerId,scope:'project',projectId},opts);
  if(prior&&prior.key===key)return {status:202,data:deletionView(prior)};
  const project=await store.projects.findOne({_id:projectId,ownerId},opts);
  if(!project||project.status==='deleted')return {status:404,error:'PROJECT_NOT_FOUND'};
  if(project.revision!==body.expectedRevision)return {status:409,error:'PROJECT_CHANGED'};
  if(prior)return {status:202,data:deletionView(prior)};
  const now=new Date();await markProject(store,ownerId,project,session,now);
  const row={_id:randomUUID(),ownerId,scope:'project',projectId,key,state:'pending',createdAt:now};
  await store.lifecycleJobs.insertOne(row,opts);return {status:202,data:deletionView(row)};
 }));
}
export async function requestAccountDeletion(store,ownerId,key,body,sessionCreatedAt){
 if(!accountInput.safeParse(body).success||!z.uuid().safeParse(key).success)return {status:400,error:'INVALID_REQUEST'};
 if(!recentSession(sessionCreatedAt))return {status:403,error:'RECENT_SIGN_IN_REQUIRED'};
 return store.client.withSession(session=>session.withTransaction(async()=>{
  const opts={session},prior=await store.lifecycleJobs.findOne({ownerId,scope:'account'},opts);
  if(prior)return {status:202,data:deletionView(prior)};
  await touchOwner(store,ownerId,session);
  const now=new Date();
  await store.accountGuards.updateOne({_id:ownerId},{$set:{state:'deleting',deletedAt:now}},opts);
  await store.jobs.updateMany({ownerId,active:true,state:'queued'},{$set:{state:'cancelled',active:false,cancelRequested:true,finishedAt:now}},opts);
  await store.jobs.updateMany({ownerId,active:true},{$set:{cancelRequested:true}},opts);
  await store.storyboardOperations.updateMany({ownerId,active:true},{$set:{active:false,state:'cancelled'},$inc:{fence:1}},opts);
  await store.artifacts.updateMany({ownerId,state:{$ne:'deleted'}},{$set:{expiresAt:now}},opts);
  await store.publishJobs.updateMany({ownerId,state:{$in:['queued','scheduled','preparing','processing','needs_reconnection']}},{$set:{state:'cancelled',duplicateBlocked:false,leaseUntil:new Date(0)},$inc:{fence:1}},opts);
  await store.publishJobs.updateMany({ownerId,state:{$in:['publishing','outcome_unknown','needs_attention']}},{$set:{state:'needs_attention',leaseUntil:new Date(0)},$inc:{fence:1}},opts);
  await store.db.collection('session').deleteMany({userId:{$in:identityIds(ownerId)}},opts);
  // Disconnect immediately; an OAuth exchange already in flight is fenced too.
  await store.instagramConnections.updateOne({_id:ownerId},{$set:{status:'disconnected'},$inc:{dispatchEpoch:1,revision:1},$unset:{pending:'',oauthAttempt:'',tokenCiphertext:'',tokenNonce:'',tokenTag:'',tokenExpiresAt:''}},opts);
  const row={_id:randomUUID(),ownerId,scope:'account',key,state:'pending',createdAt:now};
  await store.lifecycleJobs.insertOne(row,opts);return {status:202,data:deletionView(row)};
 }));
}
async function cleanProject(store,storageFor,ownerId,id){
 const filter={ownerId,projectId:id};
 // Running render/upload processes acknowledge cancellation before any object
 // registry is removed. Existing worker lease recovery handles host crashes.
 if(await store.jobs.findOne({...filter,active:true}))return false;
 for await(const artifact of store.artifacts.find(filter)){
  if(artifact.state==='deleted')continue;
  await storageFor(artifact).remove(artifact.objectKey);
  if(artifact.renderKey)await storageFor(artifact).remove(artifact.renderKey);
  await store.artifacts.updateOne({_id:artifact._id},{$set:{state:'deleted',deletedAt:new Date()}});
 }
 for await(const version of store.versions.find({ownerId,projectId:id})){
  for(const name of ['revisionInputs','revisionPlans','approvedStoryboards'])await store[name].deleteMany({_id:version._id,ownerId});
 }
 for await(const post of store.publishJobs.find(filter)){
  await store.mediaGrants.deleteMany({publishJobId:post._id});await store.publishPayloads.deleteOne({_id:post._id});
 }
 for(const name of ['jobs','versions','artifacts','storyboardOperations'])await store[name].deleteMany(filter);
 await store.storyboardHeads.deleteMany({ownerId,projectId:id});
 await store.storyboardSnapshots.deleteMany({ownerId,boardId:id});
 await store.storyboardReceipts.deleteMany({ownerId,$or:[{projectId:id},{'result.data.storyboardId':id}]});
 const historyId=createHash('sha256').update(JSON.stringify([ownerId,id])).digest('hex');
 await store.ideaPayloads.deleteMany({$or:[{ownerId,scope:id},{'data.draftId':id},{_id:historyId}]});
 await store.ideaCommands.deleteMany({ownerId,scope:id});
 // Project tombstone preserves create-key idempotency without saved content.
 await store.projects.updateOne({_id:id,ownerId},{$set:{status:'deleted'},$unset:{artifactId:'',activeJobId:'',expiresAt:'',firstReadyAt:''}});
 return true;
}
export async function cleanupLifecycle(store,storageFor){
 // Idempotent operations permit overlapping sweepers. Each pass is bounded;
 // failed object removals leave their registry and job available for retry.
 for await(const row of store.lifecycleJobs.find({state:{$ne:'completed'}}).sort({lastAttemptAt:1,createdAt:1}).limit(20)){
  await store.lifecycleJobs.updateOne({_id:row._id},{$set:{lastAttemptAt:new Date()}});
  try{
   if(row.scope==='project'){
    if(!await cleanProject(store,storageFor,row.ownerId,row.projectId))continue;
   }else{
    const projects=await store.projects.find({ownerId:row.ownerId,status:{$ne:'deleted'}}).limit(20).toArray();
    for(const project of projects){
     if(project.status!=='deleting')await store.client.withSession(session=>session.withTransaction(()=>markProject(store,row.ownerId,project,session,new Date())));
     await cleanProject(store,storageFor,row.ownerId,project._id);
    }
    if(await store.projects.findOne({ownerId:row.ownerId,status:{$ne:'deleted'}}))continue;
    // Sweep owner-scoped orphan records as well, including interrupted legacy
    // writes whose project registry is missing. Keep registries on any failure.
    if(await store.jobs.findOne({ownerId:row.ownerId,active:true}))continue;
    for await(const artifact of store.artifacts.find({ownerId:row.ownerId})){
     if(artifact.state!=='deleted'){
      await storageFor(artifact).remove(artifact.objectKey);
      if(artifact.renderKey)await storageFor(artifact).remove(artifact.renderKey);
     }
     await store.artifacts.deleteOne({_id:artifact._id,ownerId:row.ownerId});
    }
    for(const name of ['jobs','versions','storyboardOperations','storyboardHeads','storyboardSnapshots'])await store[name].deleteMany({ownerId:row.ownerId});
    for(const name of ['ideaCommands','ideaPayloads','revisionInputs','revisionPlans','storyboardReceipts','approvedStoryboards'])await store[name].deleteMany({ownerId:row.ownerId});
    for(const name of ['preferences','instagramConnections','ideaLocks'])await store[name].deleteOne({_id:row.ownerId});
    await store.db.collection('storyboardAdmissions').deleteOne({_id:row.ownerId});
    const ids=identityIds(row.ownerId);
    for(const name of ['session','account'])await store.db.collection(name).deleteMany({userId:{$in:ids}});
    await store.db.collection('user').deleteMany({_id:{$in:ids}});
    // Retain no publication/account metadata for an erased account. The remote
    // Instagram copies are independent and no provider delete call is made.
    for await(const post of store.publishJobs.find({ownerId:row.ownerId}))await store.mediaGrants.deleteMany({publishJobId:post._id});
    await store.publishJobs.deleteMany({ownerId:row.ownerId});
    await store.publishPayloads.deleteMany({ownerId:row.ownerId});
    await store.accountGuards.updateOne({_id:row.ownerId},{$set:{state:'deleted',completedAt:new Date()}});
   }
   // Published/uncertain receipts retain no local content or account names.
   await store.publishJobs.updateMany({ownerId:row.ownerId,...(row.scope==='project'?{projectId:row.projectId}:{})},{$unset:{title:'',usernameSnapshot:'',permalink:''}});
   await store.lifecycleJobs.updateOne({_id:row._id},{$set:{state:'completed',completedAt:new Date()},$unset:{safeError:''}});
  }catch{await store.lifecycleJobs.updateOne({_id:row._id},{$set:{state:'retrying',safeError:'Cleanup will retry automatically.'}});}
 }
}
