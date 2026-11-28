import React from 'react';
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
// @ts-ignore Dashboard components are plain JavaScript, like the Next pages.
import {TimeChoice,ScheduleActions} from '../dashboard/components/PublicationSchedule.jsx';
test('schedule choices carry UTC instants and display the named timezone',()=>{
 const html=renderToStaticMarkup(<TimeChoice earliest="2026-11-28T10:10:00Z" latest="2026-11-28T10:12:00Z" value="" onChange={()=>{}} zone="Asia/Kolkata"/>);
 assert.match(html,/Asia\/Kolkata/);assert.match(html,/2026-11-28T10:10:00.000Z/);assert.equal((html.match(/<option/g)??[]).length,4);
 const empty=renderToStaticMarkup(<TimeChoice earliest="2026-11-28T10:13:00Z" latest="2026-11-28T10:12:00Z" value="" onChange={()=>{}}/>);
 assert.match(empty,/No scheduling time remains/);
});
test('schedule management offers explicit resume, but no edit or cancel for publishing outcomes',()=>{
 const publication={id:'p',state:'needs_reconnection',dueAt:'2026-11-28T10:10:00Z',timezone:'UTC'};
 assert.match(renderToStaticMarkup(<ScheduleActions publication={publication} refresh={()=>{}}/>),/Review and resume/);
 for(const state of ['processing','publishing','outcome_unknown','published','expired'])assert.equal(renderToStaticMarkup(<ScheduleActions publication={{...publication,state}} refresh={()=>{}}/>),'');
});
