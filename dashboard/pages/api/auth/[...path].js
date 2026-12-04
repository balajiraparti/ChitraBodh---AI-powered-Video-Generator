import {ObjectId} from 'mongodb';
import {ownerDeleted} from '../../../server/lifecycle-guard.mjs';
import { z } from 'zod';
import { services,reserve } from '../../../server/auth.mjs';
import { fromNodeHeaders } from 'better-auth/node';

export function respondToCredentialResult(res,result,path) {
  if(!result.ok)console.warn('[auth] Credential request rejected', {operation:path,status:result.status});
  const cookies=result.headers?.getSetCookie?.() || [];
  if(cookies.length)res.setHeader('Set-Cookie',cookies);
  if(!result.ok)return res.status(result.status).json({message:path==='sign-up'?'We could not create that account. Check your details and try again.':'We could not sign you in. Check your details and try again.'});
  return res.status(200).json({redirect:'/dashboard'});
}

export default async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Referrer-Policy','no-referrer');
  const path=req.query.path.join('/');
  try {
    const store=await services();
    const {auth,origin,limits}=store;
    if(req.method==='POST' && req.headers.origin!==origin) return res.status(403).json({code:'AUTH_ORIGIN_MISMATCH'});
    if(req.method==='POST' && (path==='sign-up' || path==='sign-in')) {
      if(path==='sign-up'&&process.env.PILOT_SIGNUP_ENABLED==='false')return res.status(403).json({code:'REGISTRATION_CLOSED',message:'Registration is closed during the pilot. Use your existing testing account.'});
      const email=z.email().safeParse(typeof req.body?.email==='string'?req.body.email.trim().toLowerCase():'');
      const password=typeof req.body?.password==='string' ? req.body.password : '';
      if(!email.success || password.length<12 || password.length>128)return res.status(400).json({message:'Enter a valid email and a password between 12 and 128 characters.'});
      if(!await reserve(limits,'ip:'+req.socket.remoteAddress,30,3600000) || !await reserve(limits,'hour:'+email.data,10,3600000)) return res.status(429).json({message:'Please wait before trying again.'});
      const result=path==='sign-up'
        ? await auth.api.signUpEmail({headers:fromNodeHeaders(req.headers),body:{email:email.data,password,name:email.data.split('@')[0]},asResponse:true})
        : await auth.api.signInEmail({headers:fromNodeHeaders(req.headers),body:{email:email.data,password},asResponse:true});
      if(result.ok){const data=await result.clone().json();if(data.user?.id&&await ownerDeleted(store,data.user.id)){const ids=ObjectId.isValid(data.user.id)?[data.user.id,new ObjectId(data.user.id)]:[data.user.id];await store.db.collection('session').deleteMany({userId:{$in:ids}});return res.status(410).json({message:'Account deletion is in progress.'});}}
      return respondToCredentialResult(res,result,path);
    }
    const logout=req.method==='POST' && path==='sign-out';
    if(!logout)return res.status(404).end();
    const url=new URL('/api/auth/'+path,origin);
    const response=await auth.handler(new Request(url,{method:req.method,headers:fromNodeHeaders(req.headers)}));
    const cookies=response.headers.getSetCookie();
    if(cookies.length)res.setHeader('Set-Cookie',cookies);
    if(response.headers.has('location'))return res.redirect(303,response.headers.get('location'));
    if(logout && response.ok)return res.redirect(303,'/sign-in');
    return res.status(response.status).end();
  }catch{return res.status(503).json({message:'Sign-in is temporarily unavailable.'});}
}
