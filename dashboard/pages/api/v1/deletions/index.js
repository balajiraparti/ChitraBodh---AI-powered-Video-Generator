import {currentOwner,services} from '../../../../server/auth.mjs';

export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');
 if(req.method!=='GET')return res.status(405).end();
 try{
  const ownerId=await currentOwner(req);
  if(!ownerId)return res.status(401).end();
  const after=req.query.after;
  if(after!==undefined&&(typeof after!=='string'||!/^[a-f0-9-]{36}$/.test(after)))return res.status(400).end();
  const rows=await (await services()).lifecycleJobs
   .find({ownerId,scope:'project',...(after?{_id:{$gt:after}}:{})})
   .sort({_id:1})
   .limit(21)
   .toArray();
  return res.json({
   items:rows.slice(0,20).map(r=>({id:r._id,state:r.state,createdAt:r.createdAt.toISOString()})),
   after:rows.length>20?rows[19]._id:null
  });
 }catch{
  return res.status(503).end();
 }
}
