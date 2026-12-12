import React,{useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {currentOwner,services} from '../server/auth.mjs';
import {instagramConfig,safeConnection} from '../server/instagram.mjs';
import {preferences} from '../server/preferences.mjs';
import {ScheduleActions} from '../components/PublicationSchedule.jsx';
import {formatWorkspaceTime} from '../lib/time.mjs';

export async function getServerSideProps({req,res}){
  res.setHeader('Cache-Control','private, no-store');
  const ownerId=await currentOwner(req);
  if(!ownerId)return {redirect:{destination:'/sign-in',permanent:false}};
  const store=await services();
  const [row,prefs]=await Promise.all([
    store.instagramConnections.findOne({_id:ownerId}),
    preferences(store.preferences,ownerId)
  ]);
  let configured=true;
  try{instagramConfig();}catch{configured=false;}
  return {props:{connection:safeConnection(row),instagramConfigured:configured,timezone:prefs.timezone}};
}

export default function Scheduled({connection=null,instagramConfigured=true,timezone='UTC'}){
  const [items,setItems]=useState([]),[cursor,setCursor]=useState(null),[error,setError]=useState(''),[loaded,setLoaded]=useState(false),[busy,setBusy]=useState(false),[lastSynced,setLastSynced]=useState(null);
  const visible=useRef([]);visible.current=items;
  const errorRef=useRef(null);
  function showError(msg){setError(msg);queueMicrotask(()=>errorRef.current?.focus());}
  async function poll(){
    const updates=await Promise.all(visible.current.map(async item=>{const res=await fetch('/api/v1/publications/'+item.id);if(!res.ok)throw Error();return res.json();}));
    setItems(old=>old.map(item=>updates.find(v=>v.id===item.id)??item));
    setLastSynced(new Date().toISOString());
  }
  async function refresh(){
    const res=await fetch('/api/v1/publications?filter=scheduled&limit=20');if(!res.ok)throw Error();const data=await res.json();setItems(data.items);setCursor(data.page.nextCursor);setLoaded(true);setError('');setLastSynced(new Date().toISOString());
  }
  useEffect(()=>{let stopped=false;const timer=setInterval(()=>{if(!stopped)poll().catch(()=>setError('Could not refresh scheduled posts.'));},10000);refresh().catch(()=>setError('Could not load scheduled posts.'));return()=>{stopped=true;clearInterval(timer)};},[]);
  async function more(){setBusy(true);try{const res=await fetch('/api/v1/publications?filter=scheduled&limit=20&cursor='+encodeURIComponent(cursor));if(!res.ok)throw Error();const data=await res.json();setItems(old=>[...old,...data.items.filter(v=>!old.some(o=>o.id===v.id))]);setCursor(data.page.nextCursor);}catch{showError('Could not load more posts. Refresh and try again.');}finally{setBusy(false);}}
  const setupStatus=connection?.status==='connected'
    ? `Instagram connected as @${connection.username}. Ready videos can be scheduled up to 15 minutes before expiry.`
    : connection?.status==='needs_reconnection'
      ? `Instagram connection for @${connection.username} needs reconnection in Settings before publishing.`
      : !instagramConfigured
        ? 'Instagram setup is not yet configured on this server. Check Settings for connection status.'
        : 'No Instagram account connected yet. Connect a Business or Creator account in Settings before scheduling.';
  return <><p className="schedule-notice">Videos remain available for two hours after generation. Scheduling does not extend their lifetime.</p><h1>Scheduled posts</h1><p>One account. The exact video you selected. Times stay fixed when your preferences change.</p>
    <div className="polling-controls"><Link href="/dashboard">Choose a video to schedule →</Link><button type="button" onClick={()=>refresh().catch(()=>showError('Could not refresh scheduled posts.'))}>Refresh posts</button>{lastSynced&&<span className="sync-status">Checked {formatWorkspaceTime(lastSynced,timezone)}</span>}</div>
    <p className="sb-notice" role="status">{setupStatus} <Link href="/settings">Open Settings</Link></p>
    {error&&<div ref={errorRef} tabIndex={-1} role="alert" className="form-alert"><span>{error}</span> <button type="button" onClick={()=>refresh().catch(()=>{})}>Retry</button></div>}
    {!loaded&&!error&&<div className="ui-skeleton-block" role="status" aria-busy="true" aria-label="Loading scheduled posts"><span className="ui-skeleton-line ui-skeleton-short"/><span className="ui-skeleton-line"/></div>}
    {loaded&&!items.length&&!error&&<section className="publication-result"><h2>Your next idea has a place here.</h2><p>Open a ready video, choose Share to Instagram, then Schedule.</p></section>}
    <div className="scheduled-list">{items.map(item=><article className="publication-result schedule-card" key={item.id}><h2>{item.title}</h2><p>Instagram Reel{item.username?` · @${item.username}`:''}</p><p>{item.state.replaceAll('_',' ')} · {new Date(item.dueAt).toLocaleString('en-IN',{timeZone:item.timezone})} ({item.timezone})</p><p>Video available until {new Date(item.expiresAt).toLocaleString('en-IN',{timeZone:item.timezone})}</p>{item.safeError&&<p>{item.safeError}</p>}<p>{item.jobId&&<Link href={'/publish/'+item.jobId}>Review selected video →</Link>}</p><ScheduleActions publication={item} refresh={refresh}/>{item.permalink&&<a href={item.permalink} target="_blank" rel="noopener noreferrer">View published Reel ↗</a>}</article>)}</div>
    {cursor&&<button type="button" disabled={busy} onClick={more}>{busy?'Loading…':'Load more posts'}</button>}</>;
}
