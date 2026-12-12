import React,{useEffect,useRef} from 'react';
import Link from 'next/link';

export function threadProgress(top,height,viewport){
 return Math.max(0,Math.min(1,(viewport*.8-top)/Math.max(1,height-viewport*.2)));
}

const clamp=n=>Math.max(0,Math.min(1,n));
export function assemblyPhase(progress,start,end){const t=clamp((progress-start)/(end-start));return t*t*(3-2*t)}
export default function UnderstandingThread(){
 const root=useRef(null);
 useEffect(()=>{
  const element=root.current,preference=window.matchMedia('(prefers-reduced-motion: reduce)'),wide=window.matchMedia('(min-width: 900px) and (min-height: 700px)');
  const cards=[...element.querySelectorAll('.thread-stop')],paths=[...element.querySelectorAll('.assembly-path')],sparks=[...element.querySelectorAll('.assembly-spark')],tokens=[...element.querySelectorAll('.assembly-token')];
  let frame=0;
  const draw=()=>{
   frame=0;
   const enabled=wide.matches&&!preference.matches&&document.documentElement.dataset.motion!=='reduce'&&!element.querySelector('.thread-journey').contains(document.activeElement);
   element.dataset.animated=String(enabled);
   const rect=element.getBoundingClientRect(),p=enabled?clamp(-rect.top/Math.max(1,rect.height-window.innerHeight)):1;
   const stage=element.querySelector('.thread-journey'),width=stage.clientWidth,step=width/3;
   cards.forEach((card,i)=>{
    const open=enabled?assemblyPhase(p,.08+i*.045,.36+i*.045):1;
    const offset=(1-i)*(step-12)*(1-open);
    card.style.transform=`translate(${offset}px,${(i*9)*(1-open)}px) rotate(${(i-1)*4*(1-open)}deg)`;
    card.dataset.reached=String(p>=[.12,.42,.58][i]);
   });
   paths.forEach((path,i)=>{
    const spread=enabled?assemblyPhase(p,.12,.44):1;
    const x1=width/2+(i-1)*step*spread+step*.35,x2=width/2+i*step*spread-step*.35;
    const bend=28*(1-spread)+12;
    const d=`M${x1} 120 C${x1+30} ${120-bend},${x2-30} ${120+bend},${x2} 120`;
    path.setAttribute('d',d);
    const flow=enabled?assemblyPhase(p,.3+i*.16,.49+i*.16):1;
    path.style.strokeDashoffset=String(1-flow);
    const point=path.getPointAtLength(path.getTotalLength()*flow);
    sparks[i].setAttribute('cx',String(point.x));sparks[i].setAttribute('cy',String(point.y));sparks[i].style.opacity=enabled&&flow>0&&flow<1?'1':'0';
   });
   const stageRect=stage.getBoundingClientRect(),output=element.querySelector('.thread-phone').getBoundingClientRect();
   const targetX=output.left-stageRect.left+output.width/2,targetY=output.top-stageRect.top+output.height*.4;
   tokens.forEach((token,i)=>{
    const t=enabled?assemblyPhase(p,.66+i*.045,.87+i*.045):1;
    const from=step*(i+.5),to=targetX;
    token.style.transform=`translate(${from+(to-from)*t-28}px,${285+(targetY-285)*t-65*Math.sin(t*Math.PI)}px) scale(${1-t*.2})`;
    token.style.opacity=enabled?String(assemblyPhase(p,.62,.68)*(1-assemblyPhase(p,.94,1))):'0';
   });
   element.style.setProperty('--assembly-finish',String(enabled?assemblyPhase(p,.86,.98):1));
  };
  const schedule=()=>{if(!frame&&!document.hidden)frame=requestAnimationFrame(draw)};
  const resize=new ResizeObserver(schedule);resize.observe(element);resize.observe(element.querySelector('.thread-journey'));
  const settings=new MutationObserver(schedule);settings.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion']});
  window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule);document.addEventListener('visibilitychange',schedule);element.addEventListener('focusin',schedule);element.addEventListener('focusout',schedule);preference.addEventListener('change',schedule);wide.addEventListener('change',schedule);draw();
  return()=>{cancelAnimationFrame(frame);resize.disconnect();settings.disconnect();window.removeEventListener('scroll',schedule);window.removeEventListener('resize',schedule);document.removeEventListener('visibilitychange',schedule);element.removeEventListener('focusin',schedule);element.removeEventListener('focusout',schedule);preference.removeEventListener('change',schedule);wide.removeEventListener('change',schedule)};
 },[]);
 return <section className="understanding-thread" ref={root} aria-labelledby="thread-heading"><div className="assembly-pin">
  <div className="thread-heading"><p className="sb-eyebrow">THE THREAD OF UNDERSTANDING</p><h2 id="thread-heading">One idea. Everything comes together.</h2><p>Follow a thought from a simple question to an explanation you can share.</p><small>Illustrated product journey · scroll to follow the line</small></div>
  <div className="thread-journey">
   <svg className="assembly-connectors" aria-hidden="true">{[0,1].map(i=><g key={i}><path className="assembly-path" pathLength="1"/><circle className="assembly-spark" r="4"/></g>)}</svg>
   <div className="assembly-particles" aria-hidden="true">{['Topic','Scenes','Voice'].map(label=><span className="assembly-token" key={label}>{label}</span>)}</div>
   <article className="thread-stop" data-thread-stop="0.2" data-reached="true"><span className="thread-node" aria-hidden="true">01</span><div><span className="thread-label">YOUR IDEA</span><h3>Start with a question.</h3><p>“Why does it rain?”</p><small>A topic in your own words is enough.</small></div><div className="thread-topic" aria-hidden="true"><span>?</span><span>What if learning<br/>looked like this?</span></div></article>
   <article className="thread-stop" data-thread-stop="0.5" data-reached="true"><span className="thread-node" aria-hidden="true">02</span><div><span className="thread-label">YOUR STORYBOARD</span><h3>Make each scene clear.</h3><p>Review the explanation and refine it with AI before rendering.</p></div><div className="thread-scenes" aria-label="Three example scenes: warmth, clouds and rain">{['Warmth','Clouds','Rain'].map((label,i)=><div key={label}><svg viewBox="0 0 80 80" aria-hidden="true">{i===0?<><circle cx="40" cy="35" r="15" fill="#f0b51f"/><path d="M40 8v6m0 42v6M13 35h6m42 0h6M20 15l5 5m30 30 5 5"/></>:i===1?<path d="M17 52C0 34 23 20 32 30 37 6 67 18 62 36 81 35 82 57 63 57H22"/>:<><path d="M17 40C5 23 26 15 34 23 42 6 65 18 61 30 78 30 78 45 63 45H22"/><path d="m25 53-5 12m23-12-5 12m23-12-5 12"/></>}</svg><small>{label}</small></div>)}</div></article>
   <article className="thread-stop" data-thread-stop="0.85" data-reached="true"><span className="thread-node" aria-hidden="true">03</span><div><span className="thread-label">YOUR EXPLAINER</span><h3>A clearer picture, ready to share.</h3><p>Your approved scenes become a vertical video with synchronized narration and optional captions.</p></div><div className="thread-output" aria-hidden="true"><div className="thread-phone"><span>9:16</span><svg viewBox="0 0 80 80"><path d="M22 15v50l42-25Z"/></svg><small>Ideas in motion.</small></div><span className="thread-finish">✓</span></div></article>
  </div>
  <div className="assembly-cta"><p>Your idea. Ready to take shape.</p><Link className="action" href="/sign-in">Create your explainer <span aria-hidden="true">→</span></Link></div>
 </div></section>;
}
