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
