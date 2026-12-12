import React,{useEffect,useMemo,useRef,useState} from 'react';
import {ExplainerFrame} from '../../src/video/Explainer';
import {storyboardEstimate} from '../../src/storyboard-preview';
import {describeSceneVisuals} from '../../src/accessibility-media';
export default function StoryboardPreview({plan,sceneIndex=0,captions=false,still,motionKey,timeline:sharedTimeline,defer=false,seekTarget=null}){
 const scene=plan.scenes[Math.min(sceneIndex,plan.scenes.length-1)];
 const sceneName=`Scene ${sceneIndex+1}: ${scene.heading}`;
 const planIdentity=useMemo(()=>JSON.stringify(plan),[plan]);
 const timeline=useMemo(()=>sharedTimeline??storyboardEstimate(plan),[sharedTimeline,plan]);
 const segment=timeline.scenes[Math.min(sceneIndex,timeline.scenes.length-1)];
 const [position,setPosition]=useState(.4),[playing,setPlaying]=useState(false),[width,setWidth]=useState(240);
 const [visible,setVisible]=useState(!defer);
 const ref=useRef(null),duration=segment.end-segment.start;
 useEffect(()=>{setPosition(.4);setPlaying(false)},[planIdentity,sceneIndex]);
 useEffect(()=>{
  if(!seekTarget||typeof seekTarget.ratio!=='number')return;
  setPlaying(false);
  const clamped=Math.min(Math.max(0,duration-.08),Math.max(.05,duration*seekTarget.ratio));
  setPosition(clamped);
 },[seekTarget,duration]);
 useEffect(()=>{const pause=()=>{if(document.hidden)setPlaying(false)};document.addEventListener('visibilitychange',pause);return()=>document.removeEventListener('visibilitychange',pause)},[]);
 useEffect(()=>{const observer=new ResizeObserver(entries=>setWidth(entries[0].contentRect.width));observer.observe(ref.current);return()=>observer.disconnect()},[]);
 useEffect(()=>{
  if(visible)return;
  if(typeof IntersectionObserver==='undefined'){setVisible(true);return;}
  if(!ref.current)return;
  const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){setVisible(true);observer.disconnect();}},{rootMargin:'250px'});
  observer.observe(ref.current);
  return()=>observer.disconnect();
 },[visible]);
 useEffect(()=>{if(!playing)return;let id,last=performance.now();const tick=now=>{setPosition(p=>{const next=p+(now-last)/1000;return next>=duration?0:next});last=now;id=requestAnimationFrame(tick)};id=requestAnimationFrame(tick);return()=>cancelAnimationFrame(id)},[playing,duration]);
 const seekMax=Math.max(.05,duration-.08);
 const seekValue=Math.min(position,seekMax);
 const seekPct=seekMax>0?Math.min(100,Math.max(0,(seekValue/seekMax)*100)):0;
 const time=segment.start+Math.min(duration-.08,still===undefined?position:Math.max(.4,duration*still));
 return <div className="sb-preview"><div className="sb-portrait" ref={ref} role="img" aria-label={sceneName+'. Silent visual preview; scene text follows.'}>{visible?<div key={motionKey} className={motionKey===undefined?undefined:"sb-scene-reveal"}><div className="sb-canvas" aria-hidden="true" style={{transform:`scale(${width/1080})`}}><ExplainerFrame plan={plan} timeline={timeline} captions={captions} demo={false} time={time}/></div></div>:<div className="sb-placeholder"><span>{sceneName}</span></div>}</div>{still===undefined&&<><div className="sb-playbar"><button type="button" onClick={()=>setPlaying(!playing)} aria-label={(playing?'Pause':'Play')+' silent preview — '+sceneName}>{playing?'Pause':'Play'}</button><input aria-label={'Scene preview time — '+sceneName} aria-valuetext={`${Math.floor(position)} of ${Math.ceil(duration)} seconds`} type="range" min="0" max={Math.max(0,duration-.08)} step="0.05" value={seekValue} style={{'--seek-pct':`${seekPct.toFixed(1)}%`}} onChange={e=>{setPlaying(false);setPosition(Number(e.target.value))}}/><span>{Math.floor(position)}s</span></div><small>Silent preview · estimated timing</small><details className="scene-text-alternative"><summary>Read scene text — {scene.heading}</summary><p>{scene.narration}</p><p>{describeSceneVisuals(scene)}</p>{!!scene.nodes.length&&<p>Diagram labels: {scene.nodes.map(node=>node.label).filter(Boolean).join('; ')}</p>}</details></>}</div>;
}
