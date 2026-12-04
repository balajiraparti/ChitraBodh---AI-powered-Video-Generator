import {fromNodeHeaders} from 'better-auth/node';
import {services} from '../../../../server/auth.mjs';
import {requestAccountDeletion} from '../../../../server/lifecycle.mjs';
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');
 if(req.method!=='DELETE')return res.status(405).end();
 try{
  const store=await services();
  const session=await store.auth.api.getSession({headers:fromNodeHeaders(req.headers)});
  if(!session)return res.status(401).end();
  if(req.headers.origin!==store.origin)return res.status(403).end();
  if(req.headers['content-type']?.split(';')[0]!=='application/json')return res.status(415).end();
  const result=await requestAccountDeletion(store,session.user.id,req.headers['idempotency-key'],req.body,session.session.createdAt);
  return res.status(result.status).json(result.data??{error:result.error});
 }catch{return res.status(503).json({error:'DELETION_UNAVAILABLE'});}
}
