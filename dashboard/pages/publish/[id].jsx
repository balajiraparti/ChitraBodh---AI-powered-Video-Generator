import {TimeChoice,ScheduleActions} from '../../components/PublicationSchedule.jsx';
import WorkspaceVideoPlayer from '../../components/WorkspaceVideoPlayer';
import React,{useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {currentOwner,services} from '../../server/auth.mjs';
import {jobStatus} from '../../server/job-status.mjs';
import {preferences} from '../../server/preferences.mjs';
import {formatWorkspaceTime} from '../../lib/time.mjs';
export async function getServerSideProps({req,res,params}){
  res.setHeader('Cache-Control','private, no-store');
  const ownerId=await currentOwner(req);if(!ownerId)return {redirect:{destination:'/sign-in',permanent:false}};
  const store=await services(),job=await store.jobs.findOne({_id:params.id,ownerId,state:'succeeded'});
  if(!job?.artifactId||await store.projects.findOne({_id:job.projectId,ownerId,status:{$in:['deleting','deleted']}}))return {notFound:true};
  const [version,prefs]=await Promise.all([store.versions.findOne({_id:job.versionId,ownerId}),preferences(store.preferences,ownerId)]);
  return {props:{job:await jobStatus(store,job),artifactId:job.artifactId,versionNumber:version?.number??1,timezone:prefs.timezone}};
}
const states={scheduled:'Scheduled for Instagram',cancelled:'Post cancelled',expired:'Video expired',missed:'Publishing window missed',needs_reconnection:'Reconnect and review this post',queued:'Waiting to publish',preparing:'Preparing your Reel',processing:'Instagram is processing your video',publishing:'Publishing to Instagram',published:'Published on Instagram',outcome_unknown:'Checking the publishing result',needs_attention:'Publishing needs attention',failed:'This request did not publish',failed_confirmed:'Instagram confirmed publishing failed'};
const reasons={RECONNECT_REQUIRED:'Connect or reconnect Instagram in Settings to continue.',MEDIA_EXPIRED:'This video has expired. Create a new video from your saved idea.',TOO_CLOSE_TO_EXPIRY:'Posting requires at least five minutes before this video expires.',PUBLISHING_NOT_CONFIGURED:'Publishing needs a configured HTTPS address. Contact your administrator.'};
export default function Publish({job,artifactId,versionNumber,timezone='UTC'}){
  const [info,setInfo]=useState(null),[error,setError]=useState(''),[caption,setCaption]=useState(''),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[uncertain,setUncertain]=useState(false);
  const [mode,setMode]=useState('now'),[dueAt,setDueAt]=useState(''),[zone]=useState(timezone);
  const command=useRef(null),submitting=useRef(false);
  const captionRef=useRef(null),timeSelectRef=useRef(null),consentRef=useRef(null),errorRef=useRef(null);
  const [history,setHistory]=useState([]),[cursor,setCursor]=useState(undefined);
  useEffect(()=>{setConfirmed(false)},[info?.connection?.id,info?.connection?.revision]);
  function showError(msg,targetRef=errorRef){
    setError(msg);
    queueMicrotask(()=>targetRef.current?.focus());
  }
  async function refresh(){const res=await fetch('/api/v1/publication-eligibility?artifactId='+encodeURIComponent(artifactId));if(!res.ok)throw Error();const value=await res.json();setInfo(value);return value;}
  useEffect(()=>{let stopped=false,timer;async function poll(){try{const res=await fetch('/api/v1/publication-eligibility?artifactId='+encodeURIComponent(artifactId));if(!res.ok)throw Error();const data=await res.json();if(!stopped)setInfo(data);}catch{if(!stopped)setError('Could not refresh publishing status. Try again.');}if(!stopped)timer=setTimeout(poll,5000);}poll();return()=>{stopped=true;clearTimeout(timer)};},[artifactId]);
  const publication=info?.publication;
  const blocked=publication&&!['failed','failed_confirmed','cancelled','expired','missed'].includes(publication.state);
  const count=[...caption].length;
  function validatePublish(){
    if(!info){showError('Checking Instagram account and video eligibility. Please try again in a moment.');return false;}
    if(!info.eligible){showError(reasons[info.reason]??'This video is not eligible for publishing right now.');return false;}
    if(count>2200){showError('Shorten your post caption to 2,200 characters or fewer before publishing.',captionRef);return false;}
    if(mode==='schedule'&&(!info.canSchedule||!dueAt)){
      showError(info.canSchedule?'Choose a publish time before scheduling your post.':'No scheduling window remains before this video expires. Choose Post now instead.',info.canSchedule?timeSelectRef:errorRef);
      return false;
    }
    if(!confirmed){showError('Confirm that this version and caption should be posted to Instagram.',consentRef);return false;}
    return true;
  }
  async function publish(){
    if(submitting.current)return;
    if(!uncertain && !validatePublish())return;
    submitting.current=true;setBusy(true);setError('');
    command.current??={key:crypto.randomUUID(),body:{artifactId,connectionId:info.connection.id,description:caption,mode,...(mode==='schedule'?{dueAt,timezone:zone}:{}),confirmed:true}};
    try{
      const response=await fetch('/api/v1/publications',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':command.current.key},body:JSON.stringify(command.current.body)});
      const result=await response.json();
      if(response.ok||result.error?.code==='PUBLICATION_EXISTS'){setInfo(v=>({...v,publication:response.ok?result:result.publication}));setUncertain(false);command.current=null;setConfirmed(false);return;}
      if(response.status>=500){setUncertain(true);showError('We could not confirm receipt. Retry this same request to check safely.');return;}
      showError(reasons[result.error?.code]??(response.status===429?'Too many requests. Wait a minute and try again.':'The request could not be accepted. Refresh the account and video details.'));command.current=null;setUncertain(false);setConfirmed(false);await refresh();
    }catch{setUncertain(true);showError('We could not confirm receipt. Retry this same request to check safely.');}
    finally{submitting.current=false;setBusy(false);}
  }
  async function check(){setBusy(true);try{const res=await fetch('/api/v1/publications/'+publication.id+'/check',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});if(!res.ok)throw Error();await refresh();setError('');}catch{showError('Could not request a status check. Please try again.');}finally{setBusy(false);}}
  async function more(){setBusy(true);try{const res=await fetch('/api/v1/publications?artifactId='+encodeURIComponent(artifactId)+'&limit=20'+(cursor?'&cursor='+encodeURIComponent(cursor):''));if(!res.ok)throw Error();const page=await res.json();setHistory(old=>[...old,...page.items.filter(item=>!old.some(o=>o.id===item.id))]);setCursor(page.page.nextCursor);}catch{showError('Could not load publishing history. Try again.');}finally{setBusy(false);}}
  return <><div className="subpage-nav"><Link className="back-link" href={'/jobs/'+job.jobId}>← Back to video</Link><Link href="/scheduled">Manage scheduled posts →</Link></div><h1>Share to Instagram</h1><p>One clear idea. Ready for your audience.</p>
    <div className="publish-grid"><section className="publish-preview"><h2>Your Reel</h2>{job.mediaAvailable&&info?.reason!=='MEDIA_EXPIRED'?<WorkspaceVideoPlayer src={job.mediaUrl} label="Video to publish" tracksAvailable={job.tracksAvailable} captionsTrackUrl={job.captionsTrackUrl} descriptionsTrackUrl={job.descriptionsTrackUrl} defaultCaptions={!job.captions}/>:<p>The local video is no longer available.</p>}<p>Version {versionNumber} · Captions {job.captions?'on':'off'} · Vertical Reel</p>{job.expiresAt&&<p>Available until <time dateTime={job.expiresAt}>{formatWorkspaceTime(job.expiresAt,timezone)}</time></p>}</section>
    <section className="publish-details"><h2>Destination</h2>{info?.connection?<p className="publish-account">@{info.connection.username} <small>Instagram · {info.connection.status==='connected'?'Connected':'Reconnect required'}</small></p>:<p>Connect your Instagram professional account to share this video.</p>}<div className="polling-controls"><Link href="/settings" target="_blank" rel="noopener noreferrer">Manage Instagram connection ↗</Link><button type="button" disabled={busy} onClick={()=>refresh().then(()=>setError('')).catch(()=>showError('Could not refresh publishing status. Try again.'))}>Refresh status</button></div><p>Settings opens in a new tab, keeping your post caption here.</p>
      {!info&&<div className="ui-skeleton-block" role="status" aria-busy="true" aria-label="Checking Instagram account and video"><span className="ui-skeleton-line ui-skeleton-short"/><span className="ui-skeleton-line"/></div>}
      {publication&&<div className="publication-result" role="status"><h2>{states[publication.state]??publication.state}</h2><p>Destination: @{publication.username}</p>{publication.safeError&&<p>{publication.safeError}</p>}{publication.warning&&<p>Instagram published the Reel but reported a content issue. Review it on Instagram.</p>}{publication.permalink?<a href={publication.permalink} target="_blank" rel="noopener noreferrer">View Reel on Instagram ↗</a>:publication.state==='published'?<p>Meta confirmed publication. The post link is not available; check your Instagram profile.</p>:null}{['outcome_unknown','needs_attention'].includes(publication.state)&&<button type="button" disabled={busy} onClick={check}>Check status again</button>}<ScheduleActions publication={publication} refresh={refresh}/><p>You can leave this page and return to check the result.</p></div>}
      {!blocked&&<><label htmlFor="post-description">Post caption</label><textarea ref={captionRef} id="post-description" rows={6} value={caption} disabled={busy||uncertain} onChange={e=>{setCaption(e.target.value);setConfirmed(false);setError('');}} aria-describedby="post-count" aria-invalid={count>2200} placeholder="Add a little context for your audience…"/><p id="post-count" role={count>2200?'alert':undefined}>{count.toLocaleString()} / 2,200 characters{count>2200?' — Shorten your caption to publish.':''}</p><p>This text accompanies your Reel. It does not change the captions in the video.</p>
      {info?.reason&&<p role="status">{reasons[info.reason]??'This video is not eligible for publishing.'}</p>}
      <fieldset disabled={busy||uncertain}><legend>When to publish</legend><label><input type="radio" name="publish-mode" checked={mode==='now'} onChange={()=>{setMode('now');setConfirmed(false);setError('');}}/>Post now</label><label><input type="radio" name="publish-mode" checked={mode==='schedule'} onChange={()=>{setMode('schedule');setConfirmed(false);setError('');}}/>Schedule within this video's availability</label>{mode==='schedule'&&<TimeChoice selectRef={timeSelectRef} earliest={info?.earliestScheduleAt} latest={info?.latestScheduleAt} value={dueAt} onChange={value=>{setDueAt(value);setConfirmed(false);setError('');}} zone={zone}/>}</fieldset>
      <label className="publish-consent"><input ref={consentRef} type="checkbox" checked={confirmed} disabled={busy||uncertain} onChange={e=>{setConfirmed(e.target.checked);setError('');}}/>I confirm this version and caption will be posted to @{info?.connection?.username??'my connected account'}.</label>
      {error && <p ref={errorRef} tabIndex={-1} role="alert" className="form-alert">{error}</p>}
      <button type="button" className="action" disabled={busy} onClick={publish}>{busy?'Submitting…':uncertain?'Retry same request safely':mode==='schedule'?'Schedule Instagram post':'Post to Instagram'}</button><p>The Instagram copy remains after your local video expires.</p></>}
      {blocked && error && <p ref={errorRef} tabIndex={-1} role="alert" className="form-alert">{error}</p>}
      {publication&&<section><h2>Publishing history</h2><ul>{history.map(item=><li key={item.id}>@{item.username} · {states[item.state]??item.state}{item.permalink&&<> · <a href={item.permalink} target="_blank" rel="noopener noreferrer">View Reel</a></>}</li>)}</ul>{cursor!==null&&<button type="button" disabled={busy} onClick={more}>{history.length?'Load more attempts':'Show attempts'}</button>}</section>}
    </section></div></>;
}
