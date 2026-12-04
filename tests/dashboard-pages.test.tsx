import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {RouterContext} from 'next/dist/shared/lib/router-context.shared-runtime';
// @ts-ignore Next pages are plain JavaScript.
import Create from '../dashboard/pages/create';
// @ts-ignore Next pages are plain JavaScript.
import Job from '../dashboard/pages/jobs/[id]';

test('create page renders the saved draft and progress page renders real stages',()=>{
  const router:any={pathname:'/create',route:'/create',query:{},asPath:'/create',isFallback:false,push:async()=>true,prefetch:async()=>{}};
  const html=renderToStaticMarkup(<RouterContext.Provider value={router}>
    <Create activeJobId="other-job" initial={{id:'draft',topic:'Water cycle',voiceCatalogId:'adam',captions:true,revision:1}} voices={[{id:'adam',name:'Adam',available:true}]}/>
  </RouterContext.Provider>);
  assert.match(html,/Water cycle/);
  assert.match(html,/href="\/jobs\/other-job"/);
  assert.match(html,/<button type="button" class="action">Preview storyboard/);
  assert.match(html,/<button class="action">Save draft/);
  assert.match(html,/Delete saved draft/);
  assert.match(html,/<dialog[^>]+aria-labelledby="delete-draft-title"[^>]+aria-describedby="delete-draft-description"/);
  assert.match(html,/Keep draft/);
  const progress=renderToStaticMarkup(<Job initial={{state:'running',stage:'narration',statusUrl:'/api/v1/jobs/test'}}/>);
  assert.match(progress,/Creating narration/);
  assert.match(progress,/Cancel creation/);
});

test('successful jobs show expiry at the deadline and after cleanup',async()=>{
  // @ts-expect-error The dashboard server module is plain JavaScript.
  const {jobStatus}=await import('../dashboard/server/job-status.mjs');
  const expiry=new Date('2026-11-08T12:00:00Z');
  const artifact={_id:'a',ownerId:'owner',state:'ready',expiresAt:expiry};
  const store={artifacts:{findOne:async(filter:any)=>filter._id==='a'&&filter.ownerId==='owner'?artifact:null}};
  const job={_id:'j',ownerId:'owner',state:'succeeded',artifactId:'a'};
  const before=await jobStatus(store,job,new Date(+expiry-1));
  const ready=renderToStaticMarkup(<Job initial={before}/>);
  assert.match(ready,/Your video is ready/);
  assert.match(ready,/<video[^>]+src="\/api\/v1\/media\/a"/);
  assert.match(ready,/href="\/api\/v1\/media\/a\?download=1"/);
  for(const state of ['ready','deleted']){
    artifact.state=state;
    const after=await jobStatus(store,job,expiry);
    assert.equal(after.state,'succeeded');
    assert.equal(after.mediaUrl,null);
    const html=renderToStaticMarkup(<Job initial={after}/>);
    assert.match(html,/Your video has expired/);
    assert.doesNotMatch(html,/Your video is ready|<video|Download MP4/);
    assert.match(html,/href="\/create\?fromJob=j"/);
  }
});

// @ts-ignore Next page is plain JavaScript.
import SignIn, {getServerSideProps as signInProps} from '../dashboard/pages/sign-in';
test('sign-in cannot GET credentials before hydration and strips credential queries',()=>{
  const router:any={pathname:'/sign-in',route:'/sign-in',query:{},asPath:'/sign-in',isFallback:false};
  const html=renderToStaticMarkup(<RouterContext.Provider value={router}><SignIn/></RouterContext.Provider>);
  assert.match(html,/<form[^>]*method="post"/);
  assert.match(html,/<form[^>]*action="\/api\/auth\/sign-in"/);
  assert.match(html,/<button[^>]*disabled[^>]*>Sign in/);
  const headers:Record<string,string>={};
  const result=signInProps({req:{headers:{}},res:{setHeader:(k:string,v:string)=>headers[k]=v},query:{password:'test-only'}});
  assert.deepEqual(result,{redirect:{destination:'/sign-in',permanent:false}});
  assert.equal(headers['Cache-Control'],'no-store');
  assert.equal(headers['Referrer-Policy'],'no-referrer');
});

test('alternate deployment sign-up URLs redirect to the configured origin without reflecting input',()=>{
  const previous=process.env.BETTER_AUTH_URL;
  process.env.BETTER_AUTH_URL='https://app.example.com';
  try{
    assert.deepEqual(signInProps({req:{headers:{host:'preview.example.com'}},query:{mode:'sign-up',next:'https://untrusted.invalid'}}),{redirect:{destination:'https://app.example.com/sign-in?mode=sign-up',permanent:false}});
    assert.deepEqual(signInProps({req:{headers:{host:'app.example.com'}},query:{mode:'sign-up'}}),{props:{initialMode:'sign-up'}});
  }finally{if(previous===undefined)delete process.env.BETTER_AUTH_URL;else process.env.BETTER_AUTH_URL=previous;}
});
test('queued status reports missing and expired workers without exposing lease details',async()=>{
 // @ts-ignore server is JavaScript
 const {jobStatus}=await import('../dashboard/server/job-status.mjs');
 const now=new Date(),job={_id:'q',ownerId:'owner',state:'queued',stage:'queued'};
 for(const slot of [null,{leaseUntil:new Date(+now-1)},{leaseUntil:new Date(+now+30000)}]){
  const status=await jobStatus({workerSlots:{findOne:async()=>slot}},job,now);
  assert.equal(status.workerAvailable,!!slot&&slot.leaseUntil>now);
  assert.equal(status.leaseUntil,undefined);
  const html=renderToStaticMarkup(<Job initial={status}/>);
  if(!status.workerAvailable){assert.match(html,/Processing service offline/);assert.doesNotMatch(html,/We’ll keep working|In progress/);assert.match(html,/Cancel creation/);}
 }
});


test('render progress is measured and never implies ready before upload succeeds',()=>{
 const base={state:'running',stage:'animating',statusUrl:'/api/v1/jobs/test'};
 const html=renderToStaticMarkup(<Job initial={{...base,renderPercent:100}}/>);
 assert.match(html,/role="progressbar"/);
 assert.match(html,/aria-valuenow="100"/);
 assert.match(html,/Export checks and upload follow rendering/);
 assert.doesNotMatch(html,/Your video is ready|Download MP4|ready-check/);
 for(const value of [-1,101,NaN,25.5,null]){
  assert.doesNotMatch(renderToStaticMarkup(<Job initial={{...base,renderPercent:value}}/>),/role="progressbar"/);
 }
 for(const stage of ['queued','uploading','finishing']){
  assert.doesNotMatch(renderToStaticMarkup(<Job initial={{...base,stage,renderPercent:100}}/>),/role="progressbar"/);
 }
 for(const state of ['failed','cancelled']){
  assert.doesNotMatch(renderToStaticMarkup(<Job initial={{...base,state,renderPercent:50}}/>),/role="progressbar"|ready-check/);
 }
 const ready=renderToStaticMarkup(<Job initial={{state:'succeeded',mediaAvailable:true}}/>);
 assert.match(ready,/class="ready-check"/);
 assert.doesNotMatch(ready,/ready-check-enter/);
});
