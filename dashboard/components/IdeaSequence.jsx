import React,{useEffect,useRef,useState} from 'react';

// A bounded interface illustration, not a generated video or a loading state.
export default function IdeaSequence(){
 const root=useRef(null),seen=useRef(false);
 const [reduced,setReduced]=useState(true),[playing,setPlaying]=useState(false),[run,setRun]=useState(0);
 useEffect(()=>{
  const preference=window.matchMedia('(prefers-reduced-motion: reduce)');
  const change=()=>{setReduced(preference.matches);if(preference.matches)setPlaying(false)};
  const hide=()=>{if(document.hidden)setPlaying(false)};
  change();preference.addEventListener('change',change);document.addEventListener('visibilitychange',hide);
  const observer=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(entries=>{
   if(!entries[0].isIntersecting){setPlaying(false);return;}
   if(!seen.current&&!document.hidden){seen.current=true;if(!preference.matches){setRun(n=>n+1);setPlaying(true)}}
  },{threshold:.35});
  observer?.observe(root.current);
  return()=>{observer?.disconnect();preference.removeEventListener('change',change);document.removeEventListener('visibilitychange',hide)};
 },[]);
 useEffect(()=>{if(!playing)return;const timer=setTimeout(()=>setPlaying(false),1600);return()=>clearTimeout(timer)},[playing,run]);
 return <figure ref={root} className="idea-sequence">
  <figcaption><strong>From topic to storyboard</strong><span>Illustrated example · the water cycle</span></figcaption>
  <svg key={run} viewBox="0 0 480 190" role="img" aria-label="Three storyboard scenes: sunlight warms water, vapor forms clouds, and rain returns water to the ground." data-playing={playing&&!reduced}>
   <g aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {[8,172,336].map((x,i)=><g key={x} className={'idea-frame idea-frame-'+i}><rect x={x} y="14" width="136" height="154" rx="14" fill="#fff" stroke="#bec9c4"/></g>)}
    <g className="idea-icon idea-icon-0"><circle cx="76" cy="63" r="17" fill="#f0b51f" stroke="none"/><path d="M76 35v-7m0 70v-7M48 63h-7m70 0h-7M56 43l-5-5m45 45 5 5m-45-5-5 5m45-45 5-5M32 116q11-10 22 0t22 0t22 0t22 0"/></g>
    <g className="idea-icon idea-icon-1"><path d="M205 83c-17-22 8-40 23-27 8-27 46-17 42 7 24-3 30 29 8 32h-62M222 128v-20m-5 5 5-5 5 5m23 15v-20m-5 5 5-5 5 5"/></g>
    <g className="idea-icon idea-icon-2"><path d="M368 68c-12-18 7-33 20-23 8-23 41-15 38 6 21-3 26 24 7 28h-56M381 93l-6 13m25-13-6 13m25-13-6 13M359 125q18-14 39 0t44 0"/></g>
    <g className="idea-connectors"><path d="M150 90h16m-5-5 5 5-5 5M314 90h16m-5-5 5 5-5 5"/></g>
    <circle className="idea-insight" cx="456" cy="24" r="10" fill="#126b58" stroke="none"/>
    <path className="idea-insight" d="m451 24 3 3 6-7" stroke="white"/>
   </g>
   <g aria-hidden="true" fill="currentColor" textAnchor="middle" fontSize="12" fontFamily="inherit"><text x="76" y="151">01 · Warmth</text><text x="240" y="151">02 · Clouds</text><text x="404" y="151">03 · Rain</text></g>
  </svg>
  <div className="idea-sequence-controls"><span>{reduced?'Static illustration · reduced motion':playing?'Illustration playing':'One idea. A clear sequence.'}</span><button type="button" disabled={reduced} onClick={()=>{setRun(n=>n+1);setPlaying(true)}} aria-label="Replay storyboard illustration">Replay</button>{playing&&<button type="button" onClick={()=>setPlaying(false)}>Stop</button>}</div>
 </figure>;
}
