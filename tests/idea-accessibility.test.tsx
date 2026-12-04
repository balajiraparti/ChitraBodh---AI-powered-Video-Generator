import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
// @ts-ignore Dashboard component is JavaScript.
import IdeaAssistant from '../dashboard/components/IdeaAssistant';

test('idea focus exposes its limit and recovery when the inherited topic is too long',()=>{
 const render=(topic:string)=>renderToStaticMarkup(<IdeaAssistant topic={topic} open disabled={false} onChoose={()=>{}} setOpen={()=>{}}/>);
 const invalid=render('a'.repeat(1001));
 assert.match(invalid,/aria-describedby="idea-help idea-limit" aria-invalid="true"/);
 assert.match(invalid,/Enter a shorter focus/);
 assert.match(invalid,/Enter adds a new line/);
 assert.match(invalid,/id="idea-limit" role="status"/);
 const valid=render('🌱'.repeat(1000));
 assert.match(valid,/aria-invalid="false"/);
 assert.doesNotMatch(valid,/Enter a shorter focus/);
});
