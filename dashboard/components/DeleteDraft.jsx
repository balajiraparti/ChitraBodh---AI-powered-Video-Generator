import React,{useRef,useState} from 'react';

export default function DeleteDraft({draft,disabled,onBusy,onDeleted}){
 const dialog=useRef(null),key=useRef(null),running=useRef(false);
 const [error,setError]=useState(''),[pending,setPending]=useState(false);
 async function remove(){
  if(running.current)return;
  running.current=true;setPending(true);setError('');onBusy(true);
  key.current??=crypto.randomUUID();
  try{
   const response=await fetch('/api/projects/'+encodeURIComponent(draft.id),{method:'DELETE',headers:{'Content-Type':'application/json','Idempotency-Key':key.current},body:JSON.stringify({expectedRevision:draft.revision,confirmed:true})});
   const data=await response.json().catch(()=>null);
   if(!response.ok){
    const messages={DRAFT_CHANGED:'This draft changed in another tab. Close this dialog and reopen the saved draft.',DRAFT_HAS_HISTORY:'This draft already has storyboard or video history. Use Delete project in My videos to remove its history and files.'};
    setError(messages[data?.error?.code]||(response.status===401?'Sign in again before deleting.':response.status===404?'This draft is no longer available. Return to My videos.':'Could not confirm deletion. Retry to check the same request.'));return;
   }
   dialog.current.close();await onDeleted();
  }catch{setError('Could not confirm deletion. Retry to check the same request.');}
  finally{running.current=false;setPending(false);onBusy(false);}
 }
 return <div className="draft-deletion"><button type="button" className="btn-danger" disabled={disabled} onClick={()=>{key.current=null;setError('');dialog.current.showModal();}}>Delete saved draft</button><small>Only unused drafts can be deleted. Save any changes first.</small>
  <dialog ref={dialog} aria-labelledby="delete-draft-title" aria-describedby="delete-draft-description" onCancel={event=>{if(running.current)event.preventDefault();}}>
   <h2 id="delete-draft-title">Delete this saved draft?</h2><p id="delete-draft-description">This removes the saved idea from My videos and cannot be undone. Drafts with storyboard or video history are protected.</p>
   {error&&<p role="alert" className="form-alert">{error}</p>}<div className="composer-actions"><button type="button" autoFocus disabled={pending} onClick={()=>dialog.current.close()}>Keep draft</button><button type="button" className="btn-danger-solid" disabled={pending} onClick={remove}>{pending?'Deleting…':'Delete draft'}</button></div>
  </dialog>
 </div>;
}
