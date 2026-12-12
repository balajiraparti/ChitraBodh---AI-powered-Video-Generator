import {projectBrief} from './project-brief.mjs';
import {touchOwner} from './lifecycle-guard.mjs';
import {createHash,randomUUID} from 'node:crypto';
import {checkedStoryboard,storyboardHash} from '../../src/storyboard.ts';

export async function savedStoryboards(store,ownerId,after){
 if(after!==undefined&&(typeof after!=='string'||!/^[a-f0-9-]{36}$/.test(after)))return {status:400,error:'INVALID_CURSOR'};
 const rows=await store.storyboardSnapshots.find({ownerId,expiresAt:{$gt:new Date()},...(after?{_id:{$gt:after}}:{})},{projection:{plan:0}}).sort({_id:1}).limit(21).toArray();
 return {status:200,data:{items:rows.slice(0,20).map(r=>({id:r._id,boardId:r.boardId,revision:r.revision,title:r.title||r.topic||'Saved storyboard',expiresAt:r.expiresAt})),nextCursor:rows.length>20?rows[19]._id:null}};
}

// A copy retains its source deadline; copying cannot extend retention indefinitely.
export async function copyStoryboard(store,ownerId,snapshotId,key){
 if(typeof key!=='string'||!/^[a-f0-9-]{36}$/.test(key)||typeof snapshotId!=='string')return {status:400,error:'INVALID_REQUEST'};
 const id=createHash('sha256').update(JSON.stringify(['storyboard-copy',ownerId,key,snapshotId])).digest('hex');
 return store.client.withSession(session=>session.withTransaction(async()=>{
  await touchOwner(store,ownerId,session);
  const opts={session},now=new Date();
  const source=await store.storyboardSnapshots.findOne({_id:snapshotId,ownerId,expiresAt:{$gt:now}},opts);
  if(!source)return {status:404,error:'STORYBOARD_NOT_FOUND'};
  const prior=await store.projects.findOne({_id:id,ownerId},opts);
  if(prior)return ['deleted','deleting'].includes(prior.status)?{status:409,error:'PROJECT_DELETED'}:{status:200,data:{id}};
  const original=await store.projects.findOne({_id:source.boardId,ownerId},opts);
  if(!original||['deleting','deleted'].includes(original.status))return {status:404,error:'PROJECT_NOT_FOUND'};
  await store.projects.updateOne({_id:original._id,ownerId},{$inc:{lifecycleFence:1}},opts);
  const plan=checkedStoryboard(source.plan),settings=source.settings||{voiceCatalogId:original.voiceCatalogId,captions:original.captions},topic=source.topic||original.topic;
  await store.projects.insertOne({_id:id,ownerId,...projectBrief(source),topic,...settings,status:'draft',revision:1,createdAt:now,updatedAt:now},opts);
  await store.storyboardHeads.insertOne({_id:id,ownerId,projectId:id,projectRevision:1,revision:1,plan,planHash:storyboardHash(plan,settings),settings,...projectBrief(source),topic,state:'editable',expiresAt:source.expiresAt},opts);
  await store.storyboardSnapshots.insertOne({_id:randomUUID(),ownerId,boardId:id,revision:1,plan,settings,...projectBrief(source),topic,createdAt:now,expiresAt:source.expiresAt},opts);
  return {status:201,data:{id}};
 }));
}
