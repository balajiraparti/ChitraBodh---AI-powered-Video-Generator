import React,{useEffect,useRef,useState} from 'react';
import UiIcon from './UiIcon';
const outcomes={select_one_account:'Please reconnect and select exactly one Instagram account in Meta.',connected:'Instagram connected.',cancelled:'Connection cancelled. Your previous connection is unchanged.',failed:'Could not connect Instagram. Try a fresh connection.',invalid:'This connection link expired or was already used. Please try again.',different_account:'Reconnect the same account, or disconnect it first to choose another account.',superseded:'Your connection changed in another tab. Check the current account below.'};
export default function InstagramConnection(){
  const [data,setData]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[status,setStatus]=useState(''),[confirm,setConfirm]=useState(false);
  const errorRef=useRef(null);
  function showError(message){setStatus('');setError(message);queueMicrotask(()=>errorRef.current?.focus());}
  async function load(){const r=await fetch('/api/v1/instagram/connection');if(!r.ok)throw Error();setData(await r.json());}
  useEffect(()=>{load().catch(()=>showError('Could not load Instagram. Refresh or reload to try again.'));const outcome=new URLSearchParams(window.location.search).get('instagram');if(outcome==='connected')setStatus(outcomes.connected);else if(outcome==='cancelled')setStatus(outcomes.cancelled);else if(outcome)showError(outcomes[outcome]??'');},[]);
  async function act(disconnect=false){
    setBusy(true);setError('');setStatus('');
    try{
      const r=await fetch(`/api/v1/instagram/${disconnect?'connection':'connect'}`,{method:disconnect?'DELETE':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(disconnect?{expectedRevision:data.connection.revision}:{returnPath:'/settings'})});
      if(!r.ok){showError(r.status===409?'Connection changed in another tab. Reload before trying again.':r.status===429?'Please wait a minute before trying again.':'Could not update Instagram. Please try again.');return;}
      const result=await r.json();
      if(!disconnect)window.location.assign(result.authorizationUrl);
      else{setConfirm(false);await load();setStatus('Instagram disconnected. Existing Instagram posts are unchanged.');}
    }catch{showError('Could not confirm the change. Reload to check the connection.');}
    finally{setBusy(false);}
  }
  const connection=data?.connection;
  return <section className="instagram-card" aria-labelledby="instagram-title"><span className="eyebrow">CONNECTED ACCOUNTS</span><h2 id="instagram-title">Your Instagram, connected.</h2><p>Bring your explainers to your audience. Connect a Business or Creator account. Select one Instagram account during login. Meta requests profile, publishing and messaging access; Chitrabodh does not read or send messages.</p>
    {!data?<div className="ui-skeleton-block" role="status" aria-busy="true" aria-label="Loading Instagram connection status"><span className="ui-skeleton-line ui-skeleton-short"/><span className="ui-skeleton-line"/></div>:<>
      <div className="instagram-identity"><UiIcon name="photo_camera" size={32}/><div><strong>{connection?`@${connection.username}`:'Instagram'}</strong><p>{connection?(connection.status==='connected'?'Connected':'Connection expired — reconnect to continue'):'Not connected yet'}</p></div></div>
      {!data.configured&&<p role="status">Instagram setup is not complete. Your administrator needs to configure the app credentials and callback URL.</p>}
      <div className="instagram-actions"><button type="button" className="action" disabled={busy||!data.configured} onClick={()=>act()}>{busy?'Please wait…':connection?'Reconnect Instagram':'Connect Instagram'}</button>{connection&&<button type="button" className="btn-danger" disabled={busy} onClick={()=>setConfirm(true)}>Disconnect</button>}</div>
      {confirm&&<div className="instagram-confirm" role="region" aria-label="Confirm Instagram disconnect"><p>Disconnect @{connection.username}? Existing Instagram posts stay published. Connecting another account will not retarget existing posts or resume scheduled work.</p><div className="button-row"><button type="button" className="btn-danger-solid" disabled={busy} onClick={()=>act(true)}>Confirm disconnect</button><button type="button" disabled={busy} onClick={()=>setConfirm(false)}>Keep connected</button></div></div>}
    </>}
    {error&&<p ref={errorRef} tabIndex={-1} role="alert" className="form-alert">{error}</p>}
    {status&&<p role="status" className="form-status">{status}</p>}
    <small>Connecting does not publish a video. Open a ready video to publish right away, or view Scheduled posts to manage queued uploads.</small>
  </section>;
}
