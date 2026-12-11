import {useEffect,useRef,useState} from 'react';
import UiIcon from './UiIcon';

export default function LandingVideo(){
 const root=useRef(null),video=useRef(null),mode=useRef('idle'),pending=useRef(0),delay=useRef(null),stopTimer=useRef(null);
 const [enhanced,setEnhanced]=useState(false),[canHover,setCanHover]=useState(false),[state,setState]=useState('idle'),[playing,setPlaying]=useState(false),[progress,setProgress]=useState(0),[error,setError]=useState('');
 const clearTimers=()=>{clearTimeout(delay.current);clearTimeout(stopTimer.current)};
 const changeMode=value=>{mode.current=value;setState(value)};
 const stopPreview=()=>{
  clearTimers();pending.current++;
  if(mode.current!=='preview')return;
  if(root.current?.querySelector('[data-stop-preview]')===document.activeElement)root.current.querySelector('[data-watch]')?.focus();
  changeMode('idle');video.current?.pause();
 };
 const hoverAllowed=()=>window.matchMedia('(hover: hover) and (pointer: fine)').matches
  &&!window.matchMedia('(prefers-reduced-motion: reduce)').matches
  &&document.documentElement.dataset.motion!=='reduce'&&navigator.maxTouchPoints===0&&!navigator.connection?.saveData&&!document.hidden;
 useEffect(()=>{
  setEnhanced(true);
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)'),pointer=window.matchMedia('(hover: hover) and (pointer: fine)');
  const update=()=>{const allowed=hoverAllowed();setCanHover(allowed);if(!allowed)stopPreview()};
  const suspend=()=>{stopPreview();video.current?.pause()};
  const visibility=()=>{if(document.hidden)suspend()};
  const observer=new IntersectionObserver(entries=>{if(!entries[0].isIntersecting)suspend()},{threshold:0});
  observer.observe(root.current);
  const settings=new MutationObserver(update);settings.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion']});
  motion.addEventListener('change',update);pointer.addEventListener('change',update);navigator.connection?.addEventListener?.('change',update);
  document.addEventListener('visibilitychange',visibility);update();
  return()=>{clearTimers();pending.current++;observer.disconnect();settings.disconnect();motion.removeEventListener('change',update);pointer.removeEventListener('change',update);navigator.connection?.removeEventListener?.('change',update);document.removeEventListener('visibilitychange',visibility)};
 },[]);
 const preview=event=>{
  if(event.pointerType==='touch'||mode.current==='watch'||!hoverAllowed())return;
  clearTimers();const request=++pending.current;
  delay.current=setTimeout(async()=>{
   if(request!==pending.current||!hoverAllowed())return;
   const media=video.current;changeMode('preview');media.muted=true;
   if(media.readyState>0)media.currentTime=0;
   try{
    await media.play();
    if(request!==pending.current){if(mode.current!=='watch')media.pause();return}
    stopTimer.current=setTimeout(stopPreview,4000);
   }catch{if(request===pending.current)changeMode('idle')}
  },240);
 };
 const watch=async()=>{
  clearTimers();pending.current++;
  const media=video.current;
  if(mode.current==='watch'&&!media.paused){media.pause();return}
  if(mode.current!=='watch'&&media.readyState>0)media.currentTime=0;
  changeMode('watch');media.muted=false;setError('');
  try{await media.play()}catch{setError('Playback could not start. Try the player controls or open the video below.')}
 };
 const updateProgress=()=>{const media=video.current;setProgress(Number.isFinite(media.duration)?media.currentTime/media.duration:0)};
 return <figure className="scene-study" ref={root} data-mode={state} aria-labelledby="sample-title">
  <div className="scene-study-heading"><span>Made with Chitrabodh</span><span>01 / Scene study</span></div>
  <div className="scene-study-stage">
   <div className="scene-study-note" aria-hidden="true"><span>The question</span><p>Why does<br/>it rain?</p><svg viewBox="0 0 100 64" fill="none"><path d="M2 2v24c0 20 20 20 40 20h48m-8-8 8 8-8 8"/></svg><small>The explanation<br/>takes shape</small></div>
   <div className="scene-study-stack">
    <div className="scene-study-sheet" aria-hidden="true"/>
    <div className="scene-study-frame" onPointerEnter={preview} onPointerLeave={stopPreview}>
     <video ref={video} controls={!enhanced||state==='watch'} playsInline preload="none" width="1080" height="1920"
      poster="/media/water-cycle-poster.jpg" aria-label="Water cycle — a Chitrabodh sample explainer" aria-describedby="sample-description"
      tabIndex={!enhanced||state==='watch'?0:-1}
      onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onTimeUpdate={updateProgress}
      onEnded={()=>{stopPreview();setPlaying(false)}} onError={()=>{stopPreview();setError('The video could not load. Try opening it directly below.')}}>
      <source src="/media/water-cycle.mp4" type="video/mp4"/>
      Your browser does not support embedded video. <a href="/media/water-cycle.mp4">Watch the water-cycle explainer</a>.
     </video>
     {state==='preview'&&<span className="scene-study-preview-label"><UiIcon name="volume_off" size={16}/>Silent preview</span>}
     <div className="scene-study-progress" aria-hidden="true"><span style={{transform:`scaleX(${progress})`}}/></div>
    </div>
   </div>
  </div>
  <figcaption>
   <div className="scene-study-title"><h2 id="sample-title">The water cycle</h2><span>1:10 <span aria-hidden="true">·</span> 9:16</span></div>
   <p id="sample-description">A real explainer, with narration and on-screen captions.</p>
   {enhanced&&<div className="scene-study-actions"><button type="button" data-watch="" onClick={watch}><UiIcon name="play_circle" size={18}/>{state==='watch'?(playing?'Pause video':'Resume video'):'Watch with sound'}</button>{state==='preview'?<button type="button" data-stop-preview="" className="scene-study-stop" onClick={stopPreview}>Stop preview</button>:<span className="scene-study-hint">{canHover&&state==='idle'?'Hover for a silent preview':'Play, pause and explore'}</span>}</div>}
   {error&&<p className="scene-study-error" role="status">{error}</p>}
   <a className="scene-study-link" href="/media/water-cycle.mp4">Open video <span aria-hidden="true">↗</span></a>
  </figcaption>
 </figure>;
}
