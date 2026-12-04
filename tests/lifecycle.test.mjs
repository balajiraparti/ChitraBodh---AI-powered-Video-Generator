import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {requestProjectDeletion,requestAccountDeletion,cleanupLifecycle,recentSession} from '../dashboard/server/lifecycle.mjs';
import {touchOwner} from '../dashboard/server/lifecycle-guard.mjs';

function fixture(){
 const collections=new Map();
 const path=(r,k)=>k.split('.').reduce((v,p)=>v?.[p],r);
 const equal=(a,b)=>a?.toHexString&&b?.toHexString?a.toHexString()===b.toHexString():a===b;
 const match=(r,q)=>Object.entries(q).every(([k,v])=>{
  if(k==='$or')return v.some(item=>match(r,item));
  const value=path(r,k);
  if(v&&typeof v==='object'&&!(v instanceof Date)&&!v.toHexString)return Object.entries(v).every(([op,x])=>({$in:()=>x.includes(value),$nin:()=>!x.includes(value),$ne:()=>!equal(value,x),$exists:()=>(value!==undefined)===x}[op]?.()??false));
  return equal(value,v);
 });
 const collection=name=>{
  if(collections.has(name))return collections.get(name);
  const rows=[];
  const apply=(r,u,insert=false)=>{Object.assign(r,insert?u.$setOnInsert:{},u.$set);for(const [k,v] of Object.entries(u.$inc||{}))r[k]=(r[k]||0)+v;for(const k of Object.keys(u.$unset||{}))delete r[k];};
  const c={rows,
   findOne:async q=>rows.find(r=>match(r,q))??null,
   insertOne:async r=>{if(rows.some(x=>equal(x._id,r._id)))throw Object.assign(Error('duplicate'),{code:11000});rows.push(structuredClone(r));},
   updateOne:async(q,u,opts={})=>{let r=rows.find(r=>match(r,q));const found=!!r;if(!r&&opts.upsert){r={...q};rows.push(r);}if(r)apply(r,u,!found);return {matchedCount:found?1:0};},
   updateMany:async(q,u)=>{for(const r of rows.filter(r=>match(r,q)))apply(r,u);},
   deleteMany:async q=>{for(let i=rows.length-1;i>=0;i--)if(match(rows[i],q))rows.splice(i,1);},
   deleteOne:async q=>{const i=rows.findIndex(r=>match(r,q));if(i>=0)rows.splice(i,1);},
   find:q=>{let selected=rows.filter(r=>match(r,q));return {sort(){return this;},limit(n){selected=selected.slice(0,n);return this;},toArray:async()=>selected,[Symbol.asyncIterator]:async function*(){yield* selected;}};}
  };collections.set(name,c);return c;
 };
 const store={db:{collection},client:{withSession:fn=>fn({withTransaction:async fn=>{
  const before=new Map([...collections].map(([k,c])=>[k,structuredClone(c.rows)]));
  try{return await fn();}catch(e){for(const [k,c] of collections)c.rows.splice(0,Infinity,...(before.get(k)||[]));throw e;}
 }})}};
 for(const name of ['accountGuards','lifecycleJobs','projects','jobs','versions','artifacts','storyboardHeads','storyboardSnapshots','storyboardOperations','storyboardReceipts','revisionInputs','revisionPlans','approvedStoryboards','publishJobs','publishPayloads','mediaGrants','preferences','instagramConnections','ideaLocks','ideaCommands','ideaPayloads'])store[name]=collection(name);
 store.projects.rows.push({_id:'p',ownerId:'alice',revision:1,status:'ready',topic:'Private topic'});
 return store;
}
const request={expectedRevision:1,confirmed:true};
test('project deletion validates ownership, explicit confirmation, revision and replay',async()=>{
 const s=fixture(),key=randomUUID();
 assert.equal((await requestProjectDeletion(s,'bob','p',key,request)).status,404);
 assert.equal((await requestProjectDeletion(s,'alice','p',key,{...request,confirmed:false})).status,400);
 assert.equal((await requestProjectDeletion(s,'alice','p',key,{...request,expectedRevision:2})).status,409);
 const first=await requestProjectDeletion(s,'alice','p',key,request);
 assert.equal(first.status,202);assert.equal(s.projects.rows[0].status,'deleting');assert.equal(s.projects.rows[0].topic,undefined);
 assert.deepEqual((await requestProjectDeletion(s,'alice','p',key,request)).data,first.data);
});
test('deletion cancels queued jobs, requests running cancellation and fences uncertain publishing',async()=>{
 const s=fixture();
 s.jobs.rows.push({_id:'queued',ownerId:'alice',projectId:'p',active:true,state:'queued'},{_id:'running',ownerId:'alice',projectId:'p',active:true,state:'running'});
 s.publishJobs.rows.push({_id:'scheduled',ownerId:'alice',projectId:'p',state:'scheduled',fence:1},{_id:'uncertain',ownerId:'alice',projectId:'p',state:'publishing',fence:1},{_id:'published',ownerId:'alice',projectId:'p',state:'published',mediaId:'remote'});
 s.storyboardOperations.rows.push({_id:'op',ownerId:'alice',projectId:'p',active:true,fence:2,plan:{private:true}});
 await requestProjectDeletion(s,'alice','p',randomUUID(),request);
 assert.equal(s.jobs.rows[0].active,false);assert.equal(s.jobs.rows[1].cancelRequested,true);assert.equal(s.jobs.rows[1].active,true);
 assert.equal(s.publishJobs.rows[0].state,'cancelled');assert.equal(s.publishJobs.rows[1].state,'needs_attention');assert.equal(s.publishJobs.rows[1].fence,2);assert.equal(s.publishJobs.rows[2].state,'published');
 assert.equal(s.storyboardOperations.rows[0].fence,3);assert.equal(s.storyboardOperations.rows[0].plan,undefined);
 await cleanupLifecycle(s,()=>{throw Error('must wait');});assert.equal(s.lifecycleJobs.rows[0].state,'pending');
});
test('failed storage removal retries, preserves registry and completes only after both files are gone',async()=>{
 const s=fixture();s.artifacts.rows.push({_id:'a',ownerId:'alice',projectId:'p',objectKey:'video',renderKey:'render',state:'ready'});
 await requestProjectDeletion(s,'alice','p',randomUUID(),request);
 const removed=[];let fail=true;
 const storage=()=>({remove:async key=>{removed.push(key);if(key==='render'&&fail)throw Error('offline');}});
 await cleanupLifecycle(s,storage);assert.equal(s.lifecycleJobs.rows[0].state,'retrying');assert.equal(s.artifacts.rows.length,1);assert.equal(s.projects.rows[0].status,'deleting');
 fail=false;await cleanupLifecycle(s,storage);assert.equal(s.lifecycleJobs.rows[0].state,'completed');assert.equal(s.artifacts.rows.length,0);assert.equal(s.projects.rows[0].status,'deleted');assert.deepEqual(removed,['video','render','video','render']);
});
test('account deletion requires a fresh sign-in, revokes sessions and prevents later admission',async()=>{
 const s=fixture(),key=randomUUID();s.db.collection('user').rows.push({_id:'alice',email:'private@example.test'});s.db.collection('session').rows.push({userId:'alice'});s.db.collection('account').rows.push({userId:'alice',password:'hash'});
 s.instagramConnections.rows.push({_id:'alice',status:'connected',tokenCiphertext:'secret'});
 assert.equal((await requestAccountDeletion(s,'alice',key,{confirmed:true},new Date(Date.now()-600001))).error,'RECENT_SIGN_IN_REQUIRED');
 assert.equal((await requestAccountDeletion(s,'alice',key,{confirmed:true},new Date())).status,202);
 assert.equal(s.db.collection('session').rows.length,0);assert.equal(s.instagramConnections.rows[0].tokenCiphertext,undefined);
 await assert.rejects(touchOwner(s,'alice',{}),{code:'ACCOUNT_DELETING'});
 await cleanupLifecycle(s,()=>({remove:async()=>{}}));
 assert.equal(s.accountGuards.rows[0].state,'deleted');assert.equal(s.db.collection('user').rows.length,0);assert.equal(s.db.collection('account').rows.length,0);assert.equal(s.lifecycleJobs.rows[0].state,'completed');
 assert.equal(recentSession('not-a-date'),false);assert.equal(recentSession(new Date(Date.now()+60000)),false);
});
