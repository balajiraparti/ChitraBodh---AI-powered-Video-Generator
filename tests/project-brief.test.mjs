import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {saveDraft,readDraft} from '../dashboard/server/drafts.mjs';
import {validBrief,planningBrief} from '../dashboard/server/project-brief.mjs';
import {matchesDraft,topicFingerprint} from '../dashboard/server/storyboards.mjs';
import {projectPage,normalizeLibraryFilter} from '../dashboard/server/library.mjs';

test('project brief round trips, preserves omitted fields, rejects stale edits and key reuse',async()=>{
 const rows=[];
 const find=(f)=>rows.find(r=>Object.entries(f).every(([k,v])=>r[k]===v));
 const store={findOne:async(f)=>find(f),insertOne:async(r)=>rows.push(r),findOneAndUpdate:async(f,u)=>{const r=find(f);if(!r)return null;Object.assign(r,u.$set);r.revision+=u.$inc.revision;return r;}};
 const key=randomUUID(),body={topic:'Water cycle',title:' Our water ',audience:'Children aged 8–10',notes:'Explain evaporation using a puddle.'};
 const created=await saveDraft(store,'alice',undefined,body,key);
 assert.equal(created.status,201);assert.equal(created.data.title,'Our water');
 assert.equal((await saveDraft(store,'alice',undefined,body,key)).status,200);
 assert.equal((await saveDraft(store,'alice',undefined,{...body,audience:'Scientists'},key)).status,409);
 const id=created.data.id;
 assert.equal(await readDraft(store,'bob',id),null);
 assert.equal((await saveDraft(store,'alice',id,{topic:body.topic,expectedRevision:1,title:'Rain'})).status,200);
 assert.equal((await readDraft(store,'alice',id)).notes,body.notes);
 assert.equal((await saveDraft(store,'alice',id,{...body,expectedRevision:1})).status,409);
 assert.equal((await saveDraft(store,'alice',id,{...body,expectedRevision:2,notes:''})).data.notes,'');
 for(const bad of [{title:4},{audience:'a'.repeat(241)},{notes:'🌱'.repeat(2001)}])assert.equal((await saveDraft(store,'alice',undefined,{...body,...bad},randomUUID())).status,400);
 assert.ok(validBrief({title:'🌱'.repeat(120),audience:'a'.repeat(240),notes:'a'.repeat(2000)}));
});

test('planning identity includes audience and notes but not the display title',()=>{
 const project={topic:'Water cycle',title:'Rain',audience:'Children',notes:'Use a puddle',voiceCatalogId:'adam',captions:true};
 const head={...project,settings:{voiceCatalogId:'adam',captions:true}};
 assert.ok(matchesDraft(head,{...project,title:'Our planet'}));
 assert.equal(matchesDraft(head,{...project,audience:'Scientists'}),false);
 assert.equal(matchesDraft(head,{...project,notes:'Use oceans'}),false);
 assert.notEqual(topicFingerprint(project.topic,project),topicFingerprint(project.topic,{...project,audience:'Scientists'}));
 assert.equal(topicFingerprint(project.topic,project),topicFingerprint(project.topic,{...project,title:'Our planet'}));
 assert.match(planningBrief(project),/Children/);assert.match(planningBrief(project),/Use a puddle/);
});

test('publication filters join owner-scoped records before pagination and serialize dates',async()=>{
 for(const status of ['scheduled','published']){
  assert.equal(normalizeLibraryFilter({status}).status,status);
  let pipeline=[];const now=new Date();
  const store={projects:{aggregate:(p)=>{pipeline=p;return {toArray:async()=>[{_id:'p',title:'Our water',topic:'Water cycle',createdAt:now,jobs:[],media:[],publications:[{_id:'post',state:status,dueAt:now}]}]};}}};
  const result=await projectPage(store,'alice',{status,q:'Our water'},now,'test-secret');
  assert.equal(result.items[0].title,'Our water');
  assert.equal(result.items[0].publications[0].dueAt,now.toISOString());
  assert.equal(pipeline[0].$match.ownerId,'alice');
  const join=pipeline.find(s=>s.$lookup?.from==='publishJobs').$lookup;
  assert.equal(join.pipeline[0].$match.ownerId,'alice');
  assert.ok(pipeline.findIndex(s=>s.$match?.['publications.state']===status)<pipeline.findIndex(s=>s.$limit));
 }
});
