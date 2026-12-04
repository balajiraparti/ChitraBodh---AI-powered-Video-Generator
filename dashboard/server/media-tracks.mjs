import {formatDescriptionsVtt,formatTranscriptText,formatWebVtt} from '../../src/accessibility-media';
import {canReadMedia} from './media.mjs';

export const TRACK_KINDS={
  captions:{contentType:'text/vtt; charset=utf-8',filename:'chitrabodh-captions.vtt'},
  descriptions:{contentType:'text/vtt; charset=utf-8',filename:'chitrabodh-descriptions.vtt'},
  transcript:{contentType:'text/plain; charset=utf-8',filename:'chitrabodh-transcript.txt'}
};

export async function resolveTrackArtifact(store,ownerId,artifactId,now=new Date()){
  const artifact=await store.artifacts.findOne({_id:artifactId,ownerId});
  if(!artifact||await store.projects.findOne({_id:artifact.projectId,ownerId,status:{$in:['deleting','deleted']}})){
    return {status:404};
  }
  if(!canReadMedia(artifact,ownerId,now))return {status:410};
  if(artifact.renderKey)return {status:200,artifact,sourceArtifact:artifact};
  const sibling=await store.artifacts.findOne({ownerId,versionId:artifact.versionId,state:'ready',renderKey:{$exists:true}});
  if(!sibling||!canReadMedia(sibling,ownerId,now))return {status:404};
  return {status:200,artifact,sourceArtifact:sibling};
}

export async function readRenderProps(storageFor,sourceArtifact,signal,maxBytes=32_000_000){
  const result=await storageFor(sourceArtifact).get(sourceArtifact.renderKey,undefined,signal);
  const chunks=[];
  let bytes=0;
  for await(const chunk of result.Body){
    bytes+=chunk.length;
    if(bytes>maxBytes){
      result.Body.destroy();
      throw new Error('Render source too large');
    }
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export function buildTrackBody(kind,renderProps){
  const {plan,timeline}=renderProps||{};
  if(!plan||!timeline)throw new Error('Missing render timeline');
  if(kind==='captions')return formatWebVtt(timeline);
  if(kind==='descriptions')return formatDescriptionsVtt(plan,timeline);
  if(kind==='transcript')return formatTranscriptText(plan,timeline);
  throw new Error('Unsupported track kind');
}

