import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {planVideo,Budget,ProviderError} from '../src/providers';
import {demoPlan} from '../src/fixtures';
test('planning attempts reserve time for all remaining calls and fail before spending after deadline',async()=>{
 const b=new Budget();b.planningDeadline=285000;
 assert.equal(b.planningTimeout(90000,0),71250);
 await b.take('gemini');assert.equal(b.planningTimeout(90000,71250),71250);
 await b.take('gemini');assert.equal(b.planningTimeout(90000,142500),71250);
 await b.take('freemodel');assert.equal(b.planningTimeout(90000,213750),71250);
 assert.throws(()=>b.planningTimeout(90000,285000),{name:'TimeoutError'});
 assert.equal(b.planningCalls,3);
});
test('timeout after response headers still reaches FreeModel fallback',async()=>{
 const paths:string[]=[];
 const server=createServer((req,res)=>{
  paths.push(req.url!);req.resume();res.setHeader('Content-Type','application/json');
  if(req.url==='/chat/completions')res.end(JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify(demoPlan)}}]}));
  else{res.writeHead(200);res.write('{');} // Body never completes.
 });
 await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));
 const base=`http://127.0.0.1:${(server.address() as {port:number}).port}`;
 try{
  const b=new Budget();
  const result=await planVideo('water cycle',{geminiKey:'test',geminiModel:'slow',geminiBase:base,freemodelKey:'test',freemodelBase:base,timeoutMs:200,elevenKey:'',voiceId:'',voiceModel:''},b);
  assert.deepEqual(result,demoPlan);assert.equal(b.planningCalls,2);assert.equal(paths.at(-1),'/chat/completions');
 }finally{server.closeAllConnections();await new Promise<void>(r=>server.close(()=>r()));}
});
async function harness(run:(config:any,seen:any[],set:(mode:string)=>void)=>Promise<void>){
 const seen:any[]=[];let mode='503';
 const server=createServer(async(req,res)=>{
  let raw='';for await(const c of req)raw+=c;const body=JSON.parse(raw);seen.push({url:req.url,auth:req.headers.authorization,geminiKey:req.headers['x-goog-api-key'],body});
  res.setHeader('Content-Type','application/json');
  if(req.url==='/chat/completions'){
   if(mode==='402'){res.writeHead(402).end('{}');return;}
   res.end(JSON.stringify({choices:[{finish_reason:mode==='truncated'?'length':'stop',message:{content:mode==='bad-fallback'?'{}':JSON.stringify(demoPlan)}}]}));return;
  }
  if(mode==='invalid'){res.end(JSON.stringify({candidates:[{content:{parts:[{text:'{}'}]}}]}));return;}
  res.writeHead(mode==='401'?401:503).end('{}');
 });
 await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${(server.address() as {port:number}).port}`;
 try{await run({geminiKey:'gemini-only',geminiModel:'primary',geminiFallbackModels:['backup'],geminiBase:base,freemodelKey:'free-only',freemodelBase:base,freemodelModel:'gpt-6-luna',elevenKey:'unused',voiceId:'unused',voiceModel:'unused'},seen,m=>{mode=m;seen.length=0;});}
 finally{server.closeAllConnections();await new Promise<void>(r=>server.close(()=>r()));}
}
test('Gemini outage or invalid JSON uses isolated FreeModel credentials and shared budget',async()=>harness(async(config,seen,set)=>{
 for(const mode of ['503','invalid']){
  set(mode);const b=new Budget();assert.deepEqual(await planVideo('water cycle',config,b),demoPlan);
  const free=seen.find(s=>s.url==='/chat/completions');assert.equal(free.auth,'Bearer free-only');assert.equal(free.geminiKey,undefined);assert.equal(free.body.response_format.type,'json_object');
  assert.ok(seen.filter(s=>s.url!=='/chat/completions').every(s=>!s.auth&&s.geminiKey==='gemini-only'));
  assert.equal(b.calls.freemodel,1);assert.ok(b.planningCalls<=3);
  const prior=seen.length;await planVideo('water cycle',config,b,'repair');assert.equal(seen[prior].url,'/chat/completions');
  while(b.planningCalls<4)await planVideo('water cycle',config,b);
  await assert.rejects(()=>planVideo('water cycle',config,b),/budget exhausted/);
 }
}));
test('disabled fallback, auth failures, cancellation, bad output and quota fail safely',async()=>harness(async(config,seen,set)=>{
 set('401');await assert.rejects(()=>planVideo('water cycle',config,new Budget()),e=>e instanceof ProviderError&&e.status===401);assert.equal(seen.length,1);
 set('503');await assert.rejects(()=>planVideo('water cycle',{...config,freemodelFallback:false},new Budget()));assert.ok(seen.every(s=>s.url!=='/chat/completions'));
 for(const mode of ['402','truncated','bad-fallback']){set(mode);await assert.rejects(()=>planVideo('water cycle',{...config,storyboardProvider:'freemodel'},new Budget()));assert.equal(seen.length,1);}
 set('503');await assert.rejects(()=>planVideo('water cycle',config,new Budget(),'',AbortSignal.abort()));assert.equal(seen.length,0);
}));

test('recoverable scene validation failures stay on Gemini first so narration expansion or Gemini repair can run',async()=>{
 const shortPlan=structuredClone(demoPlan);
 shortPlan.scenes[0].narration='Short.';
 const seen:string[]=[];
 const server=createServer(async(req,res)=>{
  for await(const _ of req){}
  seen.push(req.url!);
  res.setHeader('Content-Type','application/json');
  if(req.url!.includes('/backup:'))res.writeHead(503).end('{}');
  else if(req.url==='/chat/completions')res.end(JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify(demoPlan)}}]}));
  else if(seen.filter(u=>u.includes('/primary:')).length===1)res.end(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify(shortPlan)}]}}]}));
  else res.end(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify(demoPlan)}]}}]}));
 });
 await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));
 const base=`http://127.0.0.1:${(server.address() as {port:number}).port}`;
 const cfg={geminiKey:'gemini-only',geminiModel:'primary',geminiFallbackModels:['backup'],geminiBase:base,freemodelKey:'free-only',freemodelBase:base,freemodelModel:'gpt-6-luna',elevenKey:'unused',voiceId:'unused',voiceModel:'unused'};
 try{
  const b=new Budget();
  await assert.rejects(()=>planVideo('water cycle',cfg,b),/cue|phrase|invalid scene plan/);
  assert.equal(b.usingFreeModel,false);
  assert.equal(b.calls.freemodel,0);
  const repaired=await planVideo('water cycle',cfg,b,'Repair cue');
  assert.equal(repaired.title,demoPlan.title);
  assert.equal(b.usingFreeModel,false);
  assert.equal(b.calls.freemodel,0);
  assert.ok(seen.some(u=>u.includes('/backup:')));
  assert.equal(b.repairGeminiModel,undefined);
 }finally{server.closeAllConnections();await new Promise<void>(r=>server.close(()=>r()));}
});
