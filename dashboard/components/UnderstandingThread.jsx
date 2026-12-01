import React,{useEffect,useRef} from 'react';

export function threadProgress(top,height,viewport){
 return Math.max(0,Math.min(1,(viewport*.8-top)/Math.max(1,height-viewport*.2)));
}

export default function UnderstandingThread(){
 const root=useRef(null);
 useEffect(()=>{
  const element=root.current,preference=window.matchMedia('(prefers-reduced-motion: reduce)');
  let frame=0;
  const draw=()=>{
   frame=0;
   const reduced=preference.matches||document.documentElement.dataset.motion==='reduce';
   const rect=element.getBoundingClientRect();
   const progress=reduced?1:threadProgress(rect.top,rect.height,window.innerHeight);
   element.style.setProperty('--thread-progress',String(progress));
   element.querySelectorAll('[data-thread-stop]').forEach(node=>{
    node.dataset.reached=String(progress>=Number(node.dataset.threadStop));
   });
  };
  const schedule=()=>{if(!frame&&!document.hidden)frame=requestAnimationFrame(draw)};
  const resize=new ResizeObserver(schedule);resize.observe(element);
  const settings=new MutationObserver(schedule);settings.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion']});
  window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule);
  document.addEventListener('visibilitychange',schedule);preference.addEventListener('change',schedule);draw();
  return()=>{cancelAnimationFrame(frame);resize.disconnect();settings.disconnect();window.removeEventListener('scroll',schedule);window.removeEventListener('resize',schedule);document.removeEventListener('visibilitychange',schedule);preference.removeEventListener('change',schedule)};
 },[]);
 return <section className="understanding-thread" ref={root} aria-labelledby="thread-heading">
  <div className="thread-heading"><p className="sb-eyebrow">THE THREAD OF UNDERSTANDING</p><h2 id="thread-heading">An idea finds its shape.</h2><p>Follow a thought from a simple question to an explanation you can share.</p><small>Illustrated product journey · scroll to follow the line</small></div>
  <div className="thread-journey">
   <svg className="thread-line" viewBox="0 0 40 600" preserveAspectRatio="none" aria-hidden="true"><path className="thread-track" d="M20 0V110C20 150 34 150 34 190S6 230 6 270 20 310 20 350V600"/><path className="thread-ink" pathLength="1" d="M20 0V110C20 150 34 150 34 190S6 230 6 270 20 310 20 350V600"/></svg>
   <article className="thread-stop" data-thread-stop="0.2" data-reached="true"><span className="thread-node" aria-hidden="true">01</span><div><span className="thread-label">YOUR IDEA</span><h3>Start with a question.</h3><p>“Why does it rain?”</p><small>A topic in your own words is enough.</small></div><div className="thread-topic" aria-hidden="true"><span>?</span><span>What if learning<br/>looked like this?</span></div></article>
   <article className="thread-stop" data-thread-stop="0.5" data-reached="true"><span className="thread-node" aria-hidden="true">02</span><div><span className="thread-label">YOUR STORYBOARD</span><h3>Make each scene clear.</h3><p>Review the explanation and refine it with AI before rendering.</p></div><div className="thread-scenes" aria-label="Three example scenes: warmth, clouds and rain">{['Warmth','Clouds','Rain'].map((label,i)=><div key={label}><svg viewBox="0 0 80 80" aria-hidden="true">{i===0?<><circle cx="40" cy="35" r="15" fill="#f0b51f"/><path d="M40 8v6m0 42v6M13 35h6m42 0h6M20 15l5 5m30 30 5 5"/></>:i===1?<path d="M17 52C0 34 23 20 32 30 37 6 67 18 62 36 81 35 82 57 63 57H22"/>:<><path d="M17 40C5 23 26 15 34 23 42 6 65 18 61 30 78 30 78 45 63 45H22"/><path d="m25 53-5 12m23-12-5 12m23-12-5 12"/></>}</svg><small>{label}</small></div>)}</div></article>
   <article className="thread-stop" data-thread-stop="0.85" data-reached="true"><span className="thread-node" aria-hidden="true">03</span><div><span className="thread-label">YOUR EXPLAINER</span><h3>A clearer picture, ready to share.</h3><p>Your approved scenes become a vertical video with synchronized narration and optional captions.</p><a className="action" href="/sign-in">Create your explainer</a></div><div className="thread-output" aria-hidden="true"><div className="thread-phone"><span>9:16</span><svg viewBox="0 0 80 80"><path d="M22 15v50l42-25Z"/></svg><small>Ideas in motion.</small></div><span className="thread-finish">✓</span></div></article>
  </div>
 </section>;
}
