import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {readFileSync} from 'node:fs';
import {RouterContext} from 'next/dist/shared/lib/router-context.shared-runtime';
import {demoPlan,fixtureAlignment} from '../src/fixtures';
import {buildTimeline} from '../src/timing';
import {describeSceneVisuals,formatDescriptionsVtt,formatTranscriptText,formatWebVtt,sceneAccessibilityList} from '../src/accessibility-media';
// @ts-ignore Dashboard server module is JavaScript.
import {buildTrackBody,resolveTrackArtifact} from '../dashboard/server/media-tracks.mjs';
// @ts-ignore Dashboard server module is JavaScript.
import {jobStatus} from '../dashboard/server/job-status.mjs';
// @ts-ignore Next page is plain JavaScript.
import Job from '../dashboard/pages/jobs/[id]';
// @ts-ignore Next page is plain JavaScript.
import Publish from '../dashboard/pages/publish/[id]';
// @ts-ignore Next page is plain JavaScript.
import Storyboard from '../dashboard/pages/storyboards/[id]';
// @ts-ignore Next component is plain JavaScript.
import StoryboardPreview from '../dashboard/components/StoryboardPreview';
// @ts-ignore Next page is plain JavaScript.
import SignIn from '../dashboard/pages/sign-in';

function luminance(hex:string){
  const [r,g,b]=hex.slice(1).match(/../g)!.map(x=>parseInt(x,16)/255).map(c=>c<=0.03928?c/12.92:((c+0.055)/1.055)**2.4);
  return 0.2126*r+0.7152*g+0.0722*b;
}
function contrast(a:string,b:string){
  const x=luminance(a),y=luminance(b);
  return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);
}

test('accessibility media helpers produce synchronized WebVTT captions, scene descriptions and transcript',()=>{
  const timeline=buildTimeline(demoPlan,fixtureAlignment(),75);
  const vtt=formatWebVtt(timeline);
  assert.match(vtt,/^WEBVTT\n\n1\n\d{2}:\d{2}:\d{2}\.\d{3} --> \d{2}:\d{2}:\d{2}\.\d{3}\n/);
  assert.ok(vtt.includes(timeline.captions[0].text));

  const descVtt=formatDescriptionsVtt(demoPlan,timeline);
  assert.match(descVtt,/^WEBVTT\n\n1\n/);
  assert.match(descVtt,/Scene 1: /);
  assert.match(descVtt,/Water-cycle landscape/);

  const transcript=formatTranscriptText(demoPlan,timeline);
  assert.ok(transcript.includes(demoPlan.title));
  assert.ok(transcript.includes(demoPlan.learningObjective));
  assert.ok(transcript.includes(demoPlan.scenes[0].narration));
  assert.match(transcript,/Visual description:/);

  const illustrationScene={
    ...demoPlan.scenes[0],
    motion:undefined,
    illustration:{
      background:'sky' as const,
      setting:'outdoor' as const,
      objects:[
        {id:'sun',kind:'sun' as const,x:160,y:150,width:100,height:100,label:'Sunlight',color:'gold' as const},
        {id:'leaf',kind:'leaf' as const,x:550,y:340,width:160,height:130,label:'Leaf',color:'green' as const},
        {id:'flow_energy',kind:'arrow' as const,x:240,y:210,width:220,height:100,label:'Energy',color:'gold' as const,fromId:'sun',toId:'leaf'}
      ],
      actions:[
        {targetId:'sun',action:'pop' as const,phrase:'solar energy',occurrence:1,duration:1,repeat:false},
        {targetId:'flow_energy',action:'flow' as const,phrase:'solar energy',occurrence:1,duration:2,repeat:false}
      ]
    }
  };
  const described=describeSceneVisuals(illustrationScene);
  assert.match(described,/Sunlight \(sun\), Leaf \(leaf\)/);
  assert.match(described,/Sunlight to Leaf \(Energy\)/);
  assert.match(described,/Sunlight pops in; flow_energy|Sunlight pops in/);

  const arrayScene={
    ...demoPlan.scenes[0],
    motion:undefined,
    arrayStory:{
      values:[2,5,8,12],
      target:8,
      events:[
        {action:'compare' as const,low:0,high:3,mid:1,phrase:'middle',occurrence:1},
        {action:'discard_left' as const,low:0,high:3,mid:1,phrase:'right',occurrence:1},
        {action:'found' as const,low:2,high:3,mid:2,phrase:'found',occurrence:1}
      ]
    }
  };
  const arrayDesc=describeSceneVisuals(arrayScene);
  assert.match(arrayDesc,/Binary search diagram of sorted array \[2, 5, 8, 12\] searching for 8/);
  assert.match(arrayDesc,/compares index 1 \(value 5\) with target 8/);
  assert.match(arrayDesc,/finds 8 at index 2/);
});

