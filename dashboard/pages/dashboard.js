import LifecycleDelete from '../components/LifecycleDelete';
import Link from 'next/link';
import {useRouter} from 'next/router';
import {useEffect,useState} from 'react';
import {currentOwner,services} from '../server/auth.mjs';
import {LIBRARY_STATUS_FILTERS,LibraryQueryError,projectPage} from '../server/library.mjs';

export async function getServerSideProps({req,res,query}){
  res.setHeader('Cache-Control','private, no-store');
  const owner=await currentOwner(req);
  if(!owner)return {redirect:{destination:'/sign-in',permanent:false}};
  const safeQuery={
    ...(typeof query.q==='string'&&[...query.q.trim()].length<=120?{q:query.q.trim()}:{}),
    ...(typeof query.status==='string'&&LIBRARY_STATUS_FILTERS.includes(query.status)?{status:query.status}:{})
  };
  let initial;
  try{initial=await projectPage(await services(),owner,safeQuery);}
  catch(error){if(error instanceof LibraryQueryError)initial=await projectPage(await services(),owner,{});else throw error;}
  return {props:{initial}};
}
const stages={planning:'Planning',narration:'Creating narration',animating:'Animating',finishing:'Checking export',uploading:'Uploading video'};
const labels={draft:'Draft',queued:'Queued',ready:'Ready',expired:'Expired',failed:'Generation failed',cancelled:'Cancelled'};
const filterOptions=[['all','All statuses'],['active','In progress'],['ready','Ready'],['draft','Drafts'],['expired','Expired'],['failed','Failed'],['cancelled','Cancelled']];

