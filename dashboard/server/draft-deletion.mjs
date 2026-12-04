import {z} from 'zod';
import {touchOwner} from './lifecycle-guard.mjs';

const input=z.object({expectedRevision:z.number().int().positive(),confirmed:z.literal(true)}).strict();
export async function deleteUnusedDraft(store,ownerId,id,key,body){
 const parsed=input.safeParse(body);
 if(!parsed.success||!z.uuid().safeParse(key).success||typeof id!=='string'||!id||id.length>128)return {status:400,error:'INVALID_REQUEST'};
 const {expectedRevision}=parsed.data;
 return store.client.withSession(session=>session.withTransaction(async()=>{
  await touchOwner(store,ownerId,session);
  const opts={session},match={_id:id,ownerId};
  const project=await store.projects.findOne(match,opts);
  if(!project)return {status:404,error:'DRAFT_NOT_FOUND'};
  if(project.status==='deleted')return project.deletionKey===key&&project.deletedRevision===expectedRevision
   ?{status:200,data:{id,deleted:true}}:{status:404,error:'DRAFT_NOT_FOUND'};
  if(project.status!=='draft')return {status:409,error:'DRAFT_HAS_HISTORY'};
  if(project.revision!==expectedRevision)return {status:409,error:'DRAFT_CHANGED'};
  // Read and write the project in this transaction. Storyboard admission also
  // writes this document, so concurrent planning cannot evade these checks.
  for(const [name,filter] of [
   ['jobs',{projectId:id}],['versions',{projectId:id}],['artifacts',{projectId:id}],
   ['storyboardHeads',{_id:id}],['storyboardOperations',{projectId:id}],
   ['storyboardSnapshots',{boardId:id}],['publishJobs',{projectId:id}]
  ])if(await store[name].findOne({...filter,ownerId},opts))return {status:409,error:'DRAFT_HAS_HISTORY'};
  const now=new Date();
  const changed=await store.projects.updateOne({...match,status:'draft',revision:expectedRevision},
   {$set:{status:'deleted',deletedAt:now,updatedAt:now,deletionKey:key,deletedRevision:expectedRevision},
    $inc:{revision:1},$unset:{topic:'',voiceCatalogId:'',captions:'',initialDigest:''}},opts);
  return changed.matchedCount?{status:200,data:{id,deleted:true}}:{status:409,error:'DRAFT_CHANGED'};
 },{writeConcern:{w:'majority'}}));
}
