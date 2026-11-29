import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {expandStoryboardNarration,Budget} from '../src/providers';
import {demoPlan} from '../src/fixtures';
test('focused narration repair preserves the visual plan and rejects changed cue text',async()=>{
 let changed=false;const original=structuredClone(demoPlan);
 const server=createServer(async(req,res)=>{
  for await(const chunk of req){}
  const output=Object.fromEntries(original.scenes.map(s=>[s.id,changed?'Changed existing speech':s.narration]));
  res.setHeader('Content-Type','application/json');res.end(JSON.stringify({status:'completed',steps:[{type:'model_output',content:[{type:'text',text:JSON.stringify(output)}]}]}));
 });
 await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));
 const config={geminiApi:'interactions' as const,geminiKey:'test',geminiModel:'test',geminiBase:`http://127.0.0.1:${(server.address() as {port:number}).port}`,elevenKey:'unused',voiceId:'unused',voiceModel:'unused'};
 try{const budget=new Budget();const plan=await expandStoryboardNarration(original,config,budget);
 assert.deepEqual(plan,original);assert.deepEqual(original,demoPlan);assert.equal(budget.calls.gemini,1);assert.equal(budget.calls.elevenlabs,0);
 changed=true;await assert.rejects(()=>expandStoryboardNarration(original,config,budget),/cue|narration/);
 for(let i=0;i<2;i++)await budget.take('gemini');
 await assert.rejects(()=>expandStoryboardNarration(original,config,budget),/budget exhausted/);
 }finally{server.closeAllConnections();await new Promise<void>(r=>server.close(()=>r()));}
});
