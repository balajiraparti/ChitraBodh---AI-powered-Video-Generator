import {managePublication,readPublication,checkPublication} from '../../../../server/publication-management.mjs';
import {currentOwner,services,reserve} from '../../../../server/auth.mjs';
import {instagramConfig} from '../../../../server/instagram.mjs';
import {publishingOrigin,submitPublication} from '../../../../server/publications.mjs';
import {publicationPage} from '../../../../server/publication-list.mjs';
export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store');
  try{
    const owner=await currentOwner(req);if(!owner)return res.status(401).end();
    const store=await services(),parts=req.query.path??[];
    if(req.method!=='GET'&&req.headers.origin!==store.origin)return res.status(403).end();
    if(req.method==='GET'&&!parts.length){
      try{return res.json(await publicationPage(store,owner,req.query,process.env.BETTER_AUTH_SECRET));}
      catch(error){if(['INVALID_CURSOR','INVALID_QUERY'].includes(error.message))return res.status(400).json({error:{code:error.message}});throw error;}
    }
    if(req.method==='POST'&&!parts.length){
      instagramConfig();publishingOrigin();
      if(!await reserve(store.limits,'publishing:'+owner,6,60000))return res.status(429).json({error:{code:'RATE_LIMITED'}});
      const result=await submitPublication(store,owner,req.headers['idempotency-key'],req.body);
      return res.status(result.status).json(result.error?{error:{code:result.error},publication:result.data}:result.data);
    }
    if(parts.length===2&&['edit','cancel','resume'].includes(parts[1])&&req.method==='POST'){
      if(!await reserve(store.limits,'publish-manage:'+owner,12,60000))return res.status(429).json({error:{code:'RATE_LIMITED'}});
      const result=await managePublication(store,owner,parts[0],parts[1],req.body);
      return res.status(result.status).json(result.error?{error:{code:result.error}}:result.data);
    }
    if(parts.length===1&&req.method==='GET'){
      const result=await readPublication(store,owner,parts[0]);
      return result.status===404?res.status(404).end():res.json(result.data);
    }
    if(parts.length===2&&parts[1]==='check'&&req.method==='POST'){
      if(!await reserve(store.limits,'publish-check:'+owner,6,60000))return res.status(429).end();
      const result=await checkPublication(store,owner,parts[0]);
      return result.status===404?res.status(404).end():res.status(result.status).json(result.data);
    }
    return res.status(405).end();
  }catch{return res.status(503).json({error:{code:'PUBLISHING_UNAVAILABLE'}});}
}
