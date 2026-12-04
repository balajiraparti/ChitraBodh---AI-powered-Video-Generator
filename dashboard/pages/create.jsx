import {useRouter} from 'next/router';
import React,{useRef,useState} from 'react';
import Link from 'next/link';
import NarratorCards from '../components/NarratorCards';
import StitchComposition from '../components/StitchComposition';
import IdeaAssistant from '../components/IdeaAssistant';
import DeleteDraft from '../components/DeleteDraft';
import {currentOwner,services} from '../server/auth.mjs';
import {createPage} from '../server/create-page.mjs';

export async function getServerSideProps({req,res,query}) {
  res.setHeader('Cache-Control','private, no-store');
  const owner=await currentOwner(req);
  if(!owner)return {redirect:{destination:'/sign-in',permanent:false}};
  return createPage(await services(),owner,query);
}
export default function Create({initial,seed,voices,activeJobId}) {
  return <Editor key={initial?.id ?? seed?.sourceJobId ?? 'new'} initial={initial} seed={seed} voices={voices} activeJobId={activeJobId}/>;
}
function Editor({initial,seed,voices,activeJobId}) {
  const router=useRouter();
  const [ideasOpen,setIdeasOpen]=useState(false);
  const [draft,setDraft]=useState(initial);
  const [topic,setTopic]=useState(initial?.topic ?? seed?.topic ?? '');
  const [voiceCatalogId,setVoice]=useState(initial?.voiceCatalogId ?? seed?.voiceCatalogId ?? voices[0].id);
  const [captions,setCaptions]=useState(initial?.captions ?? seed?.captions ?? true);
  const available=voices.some(voice=>voice.id===voiceCatalogId && voice.available);
  const [message,setMessage]=useState('');
  const [saveFailed,setSaveFailed]=useState(false);
  const [busyBoard,setBusyBoard]=useState(null);
  const [pending,setPending]=useState(null);
  const busy=pending!==null;
  const request=useRef(null);
  const generation=useRef(null);
  const dirty=draft ? (topic.trim()!==draft.topic || captions!==draft.captions || voiceCatalogId!==draft.voiceCatalogId) : !!topic.trim();
  const editBadge=pending==='save'?{state:'saving',text:'Saving draft…'}:pending==='generation'?{state:'saving',text:'Saving & preparing storyboard…'}:saveFailed?{state:'error',text:'Save failed — your text is kept here'}:dirty?{state:'dirty',text:'Unsaved changes'}:draft?{state:'saved',text:'All changes saved'}:null;
  async function generate(){
    if(busy||!available||!topic.trim()||[...topic].length>2000)return;
    setPending('generation');setMessage('');setSaveFailed(false);setBusyBoard(null);
    try{
      let saved=draft;
      let fork=false;
      if(saved&&dirty){
        const previous=await fetch('/api/v1/storyboards/'+saved.id);
        if(previous.ok){const board=await previous.json();fork=!!board.plan||['queued','running'].includes(board.operation?.state);}
        else if(![404,410].includes(previous.status))throw Error('Could not check saved storyboard');
      }
      if(!saved||dirty){
        const fingerprint=JSON.stringify([topic,voiceCatalogId,captions]);
        if(request.current?.fingerprint!==fingerprint)request.current={fingerprint,key:crypto.randomUUID()};
        const r=await fetch('/api/projects'+(draft&&!fork?'/'+draft.id:''),{method:draft&&!fork?'PATCH':'POST',headers:{'Content-Type':'application/json','Idempotency-Key':request.current.key},body:JSON.stringify({topic,voiceCatalogId,captions,expectedRevision:draft?.revision})});
        if(!r.ok){setSaveFailed(true);setMessage('Could not save this idea. Check your session or reopen the latest draft before planning.');return;}
        saved=await r.json();setDraft(saved);setTopic(saved.topic);
      }
      const existing=await fetch('/api/v1/storyboards/'+saved.id);
      if(existing.ok){const data=await existing.json();if(!data.stale&&(data.plan||['queued','running'].includes(data.operation?.state))){await router.push('/storyboards/'+saved.id);return;}}
      const body=JSON.stringify({expectedProjectRevision:saved.revision});
      if(generation.current?.body!==body||generation.current?.id!==saved.id)generation.current={body,id:saved.id,key:crypto.randomUUID()};
      const r=await fetch('/api/v1/storyboards/'+saved.id+'/start',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':generation.current.key},body});
      const data=await r.json();
      if(r.ok){generation.current=null;await router.push('/storyboards/'+saved.id);return;}
      if(r.status<500)generation.current=null;
      const code=data.error?.code;
      if(['STORYBOARD_BUSY','IDEA_ALREADY_SUBMITTED'].includes(code))setBusyBoard(data.recovery?.storyboardId??null);
      const messages={IDEA_ALREADY_SUBMITTED:'This idea has already been submitted. Open its saved storyboard, or change your prompt to create a different one.',STORYBOARD_QUEUE_FULL:'You have 15 storyboard requests waiting or running. Finish or cancel one before submitting another.',STORYBOARD_BUSY:'A storyboard request is already queued or running. Open it to check progress or cancel it. Your current draft is saved.',DRAFT_CHANGED:'This draft was updated in another tab. Copy any unsaved text, then reopen the latest saved draft.',RESOLVE_CHANGES_FIRST:'Review the pending storyboard changes before starting again.',STORYBOARD_WORKER_UNAVAILABLE:'Scene planning is temporarily offline. Your idea is saved. Please try again when the planning service is available.'};
      if(code==='RESOLVE_CHANGES_FIRST')setBusyBoard(saved.id);
      setMessage(messages[code]??(r.status===429?'Wait a minute before asking AI again.':'Could not prepare the storyboard. Your idea is saved; try again.'));
    }catch{setMessage('Could not confirm the request. Your idea is safe. Try again.');}finally{setPending(null);}
  }
  const length=[...topic].length;
  async function save(event) {
    event.preventDefault();
    if(busy||!available||!topic.trim()||length>2000)return;
    setPending('save');
    setMessage('');
    setSaveFailed(false);
    try{
      const fingerprint=JSON.stringify([topic,voiceCatalogId,captions]);
      if(request.current?.fingerprint!==fingerprint)request.current={fingerprint,key:crypto.randomUUID()};
      const response=await fetch('/api/projects'+(draft?'/'+draft.id:''),{
        method:draft?'PATCH':'POST',
        headers:{'Content-Type':'application/json','Idempotency-Key':request.current.key},
        body:JSON.stringify({topic,voiceCatalogId,captions,expectedRevision:draft?.revision})
      });
      if(response.status===422){setSaveFailed(true);setMessage('This narrator is unavailable. Reload to see current choices.');return;}
      if(response.status===409){setSaveFailed(true);setMessage('This draft changed. Copy your edits before reloading the saved version.');return;}
      if(response.status===401){setSaveFailed(true);setMessage('Your session expired. Sign in in another tab, then save again.');return;}
      if(!response.ok)throw Error();
      const data=await response.json();
      setDraft(data);setTopic(data.topic);setMessage('Draft saved.');
    }catch{setSaveFailed(true);setMessage('Could not confirm the save. Your text is still here. Try again.');}
    finally{setPending(null);}
  }
  return <><Link className="back-link" href="/dashboard">← Back to My videos</Link><h1>Create a video</h1><p>Enter a topic to generate a vertical video with synchronized diagrams.</p><div className="composer-grid"><section><form onSubmit={save} className="draft-form">
    <div className="topic-tools"><label htmlFor="topic">What would you like to explain?</label><button id="idea-trigger" type="button" aria-expanded={ideasOpen} aria-controls="idea-panel" onClick={()=>setIdeasOpen(!ideasOpen)}>Help me find an idea</button></div>
    <textarea id="topic" rows={6} value={topic} disabled={busy} onChange={e=>{setTopic(e.target.value);setMessage('');setSaveFailed(false);}} aria-describedby={message?'topic-count create-status':'topic-count'} aria-invalid={length>2000}/>
    <small id="topic-count">{length} / 2,000 characters{length>2000?' · Shorten your idea before saving.':!topic.trim()?' · Enter a topic to enable Save draft and Preview storyboard.':''}</small>
    <h2 className="form-subtitle">Narration &amp; Output</h2>
    <NarratorCards voices={voices} value={voiceCatalogId} disabled={busy} onChange={v=>{setVoice(v);setMessage('');setSaveFailed(false);}}/>
    {!available && <p>Select an available narrator to save this draft.</p>}
    <label><input type="checkbox" checked={captions} disabled={busy} onChange={event=>{setCaptions(event.target.checked);setMessage("");setSaveFailed(false);}}/> Include synchronized captions</label>

    {editBadge && <p><span className="edit-status" data-state={editBadge.state}>{editBadge.text}</span></p>}
    {dirty && draft && <small>Your changes will be saved before preparing the storyboard.</small>}
    {activeJobId && <p>You can edit this draft while your <Link href={"/jobs/"+activeJobId}>current video</Link> is generating. Reopen this draft after it finishes to create another video.</p>}
    <div className="composer-actions">
    <button type="button" className="action" disabled={busy || !available || !topic.trim() || length>2000} onClick={generate}>{pending==='generation'?'Preparing…':'Preview storyboard'}</button>
    <button className="action" disabled={busy || !available || !topic.trim() || length>2000}>{pending==='save'?'Saving…':'Save draft'}</button>
    </div>
    <span id="create-status" role="status">{message}</span>
    <p><Link href="/storyboards">Browse saved storyboards</Link></p>
    {busyBoard&&<Link className="action" href={'/storyboards/'+busyBoard}>Open current storyboard</Link>}
    {draft && <Link href={'/create?draft='+draft.id}>Open saved draft</Link>}
  </form>{draft&&<DeleteDraft draft={draft} disabled={busy||!!dirty} onBusy={value=>setPending(value?'delete':null)} onDeleted={()=>router.replace('/dashboard')}/>}</section><div className="composer-side"><div hidden={!ideasOpen}><IdeaAssistant open={ideasOpen} setOpen={setIdeasOpen} draftId={draft?.id} topic={topic} disabled={busy} onChoose={idea=>{setTopic(idea);setMessage("Idea selected. You can edit it before creating a video.");}}/></div>{!ideasOpen && <StitchComposition/>}</div></div></>;
}