export default function Library({initial}){
  return <LibraryView key={initial.serverNow} initial={initial}/>;
}
function LibraryView({initial}){
  const router=useRouter();
  const [items,setItems]=useState(initial.items);
  const [page,setPage]=useState(initial.page);
  const [now,setNow]=useState(Date.parse(initial.serverNow));
  const [q,setQ]=useState(initial.filter?.q??'');
  const [statusFilter,setStatusFilter]=useState(initial.filter?.status??'all');
  const [applied,setApplied]=useState(initial.filter??{q:'',status:'all'});
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState('');
  const [deletion,setDeletion]=useState(null);
  async function checkDeletion(){try{const r=await fetch(deletion.statusUrl);if(!r.ok)throw Error();setDeletion(await r.json());}catch{setError('Could not check cleanup. The request remains saved; try again.');}}
  const deletionNotice=deletion&&<p role="status">{deletion.state==='completed'?'Project cleanup completed.':'Deletion requested. Access is removed; background cleanup is pending.'} {deletion.state!=='completed'&&<button onClick={checkDeletion}>Check cleanup status</button>}</p>;
  const [refreshError,setRefreshError]=useState(false);
  useEffect(()=>{
    const deadlines=items.filter(item=>item.state==="ready").map(item=>Date.parse(item.expiresAt)).filter(time=>time>now);
    const tick=()=>setNow(Date.now());
    const timer=deadlines.length?setTimeout(tick,Math.max(0,Math.min(...deadlines)-Date.now())):null;
    window.addEventListener("focus",tick);
    return ()=>{clearTimeout(timer);window.removeEventListener("focus",tick);};
  },[items,now]);
  const activeIds=items.filter(item=>['queued','running'].includes(item.state)).map(item=>item.jobId).join(',');
  async function refreshActive(cancelled={value:false}){
    if(!activeIds)return;
    try{
      const updates=await Promise.all(activeIds.split(',').map(async id=>{
        const response=await fetch('/api/v1/jobs/'+id);
        if(!response.ok)throw Error();
        return response.json();
      }));
      if(cancelled.value)return;
      setRefreshError(false);
      setItems(list=>list.map(item=>{
        const job=updates.find(update=>update.jobId===item.jobId);
        if(!job)return item;
        const state=job.state==='succeeded'?(job.mediaAvailable?'ready':'expired'):job.state;
        return {...item,state,stage:job.stage,cancelRequested:job.cancelRequested,expiresAt:job.expiresAt ?? null};
      }));
    }catch{if(!cancelled.value)setRefreshError(true);}
  }
  useEffect(()=>{
    if(!activeIds)return;
    const cancelled={value:false};let timer;
    async function refresh(){
      if(document.hidden){timer=setTimeout(refresh,4000);return;}
      await refreshActive(cancelled);
      if(!cancelled.value)timer=setTimeout(refresh,4000);
    }
    timer=setTimeout(refresh,2000);
    return ()=>{cancelled.value=true;clearTimeout(timer);};
  },[activeIds]);

  function queryParams(nextQ,nextStatus,cursor){
    const params=new URLSearchParams();
    if(nextQ)params.set('q',nextQ);
    if(nextStatus&&nextStatus!=='all')params.set('status',nextStatus);
    if(cursor)params.set('cursor',cursor);
    return params.toString();
  }
  async function applyFilters(nextQ,nextStatus,updateUrl=true){
    const trimmed=nextQ.trim();
    if([...trimmed].length>120){setError('Search using 120 characters or fewer.');return;}
    setLoading(true);setError('');
    try{
      const qs=queryParams(trimmed,nextStatus);
      const response=await fetch('/api/projects'+(qs?'?'+qs:''));
      if(!response.ok)throw Error();
      const next=await response.json();
      setItems(next.items);setPage(next.page);setNow(Date.parse(next.serverNow));
      setApplied({q:trimmed,status:nextStatus});
      if(updateUrl)await router.push('/dashboard'+(qs?'?'+qs:''),undefined,{shallow:true});
    }catch{setError('Could not load projects for that filter. Your saved projects are unchanged.');}
    finally{setLoading(false);}
  }
  useEffect(()=>{
    if(!router.isReady)return;
    const urlQ=typeof router.query.q==='string'?router.query.q.trim():'';
    const urlStatus=typeof router.query.status==='string'&&filterOptions.some(([v])=>v===router.query.status)?router.query.status:'all';
    if(urlQ===applied.q&&urlStatus===applied.status)return;
    setQ(urlQ);setStatusFilter(urlStatus);
    void applyFilters(urlQ,urlStatus,false);
  },[router.isReady,router.query.q,router.query.status]);
  async function loadMore(){
    if(loading||!page.nextCursor)return;
    setLoading(true);setError('');
    try{
      const qs=queryParams(applied.q,applied.status,page.nextCursor);
      const response=await fetch('/api/projects?'+qs);
      if(response.status===400){setError('This list has changed. Refresh the page to start again.');return;}
      if(!response.ok)throw Error();
      const next=await response.json();
      setItems(current=>[...current,...next.items.filter(row=>!current.some(item=>item.id===row.id))]);
      setPage(next.page);
    }catch{setError('Could not load more videos. Try again.');}
    finally{setLoading(false);}
  }
  const hasFilter=!!applied.q||applied.status!=='all';
  const filtersBar=<form role="search" className="library-filters" onSubmit={e=>{e.preventDefault();applyFilters(q,statusFilter);}}>
    <div><label htmlFor="library-search">Search ideas</label><input id="library-search" type="search" maxLength={120} value={q} onChange={e=>setQ(e.target.value)} placeholder="Search by topic or keyword…"/></div>
    <div><label htmlFor="library-status">Status</label><select id="library-status" value={statusFilter} onChange={e=>{const next=e.target.value;setStatusFilter(next);applyFilters(q,next);}}>{filterOptions.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></div>
    <button type="submit" disabled={loading}>Search</button>
    {(hasFilter||q||statusFilter!=='all')&&<button type="button" disabled={loading} onClick={()=>{setQ('');setStatusFilter('all');applyFilters('','all');}}>Clear filters</button>}
  </form>;

  if(items.length||hasFilter)return <>{deletionNotice}
    <div className="library-heading"><h1 id="library-title" tabIndex={-1}>My videos</h1><Link href="/storyboards">Saved storyboards</Link><Link href="/deletions">Deletion status</Link><Link className="action" href="/create?new=1">Create a video</Link></div>
    {filtersBar}
    {(activeIds||refreshError)&&<div className="polling-controls"><button type="button" onClick={()=>refreshActive()}>Refresh status</button>{refreshError&&<span role="status">Could not refresh progress automatically.</span>}</div>}
    {error&&<p role="alert">{error}</p>}
    {items.length?<>
      <p>Videos are available for two hours after they are ready. Download before they expire.</p>
      <ul className="project-list compact-library">{items.map(item=>{
        const state=item.state==='ready' && Date.parse(item.expiresAt)<=now?'expired':item.state;
        const status=state==='running'?(item.cancelRequested?'Stopping creation':stages[item.stage]||'Creating video'):labels[state]||state;
        const firstLine=item.topic.trim().split(/\r?\n/).find(line=>line.trim()) || 'Untitled idea';
        const title=Array.from(firstLine.replace(/\s+/g,' ').trim());
        const href=item.jobId?'/jobs/'+item.jobId:'/create?draft='+item.id;
        const timestamp=item.expiresAt || item.createdAt;
        return <li key={item.id} data-state={state}>
          <small className="state-chip">{status}</small>
          <h2><Link href={href}>{title.slice(0,72).join('')}{title.length>72?'…':''}</Link></h2>
          <p>{timestamp?<>{item.expiresAt?(state==='expired'?'Expired':'Available until'):'Created'} <time dateTime={timestamp}>{timestamp.slice(0,16).replace('T',' ')} UTC</time></>:'Saved draft'}</p>
          <LifecycleDelete project={item} onDeleted={receipt=>{setDeletion(receipt);setItems(rows=>rows.filter(row=>row.id!==item.id));document.getElementById('library-title')?.focus();}}/>
        </li>;
      })}</ul>
      {page.hasMore&&<button className="action" onClick={loadMore} disabled={loading}>{loading?'Loading…':'Load more'}</button>}
    </>:!error&&<section className="publication-result"><h2>No matching projects</h2><p>No saved drafts or videos match your current search or status filter.</p><button type="button" onClick={()=>{setQ('');setStatusFilter('all');applyFilters('','all');}}>Clear filters</button></section>}
  </>;
  return <>{deletionNotice}{error&&<p role="alert">{error}</p>}<h1 id="library-title" tabIndex={-1}>My videos</h1><Link href="/storyboards">Saved storyboards</Link><Link href="/deletions">Deletion status</Link><div className="library-grid"><section className="empty">
    <img src="/empty-project.svg" width="48" height="48" alt=""/>
    <h2>Your first explanation starts with an idea.</h2><p>Start with a topic. Your finished videos will appear here.</p>
    <Link className="action" href="/create?new=1">Create your first explainer</Link></section><aside className="studio-note"><h2>Canvas preview</h2><div className="empty-frames" aria-hidden="true"><i/><i/></div><h2>Video availability</h2><p>Your videos are available for two hours after they are ready. Download a copy to keep it.</p><Link href="/preview">View the workspace example →</Link></aside></div></>;
}
