import {currentOwner,services} from '../../../../server/auth.mjs';
import {artifactStorage} from '../../../../server/filebase.mjs';
import {canReadMedia} from '../../../../server/media.mjs';
import {TRACK_KINDS,buildTrackBody,readRenderProps,resolveTrackArtifact} from '../../../../server/media-tracks.mjs';

export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store');
  if(!['GET','HEAD'].includes(req.method))return res.status(405).end();
  const kind=String(req.query.kind||'captions');
  const meta=TRACK_KINDS[kind];
  if(!meta)return res.status(400).end();
  const controller=new AbortController();
  const close=()=>controller.abort();
  res.once('close',close);
  let expiryTimer;
  try{
    const ownerId=await currentOwner(req);
    if(!ownerId)return res.status(401).end();
    const store=await services();
    const resolved=await resolveTrackArtifact(store,ownerId,String(req.query.id));
    if(resolved.status!==200)return res.status(resolved.status).end();
    const {artifact,sourceArtifact}=resolved;
    expiryTimer=setTimeout(()=>controller.abort(),Math.max(0,+new Date(artifact.expiresAt)-Date.now()));
    const props=await readRenderProps(artifactStorage,sourceArtifact,controller.signal);
    if(!canReadMedia(artifact,ownerId))return res.status(410).end();
    const content=buildTrackBody(kind,props);
    res.setHeader('Content-Type',meta.contentType);
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Disposition',(req.query.download==='1'?'attachment':'inline')+`; filename="${meta.filename}"`);
    res.setHeader('Content-Length',Buffer.byteLength(content,'utf8'));
    if(req.method==='HEAD')return res.status(200).end();
    return res.status(200).send(content);
  }catch{
    if(res.headersSent||res.destroyed){res.destroy();return;}
    return res.status(503).end();
  }finally{clearTimeout(expiryTimer);res.removeListener('close',close);}
}
