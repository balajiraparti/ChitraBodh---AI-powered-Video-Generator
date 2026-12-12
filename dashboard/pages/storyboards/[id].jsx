import React,{useEffect,useMemo,useRef,useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/router';
import {currentOwner,services} from '../../server/auth.mjs';
import {narratorChoices} from '../../server/narrators.mjs';
import {preferences} from '../../server/preferences.mjs';
import {readStoryboard} from '../../server/storyboards.mjs';
import StoryboardPreview from '../../components/StoryboardPreview';
import {storyboardEstimate} from '../../../src/storyboard-preview';
import {formatWorkspaceTime} from '../../lib/time.mjs';
export async function getServerSideProps({req,res,params}){
 res.setHeader('Cache-Control','private, no-store');
 const owner=await currentOwner(req);if(!owner)return {redirect:{destination:'/sign-in',permanent:false}};
 const store=await services();
 const [result,prefs]=await Promise.all([readStoryboard(store,owner,params.id),preferences(store.preferences,owner)]);
 return {props:{id:params.id,initial:JSON.parse(JSON.stringify(result.data||null)),initialError:result.error||null,timezone:prefs.timezone,voices:narratorChoices()}};
}
const messages={STORYBOARD_WORKER_UNAVAILABLE:'Scene planning is temporarily offline. Your idea is saved. Please try again when the planning service is available.',RATE_LIMITED:'Too many requests. Wait a minute and try again.',STORYBOARD_BUSY:'This storyboard already has a request waiting or running. Wait for it to finish or cancel it.',STORYBOARD_QUEUE_FULL:'You have 15 storyboard requests waiting or running. Finish or cancel one first.',STORYBOARD_CHANGED:'This storyboard changed in another tab. Your text is still here; review the latest saved scenes.',DRAFT_CHANGED:'Your saved idea changed. Reopen the idea and prepare a new storyboard.',RESOLVE_CHANGES_FIRST:'Apply or discard the proposed changes first.',ACTIVE_JOB_EXISTS:'Another video is generating. You can continue reviewing scenes while you wait.',VOICE_UNAVAILABLE:'This narrator is unavailable. Return to the idea and choose another voice.',SIGN_IN_REQUIRED:'Sign in again in another tab, then retry.',STORYBOARD_EXPIRED:'This storyboard expired. Your idea is still saved.',CANDIDATE_CHANGED:'These proposed changes are no longer available. Review the latest storyboard.'};
const KEYFRAME_RATIOS=[0.05,0.5,0.95];
export default function Storyboard({id,initial,initialError,timezone='UTC',voices=narratorChoices()}){
 const router=useRouter(),[board,setBoard]=useState(initial),[error,setError]=useState(initialError),[message,setMessage]=useState(''),[selected,setSelected]=useState(null),[pending,setPending]=useState(false),[editFailed,setEditFailed]=useState(false),[feedback,setFeedback]=useState(''),[scope,setScope]=useState('scene'),[narration,setNarration]=useState(''),[confirm,setConfirm]=useState(false),[clock,setClock]=useState(0),[lastSynced,setLastSynced]=useState(null),[activeKeyframe,setActiveKeyframe]=useState(null),[previewSeek,setPreviewSeek]=useState(null),[pendingNav,setPendingNav]=useState(null);
 const command=useRef(null),offset=useRef(initial?Date.parse(initial.serverNow)-Date.now():0),mounted=useRef(true);
 const discardDialog=useRef(null),alertRef=useRef(null),wholeFeedbackRef=useRef(null),sceneFeedbackRef=useRef(null),narrationRef=useRef(null);
 const focusAlert=()=>queueMicrotask(()=>alertRef.current?.focus());
 const refresh=async()=>{try{const r=await fetch('/api/v1/storyboards/'+id);const data=await r.json();if(!mounted.current)return;if(r.ok){offset.current=Date.parse(data.serverNow)-Date.now();setBoard(data);setError(null);setLastSynced(new Date().toISOString());}else if([401,404,410].includes(r.status))setError(data.error?.code||'STORYBOARD_NOT_FOUND');else{setEditFailed(true);setMessage('Connection interrupted. Your saved storyboard is safe. Retrying…');}}catch{if(mounted.current){setEditFailed(true);setMessage('Connection interrupted. Reconnecting…');}}};
 useEffect(()=>{mounted.current=true;refresh();const poll=setInterval(refresh,2500),tick=setInterval(()=>setClock(Date.now()),1000);return()=>{mounted.current=false;clearInterval(poll);clearInterval(tick)}},[id]);
 const plan=board?.plan,candidate=board?.candidate;
 const estimate=useMemo(()=>plan?storyboardEstimate(plan):null,[plan]);
 const candidateEstimate=useMemo(()=>candidate?storyboardEstimate(candidate):null,[candidate]);
 const expired=plan&&Date.now()+offset.current>=Date.parse(board.expiresAt);
 const active=board&&['queued','running'].includes(board.operation?.state);
 const scene=plan?.scenes[selected??0],dirty=selected!==null&&narration!==scene?.narration;
 useEffect(()=>{const warn=e=>{if(dirty||feedback.trim()){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn)},[dirty,feedback]);
 const blocked=pending||active||!!candidate||board?.stale||expired;
 const applyNavigation=(nav)=>{
  setFeedback('');setMessage('');setEditFailed(false);setActiveKeyframe(null);setPreviewSeek(null);
  if(nav.type==='overview'){setSelected(null);setNarration('');}
  else{setSelected(nav.index);setNarration(board.plan.scenes[nav.index].narration);}
 };
 const openScene=i=>{
  if(dirty&&selected!==i){setPendingNav({type:'scene',index:i});discardDialog.current?.showModal();return;}
  applyNavigation({type:'scene',index:i});
 };
 const openOverview=()=>{
  if(dirty){setPendingNav({type:'overview'});discardDialog.current?.showModal();return;}
  applyNavigation({type:'overview'});
 };
 const act=async(action,args)=>{
  if(pending)return;setPending(true);setMessage('');setEditFailed(false);
  const body=JSON.stringify(args),signature=action+body;if(command.current?.signature!==signature)command.current={signature,key:crypto.randomUUID()};
  try{const r=await fetch('/api/v1/storyboards/'+id+'/'+action,{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':command.current.key},body});const data=await r.json();
   if(!r.ok){setEditFailed(true);setMessage(messages[data.error?.code]||'Could not confirm this request. Your text is still here. Try again.');focusAlert();if(r.status<500)command.current=null;await refresh();return;}
   command.current=null;if(action==='generate'){await router.push('/jobs/'+data.jobId);return;}
   if(action==='apply'||action==='discard'){setSelected(null);setFeedback('');setNarration('');setActiveKeyframe(null);setPreviewSeek(null);}
   setConfirm(false);await refresh();if(action==='apply')setMessage('Changes applied to your saved storyboard.');if(action==='discard')setMessage('Proposed changes discarded. Your saved scenes are unchanged.');
  }catch{setEditFailed(true);setMessage('Could not confirm this request. Retry to check the same request safely.');focusAlert();}finally{setPending(false)}
 };
 const submitWholeFeedback=()=>{
  if(blocked)return;
  if(!feedback.trim()){setEditFailed(true);setMessage('Enter feedback describing what you would like to change.');wholeFeedbackRef.current?.focus();return;}
  if([...feedback].length>1000){setEditFailed(true);setMessage('Shorten feedback to 1,000 characters or fewer before submitting.');wholeFeedbackRef.current?.focus();return;}
  act('edit',{expectedRevision:board.revision,scope:'storyboard',feedback:feedback.trim()});
 };
 const submitNarration=()=>{
  if(blocked)return;
  if(!dirty){setEditFailed(true);setMessage('Edit the narration above before requesting narration changes.');narrationRef.current?.focus();return;}
  if(narration.length<20){setEditFailed(true);setMessage('Enter at least 20 characters of narration before previewing changes.');narrationRef.current?.focus();return;}
  if(narration.length>1300){setEditFailed(true);setMessage('Shorten narration to 1,300 characters or fewer before previewing changes.');narrationRef.current?.focus();return;}
  act('edit',{expectedRevision:board.revision,scope:'scene',sceneId:scene.id,narration});
 };
 const submitSceneFeedback=()=>{
  if(blocked)return;
  if(dirty){setEditFailed(true);setMessage('Preview or discard your narration edit before requesting visual changes.');narrationRef.current?.focus();return;}
  if(!feedback.trim()){setEditFailed(true);setMessage('Describe the visual change you would like AI to prepare.');sceneFeedbackRef.current?.focus();return;}
  if([...feedback].length>1000){setEditFailed(true);setMessage('Shorten feedback to 1,000 characters or fewer before submitting.');sceneFeedbackRef.current?.focus();return;}
  act('edit',{expectedRevision:board.revision,scope,...(scope==='scene'?{sceneId:scene.id}:{}),feedback:feedback.trim()});
 };
 const startGenerate=()=>{
  if(blocked||!!board.activeJobId)return;
  if(dirty){setEditFailed(true);setMessage('Preview or discard your unsaved narration edit before generating your video.');narrationRef.current?.focus();return;}
  if(feedback.trim()){setEditFailed(true);setMessage('Preview or clear your draft feedback before generating your video.');(selected===null?wholeFeedbackRef.current:sceneFeedbackRef.current)?.focus();return;}
  setConfirm(true);
 };
 if(error||expired)return <section className="sb-workspace sb-recovery"><p className="sb-eyebrow">STORYBOARD STUDIO</p><h1>{error==='SIGN_IN_REQUIRED'?'Please sign in again':expired||error==='STORYBOARD_EXPIRED'?'Your storyboard preview expired':'Storyboard unavailable'}</h1><p>{expired||error==='STORYBOARD_EXPIRED'?'Your saved idea is safe. Prepare a fresh storyboard to continue.':'This storyboard may have expired or is not available to this account.'}</p><Link className="action" href={error==='SIGN_IN_REQUIRED'?'/sign-in':'/create?draft='+id}>Return to saved idea</Link></section>;
 if(!board)return <section className="sb-workspace" aria-busy="true" aria-label="Loading storyboard"><div className="sb-skeleton"/><div className="ui-skeleton-block" role="status"><span className="ui-skeleton-line ui-skeleton-short"/><span className="ui-skeleton-line"/></div></section>;
 const estimated=estimate?Math.round(estimate.duration):0;
 const feedbackLength=[...feedback].length;
 const narratorName=voices.find(v=>v.id===board.settings?.voiceCatalogId)?.name||'Your selected narrator';
 const editBadge=pending?{state:'saving',text:'Submitting changes…'}:active?{state:'saving',text:'AI is preparing changes…'}:editFailed?{state:'error',text:'Action failed — your text is kept'}:dirty?{state:'dirty',text:'Unsaved narration edit'}:candidate?{state:'dirty',text:'Proposed changes ready'}:{state:'saved',text:`Saved revision ${board.revision}`};
 const noticeText=message|| (board.stale?'Your idea changed. Return to the saved idea to prepare a fresh storyboard.':active?(board.operation.state==='queued'?'Your storyboard is queued. Earlier requests will be processed first. You can leave and return.':(board.plan?'AI is preparing proposed changes. Your saved scenes remain visible below.':'AI is preparing your scenes. You can leave and return to this page.')):board.operation?.error||'Preview scenes silently, refine the visuals, then generate your video.');
 return <section className="sb-workspace"><div className="subpage-nav"><Link href="/storyboards">Saved storyboards</Link><Link className="back-link" href={'/create?draft='+id}>← Back to idea</Link></div><div className="sb-heading"><div><p className="sb-eyebrow">IDEA → <strong>REVIEW STORYBOARD</strong> → GENERATE → WATCH</p><h1>{candidate?'Review AI changes':selected!==null?'Refine this scene':'Your story, before the video'}</h1><p>{plan?.title||board.topic}</p></div><div><span className="sb-pill">{plan?`${estimated}s estimated · ${plan.scenes.length} scenes`:'Preparing scenes'}</span>{plan&&<span className="edit-status" data-state={editBadge.state}>{editBadge.text}</span>}{lastSynced&&<small className="sync-status">Synced {formatWorkspaceTime(lastSynced,timezone)}</small>}</div></div>
 {editFailed && message ? <p ref={alertRef} tabIndex={-1} role="alert" className="form-alert">{message}</p> : <p role="status" className="sb-notice">{noticeText}</p>}
 {active&&<div className={plan?"sb-edit-pending":"sb-panel"}><h2>{plan?'Preparing your changes':'Turning your idea into scenes'}</h2><p>No voiceover or video is generated at this step.</p>{!plan&&<div className="sb-skeleton" aria-hidden="true"/>}<div className="sb-actions"><button type="button" onClick={refresh}>Refresh status</button><button type="button" className="btn-danger" disabled={pending} onClick={()=>act('cancel',{operationId:board.operation.id})}>Cancel request</button></div></div>}
 {!plan&&!active&&<div className="sb-panel"><h2>{board.state==='cancelled'?'Planning cancelled':'We could not prepare the storyboard'}</h2><p>Your topic and preferences are saved.</p><Link className="action" href={'/create?draft='+id}>Return to idea and retry</Link></div>}
 {candidate&&<><div key={board.candidateId} className="sb-panel sb-candidate-reveal"><h2>Compare the saved and proposed scenes</h2><p>Nothing changes until you choose Apply changes.</p>{plan.scenes.map((s,i)=><div className="sb-comparison" key={s.id}><div><h3>Saved · Scene {i+1}: {s.heading}</h3><StoryboardPreview plan={plan} timeline={estimate} sceneIndex={i} captions={false} defer={i>=1}/><p>{s.narration}</p></div>{candidate.scenes[i]&&<div><h3>Proposed · Scene {i+1}: {candidate.scenes[i].heading}</h3><StoryboardPreview plan={candidate} timeline={candidateEstimate} sceneIndex={i} captions={false} defer={i>=1}/><p>{candidate.scenes[i].narration}</p></div>}{!candidate.scenes[i]&&<p>This scene is removed in the proposal.</p>}</div>)}{candidate.scenes.slice(plan.scenes.length).map((s,i)=><div key={s.id}><h3>New scene: {s.heading}</h3><StoryboardPreview plan={candidate} timeline={candidateEstimate} sceneIndex={plan.scenes.length+i} defer/><p>{s.narration}</p></div>)}<div className="sb-actions"><button type="button" className="action" disabled={pending||board.stale} onClick={()=>act('apply',{expectedRevision:board.revision,operationId:board.candidateId})}>Apply changes</button><button type="button" className="btn-danger" disabled={pending} onClick={()=>act('discard',{expectedRevision:board.revision,operationId:board.candidateId})}>Discard changes</button></div></div></>}
 {plan&&!candidate&&<><div className="sb-layout"><aside className="sb-panel sb-scenes"><h2>Your scenes</h2>{plan.scenes.map((s,i)=><button type="button" key={s.id} aria-pressed={selected===i} onClick={()=>openScene(i)}><span>{String(i+1).padStart(2,'0')}</span><span><strong>{s.heading}</strong><small>{Math.round(estimate.scenes[i].end-estimate.scenes[i].start)}s estimated</small></span><span>→</span></button>)}<button type="button" onClick={openOverview}>Storyboard overview</button></aside>
 {selected===null?<div className="sb-panel"><h2>See how the story unfolds</h2><div className="sb-overview">{plan.scenes.map((s,i)=><article key={s.id}><StoryboardPreview plan={plan} timeline={estimate} sceneIndex={i} captions={false} still={.5} defer={i>=2}/><h3>{i+1}. {s.heading}</h3><p>{s.narration}</p><button type="button" onClick={()=>openScene(i)}>Edit scene</button></article>)}</div><label htmlFor="whole-feedback">What would you like to change?</label><textarea ref={wholeFeedbackRef} id="whole-feedback" rows={3} value={feedback} onChange={e=>{setFeedback(e.target.value);setEditFailed(false);setMessage('');}} disabled={blocked} aria-describedby="whole-feedback-help" aria-invalid={feedbackLength>1000||(editFailed&&!feedback.trim())} placeholder="Make the explanation simpler for a school student…"/><small id="whole-feedback-help">{feedbackLength} / 1,000 characters{feedbackLength>1000?' · Shorten feedback to 1,000 characters or fewer.':!feedback.trim()?' · Enter feedback above to request AI changes.':''}</small><button type="button" className="action" disabled={blocked} onClick={submitWholeFeedback}>Preview AI changes</button></div>:<div className="sb-panel"><h2>Scene {selected+1} · {scene.heading}</h2><div className="sb-editor"><div><StoryboardPreview plan={plan} timeline={estimate} sceneIndex={selected} captions={false} motionKey={scene.id+':'+board.revision} seekTarget={previewSeek}/><div className="sb-keyframes">{['Start','Main action','End'].map((label,i)=><button key={label} type="button" className="sb-keyframe-btn" aria-pressed={activeKeyframe===i} aria-label={`Jump scene preview to ${label}`} onClick={()=>{setActiveKeyframe(i);setPreviewSeek({ratio:KEYFRAME_RATIOS[i],nonce:Date.now()+i});}}><StoryboardPreview plan={plan} timeline={estimate} sceneIndex={selected} captions={false} still={KEYFRAME_RATIOS[i]}/><small>{label}</small></button>)}</div></div><div><label htmlFor="scene-narration">Narration</label><textarea ref={narrationRef} id="scene-narration" rows={8} value={narration} disabled={blocked} aria-describedby="scene-narration-help" aria-invalid={(dirty&&(narration.length<20||narration.length>1300))||(editFailed&&!dirty)} onChange={e=>{setNarration(e.target.value);setEditFailed(false);setMessage('');}}/><small id="scene-narration-help">{narration.length} / 1,300 characters · minimum 20{dirty&&narration.length<20?' · Add more narration (minimum 20 characters).':narration.length>1300?' · Shorten narration to 1,300 characters or fewer.':!dirty?' · Edit narration to request updated scenes.':''}</small><p>Changing narration also updates its animation cues for your review.</p><button type="button" disabled={blocked} onClick={submitNarration}>Preview narration changes</button><hr/><label htmlFor="scene-feedback">Ask AI to refine the visuals</label><textarea ref={sceneFeedbackRef} id="scene-feedback" rows={4} value={feedback} disabled={blocked} aria-describedby="scene-feedback-help" aria-invalid={feedbackLength>1000||(editFailed&&!dirty&&!feedback.trim())} onChange={e=>{setFeedback(e.target.value);setEditFailed(false);setMessage('');}} placeholder="Show water rising from the lake toward the cloud…"/><small id="scene-feedback-help">{feedbackLength} / 1,000 characters{feedbackLength>1000?' · Shorten feedback to 1,000 characters or fewer.':dirty?' · Preview or discard your narration edit first.':!feedback.trim()?' · Describe a visual change above to request AI changes.':''}</small><fieldset><legend>Apply feedback to</legend><label><input type="radio" name="scope" checked={scope==='scene'} onChange={()=>setScope('scene')}/> This scene</label><label><input type="radio" name="scope" checked={scope==='storyboard'} onChange={()=>setScope('storyboard')}/> Whole storyboard</label></fieldset>{dirty&&<p>Preview or discard your narration edit before asking for visual changes.</p>}<button type="button" className="action" disabled={blocked} onClick={submitSceneFeedback}>Preview AI changes</button></div></div></div>}</div>
 <footer className="sb-panel sb-footer"><div><strong>Ready to bring it to life?</strong><p>Preview timing is estimated. Final timing follows your AI voiceover.</p><small>Saved revision {board.revision} · Storyboard saved until <time dateTime={board.expiresAt}>{formatWorkspaceTime(board.expiresAt,timezone)}</time></small>{board.activeJobId&&<p>Wait for your <Link href={'/jobs/'+board.activeJobId}>current video</Link> to finish.</p>}{dirty&&<p>Review your unsaved narration changes first.</p>}{feedback.trim()&&<p>Preview or clear your feedback before generating.</p>}</div><button type="button" className="action" disabled={blocked||!!board.activeJobId} onClick={startGenerate}>Generate video</button></footer></>}
 {confirm&&<div className="sb-panel" role="region" aria-label="Confirm video generation"><h2>Generate this approved storyboard?</h2><p>This creates a voiceover and renders the saved scenes. Narrator: {narratorName}. Captions {board.settings.captions?'on':'off'}. Any draft feedback not submitted will not be included.</p><div className="sb-actions"><button type="button" className="action" disabled={blocked||dirty||!!feedback.trim()||!!board.activeJobId} onClick={()=>act('generate',{expectedRevision:board.revision,planHash:board.planHash,confirmed:true})}>Confirm and generate</button><button type="button" disabled={pending} onClick={()=>setConfirm(false)}>Keep reviewing</button></div></div>}
 <dialog ref={discardDialog} className="sb-dialog" aria-labelledby="discard-edit-title" aria-describedby="discard-edit-desc">
  <h2 id="discard-edit-title">Discard unsaved narration edit?</h2>
  <p id="discard-edit-desc">You have unpreviewed changes to this scene’s narration. Continuing will discard those edits.</p>
  <div className="sb-actions"><button type="button" autoFocus onClick={()=>{discardDialog.current?.close();setPendingNav(null);}}>Keep editing</button><button type="button" className="btn-danger-solid" onClick={()=>{const target=pendingNav;discardDialog.current?.close();setPendingNav(null);if(target)applyNavigation(target);}}>Discard edits</button></div>
 </dialog>
 </section>;
}
