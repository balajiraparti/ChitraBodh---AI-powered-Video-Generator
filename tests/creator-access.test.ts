import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
// @ts-ignore Server module is JavaScript.
import {brainstorm} from '../dashboard/server/ideas.mjs';
// @ts-ignore Server module is JavaScript.
import {storyboardCommand} from '../dashboard/server/storyboards.mjs';

function fixture(existing=true){
 const queries:any[]=[];
 const store:any={
  db:{collection:()=>({findOne:async(q:any)=>{queries.push(q);return existing&&!q.$or?{_id:'creator',emailVerified:false}:null;}})},
  ideaCommands:{findOne:async()=>null},
  ideaLocks:{updateOne:async()=>({matchedCount:1}),deleteOne:async()=>({deletedCount:1})},
  storyboardReceipts:{findOne:async()=>null},
  storyboardOperations:{find:()=>({toArray:async()=>[]})},
  limits:{updateOne:async()=>({matchedCount:0})}
 };
 return {store,queries};
}

test('ordinary unverified creators reach brainstorming limits without administrator approval',async()=>{
 const {store,queries}=fixture();
 let inference=false;
 const result=await brainstorm(store,'creator',randomUUID(),{conversationId:randomUUID(),message:'Water cycle'},async()=>{inference=true;});
 assert.equal(result.status,429);
 assert.equal(result.error,'RATE_LIMITED');
 assert.equal(inference,false);
 assert.deepEqual(queries,[{_id:{$in:['creator']}}]);
});

test('missing creator account cannot invoke either AI planning path',async()=>{
 const {store}=fixture(false);
 assert.equal((await brainstorm(store,'missing',randomUUID(),{conversationId:randomUUID(),message:'Water cycle'})).status,401);
 assert.equal((await storyboardCommand(store,'missing','draft','start',randomUUID(),{expectedProjectRevision:1})).status,401);
});

test('an ordinary creator can obtain ideas without any approval flag',async()=>{
 const {store}=fixture();
 store.limits.updateOne=async()=>({matchedCount:1});
 store.ideaCommands.updateOne=async()=>({matchedCount:1});
 store.ideaPayloads={findOne:async()=>null,updateOne:async()=>({matchedCount:1}),insertOne:async()=>({})};
 store.client={withSession:async(fn:any)=>fn({withTransaction:async(run:any)=>run()})};
 const answer={reply:'Here are ideas',suggestions:['Explain the water cycle']};
 let calls=0;
 const result=await brainstorm(store,'creator',randomUUID(),{conversationId:randomUUID(),message:'Water cycle'},async()=>{calls++;return answer;});
 assert.equal(result.status,200);
 assert.deepEqual(result.data.suggestions,answer.suggestions);
 assert.equal(calls,1);
});

test('ordinary creators reach storyboard limits for both start and edit',async()=>{
 for(const [action,body] of [['start',{expectedProjectRevision:1}],['edit',{expectedRevision:1,scope:'storyboard',feedback:'Explain more simply'}]] as const){
  const {store,queries}=fixture();
  const result=await storyboardCommand(store,'creator','draft',action,randomUUID(),body);
  assert.equal(result.status,429);
  assert.equal(result.error,'RATE_LIMITED');
  assert.deepEqual(queries,[{_id:{$in:['creator']}}]);
 }
});