test('track resolution enforces ownership, deletion, expiry and sibling renderKey lookup',async()=>{
  const now=new Date('2026-12-05T00:00:00Z');
  const future=new Date(+now+3600_000);
  const past=new Date(+now-1000);
  const primary={_id:'a1',ownerId:'u1',projectId:'p1',versionId:'v1',state:'ready',expiresAt:future,renderKey:'chitrabodh/a1/render.json'};
  const variant={_id:'a2',ownerId:'u1',projectId:'p1',versionId:'v1',state:'ready',expiresAt:future};
  const expired={_id:'a3',ownerId:'u1',projectId:'p1',versionId:'v1',state:'ready',expiresAt:past,renderKey:'chitrabodh/a3/render.json'};
  const all:any[]=[primary,variant,expired];
  let deleting=false;
  const store={
    artifacts:{
      findOne:async(filter:any)=>all.find(a=>(!filter._id||a._id===filter._id)&&(!filter.ownerId||a.ownerId===filter.ownerId)&&(!filter.versionId||a.versionId===filter.versionId)&&(!filter.state||a.state===filter.state)&&(!filter.renderKey||!!a.renderKey))??null
    },
    projects:{
      findOne:async()=>deleting?{_id:'p1',status:'deleting'}:null
    }
  };
  assert.equal((await resolveTrackArtifact(store,'other','a1',now)).status,404);
  assert.equal((await resolveTrackArtifact(store,'u1','a3',now)).status,410);
  const direct=await resolveTrackArtifact(store,'u1','a1',now);
  assert.equal(direct.status,200);
  assert.equal(direct.sourceArtifact._id,'a1');

  const resolvedVariant=await resolveTrackArtifact(store,'u1','a2',now);
  assert.equal(resolvedVariant.status,200);
  assert.equal(resolvedVariant.sourceArtifact._id,'a1');

  deleting=true;
  assert.equal((await resolveTrackArtifact(store,'u1','a1',now)).status,404);

  const timeline=buildTimeline(demoPlan,fixtureAlignment(),75);
  assert.match(buildTrackBody('captions',{plan:demoPlan,timeline}),/^WEBVTT/);
  assert.match(buildTrackBody('descriptions',{plan:demoPlan,timeline}),/Water-cycle landscape/);
  assert.match(buildTrackBody('transcript',{plan:demoPlan,timeline}),/Learning objective:/);
});

