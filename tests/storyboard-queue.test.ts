import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {config} from 'dotenv';
import {demoPlan} from '../src/fixtures';
// @ts-ignore JS server
import {database} from '../dashboard/server/database.mjs';
// @ts-ignore JS server
import {storyboardCommand,processStoryboard} from '../dashboard/server/storyboards.mjs';

test('Atlas: distinct topics queue concurrently; duplicates recover existing board and FIFO gets a fresh execution deadline',{skip:process.env.TEST_STORYBOARD_QUEUE_ATLAS!=='1'},async()=>{
 config({path:'dashboard/.env.local',quiet:true});
 const store=await database(),owner=randomUUID(),ids=[randomUUID(),randomUUID(),randomUUID()];
 const ready={...store,workerSlots:{findOne:async()=>({heartbeatAt:new Date()})}};
 const start=(id:string,key=randomUUID())=>storyboardCommand(ready,owner,id,'start',key,{expectedProjectRevision:1});
 try{
  await store.db.collection('user').insertOne({_id:owner,email:owner+'@example.invalid',brainstormApproved:true});
  for(const [i,id] of ids.entries())await store.projects.insertOne({_id:id,ownerId:owner,topic:i===1?'Explain nitrogen cycle':i===2?' EXPLAIN   WATER cycle ':'Explain water cycle',status:'draft',revision:1,voiceCatalogId:'adam',captions:true,createdAt:new Date()});
  const key=randomUUID();const [a,b]=await Promise.all([start(ids[0],key),start(ids[1])]);
  assert.equal(a.status,202);assert.equal(b.status,202);assert.equal(await store.storyboardOperations.countDocuments({ownerId:owner,active:true}),2);
  assert.deepEqual(await start(ids[0],key),a);
  const duplicate=await start(ids[2]);assert.equal(duplicate.error,'IDEA_ALREADY_SUBMITTED');assert.equal(duplicate.data.storyboardId,ids[0]);
  assert.equal((await start(ids[0])).error,'STORYBOARD_BUSY');
  // Restrict worker queries to synthetic owner; no real user request is consumed.
  const scoped={...store,storyboardOperations:new Proxy(store.storyboardOperations,{get(target,prop){if(['find','findOneAndUpdate'].includes(String(prop)))return (filter:any,...args:any[])=>(target as any)[prop]({...filter,ownerId:owner},...args);const value=(target as any)[prop];return typeof value==='function'?value.bind(target):value;}})};
  await store.storyboardOperations.updateOne({_id:a.data.operationId},{$set:{createdAt:new Date(Date.now()-600000)}});
  let processed:any;
  await processStoryboard(scoped,async(op:any)=>{processed=op;assert.ok(+op.deadline-Date.now()>290000);assert.ok(+op.deadline-Date.now()<=300000);return structuredClone(demoPlan);});
  assert.equal(processed._id,a.data.operationId);
  assert.equal((await store.storyboardOperations.findOne({_id:a.data.operationId})).state,'succeeded');
  const savedDuplicate=await start(ids[2]);assert.equal(savedDuplicate.error,'IDEA_ALREADY_SUBMITTED');assert.equal(savedDuplicate.data.storyboardId,ids[0]);
  assert.equal((await store.storyboardOperations.findOne({_id:b.data.operationId})).state,'queued');
  await store.db.collection('auth_limits').deleteOne({_id:createHash('sha256').update('storyboard:'+owner).digest('hex')});
  const raceIds=[randomUUID(),randomUUID()];
  for(const id of raceIds)await store.projects.insertOne({_id:id,ownerId:owner,topic:'Explain binary search',status:'draft',revision:1,voiceCatalogId:'adam',captions:true,createdAt:new Date()});
  const race=await Promise.all(raceIds.map(id=>start(id)));
  assert.deepEqual(race.map((r:any)=>r.status).sort(),[202,409]);
  assert.equal(race.find((r:any)=>r.status===409).error,'IDEA_ALREADY_SUBMITTED');
  assert.equal(await store.storyboardOperations.countDocuments({ownerId:owner,topic:'Explain binary search',active:true}),1);
 }finally{
  for(const name of ['projects','storyboardHeads','storyboardSnapshots','storyboardOperations','storyboardReceipts'])await store[name].deleteMany({ownerId:owner});
  await store.db.collection('user').deleteOne({_id:owner});await store.db.collection('storyboardAdmissions').deleteOne({_id:owner});
  await store.db.collection('auth_limits').deleteOne({_id:createHash('sha256').update('storyboard:'+owner).digest('hex')});await store.client.close();
 }
});
