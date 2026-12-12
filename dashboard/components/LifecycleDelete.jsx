import React,{useRef,useState} from 'react';
import Link from 'next/link';

export default function LifecycleDelete({project,onDeleted}){
 const dialog=useRef(null),key=useRef(null),running=useRef(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[reauth,setReauth]=useState(false),[done,setDone]=useState(false);
 const account=!project,label=account?'Delete account':'Delete project';
 const titleId=account?'delete-account-title':'delete-project-'+project.id;
 async function remove(){
  if(running.current)return;
  running.current=true;setBusy(true);setError('');setReauth(false);
  key.current??=crypto.randomUUID();
  try{
   const response=await fetch(account?'/api/v1/me/account':'/api/v1/projects/'+encodeURIComponent(project.id)+'/deletion',{
    method:account?'DELETE':'POST',headers:{'Content-Type':'application/json','Idempotency-Key':key.current},
    body:JSON.stringify({confirmed:true,...(!account?{expectedRevision:project.revision}:{})})
   });
   const result=await response.json().catch(()=>null);
   if(!response.ok){
    setReauth(result?.error==='RECENT_SIGN_IN_REQUIRED');
    setError(result?.error==='RECENT_SIGN_IN_REQUIRED'?'Sign in again, then return to Settings and confirm deletion within five minutes.':result?.error==='PROJECT_CHANGED'?'This project changed. Close this dialog and reload My videos before deleting.':response.status===401?'Your session ended. If account deletion was already submitted, access has been revoked. Otherwise sign in again.':response.status===404?'This project is no longer available. Reload My videos.':'Could not confirm deletion. Retry the same request.');return;
   }
   if(account){setDone(true);return;}
   dialog.current.close();onDeleted?.(result);
  }catch{setError('Could not confirm deletion. Retry the same request.');}
  finally{running.current=false;setBusy(false);}
 }
 return <div className="draft-deletion">
  <button type="button" className="btn-danger" aria-label={account?label:`Delete project: ${project.topic?.split('\n')[0]||'Saved project'}`} onClick={()=>{setError('');setReauth(false);dialog.current.showModal();}}>{label}</button>
  <dialog ref={dialog} aria-labelledby={titleId} aria-describedby={titleId+'-help'} onCancel={event=>{if(running.current||done)event.preventDefault();}}>
   <h2 id={titleId}>{done?'Account deletion requested':label+'?'}</h2>
   <p id={titleId+'-help'}>{done?'Your access has been revoked. Cleanup continues in the background, including retries if storage is unavailable.':account?'This permanently removes your account, saved ideas, storyboards and files. You must have signed in within the last five minutes.':'This permanently removes this idea, its storyboards and all video versions. Access ends immediately; file cleanup continues in the background.'}</p>
   <p>Queued work and scheduled posts will be cancelled. Running work must stop before files are removed. Posts already sent to Instagram may still appear there; deleting here does not delete them from Instagram.</p>
   {error&&<p role="alert" className="form-alert">{error}</p>}
   {reauth&&<p><Link href="/sign-in">Sign in again</Link></p>}
   {done?<Link className="action" href="/">Return to homepage</Link>:<div className="composer-actions"><button type="button" autoFocus disabled={busy} onClick={()=>dialog.current.close()}>Keep {account?'account':'project'}</button><button type="button" className="btn-danger-solid" disabled={busy||reauth} onClick={remove}>{busy?'Requesting deletion…':label+' permanently'}</button></div>}
  </dialog>
 </div>;
}