test('ready job and publish pages expose caption tracks, transcript downloads and visual descriptions',async()=>{
  const now=new Date('2026-12-05T00:00:00Z');
  const expiry=new Date(+now+3600_000);
  const artifact={_id:'art1',ownerId:'owner',projectId:'proj1',versionId:'ver1',state:'ready',expiresAt:expiry,renderKey:'k'};
  const store={
    artifacts:{findOne:async(filter:any)=>(!filter._id||filter._id==='art1')&&filter.ownerId==='owner'?artifact:null},
    versions:{find:()=>({sort:()=>({toArray:async()=>[{_id:'ver1',number:1}]})}),findOne:async()=>({_id:'ver1',ownerId:'owner',settingsSnapshot:{captions:false}})},
    jobs:{find:()=>({toArray:async()=>[{_id:'job1',versionId:'ver1',state:'succeeded',kind:'initial'}]})},
    projects:{findOne:async()=>({_id:'proj1',revision:1})},
    revisionPlans:{findOne:async()=>({_id:'ver1',ownerId:'owner',plan:demoPlan,expiresAt:expiry})}
  };
  const status=await jobStatus(store,{_id:'job1',ownerId:'owner',projectId:'proj1',versionId:'ver1',kind:'caption',captions:false,state:'succeeded',artifactId:'art1'},now);
  assert.equal(status.tracksAvailable,true);
  assert.equal(status.sceneDescriptions.length,demoPlan.scenes.length);

  const router:any={pathname:'/jobs/[id]',query:{id:'job1'},asPath:'/jobs/job1',isFallback:false,push:async()=>true,prefetch:async()=>{}};
  const readyHtml=renderToStaticMarkup(<RouterContext.Provider value={router}><Job initial={status}/></RouterContext.Provider>);
  assert.match(readyHtml,/<track kind="captions" src="\/api\/v1\/media-tracks\/art1\?kind=captions" srcLang="en" label="English captions" default=""\/>/);
  assert.match(readyHtml,/<track kind="descriptions" src="\/api\/v1\/media-tracks\/art1\?kind=descriptions" srcLang="en" label="Visual scene descriptions"\/>/);
  assert.match(readyHtml,/Download captions \(\.vtt\)/);
  assert.match(readyHtml,/Download transcript \(\.txt\)/);
  assert.match(readyHtml,/Read transcript &amp; visual scene descriptions/);
  assert.match(readyHtml,/Water-cycle landscape/);

  const publishHtml=renderToStaticMarkup(<Publish job={status} artifactId="art1" versionNumber={1}/>);
  assert.match(publishHtml,/<track kind="captions"/);
  assert.match(publishHtml,/<track kind="descriptions"/);

  const activeHtml=renderToStaticMarkup(<Job initial={{state:'running',stage:'animating',statusUrl:'/api/v1/jobs/j'}}/>);
  assert.match(activeHtml,/Pause live updates/);

  const previewHtml=renderToStaticMarkup(<StoryboardPreview plan={demoPlan} sceneIndex={0}/>);
  assert.match(previewHtml,/Water-cycle landscape/);
  assert.deepEqual(sceneAccessibilityList(demoPlan).length,demoPlan.scenes.length);
});

test('accessibility contrast tokens, 44px controls and form associations are enforced',()=>{
  const router:any={pathname:'/storyboards/[id]',query:{id:'board'},asPath:'/storyboards/board',isFallback:false,push:async()=>true,prefetch:async()=>{}};
  const sbHtml=renderToStaticMarkup(<RouterContext.Provider value={router}><Storyboard id="board" initial={{id:'board',projectId:'board',revision:1,planHash:'a'.repeat(64),plan:demoPlan,settings:{voiceCatalogId:'adam',captions:true},topic:'Water cycle',state:'editable',expiresAt:new Date(Date.now()+7200_000).toISOString(),serverNow:new Date().toISOString(),operation:null,candidate:null,stale:false}} initialError={null}/></RouterContext.Provider>);
  assert.match(sbHtml,/id="whole-feedback"[^>]*aria-describedby="whole-feedback-help"/);

  const homeSource=readFileSync('dashboard/pages/index.js','utf8');
  assert.match(homeSource,/min-h-\[44px\][^>]*href="\/sign-in"/);
  assert.doesNotMatch(homeSource,/text-outline/);

  const signInHtml=renderToStaticMarkup(<RouterContext.Provider value={{...router,pathname:'/sign-in',route:'/sign-in',asPath:'/sign-in'}}><SignIn/></RouterContext.Provider>);
  assert.match(signInHtml,/aria-describedby="password-help"/);

  const daylight=readFileSync('dashboard/pages/daylight.css','utf8');
  const storyboard=readFileSync('dashboard/pages/storyboard.css','utf8');
  assert.match(daylight,/--control-border:#76837b/);
  assert.ok(contrast('#76837b','#ffffff')>=3.0);
  assert.ok(contrast('#76837b','#fbf9f3')>=3.0);
  assert.ok(contrast('#4a574f','#eae8e2')>=4.5);
  assert.doesNotMatch(storyboard,/#83b5a1/);
  assert.match(storyboard,/outline:3px solid #005142/);
  assert.ok(contrast('#005142','#ffffff')>=3.0);
});
