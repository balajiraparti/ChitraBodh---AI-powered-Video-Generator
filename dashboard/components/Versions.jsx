import React,{useRef,useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/router';

export default function Versions({job}){
  const router=useRouter();
  const [instruction,setInstruction]=useState('');
  const [pending,setPending]=useState(false);
  const [error,setError]=useState('');
  const intent=useRef(null),inputRef=useRef(null),errorRef=useRef(null);
  const trimmedInstruction = instruction.trim();
  const length = [...trimmedInstruction].length;
  const excess = length - 1000;
  function showError(msg,focusInput=false){
    setError(msg);
    queueMicrotask(()=>{(focusInput?inputRef.current:errorRef.current)?.focus();});
  }
  async function revise(event){
    event.preventDefault();
    if(pending)return;
    if(length===0){
      showError('Describe what should change in this video before creating a revision.',true);
      return;
    }
    if(excess>0){
      showError(`Remove ${excess} more character${excess===1?'':'s'} to submit.`,true);
      return;
    }
    setPending(true);setError('');
    const body=JSON.stringify({sourceVersionId:job.versionId,expectedRevision:job.projectRevision,instruction:trimmedInstruction,...(typeof job.captions==='boolean'?{captions:job.captions}:{})});
    if(intent.current?.body!==body)intent.current={body,key:crypto.randomUUID()};
    try{
      const response=await fetch('/api/v1/projects/'+job.projectId+'/revisions',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':intent.current.key},body});
      const result=await response.json();
      if(response.ok){await router.push("/jobs/"+encodeURIComponent(result.jobId));return;}
      if(result.error?.code==='SOURCE_STORYBOARD_UNAVAILABLE'){
        showError(<>{'This version’s storyboard is unavailable. '}<Link href={'/create?fromJob='+encodeURIComponent(job.jobId)}>Create a new video from this idea</Link></>);
        return;
      }
      showError(result.error?.code==='ACTIVE_JOB_EXISTS'?'Finish your current video before requesting a revision.':response.status===410?'This video has expired.':response.status===409?'Reload to see the latest versions.':'Could not request a revision. Try again.');
    }catch{showError('Could not confirm the revision. Try again.');}
    finally{setPending(false);}
  }
  return <section><h2>Versions</h2><ul>{job.versions.map(v=><li key={v.id}>{v.id===job.jobId?<strong>Version {v.number} · {v.state}</strong>:<Link href={'/jobs/'+v.id}>Version {v.number} · {v.state}</Link>}</li>)}</ul>
    {job.mediaAvailable && <form className="draft-form" onSubmit={revise} noValidate>
      <label htmlFor="revision">What should change in this video?</label>
      <textarea ref={inputRef} id="revision" rows={3} value={instruction} onChange={e=>{setInstruction(e.target.value);setError('');}}
        disabled={pending} aria-describedby="revision-count revision-limit-error" aria-invalid={excess > 0 || (!!error && length===0) || undefined}
        placeholder="For example, explain evaporation using a puddle."/>
      <small id="revision-count">{length.toLocaleString('en-US')} of 1,000 characters</small>
      {excess > 0 && <small id="revision-limit-error" role="alert" className="form-alert">Remove {excess} more character{excess === 1 ? '' : 's'} to submit.</small>}
      <small>All versions share the original download deadline.</small>
      {error && <div ref={errorRef} tabIndex={-1} role="alert" className="form-alert">{error}</div>}
      <button className="action" disabled={pending}>{pending?'Submitting…':'Create revised video'}</button>
    </form>}</section>;
}
