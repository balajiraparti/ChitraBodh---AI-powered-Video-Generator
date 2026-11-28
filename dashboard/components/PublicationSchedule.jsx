import React,{useState} from 'react';
export function TimeChoice({earliest,latest,value,onChange,zone='UTC',disabled=false}){
  const times=[];
  for(let time=Math.ceil(Date.parse(earliest)/60000)*60000;time<=Date.parse(latest)&&times.length<120;time+=60000)times.push(new Date(time).toISOString());
  return <label>Publish time ({zone})<select value={value} disabled={disabled} onChange={e=>onChange(e.target.value)}><option value="">Choose a time</option>{times.map(time=><option key={time} value={time}>{new Intl.DateTimeFormat('en-IN',{timeZone:zone,dateStyle:'medium',timeStyle:'long'}).format(new Date(time))}</option>)}</select>{!times.length&&<span>No scheduling time remains. Post now if eligible.</span>}</label>;
}
export function ScheduleActions({publication,refresh}){
  const [time,setTime]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[action,setAction]=useState(null);
  if(!['scheduled','queued','needs_reconnection'].includes(publication.state))return null;
  async function submit(){
    setBusy(true);setError('');
    try{
      const response=await fetch('/api/v1/publications/'+publication.id+'/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedRevision:publication.revision,...(action==='cancel'?{}:{mode:'schedule',dueAt:time,timezone:publication.timezone,confirmed:true})})});
      if(!response.ok){const data=await response.json().catch(()=>({}));const code=data.error?.code;setError(code==='SAME_ACCOUNT_REQUIRED'?'Reconnect the original Instagram account.':code==='SCHEDULE_OUTSIDE_WINDOW'?'Choose a time within the updated availability window.':code==='RECONNECT_REQUIRED'?'Reconnect Instagram in Settings first.':'This post changed or processing has started. Refresh and review its current status.');}
      else setAction(null);
      await refresh();
    }catch{setError('Could not confirm the change. Refresh the status before trying again.');}finally{setBusy(false);}
  }
  return <div className="schedule-actions"><p>Scheduled for {new Intl.DateTimeFormat('en-IN',{timeZone:publication.timezone,dateStyle:'medium',timeStyle:'long'}).format(new Date(publication.dueAt))} ({publication.timezone}).</p>
    {!action?<><button onClick={()=>setAction(publication.state==='needs_reconnection'?'resume':'edit')}>{publication.state==='needs_reconnection'?'Review and resume':'Reschedule'}</button> <button onClick={()=>setAction('cancel')}>Cancel post</button></>:<>
    <h3>{action==='cancel'?'Cancel this Instagram post?':action==='resume'?'Resume with a new time':'Choose a new time'}</h3><p>Destination stays @{publication.username}. The selected video stays unchanged.</p>
    {action!=='cancel'&&<TimeChoice earliest={new Date(Date.now()+600000).toISOString()} latest={new Date(Date.parse(publication.expiresAt)-900000).toISOString()} value={time} onChange={setTime} zone={publication.timezone} disabled={busy}/>}
    <button disabled={busy||(action!=='cancel'&&!time)} onClick={submit}>{busy?'Saving…':action==='cancel'?'Confirm cancellation':'Confirm schedule'}</button> <button disabled={busy} onClick={()=>setAction(null)}>Keep current post</button></>}
    {error&&<p role="alert">{error}</p>}</div>;
}
