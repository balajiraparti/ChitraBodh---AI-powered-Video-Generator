import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {MongoClient} from 'mongodb';
import {config} from 'dotenv';
import {requestProjectDeletion,requestAccountDeletion,cleanupLifecycle} from '../dashboard/server/lifecycle.mjs';
import {ownerMutation,inSession} from '../dashboard/server/lifecycle-guard.mjs';
import {saveDraft} from '../dashboard/server/drafts.mjs';

test('Atlas: account deletion serializes new drafts; project cleanup retries without touching other owners',
 {skip:process.env.TEST_LIFECYCLE_ATLAS!=='1'},async()=>{
 config({path:'.env',quiet:true});config({path:'dashboard/.env.local',override:true,quiet:true});
 const client=new MongoClient(process.env.MONGODB_URI,{serverSelectionTimeoutMS:10000});
 const db=client.db(),prefix='qa_f18_'+randomUUID().replaceAll('-','')+'_';
 const names=['accountGuards','lifecycleJobs','projects','jobs','versions','artifacts','storyboardHeads','storyboardSnapshots','storyboardOperations','storyboardReceipts','revisionInputs','revisionPlans','approvedStoryboards','publishJobs','publishPayloads','mediaGrants','preferences','instagramConnections','ideaLocks','ideaCommands','ideaPayloads','user','session','account','storyboardAdmissions'];
 const store={client,db:{collection:name=>db.collection(prefix+name)}};
 try{
  await client.connect();
  for(const name of names){await db.createCollection(prefix+name);store[name]=db.collection(prefix+name);}
  await store.lifecycleJobs.createIndex({ownerId:1,scope:1,projectId:1},{unique:true});
  await store.accountGuards.insertOne({_id:'owner',state:'active',epoch:0});
  await store.projects.insertMany([{_id:'mine',ownerId:'owner',status:'ready',revision:1,topic:'private'},{_id:'other',ownerId:'other',status:'ready',revision:1,topic:'keep'}]);
  await store.artifacts.insertOne({_id:'media',ownerId:'owner',projectId:'mine',state:'ready',objectKey:'test-video',renderKey:'test-render'});
  assert.equal((await requestProjectDeletion(store,'other','mine',randomUUID(),{confirmed:true,expectedRevision:1})).status,404);
  assert.equal((await requestProjectDeletion(store,'owner','mine',randomUUID(),{confirmed:true,expectedRevision:1})).status,202);
  await cleanupLifecycle(store,()=>({remove:async()=>{throw Error('controlled storage outage');}}));
  assert.equal((await store.lifecycleJobs.findOne({projectId:'mine'})).state,'retrying');
  assert.ok(await store.artifacts.findOne({_id:'media'}));
  await cleanupLifecycle(store,()=>({remove:async()=>{}}));
  assert.equal((await store.projects.findOne({_id:'mine'})).status,'deleted');
  assert.equal((await store.projects.findOne({_id:'other'})).topic,'keep');
  const raced=await Promise.allSettled([
   ownerMutation(store,'owner',session=>saveDraft(inSession(store.projects,session),'owner',undefined,{topic:'race'},randomUUID())),
   requestAccountDeletion(store,'owner',randomUUID(),{confirmed:true},new Date())
  ]);
  assert.equal(raced[1].status,'fulfilled');assert.equal(raced[1].value.status,202);
  if(raced[0].status==='rejected')assert.equal(raced[0].reason.code,'ACCOUNT_DELETING');
  await cleanupLifecycle(store,()=>({remove:async()=>{}}));
  assert.equal(await store.projects.countDocuments({ownerId:'owner',status:{$ne:'deleted'}}),0);
  await assert.rejects(ownerMutation(store,'owner',session=>saveDraft(inSession(store.projects,session),'owner',undefined,{topic:'late'},randomUUID())),{code:'ACCOUNT_DELETING'});
 }finally{
  // Only collections created by this invocation are dropped; no app collection.
  for(const name of names)await db.collection(prefix+name).drop().catch(e=>{if(e.code!==26)throw e;});
  await client.close();
 }
});
