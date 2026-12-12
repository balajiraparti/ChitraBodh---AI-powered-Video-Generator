import React,{useRef,useState} from 'react';
import Link from 'next/link';
import {currentOwner,services} from '../server/auth.mjs';
import {preferences} from '../server/preferences.mjs';
import {formatWorkspaceTime} from '../lib/time.mjs';

export async function getServerSideProps({req,res,query}){
 res.setHeader('Cache-Control','private, no-store');
 const ownerId=await currentOwner(req);if(!ownerId)return {redirect:{destination:'/sign-in',permanent:false}};
 if(query.after!==undefined&&(typeof query.after!=='string'||!/^[a-f0-9-]{36}$/.test(query.after)))return {notFound:true};
 const store=await services();
 const [rows,prefs]=await Promise.all([
  store.lifecycleJobs.find({ownerId,scope:'project',...(query.after?{_id:{$gt:query.after}}:{})}).sort({_id:1}).limit(21).toArray(),
  preferences(store.preferences,ownerId)
 ]);
 return {props:{items:rows.slice(0,20).map(r=>({id:r._id,state:r.state,createdAt:r.createdAt.toISOString()})),after:rows.length>20?rows[19]._id:null,afterCursor:typeof query.after==='string'?query.after:null,timezone:prefs.timezone}};
}
export default function Deletions({items:initialItems,after:initialAfter,afterCursor=null,timezone='UTC'}){
 const [items,setItems]=useState(initialItems);
 const [after,setAfter]=useState(initialAfter);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [lastSynced,setLastSynced]=useState(null);
 const errorRef=useRef(null);
 async function refresh(){
  if(busy)return;
  setBusy(true);setError('');
  try{
   const url='/api/v1/deletions'+(afterCursor?'?after='+encodeURIComponent(afterCursor):'');
   const response=await fetch(url);
   if(!response.ok)throw Error();
   const next=await response.json();
   setItems(next.items);setAfter(next.after);setLastSynced(new Date().toISOString());
  }catch{
   setError('Could not refresh deletion status. Try again.');
   queueMicrotask(()=>errorRef.current?.focus());
  }finally{
   setBusy(false);
  }
 }
 return <><div className="subpage-nav"><Link className="back-link" href="/dashboard">← Back to My videos</Link></div><h1>Deletion status</h1><p>Access is removed as soon as deletion is accepted. Files are removed after running work stops. Storage failures retry automatically while the cleanup service is running.</p><div className="polling-controls"><button type="button" disabled={busy} onClick={refresh}>{busy?'Refreshing…':'Refresh status'}</button>{lastSynced&&<span className="sync-status">Checked {formatWorkspaceTime(lastSynced,timezone)}</span>}</div>
 {error&&<p ref={errorRef} tabIndex={-1} role="alert" className="form-alert">{error}</p>}
 {items.length?<ul className="project-list">{items.map(item=><li key={item.id}><strong>{item.state==='completed'?'Cleanup completed':item.state==='retrying'?'Cleanup will retry':'Waiting for cleanup'}</strong><p>Requested <time dateTime={item.createdAt}>{formatWorkspaceTime(item.createdAt,timezone)}</time></p><small>Project deletion · Ref #{String(item.id).slice(0,8).toUpperCase()}</small></li>)}</ul>:<p>No project deletion requests.</p>}
 {after&&<p><Link href={'/deletions?after='+encodeURIComponent(after)}>More requests</Link></p>}
 <p>Instagram posts already published are not removed by deleting a project.</p></>;
}
