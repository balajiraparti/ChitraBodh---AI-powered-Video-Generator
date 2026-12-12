import React,{useEffect,useRef,useState} from 'react';
import {useRouter} from 'next/router';
import UiIcon from '../components/UiIcon';
export function getServerSideProps({req,res,query}){
  res?.setHeader('Cache-Control','no-store');
  res?.setHeader('Referrer-Policy','no-referrer');
  if(query.email!==undefined || query.password!==undefined)return {redirect:{destination:'/sign-in',permanent:false}};
  const origin=new URL(process.env.BETTER_AUTH_URL);
  if(req.headers.host!==origin.host){
    return {redirect:{destination:origin.origin+'/sign-in'+(query.mode==='sign-up'?'?mode=sign-up':''),permanent:false}};
  }
  return {props:{initialMode:query.mode==='sign-up'?'sign-up':'sign-in'}};
}
export default function SignIn({initialMode='sign-in'}){
  const [ready,setReady]=useState(false);
  useEffect(()=>setReady(true),[]);
  const [state,setState]=useState('idle');
  const [mode,setMode]=useState(initialMode);
  const [error,setError]=useState('');
  const [showPassword,setShowPassword]=useState(false);
  const errorRef=useRef(null);
  const router=useRouter();
  async function submit(event){
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    const email=form.get('email'), password=form.get('password');
    setState('sending');
    try{
      const response=await fetch('/api/auth/'+(mode==='sign-up'?'sign-up':'sign-in'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password})});
      if(response.ok)return router.push('/dashboard');
      const messages={
        410:'Account deletion is in progress. Access has been removed and cleanup continues in the background.',
        401:'The email or password did not match. If this is a new account, choose Create an account.',
        422:'Account creation failed. If you already registered, choose Sign in.',
        400:'Enter a valid email and a password between 12 and 128 characters.',
        403:'This request is not allowed. Reopen the sign-in page and try again.',
        429:'Too many attempts. Please wait before trying again.',
        503:'The sign-in service is temporarily unavailable. Try again shortly.'
      };
      const details=await response.json().catch(()=>({}));
      const reasons={REGISTRATION_CLOSED:'Account creation is temporarily closed. Use an existing account to sign in.',AUTH_ORIGIN_MISMATCH:'Reopen the sign-in page to use the correct app address.'};
      setError(reasons[details.code] || messages[response.status] || `The sign-in service returned HTTP ${response.status}. Please retry shortly.`);
      setState('error');
      queueMicrotask(()=>errorRef.current?.focus());
    }catch{setError('Could not reach the dashboard. Check the connection and try again.');setState('error');queueMicrotask(()=>errorRef.current?.focus());}
  }
  return <div className="auth-layout"><section className="signin"><h1>{mode==='sign-up'?'Create your Chitrabodh account':'Sign in to Chitrabodh'}</h1>
    <form method="post" action="/api/auth/sign-in" onSubmit={submit}><p>{mode==='sign-up'?'Create an account to start making explainers.':'Use your email and password to continue.'}</p><label htmlFor="email">Email address</label>
      <input id="email" name="email" type="email" autoComplete="email" aria-invalid={state==='error'||undefined} aria-describedby={state==='error'?'auth-error':undefined} required/>
      <label htmlFor="password">Password</label>
      <div className="password-field">
        <input id="password" name="password" type={showPassword?'text':'password'} autoComplete={mode==='sign-up'?'new-password':'current-password'} minLength="12" maxLength="128" aria-invalid={state==='error'||undefined} aria-describedby={state==='error'?'password-help auth-error':'password-help'} required/>
        <button type="button" className="password-toggle" aria-pressed={showPassword} aria-label={showPassword?'Hide password':'Show password'} onClick={()=>setShowPassword(v=>!v)}>
          <UiIcon name={showPassword?'visibility_off':'visibility'} size={16}/><span>{showPassword?'Hide':'Show'}</span>
        </button>
      </div>
      <small id="password-help">Use 12–128 characters. Password managers and pasting are supported.</small>
      {state==='error' && <p id="auth-error" ref={errorRef} tabIndex={-1} role="alert" className="form-alert">{error}</p>}
      <button className="action" disabled={!ready || state==='sending'}>{state==='sending'?'Please wait…':mode==='sign-up'?'Create account':'Sign in'}</button>
    </form><p>{mode==='sign-up'?'Already have an account? ':'New to Chitrabodh? '}<button type="button" disabled={!ready || state==='sending'} onClick={()=>{setMode(mode==='sign-up'?'sign-in':'sign-up');setState('idle');setError('');}}>{mode==='sign-up'?'Sign in':'Create an account'}</button></p></section></div>;
}
