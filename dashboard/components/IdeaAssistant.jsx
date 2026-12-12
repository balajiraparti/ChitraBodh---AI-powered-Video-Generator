import React,{useEffect,useRef,useState} from 'react';

export default function IdeaAssistant({draftId,topic,audience='',notes='',disabled,onChoose,open,setOpen}){
  const [message,setMessage]=useState('');
  const [result,setResult]=useState(null),[notice,setNotice]=useState(''),[pending,setPending]=useState(false);
  useEffect(()=>{if(open)document.getElementById('idea-focus')?.focus();},[open]);
  const conversation=useRef(null),intent=useRef(null),inFlight=useRef(false);
  const tooLong=[...(message.trim()||topic.trim())].length>1000;
  function close(){setOpen(false);document.getElementById('idea-trigger')?.focus();}
  async function ask(){
    if(disabled||inFlight.current)return;
    if([...audience].length>240||[...notes].length>2000){setNotice('Shorten the audience to 240 characters and additional notes to 2,000 characters before asking for ideas.');return;}
    const prompt=message.trim()||topic.trim()||'Suggest three visual topics for a beginner-friendly educational explainer.';
    if([...prompt].length>1000){setNotice('Describe your focus in 1,000 characters or fewer.');return;}
    conversation.current??=crypto.randomUUID();
    const body=JSON.stringify({...(draftId?{draftId}:{conversationId:conversation.current}),message:prompt,audience,notes});
    if(intent.current?.body!==body)intent.current={body,key:crypto.randomUUID()};
    inFlight.current=true;setPending(true);setNotice('');
    try{
      const response=await fetch('/api/v1/ideas/brainstorm',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':intent.current.key},body});
      const data=await response.json().catch(()=>null);
      if(!response.ok){
        if(response.status!==409 && response.status!==429)intent.current=null;
        setNotice(response.status===401?'Sign in again to ask for ideas.':response.status===403?'This request could not be verified. Reopen the app on its current address and try again.':response.status===429?(data?.error?.code==='GLOBAL_BUDGET_REACHED'?'The team’s daily brainstorming budget has been reached.':'Try again in a minute.'):response.status===409?'Another idea request is in progress. Try again shortly.':({IDEAS_PROVIDER_LIMIT:'The AI provider reached its quota. Try again later.',IDEAS_PROVIDER_CONFIG:'The AI provider rejected its configuration. Ask your administrator to check model access.',IDEAS_INVALID_REPLY:'The AI returned an incomplete set of ideas. Request a fresh set.'}[data?.error?.code] || 'The idea assistant is temporarily unavailable. Try again shortly.'));
        return;
      }
      setResult(data);intent.current=null;setMessage('');
    }catch{setNotice('Could not confirm the response. Try again to recover your suggestions.');}
    finally{inFlight.current=false;setPending(false);}
  }
  return <div className="idea-assistant">
    <h2>Idea assistant</h2><button type="button" className="idea-toggle" aria-expanded={open} aria-controls="idea-panel" onClick={close}>Close assistant</button>
    <div id="idea-panel" hidden={!open}>
      <label htmlFor="idea-focus">What interests you?</label>
      <textarea id="idea-focus" rows={2} value={message} disabled={disabled||pending} aria-describedby="idea-help idea-limit" aria-invalid={tooLong} placeholder="Try a subject, ask a follow-up, or leave this blank for ideas." onChange={e=>setMessage(e.target.value)}/>
      <small id="idea-help">Use up to 1,000 characters. Leave blank to use your topic, or get general ideas if both are blank. Enter adds a new line; choose Suggest ideas or Get more ideas to submit.</small>
      <p id="idea-limit" role="status">{tooLong?'Your focus or saved topic is over 1,000 characters. Enter a shorter focus here to get suggestions.':''}</p>
      <button type="button" disabled={disabled||pending} onClick={ask}>{pending?'Finding ideas…':result?'Get more ideas':'Suggest ideas'}</button>
      <div role="status">{notice || (pending?'Thinking…':result?`${result.suggestions.length} ideas available below. Choose Use this idea to copy a suggestion to your topic.`:'')}</div>
      {result && <><p>{result.reply}</p><ul>{result.suggestions.map(idea=><li key={idea}><strong>{idea.split('\n')[0]}</strong>{idea.includes('\n') && <p>{idea.slice(idea.indexOf('\n')+1)}</p>}<button type="button" disabled={disabled||pending} onClick={()=>{onChoose(idea);setOpen(false);document.getElementById('topic')?.focus();}}>Use this idea</button></li>)}</ul></>}
    </div>
  </div>;
}
