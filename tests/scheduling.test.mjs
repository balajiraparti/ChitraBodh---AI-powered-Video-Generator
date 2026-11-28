import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {config as dotenv} from 'dotenv';
import {publicationTiming,scheduleWindow} from '../dashboard/server/publication-timing.mjs';
import {database} from '../dashboard/server/database.mjs';
import {submitPublication,claimPublication,runPublicationStep,savePublication} from '../dashboard/server/publications.mjs';
import {managePublication} from '../dashboard/server/publication-management.mjs';
import {publicationPage} from '../dashboard/server/publication-list.mjs';
import {sealToken} from '../dashboard/server/instagram.mjs';
test('schedule boundaries are inclusive, use absolute instants and validate timezone',()=>{
 const now=new Date('2026-11-28T10:00:00Z'),expiry=new Date(+now+7200000);
 const args={mode:'schedule',timezone:'Asia/Kolkata',dueAt:new Date(+now+600000).toISOString()};
 assert.equal(publicationTiming(args,expiry,now).error,undefined);
 assert.equal(publicationTiming({...args,dueAt:new Date(+now+599999).toISOString()},expiry,now).error,'SCHEDULE_OUTSIDE_WINDOW');
 assert.equal(publicationTiming({...args,dueAt:new Date(+expiry-900000).toISOString()},expiry,now).error,undefined);
 assert.equal(publicationTiming({...args,dueAt:new Date(+expiry-899999).toISOString()},expiry,now).error,'SCHEDULE_OUTSIDE_WINDOW');
 assert.equal(publicationTiming({...args,dueAt:'2026-11-28T15:40:00+05:30'},expiry,now).dueAt.toISOString(),args.dueAt);
 assert.equal(publicationTiming({...args,dueAt:'2026-11-28T10:10'},expiry,now).error,'INVALID_REQUEST');
 assert.equal(publicationTiming({...args,timezone:'Not/AZone'},expiry,now).error,'INVALID_TIMEZONE_OR_TIME');
 assert.equal(scheduleWindow(new Date(+now+1499999),now).canSchedule,false);
});
test('Atlas schedules: no early claim, stale edits, cancel fencing, explicit same-account resume and missed deadline',{skip:process.env.TEST_SCHEDULING_ATLAS!=='1'},async()=>{
 dotenv({path:'dashboard/.env.local',quiet:true});
 const store=await database(),names=['publishJobs','publishPayloads','mediaGrants','instagramConnections','artifacts','projects'];
 const prefix='qa_schedule_'+randomUUID().replaceAll('-','')+'_';for(const name of names)store[name]=store.db.collection(prefix+name);
 const owner=randomUUID(),connectionId=randomUUID(),projectId=randomUUID(),expiry=new Date(Date.now()+7200000),config={key:Buffer.alloc(32,6)};
 let calls=0;const provider={verify:async()=>{calls++},create:async()=>{calls++;return 'container'},status:async()=> 'FINISHED',publish:async()=>{calls++;return {mediaId:'media'}},permalink:async()=> 'https://www.instagram.com/reel/test/'};
 const timing=()=>({mode:'schedule',dueAt:new Date(Date.now()+660000).toISOString(),timezone:'Asia/Kolkata',confirmed:true});
 async function make(){const artifactId=randomUUID();await store.artifacts.insertOne({_id:artifactId,projectId,ownerId:owner,versionId:'v1',state:'ready',expiresAt:expiry});return submitPublication(store,owner,randomUUID(),{artifactId,connectionId,description:'Pinned caption',...timing()});}
 async function due(id){await store.publishJobs.updateOne({_id:id},{$set:{dueAt:new Date(Date.now()-1000),nextRunAt:new Date(0),leaseUntil:new Date(0)}});return claimPublication(store);}
 try{
  await store.publishJobs.createIndex({ownerId:1,key:1},{unique:true});
  await store.publishJobs.createIndex({ownerId:1,artifactId:1,accountIdSnapshot:1},{unique:true,partialFilterExpression:{duplicateBlocked:true}});
  await store.projects.insertOne({_id:projectId,ownerId:owner,status:'ready'});
  await store.instagramConnections.insertOne({_id:owner,connectionId,accountId:'123',username:'qa',revision:1,dispatchEpoch:1,loginFlow:'unified',status:'connected',tokenExpiresAt:expiry,scopes:['instagram_content_publish'],...sealToken('fake-token',config.key,`${owner}:${connectionId}`)});
  const a=await make();assert.equal(a.status,202);assert.equal(a.data.state,'scheduled');assert.equal(await claimPublication(store),null);
  assert.equal((await managePublication(store,'other',a.data.id,'cancel',{expectedRevision:1})).status,404);
  const [edit,cancel]=await Promise.all([managePublication(store,owner,a.data.id,'edit',{expectedRevision:1,...timing(),description:'Edited'}),managePublication(store,owner,a.data.id,'cancel',{expectedRevision:1})]);
  assert.deepEqual([edit.status,cancel.status].sort(),[200,409]);
  const current=await store.publishJobs.findOne({_id:a.data.id});
  if(current.state!=='cancelled')assert.equal((await managePublication(store,owner,a.data.id,'cancel',{expectedRevision:2})).status,200);
  const b=await make(),claimed=await due(b.data.id);
  assert.equal((await managePublication(store,owner,b.data.id,'cancel',{expectedRevision:1})).error,'PUBLICATION_LOCKED');
  await store.publishJobs.updateOne({_id:b.data.id},{$set:{leaseUntil:new Date(0)}});
  assert.equal((await managePublication(store,owner,b.data.id,'cancel',{expectedRevision:1})).status,200);
  assert.equal(await savePublication(store,claimed,{state:'processing'}),false);
  const c=await make();await store.instagramConnections.updateOne({_id:owner},{$set:{status:'disconnected'}});
  await runPublicationStep(store,await due(c.data.id),config,provider,'https://test.example');
  let row=await store.publishJobs.findOne({_id:c.data.id});assert.equal(row.state,'needs_reconnection');assert.equal(calls,0);
  await store.instagramConnections.updateOne({_id:owner},{$set:{status:'connected',accountId:'999'},$inc:{dispatchEpoch:1}});
  assert.equal((await managePublication(store,owner,c.data.id,'resume',{expectedRevision:row.revision,...timing()})).error,'SAME_ACCOUNT_REQUIRED');
  await store.instagramConnections.updateOne({_id:owner},{$set:{accountId:'123'}});
  assert.equal(await claimPublication(store),null);
  assert.equal((await managePublication(store,owner,c.data.id,'resume',{expectedRevision:row.revision,...timing()})).status,200);
  await runPublicationStep(store,await due(c.data.id),config,provider,'https://test.example');
  row=await store.publishJobs.findOne({_id:c.data.id});assert.equal(row.state,'processing');assert.equal(calls,2);
  assert.equal((await managePublication(store,owner,c.data.id,'cancel',{expectedRevision:row.revision})).error,'PUBLICATION_LOCKED');
  await runPublicationStep(store,await due(c.data.id),config,provider,'https://test.example');assert.equal((await store.publishJobs.findOne({_id:c.data.id})).state,'published');
  const d=await make();await store.publishJobs.updateOne({_id:d.data.id},{$set:{deadlineAt:new Date(0)}});const before=calls;
  await runPublicationStep(store,await due(d.data.id),config,provider,'https://test.example');assert.equal((await store.publishJobs.findOne({_id:d.data.id})).state,'missed');assert.equal(calls,before);
  const page=await publicationPage(store,owner,{filter:'scheduled',limit:2},'secret');assert.equal(page.items.length,2);assert.ok(page.page.nextCursor);
  const second=await publicationPage(store,owner,{filter:'scheduled',limit:2,cursor:page.page.nextCursor},'secret');assert.equal(second.items.length,2);assert.equal(new Set([...page.items,...second.items].map(v=>v.id)).size,4);
  await assert.rejects(publicationPage(store,'other',{filter:'scheduled',cursor:page.page.nextCursor},'secret'),/INVALID_CURSOR/);
 }finally{for(const name of names)await store[name].drop().catch(()=>{});await store.client.close();}
});
