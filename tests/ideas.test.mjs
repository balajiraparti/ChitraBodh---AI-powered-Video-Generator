import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {config} from 'dotenv';
import {parseIdeas,suggestIdeas} from '../dashboard/server/idea-provider.mjs';
import {brainstorm,ideaInput} from '../dashboard/server/ideas.mjs';
import {database} from '../dashboard/server/database.mjs';

const answer={reply:'Try this visual example.',suggestions:['Follow a drop through the water cycle.']};
test('idea provider validates replies and tries the configured Gemini fallback without storing interactions',async()=>{
  const suggestions=['Water','Wind','Sun'].map(title=>({title,description:'Explain '+title}));
  const requests=[];
  const send=async(url,init)=>{
    requests.push(JSON.parse(init.body));
    if(requests.length===1)return new Response(null,{status:503});
    return Response.json({status:'completed',steps:[{type:'model_output',content:[{type:'text',text:JSON.stringify({...answer,suggestions})}]}]});
  };
  assert.deepEqual(await suggestIdeas({message:'water'},{GEMINI_API_KEY:'test',GEMINI_MODEL:'primary',GEMINI_FALLBACK_MODELS:'backup'},send),{...answer,suggestions:suggestions.map(s=>s.title+'\n'+s.description)});
  assert.deepEqual(requests.map(r=>[r.model,r.store]),[['primary',false],['backup',false]]);
  for(const suggestions of [[],['A','a'],['a','b','c','d'],[42]])assert.throws(()=>parseIdeas(JSON.stringify({...answer,suggestions})));
});
test('conversation context keeps the newest complete pairs within the input limit',()=>{
  const pairs=Array.from({length:8},(_,i)=>({message:String(i),reply:'text'}));
  assert.deepEqual(ideaInput(pairs,'more').history,pairs.slice(-6));
  assert.equal(ideaInput([{reply:'x'.repeat(8000)}],'more').history.length,0);
});
test('brainstorm protects draft ownership, serializes calls, replays results and leaves projects and jobs untouched',{skip:process.env.TEST_IDEAS_ATLAS!=='1'},async()=>{
  config({path:'dashboard/.env.local',quiet:true});
  const db=await database(),owner=randomUUID(),store={...db,limits:db.db.collection('auth_limits')};
  const limits=store.limits;
  store.limits={updateOne:(filter,...args)=>limits.updateOne({...filter,_id:owner+filter._id},...args)};
  const conversationId=randomUUID(),key=randomUUID(),body={conversationId,message:'why tides change'};
  const {createHash}=await import('node:crypto');
  const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
  const keys=[key],newKey=()=>{const k=randomUUID();keys.push(k);return k;};
  try{
    assert.equal((await brainstorm(store,owner,key,{draftId:'a'.repeat(64),message:'help'})).status,404);
    assert.equal((await brainstorm(store,owner,key,body)).status,401);
    await store.db.collection('user').insertOne({_id:owner,email:owner+'@example.test',emailVerified:false});
    await store.ideaCommands.insertOne({_id:hash([owner,key]),hash:hash([conversationId,body.message]),status:'running',leaseUntil:new Date(0)});
    let release,entered;const started=new Promise(r=>entered=r);
    const first=brainstorm(store,owner,key,body,async()=>{entered();await new Promise(r=>release=r);return answer;});
    await started;
    try{assert.equal((await brainstorm(store,owner,newKey(),body)).error,'COMMAND_IN_PROGRESS');
      await store.ideaCommands.updateOne({_id:hash([owner,key])},{$set:{leaseUntil:new Date(0)}});
      await store.ideaLocks.updateOne({_id:owner},{$set:{expiresAt:new Date(0)}});
    }finally{release();}
    assert.deepEqual((await first).data.suggestions,answer.suggestions);
    const replay=await brainstorm(store,owner,key,body,()=>assert.fail('repeat inference'));
    assert.equal(replay.replayed,true);
    assert.equal((await brainstorm(store,owner,key,{...body,message:'changed'})).error,'KEY_REUSED');
    assert.equal((await brainstorm(store,owner,key,{...body,audience:'Children'})).error,'KEY_REUSED');
    assert.equal((await brainstorm(store,owner,newKey(),{...body,message:'more',audience:'Children',notes:'Use a puddle'},async input=>{assert.equal(input.history[0].message,body.message);assert.match(input.message,/Children/);assert.match(input.message,/Use a puddle/);return answer;})).status,200);
    assert.equal((await brainstorm(store,owner,newKey(),body,async()=>{throw Error('provider failure');})).status,503);
    await store.ideaPayloads.updateOne({_id:hash([owner,key])},{$set:{expiresAt:new Date(0)}});
    assert.equal((await brainstorm(store,owner,key,body)).status,410);
    const globalId=createHash('sha256').update('brainstorm:global:day').digest('hex');
    await store.limits.updateOne({_id:globalId},{$set:{hits:Array(60).fill(new Date())}});
    assert.equal((await brainstorm(store,owner,newKey(),body,()=>assert.fail('budget bypass'))).error,'GLOBAL_BUDGET_REACHED');
    await limits.deleteOne({_id:owner+globalId});
    for(let i=0;i<2;i++)assert.equal((await brainstorm(store,owner,newKey(),body,async()=>answer)).status,200);
    assert.equal((await brainstorm(store,owner,newKey(),body)).status,429);
    for(const name of ['projects','jobs'])assert.equal(await store[name].countDocuments({ownerId:owner}),0);
  }finally{
    await store.db.collection('user').deleteOne({_id:owner});
    const ids=keys.map(k=>hash([owner,k]));
    await store.ideaPayloads.deleteMany({_id:{$in:[...ids,hash([owner,conversationId])]}});
    await store.ideaCommands.deleteMany({_id:{$in:ids}});
    for(const bucket of ['brainstorm:'+owner,'brainstorm:global:day'])await limits.deleteOne({_id:owner+createHash('sha256').update(bucket).digest('hex')});
    await store.client.close();
  }
});
test('incomplete Gemini output retries on the fallback model',async()=>{
  let calls=0;
  const suggestions=['Rain','Clouds','Rivers'].map(title=>({title,description:'Trace the movement of water.'}));
  const send=async()=>Response.json({status:'completed',steps:[{type:'model_output',content:[{type:'text',text:++calls===1?'{}':JSON.stringify({reply:'Try these.',suggestions})}]}]});
  const result=await suggestIdeas({message:'water'},{GEMINI_API_KEY:'test',GEMINI_MODEL:'first',GEMINI_FALLBACK_MODELS:'second'},send);
  assert.equal(calls,2);
  assert.equal(result.suggestions.length,3);
  assert.ok(result.suggestions.every(idea=>idea.includes('\n')));
});
