import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {deleteUnusedDraft} from '../dashboard/server/draft-deletion.mjs';
import {readDraft} from '../dashboard/server/drafts.mjs';

function fixture(history={}){
 const row={_id:'draft',ownerId:'alice',status:'draft',revision:2,topic:'Gravity',captions:true,voiceCatalogId:'adam',initialDigest:'digest'};
 const matches=(r,q)=>Object.entries(q).every(([k,v])=>r[k]===v);
 const store={client:{withSession:fn=>fn({withTransaction:fn=>fn()})},projects:{findOne:async q=>matches(row,q)?row:null,updateOne:async(q,u)=>{if(!matches(row,q))return {matchedCount:0};Object.assign(row,u.$set);row.revision+=u.$inc.revision;for(const k of Object.keys(u.$unset))delete row[k];return {matchedCount:1};}}};
 for(const name of ['jobs','versions','artifacts','storyboardHeads','storyboardOperations','storyboardSnapshots','publishJobs'])store[name]={findOne:async q=>history[name]&&matches(history[name],q)?history[name]:null};
 return {store,row};
}
const body={expectedRevision:2,confirmed:true};
test('deletion removes saved content, hides the draft and safely replays the same request',async()=>{
 const {store,row}=fixture(),key=randomUUID();
 assert.equal((await deleteUnusedDraft(store,'alice','draft',key,body)).status,200);
 assert.equal(row.status,'deleted');assert.equal(row.revision,3);
 for(const field of ['topic','captions','voiceCatalogId','initialDigest'])assert.equal(row[field],undefined);
 assert.equal(await readDraft(store.projects,'alice','draft'),null);
 assert.equal((await deleteUnusedDraft(store,'alice','draft',key,body)).status,200);
 assert.equal((await deleteUnusedDraft(store,'alice','draft',randomUUID(),body)).status,404);
});
test('deletion checks ownership, confirmation and the saved revision',async()=>{
 const {store,row}=fixture();
 assert.equal((await deleteUnusedDraft(store,'bob','draft',randomUUID(),body)).status,404);
 assert.equal((await deleteUnusedDraft(store,'alice','draft',randomUUID(),{...body,confirmed:false})).status,400);
 assert.equal((await deleteUnusedDraft(store,'alice','draft','bad',body)).status,400);
 assert.equal((await deleteUnusedDraft(store,'alice','draft',randomUUID(),{...body,expectedRevision:1})).error,'DRAFT_CHANGED');
 assert.equal(row.topic,'Gravity');
});
test('all storyboard, video and publishing history blocks unused-draft deletion',async()=>{
 for(const name of ['jobs','versions','artifacts','storyboardHeads','storyboardOperations','storyboardSnapshots','publishJobs']){
  const history={ownerId:'alice',...(name==='storyboardHeads'?{_id:'draft'}:name==='storyboardSnapshots'?{boardId:'draft'}:{projectId:'draft'})};
  const {store,row}=fixture({[name]:history});
  assert.equal((await deleteUnusedDraft(store,'alice','draft',randomUUID(),body)).error,'DRAFT_HAS_HISTORY',name);
  assert.equal(row.status,'draft');
 }
});
test('generation state and a lost conditional write cannot report successful deletion',async()=>{
 const {store,row}=fixture();row.status='generating';
 assert.equal((await deleteUnusedDraft(store,'alice','draft',randomUUID(),body)).error,'DRAFT_HAS_HISTORY');
 row.status='draft';store.projects.updateOne=async()=>({matchedCount:0});
 assert.equal((await deleteUnusedDraft(store,'alice','draft',randomUUID(),body)).error,'DRAFT_CHANGED');
});
test('draft deletion enforces owner deletion guard via touchOwner',async()=>{
 const {store,row}=fixture();
 store.accountGuards={findOne:async()=>({_id:'alice',state:'deleting'}),updateOne:async()=>{}};
 await assert.rejects(deleteUnusedDraft(store,'alice','draft',randomUUID(),body),{code:'ACCOUNT_DELETING'});
 assert.equal(row.status,'draft');
});
