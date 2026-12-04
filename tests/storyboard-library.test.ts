import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {demoPlan} from '../src/fixtures';
// @ts-ignore JS server
import {savedStoryboards,copyStoryboard} from '../dashboard/server/storyboard-library.mjs';
// @ts-ignore JS server
import {STORYBOARD_RETENTION_MS} from '../dashboard/server/storyboards.mjs';

test('saved library is owner scoped, expiry filtered and paginated without sending full plans',async()=>{
 let filter:any,projection:any,limit:any;
 const rows=Array.from({length:21},(_,i)=>({_id:String(i),boardId:'board',revision:i+1,topic:'Water',expiresAt:new Date()}));
 const store={storyboardSnapshots:{find:(f:any,p:any)=>{filter=f;projection=p;return {sort:()=>({limit:(n:any)=>{limit=n;return {toArray:async()=>rows}}})}}}};
 const result=await savedStoryboards(store,'owner');assert.equal(filter.ownerId,'owner');assert.ok(filter.expiresAt.$gt instanceof Date);assert.equal(projection.projection.plan,0);assert.equal(limit,21);assert.equal(result.data.items.length,20);assert.equal(result.data.nextCursor,'19');
 assert.equal((await savedStoryboards(store,'owner',{})).status,400);
 assert.equal(STORYBOARD_RETENTION_MS,7*86400000);
});
test('copy preserves scene bytes, settings and expiry; retries reuse draft, foreign or expired snapshots fail',async()=>{
 const source={_id:randomUUID(),boardId:'old',plan:demoPlan,topic:'Original topic',settings:{voiceCatalogId:'adam',captions:false},expiresAt:new Date(Date.now()+100000)};
 let project:any,head:any,snapshot:any,allowed=true;
 const store={client:{withSession:async(f:any)=>f({withTransaction:async(g:any)=>g()})},storyboardSnapshots:{findOne:async(f:any)=>{assert.equal(f.ownerId,'owner');assert.ok(f.expiresAt.$gt instanceof Date);return allowed?source:null},insertOne:async(r:any)=>{snapshot=r}},projects:{findOne:async(f:any)=>f._id==='old'?{_id:'old',topic:'changed'}:project,updateOne:async()=>({matchedCount:1}),insertOne:async(r:any)=>{project=r}},storyboardHeads:{insertOne:async(r:any)=>{head=r}}};
 const key=randomUUID();const first=await copyStoryboard(store,'owner',source._id,key);assert.equal(first.status,201);assert.deepEqual(head.plan,demoPlan);assert.equal(head.expiresAt,source.expiresAt);assert.equal(project.topic,source.topic);assert.equal(project.captions,false);assert.deepEqual(snapshot.plan,demoPlan);
 const retry=await copyStoryboard(store,'owner',source._id,key);assert.equal(retry.status,200);assert.equal(retry.data.id,first.data.id);
 allowed=false;assert.equal((await copyStoryboard(store,'owner',source._id,randomUUID())).status,404);
});
