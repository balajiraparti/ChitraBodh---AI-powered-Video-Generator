import React,{useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {privatePage} from '../server/auth.mjs';
import {ScheduleActions} from '../components/PublicationSchedule.jsx';
export const getServerSideProps=privatePage;
export default function Scheduled(){
  const [items,setItems]=useState([]),[cursor,setCursor]=useState(null),[error,setError]=useState(''),[loaded,setLoaded]=useState(false),[busy,setBusy]=useState(false);
  const visible=useRef([]);visible.current=items;
  async function poll(){
    const updates=await Promise.all(visible.current.map(async item=>{const res=await fetch('/api/v1/publications/'+item.id);if(!res.ok)throw Error();return res.json();}));
    setItems(old=>old.map(item=>updates.find(v=>v.id===item.id)??item));
  }
  async function refresh(){
    const res=await fetch('/api/v1/publications?filter=scheduled&limit=20');if(!res.ok)throw Error();const data=await res.json();setItems(data.items);setCursor(data.page.nextCursor);setLoaded(true);
  }
  useEffect(()=>{let stopped=false;const timer=setInterval(()=>{if(!stopped)poll().catch(()=>setError('Could not refresh scheduled posts.'));},10000);refresh().catch(()=>setError('Could not load scheduled posts.'));return()=>{stopped=true;clearInterval(timer)};},[]);
  async function more(){setBusy(true);try{const res=await fetch('/api/v1/publications?filter=scheduled&limit=20&cursor='+encodeURIComponent(cursor));if(!res.ok)throw Error();const data=await res.json();setItems(old=>[...old,...data.items.filter(v=>!old.some(o=>o.id===v.id))]);setCursor(data.page.nextCursor);}catch{setError('Could not load more posts. Refresh and try again.');}finally{setBusy(false);}}
  return <><p className="schedule-notice">Videos remain available for two hours after generation. Scheduling does not extend their lifetime.</p><h1>Scheduled posts</h1><p>One account. The exact video you selected. Times stay fixed when your preferences change.</p><Link href="/dashboard">Choose a video to schedule →</Link>
    <p>Before scheduling, <Link href="/settings">connect or check your Instagram account in Settings</Link>. Then choose a ready video; its scheduled time must fall before expiry.</p>
    {error&&<p role="alert">{error} <button onClick={()=>refresh().then(()=>setError('')).catch(()=>{})}>Refresh</button></p>}
    {!loaded&&!error&&<p role="status">Loading scheduled posts…</p>}
    {loaded&&!items.length&&<section className="publication-result"><h2>Your next idea has a place here.</h2><p>Open a ready video, choose Share to Instagram, then Schedule.</p></section>}
    <div className="scheduled-list">{items.map(item=><article className="publication-result schedule-card" key={item.id}><h2>{item.title}</h2><p>Instagram Reel · @{item.username}</p><p>{item.state.replaceAll('_',' ')} · {new Date(item.dueAt).toLocaleString('en-IN',{timeZone:item.timezone})} ({item.timezone})</p><p>Video available until {new Date(item.expiresAt).toLocaleString('en-IN',{timeZone:item.timezone})}</p>{item.safeError&&<p>{item.safeError}</p>}<p>{item.jobId&&<Link href={'/publish/'+item.jobId}>Review selected video →</Link>}</p><ScheduleActions publication={item} refresh={refresh}/>{item.permalink&&<a href={item.permalink} target="_blank" rel="noopener noreferrer">View published Reel ↗</a>}</article>)}</div>
    {cursor&&<button disabled={busy} onClick={more}>{busy?'Loading…':'Load more posts'}</button>}</>;
}
