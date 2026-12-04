import {currentOwner,services} from '../../../../server/auth.mjs';
import {deletionView} from '../../../../server/lifecycle.mjs';
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');
 if(req.method!=='GET')return res.status(405).end();
 try{
  const ownerId=await currentOwner(req);if(!ownerId)return res.status(401).end();
  const row=await (await services()).lifecycleJobs.findOne({_id:String(req.query.id),ownerId});
  return row?res.json(deletionView(row)):res.status(404).end();
 }catch{return res.status(503).end();}
}
