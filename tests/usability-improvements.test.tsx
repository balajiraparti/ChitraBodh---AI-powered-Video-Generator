import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {existsSync,readFileSync} from 'node:fs';
import {RouterContext} from 'next/dist/shared/lib/router-context.shared-runtime';
import {demoPlan} from '../src/fixtures';
import {storyboardEstimate} from '../src/storyboard-preview';
// @ts-ignore Dashboard components/pages are plain JavaScript.
import UiIcon from '../dashboard/components/UiIcon';
// @ts-ignore Dashboard components/pages are plain JavaScript.
import StitchComposition from '../dashboard/components/StitchComposition';
// @ts-ignore Dashboard components/pages are plain JavaScript.
import StitchIllustration from '../dashboard/components/StitchIllustration';
// @ts-ignore Dashboard components/pages are plain JavaScript.
import StoryboardPreview from '../dashboard/components/StoryboardPreview';
// @ts-ignore Dashboard components/pages are plain JavaScript.
import Storyboard from '../dashboard/pages/storyboards/[id]';
// @ts-ignore Dashboard components/pages are plain JavaScript.
import Scheduled from '../dashboard/pages/scheduled';
// @ts-ignore Dashboard components/pages are plain JavaScript.
import Create from '../dashboard/pages/create';
// @ts-ignore Dashboard components/pages are plain JavaScript.
import Publish from '../dashboard/pages/publish/[id]';
// @ts-ignore Dashboard server module is plain JavaScript.
import {LibraryQueryError,normalizeLibraryFilter,projectPage} from '../dashboard/server/library.mjs';

test('oversized icon font is removed and replaced with lightweight inline SVG icons',()=>{
  assert.equal(existsSync('dashboard/public/material-symbols.woff2'),false);
  for(const path of ['dashboard/pages/daylight.css','dashboard/pages/index.js','dashboard/components/InstagramConnection.jsx','dashboard/components/StitchComposition.jsx','dashboard/components/StitchIllustration.jsx']){
    assert.doesNotMatch(readFileSync(path,'utf8'),/material-symbols/);
  }
  const decorative=renderToStaticMarkup(<UiIcon name="wb_sunny" size={24}/>);
  assert.match(decorative,/<svg[^>]+aria-hidden="true"/);
  const labeled=renderToStaticMarkup(<UiIcon name="info" size={20} label="Information"/>);
  assert.match(labeled,/<svg[^>]+role="img"[^>]+aria-label="Information"/);
  assert.match(renderToStaticMarkup(<StitchComposition/>),/<svg/);
  assert.match(renderToStaticMarkup(<StitchIllustration onExpand={()=>{}}/>),/<svg/);
});

test('library search and status filters validate inputs, scope by owner and bind cursors',async()=>{
  assert.deepEqual(normalizeLibraryFilter({q:'  water (cycle)+  ',status:'ready'}),{q:'water (cycle)+',status:'ready'});
  assert.throws(()=>normalizeLibraryFilter({status:'unknown'}),LibraryQueryError);
  assert.throws(()=>normalizeLibraryFilter({q:'x'.repeat(121)}),LibraryQueryError);

  const pipelines:any[]=[];
  const now=new Date('2026-12-05T00:00:00Z');
  const store={
    projects:{
      aggregate:(pipeline:any[])=>{
        pipelines.push(pipeline);
        return {
          toArray:async()=>[
            {_id:'p1',ownerId:'u1',topic:'Binary search (C++)',revision:2,createdAt:now,jobs:[{_id:'j1',state:'succeeded',stage:'uploading',artifactId:'a1'}],media:[{_id:'a1',ownerId:'u1',state:'ready',expiresAt:new Date(+now+60000)}]},
            {_id:'p2',ownerId:'u1',topic:'Binary trees',revision:1,createdAt:new Date(+now-1000),jobs:[],media:[]}
          ]
        };
      }
    }
  };
  const page=await projectPage(store,'u1',{q:'c++ (test)?',status:'ready',limit:'1'},now,'secret-key');
  assert.equal(page.items.length,1);
  assert.deepEqual(page.filter,{q:'c++ (test)?',status:'ready'});
  assert.equal(page.page.hasMore,true);
  assert.equal(pipelines[0][0].$match.ownerId,'u1');
  assert.equal(pipelines[0][0].$match.topic.$regex,'c\\+\\+ \\(test\\)\\?');
  assert.ok(pipelines[0].some((s:any)=>s.$match?._computedState==='ready'));

  await assert.rejects(projectPage(store,'u1',{q:'different',status:'ready',cursor:page.page.nextCursor},now,'secret-key'),{message:'INVALID_CURSOR'});
  await assert.rejects(projectPage(store,'u1',{q:'c++ (test)?',status:'all',cursor:page.page.nextCursor},now,'secret-key'),{message:'INVALID_CURSOR'});
  await assert.rejects(projectPage(store,'other',{q:'c++ (test)?',status:'ready',cursor:page.page.nextCursor},now,'secret-key'),{message:'INVALID_CURSOR'});

  const dashboardSrc=readFileSync('dashboard/pages/dashboard.js','utf8');
  assert.match(dashboardSrc,/role="search"/);
  assert.match(dashboardSrc,/No matching projects/);
  assert.match(dashboardSrc,/Refresh status/);
});

