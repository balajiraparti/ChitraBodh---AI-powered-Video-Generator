import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
// @ts-ignore JavaScript dashboard component.
import LifecycleDelete from '../dashboard/components/LifecycleDelete';
// @ts-ignore JavaScript dashboard page.
import Deletions from '../dashboard/pages/deletions';
test('project and account confirmation explain scope, recent sign-in and remote post boundary',()=>{
 const project=renderToStaticMarkup(<LifecycleDelete project={{id:'p',revision:2,topic:'Water cycle'}} onDeleted={()=>{}}/>);
 assert.match(project,/aria-labelledby="delete-project-p"/);
 assert.match(project,/aria-describedby="delete-project-p-help"/);
 assert.match(project,/Keep project/);assert.match(project,/does not delete them from Instagram/);
 const account=renderToStaticMarkup(<LifecycleDelete/>);
 assert.match(account,/last five minutes/);assert.match(account,/Keep account/);assert.match(account,/Delete account permanently/);
});
test('cleanup states do not claim success early and pagination preserves a private status route',()=>{
 const html=renderToStaticMarkup(<Deletions items={[{id:'one',state:'pending',createdAt:'2026-12-05T00:00:00Z'},{id:'two',state:'retrying',createdAt:'2026-12-05T00:00:00Z'}]} after="next"/>);
 assert.match(html,/Waiting for cleanup/);assert.match(html,/Cleanup will retry/);assert.doesNotMatch(html,/Cleanup completed/);assert.match(html,/\/deletions\?after=next/);
});
