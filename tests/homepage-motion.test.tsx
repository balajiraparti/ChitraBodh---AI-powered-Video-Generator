import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
// @ts-ignore Dashboard component is JSX.
import IdeaSequence from '../dashboard/components/IdeaSequence';

test('homepage illustration is readable before hydration without autoplay or hidden content',()=>{
 const html=renderToStaticMarkup(<IdeaSequence/>);
 assert.match(html,/Illustrated example/);
 assert.match(html,/role="img" aria-label="Three storyboard scenes:/);
 for(const label of ['Warmth','Clouds','Rain'])assert.ok(html.includes(label));
 assert.match(html,/data-playing="false"/);
 assert.doesNotMatch(html,/<audio|<video|opacity:0|display:none/);
 assert.match(html,/<button[^>]*disabled[^>]*>Replay/);
});

// @ts-ignore Dashboard component is JSX.
import UnderstandingThread,{threadProgress,assemblyPhase} from '../dashboard/components/UnderstandingThread';
test('scroll thread is bounded, reversible and has a complete static fallback',()=>{
 assert.equal(threadProgress(1000,900,800),0);
 assert.equal(threadProgress(-900,900,800),1);
 assert.ok(threadProgress(0,900,800)>threadProgress(300,900,800));
 assert.ok(Number.isFinite(threadProgress(0,0,0)));
 const html=renderToStaticMarkup(<UnderstandingThread/>);
 assert.match(html,/YOUR IDEA/);assert.match(html,/YOUR STORYBOARD/);assert.match(html,/YOUR EXPLAINER/);
 assert.match(html,/pathLength="1"/);assert.match(html,/Create your explainer/);
 assert.doesNotMatch(html,/opacity:0|display:none/);
});

test('assembly stages stagger and remain reversible without timer queues',()=>{
 assert.equal(assemblyPhase(0,.1,.4),0);assert.equal(assemblyPhase(1,.1,.4),1);
 assert.ok(assemblyPhase(.25,.08,.36)>assemblyPhase(.25,.17,.45));
 assert.ok(assemblyPhase(.7,.66,.87)>assemblyPhase(.68,.66,.87));
 assert.ok(Math.abs(assemblyPhase(.25,.1,.4)-.5)<1e-10);
});
