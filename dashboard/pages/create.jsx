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
  const [title,setTitle]=useState(initial?.title??seed?.title??'');
  const [audience,setAudience]=useState(initial?.audience??seed?.audience??'');
  const [notes,setNotes]=useState(initial?.notes??seed?.notes??'');
  const [topic,setTopic]=useState(initial?.topic ?? seed?.topic ?? '');
  const [voiceCatalogId,setVoice]=useState(initial?.voiceCatalogId ?? seed?.voiceCatalogId ?? voices[0].id);
  const [captions,setCaptions]=useState(initial?.captions ?? seed?.captions ?? true);
  const available=voices.some(voice=>voice.id===voiceCatalogId && voice.available);
  const [notice,setNotice]=useState('');
  const [error,setError]=useState('');
  const [saveFailed,setSaveFailed]=useState(false);
  const [busyBoard,setBusyBoard]=useState(null);
  const [pending,setPending]=useState(null);
  const busy=pending!==null;
  const request=useRef(null);
  const generation=useRef(null);
  const topicRef=useRef(null);
  const errorRef=useRef(null);
  const dirty=draft ? (title.trim()!==(draft.title??'') || audience.trim()!==(draft.audience??'') || notes.trim()!==(draft.notes??'') || topic.trim()!==draft.topic || captions!==draft.captions || voiceCatalogId!==draft.voiceCatalogId) : !!topic.trim();
  const editBadge=pending==='save'?{state:'saving',text:'Saving draft…'}:pending==='generation'?{state:'saving',text:'Saving & preparing storyboard…'}:saveFailed?{state:'error',text:'Save failed — your text is kept here'}:dirty?{state:'dirty',text:'Unsaved changes'}:draft?{state:'saved',text:'All changes saved'}:null;
  function showError(msg,focusTarget){
    setNotice('');
    setError(msg);
    queueMicrotask(()=>{(focusTarget==='topic'?topicRef.current:errorRef.current)?.focus();});
  }
  function validateInputs(){
    if(!topic.trim()){
      showError('Enter a topic before saving or preparing a storyboard.','topic');
      return false;
    }
    if([...topic].length>2000){
      showError('Shorten your idea to 2,000 characters or fewer before saving or preparing a storyboard.','topic');
      return false;
    }
    if([...title].length>120||[...audience].length>240||[...notes].length>2000){showError('Use up to 120 characters for the title, 240 for the audience and 2,000 for notes.');return false;}
    if(!available){
      showError('Select an available narrator voice before saving or planning.');
      return false;
    }
    return true;
  }
  async function generate(){
    if(busy || !validateInputs())return;
    setPending('generation');setNotice('');setError('');setSaveFailed(false);setBusyBoard(null);
    try{
      let saved=draft;
      let fork=false;
      if(saved&&(topic.trim()!==saved.topic||audience.trim()!==(saved.audience??'')||notes.trim()!==(saved.notes??'')||captions!==saved.captions||voiceCatalogId!==saved.voiceCatalogId)){
        const previous=await fetch('/api/v1/storyboards/'+saved.id);
        if(previous.ok){const board=await previous.json();fork=!!board.plan||['queued','running'].includes(board.operation?.state);}
        else if(![404,410].includes(previous.status))throw Error('Could not check saved storyboard');
      }
      if(!saved||dirty){
        const fingerprint=JSON.stringify([topic,voiceCatalogId,captions,title,audience,notes]);
        if(request.current?.fingerprint!==fingerprint)request.current={fingerprint,key:crypto.randomUUID()};
        const r=await fetch('/api/projects'+(draft&&!fork?'/'+draft.id:''),{method:draft&&!fork?'PATCH':'POST',headers:{'Content-Type':'application/json','Idempotency-Key':request.current.key},body:JSON.stringify({topic,title,audience,notes,voiceCatalogId,captions,expectedRevision:draft?.revision})});
        if(!r.ok){setSaveFailed(true);showError('Could not save this idea. Check your session or reopen the latest draft before planning.');return;}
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
      showError(messages[code]??(r.status===429?'Wait a minute before asking AI again.':'Could not prepare the storyboard. Your idea is saved; try again.'));
    }catch{showError('Could not confirm the request. Your idea is safe. Try again.');}finally{setPending(null);}
  }
  const length=[...topic].length;
  async function save(event) {
    event.preventDefault();
    if(busy || !validateInputs())return;
    setPending('save');
    setNotice('');
    setError('');
    setSaveFailed(false);
    try{
      const fingerprint=JSON.stringify([topic,voiceCatalogId,captions,title,audience,notes]);
      if(request.current?.fingerprint!==fingerprint)request.current={fingerprint,key:crypto.randomUUID()};
      const response=await fetch('/api/projects'+(draft?'/'+draft.id:''),{
        method:draft?'PATCH':'POST',
        headers:{'Content-Type':'application/json','Idempotency-Key':request.current.key},
        body:JSON.stringify({topic,title,audience,notes,voiceCatalogId,captions,expectedRevision:draft?.revision})
      });
      if(response.status===422){setSaveFailed(true);showError('This narrator is unavailable. Reload to see current choices.');return;}
      if(response.status===409){setSaveFailed(true);showError('This draft changed. Copy your edits before reloading the saved version.');return;}
      if(response.status===401){setSaveFailed(true);showError('Your session expired. Sign in in another tab, then save again.');return;}
      if(!response.ok)throw Error();
      const data=await response.json();
      setDraft(data);setTopic(data.topic);setNotice('Draft saved.');
    }catch{setSaveFailed(true);showError('Could not confirm the save. Your text is still here. Try again.');}
    finally{setPending(null);}
  }
  const alreadyViewingDraft = draft && router.query?.draft === draft.id;
  return <><div className="subpage-nav"><Link className="back-link" href="/dashboard">← Back to My projects</Link><Link href="/storyboards">Browse saved storyboards</Link></div><h1>Create a video</h1><p>Enter a topic to generate a vertical video with synchronized diagrams.</p><div className="composer-grid"><section><form onSubmit={save} className="draft-form" noValidate>
    <label htmlFor="project-title">Project title <small>(optional)</small></label>
    <input type="text" id="project-title" value={title} disabled={busy} maxLength={120} onChange={e=>setTitle(e.target.value)} placeholder="e.g. The water cycle, explained" aria-describedby="title-help"/>
    <small id="title-help">A short name to find this project later. Leave blank to use your topic.</small>
    <div className="topic-tools"><label htmlFor="topic">What would you like to explain?</label><button id="idea-trigger" type="button" aria-expanded={ideasOpen} aria-controls="idea-panel" onClick={()=>setIdeasOpen(!ideasOpen)}>Help me find an idea</button></div>
    <textarea ref={topicRef} id="topic" rows={6} value={topic} disabled={busy} onChange={e=>{setTopic(e.target.value);setNotice('');setError('');setSaveFailed(false);}} aria-describedby={error?'topic-count create-error':notice?'topic-count create-status':'topic-count'} aria-invalid={length>2000||(!!error&&!topic.trim())||undefined}/>
    <small id="topic-count">{length} / 2,000 characters{length>2000?' · Shorten your idea before saving.':!topic.trim()?' · Describe your topic above to save or prepare a storyboard.':''}</small>
    <label htmlFor="project-audience">Who is this for? <small>(optional)</small></label>
    <input type="text" id="project-audience" value={audience} disabled={busy} maxLength={240} onChange={e=>setAudience(e.target.value)} placeholder="e.g. Students aged 10–12, new to science"/>
    <label htmlFor="project-notes">Additional notes <small>(optional)</small></label>
    <textarea id="project-notes" rows={3} value={notes} disabled={busy} onChange={e=>setNotes(e.target.value)} placeholder="Key points, examples, tone, or things to avoid…" aria-describedby="notes-count" aria-invalid={[...notes].length>2000||undefined}/>
    <small id="notes-count">{[...notes].length} / 2,000 characters. Your audience and notes guide AI suggestions and scenes.</small>
    <h2 className="form-subtitle">Narration &amp; Output</h2>
    <NarratorCards voices={voices} value={voiceCatalogId} disabled={busy} onChange={v=>{setVoice(v);setNotice('');setError('');setSaveFailed(false);}}/>
    {!available && <p role="alert" className="form-alert">Select an available narrator to save this draft.</p>}
    <label><input type="checkbox" checked={captions} disabled={busy} onChange={event=>{setCaptions(event.target.checked);setNotice("");setError("");setSaveFailed(false);}}/> Include synchronized captions</label>

    {editBadge && <p><span className="edit-status" data-state={editBadge.state}>{editBadge.text}</span></p>}
    {dirty && draft && <small>Your changes will be saved before preparing the storyboard.</small>}
    {activeJobId && <p>You can edit this draft while your <Link href={"/jobs/"+activeJobId}>current video</Link> is generating. Reopen this draft after it finishes to create another video.</p>}
    {error && <p id="create-error" ref={errorRef} tabIndex={-1} role="alert" className="form-alert">{error}</p>}
    <div className="composer-actions">
    <button type="button" className="action" disabled={busy} onClick={generate}>{pending==='generation'?'Preparing…':'Preview storyboard'}</button>
    <button className="action" disabled={busy}>{pending==='save'?'Saving…':'Save draft'}</button>
    </div>
    <span id="create-status" role="status" className="form-status">{notice}</span>
    {busyBoard&&<Link className="action" href={'/storyboards/'+busyBoard}>Open current storyboard</Link>}
    {draft && !alreadyViewingDraft && <Link href={'/create?draft='+draft.id}>Open saved draft</Link>}
  </form>{draft&&<DeleteDraft draft={draft} disabled={busy||!!dirty} onBusy={value=>setPending(value?'delete':null)} onDeleted={()=>router.replace('/dashboard')}/>}</section><div className="composer-side"><div hidden={!ideasOpen}><IdeaAssistant open={ideasOpen} setOpen={setIdeasOpen} draftId={draft?.id} topic={topic} audience={audience} notes={notes} disabled={busy} onChoose={idea=>{setTopic(idea);setError('');setNotice("Idea selected. You can edit it before creating a video.");}}/></div>{!ideasOpen && <StitchComposition/>}</div></div></>;
}