test('storyboard preview caches shared timeline and matches SSR and initial client markup when deferred',()=>{
  const timeline=storyboardEstimate(demoPlan);
  const eagerHtml=renderToStaticMarkup(<StoryboardPreview plan={demoPlan} timeline={timeline} sceneIndex={2} still={0.5}/>);
  assert.match(eagerHtml,/<svg/);

  const ssrHtml=renderToStaticMarkup(<StoryboardPreview plan={demoPlan} timeline={timeline} sceneIndex={2} still={0.5} defer/>);
  assert.match(ssrHtml,/class="sb-placeholder"/);
  assert.match(ssrHtml,/role="img"/);
  assert.doesNotMatch(ssrHtml,/<svg/);

  const previous=(globalThis as any).IntersectionObserver;
  (globalThis as any).IntersectionObserver=class{};
  try{
    const clientHtml=renderToStaticMarkup(<StoryboardPreview plan={demoPlan} timeline={timeline} sceneIndex={2} still={0.5} defer/>);
    assert.equal(clientHtml,ssrHtml);
  }finally{
    if(previous===undefined)delete (globalThis as any).IntersectionObserver;
    else (globalThis as any).IntersectionObserver=previous;
  }

  const router:any={pathname:'/storyboards/[id]',query:{id:'b'},asPath:'/storyboards/b',isFallback:false,push:async()=>true,prefetch:async()=>{}};
  const sbHtml=renderToStaticMarkup(<RouterContext.Provider value={router}><Storyboard id="b" initial={{id:'b',projectId:'b',revision:3,planHash:'a'.repeat(64),plan:demoPlan,settings:{voiceCatalogId:'adam',captions:true},topic:'Water cycle',state:'editable',expiresAt:new Date(Date.now()+7200_000).toISOString(),serverNow:new Date().toISOString(),operation:null,candidate:null,stale:false}} initialError={null}/></RouterContext.Provider>);
  assert.match(sbHtml,/Saved revision 3/);
  assert.match(sbHtml,/Enter feedback above to enable Preview AI changes/);

  const activeSb=renderToStaticMarkup(<RouterContext.Provider value={router}><Storyboard id="b" initial={{id:'b',projectId:'b',revision:3,planHash:'a'.repeat(64),plan:demoPlan,settings:{voiceCatalogId:'adam',captions:true},topic:'Water cycle',state:'editable',expiresAt:new Date(Date.now()+7200_000).toISOString(),serverNow:new Date().toISOString(),operation:{id:'op',state:'running'},candidate:null,stale:false}} initialError={null}/></RouterContext.Provider>);
  assert.match(activeSb,/Refresh status/);
});

test('scheduled, create and publish pages render contextual setup status, edit indicators and manual refresh',()=>{
  const connected=renderToStaticMarkup(<Scheduled connection={{id:'c',accountId:'1',username:'chitrabodh_edu',revision:1,status:'connected',tokenExpiresAt:'2026-12-31T00:00:00Z',scopes:[]}} instagramConfigured/>);
  assert.match(connected,/Instagram connected as @chitrabodh_edu/);
  assert.match(connected,/Refresh posts/);

  const disconnected=renderToStaticMarkup(<Scheduled connection={null} instagramConfigured/>);
  assert.match(disconnected,/No Instagram account connected yet/);

  const router:any={pathname:'/create',route:'/create',query:{},asPath:'/create',isFallback:false,push:async()=>true,prefetch:async()=>{}};
  const savedCreate=renderToStaticMarkup(<RouterContext.Provider value={router}><Create initial={{id:'d',topic:'Water cycle',voiceCatalogId:'adam',captions:true,revision:1}} voices={[{id:'adam',name:'Will',available:true}]}/></RouterContext.Provider>);
  assert.match(savedCreate,/All changes saved/);

  const unsavedCreate=renderToStaticMarkup(<RouterContext.Provider value={router}><Create seed={{topic:'Unsaved idea',voiceCatalogId:'adam',captions:true,sourceJobId:'j1'}} voices={[{id:'adam',name:'Will',available:true}]}/></RouterContext.Provider>);
  assert.match(unsavedCreate,/Unsaved changes/);

  const publishHtml=renderToStaticMarkup(<Publish job={{jobId:'j1',mediaAvailable:true,mediaUrl:'/api/v1/media/a',captions:true,expiresAt:'2026-12-05T02:00:00Z'}} artifactId="a" versionNumber={1}/>);
  assert.match(publishHtml,/Refresh status/);
});

test('dashboard library keeps query sync via push and preserves empty onboarding view on errors',()=>{
  const src=readFileSync('dashboard/pages/dashboard.js','utf8');
  assert.match(src,/router\.push\('\/dashboard'\+\(qs\?'\?'\+qs:''\),undefined,\{shallow:true\}\)/);
  assert.match(src,/router\.isReady/);
  assert.match(src,/if\(items\.length\|\|hasFilter\)/);
  assert.doesNotMatch(src,/if\(items\.length\|\|hasFilter\|\|error\)/);
});

