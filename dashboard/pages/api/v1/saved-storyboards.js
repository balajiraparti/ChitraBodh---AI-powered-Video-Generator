import {currentOwner,services} from '../../../server/auth.mjs';
import {savedStoryboards,copyStoryboard} from '../../../server/storyboard-library.mjs';
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');
 try{
  const owner=await currentOwner(req);if(!owner)return res.status(401).end();
  const store=await services();let result;
  if(req.method==='GET')result=await savedStoryboards(store,owner,req.query.after);
  else if(req.method==='POST'){
   if(req.headers.origin!==store.origin)return res.status(403).end();
   if(req.headers['content-type']?.split(';')[0]!=='application/json')return res.status(415).end();
   result=await copyStoryboard(store,owner,req.body?.snapshotId,req.headers['idempotency-key']);
  }else{res.setHeader('Allow','GET, POST');return res.status(405).end();}
  return res.status(result.status).json(result.data||{error:result.error});
 }catch{return res.status(503).json({error:'STORYBOARD_UNAVAILABLE'});}
}
