import React,{useState,useRef} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/router';
import {currentOwner,services} from '../../server/auth.mjs';
import {preferences} from '../../server/preferences.mjs';
import {savedStoryboards} from '../../server/storyboard-library.mjs';
import {formatWorkspaceTime} from '../../lib/time.mjs';
export async function getServerSideProps({req,res}){
 res.setHeader('Cache-Control','private, no-store');
 const owner=await currentOwner(req);if(!owner)return {redirect:{destination:'/sign-in',permanent:false}};
 const store=await services();
 const [result,prefs]=await Promise.all([savedStoryboards(store,owner),preferences(store.preferences,owner)]);
 return {props:{initial:JSON.parse(JSON.stringify(result.data)),timezone:prefs.timezone}};
}
export default function SavedStoryboards({initial,timezone='UTC'}){
 const router=useRouter(),[items,setItems]=useState(initial.items),[cursor,setCursor]=useState(initial.nextCursor),[busy,setBusy]=useState(false),[error,setError]=useState(''),keys=useRef({});
 async function copy(id){
  if(busy)return;setBusy(true);setError('');keys.current[id]??=crypto.randomUUID();
  try{const r=await fetch('/api/v1/saved-storyboards',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':keys.current[id]},body:JSON.stringify({snapshotId:id})});if(!r.ok)throw Error();const data=await r.json();await router.push('/storyboards/'+data.id);}catch{setError('Could not open this saved version. It may have expired. Try again.');}finally{setBusy(false)}
 }
 async function more(){setBusy(true);try{const r=await fetch('/api/v1/saved-storyboards?after='+encodeURIComponent(cursor));if(!r.ok)throw Error();const data=await r.json();setItems(old=>[...old,...data.items.filter(x=>!old.some(y=>y.id===x.id))]);setCursor(data.nextCursor);}catch{setError('Could not load more storyboards. Try again.');}finally{setBusy(false)}}
 return <section className="sb-workspace"><div className="subpage-nav"><Link className="back-link" href="/dashboard">← Back to My videos</Link></div><h1>Saved storyboards</h1><p>Your generated plans and applied revisions are saved for seven days. Open the current storyboard, or make an editable copy of a saved version to refine any scene. Copies keep the original expiry date.</p>{error&&<p role="alert" className="form-alert">{error}</p>}{!items.length&&<p>No saved storyboards yet. <Link href="/create">Create a storyboard</Link></p>}{items.map(item=><article className="sb-panel" key={item.id}><h2>{item.title}</h2><p>Revision {item.revision} · Saved until <time dateTime={item.expiresAt}>{formatWorkspaceTime(item.expiresAt,timezone)}</time></p><div className="sb-actions"><Link href={'/storyboards/'+item.boardId}>Open current storyboard</Link><button type="button" disabled={busy} onClick={()=>copy(item.id)}>Edit a copy of this version</button></div></article>)}{cursor&&<button type="button" disabled={busy} onClick={more}>Load more</button>}</section>;
}
