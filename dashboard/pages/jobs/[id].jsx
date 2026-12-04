import React,{useEffect,useRef,useState} from 'react';
import CaptionVariants from '../../components/CaptionVariants';
import Versions from '../../components/Versions';
import Link from 'next/link';
import {currentOwner,services} from '../../server/auth.mjs';
import {jobStatus} from '../../server/job-status.mjs';

export async function getServerSideProps({req,res,params}){
  res.setHeader('Cache-Control','private, no-store');
  const ownerId=await currentOwner(req);
  if(!ownerId)return {redirect:{destination:'/sign-in',permanent:false}};
  const store=await services();
  const job=await store.jobs.findOne({_id:params.id,ownerId});
  if(job&&await store.projects.findOne({_id:job.projectId,ownerId,status:{$in:['deleting','deleted']}}))return {notFound:true};
  return job?{props:{initial:await jobStatus(store,job)}}:{notFound:true};
}
const stages={queued:'Queued',planning:'Planning',narration:'Creating narration',animating:'Animating',finishing:'Checking export',uploading:'Uploading video'};
export default function Job({initial}){
  return <Progress key={initial.jobId} initial={initial}/>;
}
function Progress({initial}){
  const visibleStages = initial.isCaptionVariant
    ? {queued:'Queued',planning:'Loading video',animating:'Animating',finishing:'Checking export',uploading:'Uploading video'}
    : stages;
  const [job,setJob]=useState(initial);
  const beganActive=useRef(['queued','running'].includes(initial.state));
  const [error,setError]=useState('');
  const [playbackError,setPlaybackError]=useState(false);
  const [attempt,setAttempt]=useState(0);
  const [confirm,setConfirm]=useState(false);
  const [busy,setBusy]=useState(false);
  const [liveUpdates,setLiveUpdates]=useState(true);
  const active=['queued','running'].includes(job.state);
  const workerOffline=job.state==='queued'&&job.workerAvailable===false;
  async function refreshOnce(){
    try{
      const response=await fetch(job.statusUrl);
      if(!response.ok)throw Error();
      setJob(await response.json());setError('');
    }catch{setError('Could not refresh progress. Reconnecting…');}
  }
  useEffect(()=>{
    if(!active||!liveUpdates)return;
    let stopped=false;
    let timer;
    async function refresh(){
      try{
        const response=await fetch(job.statusUrl);
        if(!response.ok)throw Error();
        const next=await response.json();
        if(!stopped){setJob(next);setError('');}
      }catch{if(!stopped)setError('Could not refresh progress. Reconnecting…');}
      if(!stopped)timer=setTimeout(refresh,2000);
    }
    timer=setTimeout(refresh,1000);
    return ()=>{stopped=true;clearTimeout(timer)};
  },[job.statusUrl,active,liveUpdates]);
  useEffect(()=>{
    if(!job.mediaAvailable || !job.expiresAt)return;
    function expire(){
      if(Date.now()>=Date.parse(job.expiresAt))setJob(current=>({...current,mediaAvailable:false,mediaUrl:null,tracksAvailable:false,captionsTrackUrl:null,descriptionsTrackUrl:null,transcriptUrl:null,sceneDescriptions:null}));
    }
    const timer=setTimeout(expire,Math.max(0,Date.parse(job.expiresAt)-Date.now()));
    window.addEventListener('focus',expire);
    return ()=>{clearTimeout(timer);window.removeEventListener('focus',expire);};
  },[job.expiresAt,job.mediaAvailable]);
  const renderingPercent = active && job.stage === 'animating' && Number.isInteger(job.renderPercent) && job.renderPercent >= 0 && job.renderPercent <= 100 ? job.renderPercent : null;
  const expired=job.state==='succeeded' && !job.mediaAvailable;
  async function cancel(){
    setBusy(true);
    try{
      const response=await fetch(job.statusUrl,{method:'DELETE'});
      if(!response.ok)throw Error();
      setJob(await response.json());setConfirm(false);
    }catch{setError('Could not confirm cancellation. Try again.');}
    finally{setBusy(false);}
  }
  return <><h1>{active?'Creating your video':expired?'Your video has expired':job.state==='succeeded'?'Your video is ready':job.state==='cancelled'?'Creation cancelled':'Generation failed'}</h1>
    <div className={active?"job-grid":"job-review"}><section>
      <p role="status" aria-atomic="true">{job.cancelRequested&&active?'Stopping creation…':workerOffline?'Video processing is temporarily offline. Your approved request is saved.':active?visibleStages[job.stage]||'Queued':expired?'Video availability has ended.':job.state==='succeeded'?'Video ready to watch and download.':job.state==='cancelled'?'Creation cancelled. Your idea is saved.':job.safeError||'Generation failed. Your idea is saved.'}</p>
      {active && <><h2 className="form-subtitle">Progress</h2><ol className="stage-list generation-progress">{Object.entries(visibleStages).map(([key,label],index)=><li key={key} data-complete={index<Object.keys(visibleStages).indexOf(job.stage)} aria-current={job.stage===key?'step':undefined}><span className="stage-marker" aria-hidden="true">{index<Object.keys(visibleStages).indexOf(job.stage)?'✓':index+1}</span><div><strong>{label}</strong><small>{index<Object.keys(visibleStages).indexOf(job.stage)?'Completed':job.stage===key?(job.stage==='queued'?'Waiting':renderingPercent === null ? 'In progress' : renderingPercent+'% rendered'):'Waiting'}</small></div></li>)}</ol><p>{workerOffline?'Your video will start when the processing service reconnects. You can leave this page or cancel the request.':'You can leave this page. We’ll keep working.'}</p><div className="polling-controls"><button type="button" onClick={()=>setLiveUpdates(v=>!v)}>{liveUpdates?'Pause live updates':'Resume live updates'}</button>{!liveUpdates&&<button type="button" onClick={refreshOnce}>Refresh status</button>}</div></>}
      {renderingPercent !== null && <div className="render-progress"><p>Render progress · {renderingPercent}%</p><div className="render-progress-track" role="progressbar" aria-label="Render progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={renderingPercent}><span style={{transform:`scaleX(${renderingPercent/100})`}}/></div><small>Export checks and upload follow rendering.</small></div>}
      {job.state==='succeeded' && job.mediaAvailable && <span className={beganActive.current?'ready-check ready-check-enter':'ready-check'} aria-hidden="true">✓</span>}
      {job.mediaAvailable && job.mediaUrl && <div className="ready-media">
        <video key={attempt} controls playsInline preload="metadata" aria-label="Generated explainer" src={job.mediaUrl} onError={()=>setPlaybackError(true)}>
          {job.tracksAvailable && <><track kind="captions" src={job.captionsTrackUrl} srcLang="en" label="English captions" default={!job.captions}/><track kind="descriptions" src={job.descriptionsTrackUrl} srcLang="en" label="Visual scene descriptions"/></>}
        </video>
        {playbackError && <p role="alert">The preview could not load. <button onClick={()=>{setPlaybackError(false);setAttempt(attempt+1)}}>Retry preview</button></p>}
        <div className="export-panel"><h2>Quick export actions</h2><p>Available until <time dateTime={job.expiresAt}>{new Date(job.expiresAt).toISOString().slice(0,16).replace('T',' ')} UTC</time>.</p>
        <a className="action" href={job.mediaUrl+'?download=1'} download="chitrabodh.mp4">Download MP4</a>
        {job.tracksAvailable && <div className="track-downloads"><a href={job.captionsTrackUrl+'&download=1'} download="chitrabodh-captions.vtt">Download captions (.vtt)</a><a href={job.transcriptUrl} download="chitrabodh-transcript.txt">Download transcript (.txt)</a></div>}
        {!!job.sceneDescriptions?.length && <details className="scene-text-alternative"><summary>Read transcript &amp; visual scene descriptions</summary><ol>{job.sceneDescriptions.map((scene,i)=><li key={scene.id}><h3>Scene {i+1}: {scene.heading}</h3><p><strong>Narration:</strong> {scene.narration}</p><p><strong>Visual description:</strong> {scene.visualDescription}</p></li>)}</ol></details>}
        </div>
      </div>}
      {expired && <><p>The availability window has ended. Your original topic is saved.</p><Link href={'/create?fromJob='+job.jobId}>Create a new video from this idea</Link></>}
      <p role="alert">{error}</p>
      {active&&!job.cancelRequested && (confirm?<div><p>Stop creating this video? Your idea will be saved.</p><button disabled={busy} onClick={cancel}>Stop creation</button><button disabled={busy} onClick={()=>setConfirm(false)}>Keep creating</button></div>:<button onClick={()=>setConfirm(true)}>Cancel creation</button>)}
      {!active&&!job.isRevision&&job.state!=='succeeded'&&<Link href={'/create?draft='+job.projectId}>Open saved idea</Link>}
      {job.state==='succeeded'&&<p><Link className="action" href={'/publish/'+job.jobId}>Share to Instagram</Link></p>}
      <p><Link href="/dashboard">My videos</Link></p>
    </section>{active && <aside className="studio-note"><h2>{workerOffline?'Processing service offline':job.stage==='queued'?'Waiting in queue':'Current stage'}</h2><p>{visibleStages[job.stage]||'Queued'}</p><Link href="/dashboard">Back to My videos</Link></aside>}</div>{job.versions?.length>0 && <><Versions job={job}/><CaptionVariants key={job.jobId} job={job}/></>}</>;
}
