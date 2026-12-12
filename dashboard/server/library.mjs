import {createHmac,timingSafeEqual} from 'node:crypto';
import {canReadMedia} from './media.mjs';

export class LibraryQueryError extends Error {}
export const LIBRARY_STATUS_FILTERS=['all','draft','active','ready','scheduled','published','expired','failed','cancelled'];

function sign(value,secret){
  return createHmac('sha256',secret).update(value).digest('base64url');
}
function cursorFor(row,ownerId,until,expires,q,status,secret){
  const value=Buffer.from(JSON.stringify([1,'projects/all',ownerId,until,expires,+row.createdAt,row._id,q,status])).toString('base64url');
  return value+'.'+sign(value,secret);
}
function readCursor(cursor,ownerId,now,q,status,secret){
  if(typeof cursor!=='string'||cursor.length>2048)throw new LibraryQueryError('INVALID_CURSOR');
  const [value,signature,...extra]=cursor.split('.');
  const expected=sign(value,secret);
  if(extra.length || !signature || signature.length!==expected.length || !/^[A-Za-z0-9_-]+$/.test(signature) ||
     !timingSafeEqual(Buffer.from(signature),Buffer.from(expected)))throw new LibraryQueryError('INVALID_CURSOR');
  let decoded;
  try{decoded=JSON.parse(Buffer.from(value,'base64url').toString())}catch{throw new LibraryQueryError('INVALID_CURSOR')}
  if(!Array.isArray(decoded))throw new LibraryQueryError('INVALID_CURSOR');
  const [version,list,owner,until,expires,time,id,cursorQ='',cursorStatus='all']=decoded;
  if(version!==1||list!=='projects/all'||owner!==ownerId||!Number.isSafeInteger(time)||!Number.isSafeInteger(until)||!Number.isSafeInteger(expires)||typeof id!=='string'||cursorQ!==q||cursorStatus!==status)throw new LibraryQueryError('INVALID_CURSOR');
  if(expires<=now)throw new LibraryQueryError('CURSOR_EXPIRED');
  return {until,expires,time,id};
}
export function normalizeLibraryFilter(query={}){
  if(Array.isArray(query.q)||Array.isArray(query.status))throw new LibraryQueryError('INVALID_QUERY');
  const q=typeof query.q==='string'?query.q.trim():'';
  if([...q].length>120)throw new LibraryQueryError('INVALID_QUERY');
  const status=query.status===undefined||query.status===''?'all':String(query.status);
  if(!LIBRARY_STATUS_FILTERS.includes(status))throw new LibraryQueryError('INVALID_QUERY');
  return {q,status};
}
export async function projectPage(store,ownerId,query={},now=new Date(),secret=process.env.BETTER_AUTH_SECRET){
  const limit=query.limit===undefined?20:Number(query.limit);
  if(!Number.isInteger(limit)||limit<1||limit>50||Array.isArray(query.limit)||(query.filter!==undefined&&query.filter!=='all')||query.sort!==undefined)
    throw new LibraryQueryError('INVALID_QUERY');
  const {q,status}=normalizeLibraryFilter(query);
  const cursor=query.cursor===undefined?null:readCursor(query.cursor,ownerId,+now,q,status,secret);
  const until=cursor?.until ?? +now;
  const expires=cursor?.expires ?? +now+15*60*1000;
  const match={ownerId,status:{$nin:['deleted','deleting']},createdAt:{$lte:new Date(until)}};
  // Pre-filter by project status before joining jobs/artifacts whenever the target state allows it.
  if(status==='ready'||status==='expired')match.status='ready';
  else if(status==='draft')match.status='draft';
  else if(status==='failed'||status==='cancelled')match.status={$in:['draft','ready']};
  if(q){const search={$regex:q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),$options:'i'};match.$and=[{$or:[{title:search},{topic:search}]}];}
  if(cursor)match.$or=[{createdAt:{$lt:new Date(cursor.time)}},{createdAt:new Date(cursor.time),_id:{$lt:cursor.id}}];
  const lookups=[
    {$lookup:{from:'jobs',localField:'_id',foreignField:'projectId',pipeline:[
      {$match:{ownerId}},
      {$addFields:{unsuccessfulRevision:{$cond:[{$and:[{$in:['$kind',['revision','caption']]},{$in:['$state',['failed','cancelled']]}]},1,0]}}},
      {$sort:{unsuccessfulRevision:1,createdAt:-1,_id:-1}},{$limit:1},
      {$project:{state:1,stage:1,cancelRequested:1,artifactId:1}}
    ],as:'jobs'}},
    {$lookup:{from:'artifacts',localField:'jobs.artifactId',foreignField:'_id',pipeline:[
      {$match:{ownerId}},{$project:{state:1,expiresAt:1,ownerId:1}}
    ],as:'media'}},
    {$lookup:{from:'publishJobs',localField:'_id',foreignField:'projectId',pipeline:[{$match:{ownerId,state:{$in:['scheduled','published']}}},{$sort:{createdAt:-1,_id:-1}},{$project:{state:1,dueAt:1,publishedAt:1}}],as:'publications'}}
  ];
  const pipeline=[{$match:match},{$sort:{createdAt:-1,_id:-1}}];
  if(['scheduled','published'].includes(status)){
    pipeline.push(...lookups,{$match:{'publications.state':status}},{$limit:limit+1});
  }else if(status==='all'){
    pipeline.push({$limit:limit+1},...lookups);
  }else{
    pipeline.push(
      ...lookups,
      {$addFields:{_computedState:{$let:{vars:{job:{$arrayElemAt:['$jobs',0]},artifact:{$arrayElemAt:['$media',0]}},in:{$switch:{branches:[
        {case:{$eq:[{$size:'$jobs'},0]},then:'draft'},
        {case:{$eq:['$$job.state','succeeded']},then:{$cond:[{$and:[{$eq:['$$artifact.state','ready']},{$gt:['$$artifact.expiresAt',now]}]},'ready','expired']}}
      ],default:'$$job.state'}}}}}},
      {$match:{_computedState:status==='active'?{$in:['queued','running']}:status}},
      {$limit:limit+1}
    );
  }
  pipeline.push({$project:{title:1,topic:1,revision:1,createdAt:1,jobs:1,media:1,publications:1}});
  const rows=await store.projects.aggregate(pipeline).toArray();
  const hasMore=rows.length>limit;
  const visible=rows.slice(0,limit);
  const items=visible.map(row=>{
    const job=row.jobs[0],artifact=row.media[0];
    const state=job?.state==='succeeded'?(canReadMedia(artifact,ownerId,now)?'ready':'expired'):(job?.state ?? 'draft');
    return {id:row._id,revision:row.revision??1,title:row.title??'',publications:(row.publications??[]).map(p=>({id:p._id,state:p.state,dueAt:p.dueAt?.toISOString()??null,publishedAt:p.publishedAt?.toISOString()??null})),topic:row.topic,createdAt:row.createdAt.toISOString(),state,mediaUrl:state==='ready'?'/api/v1/media/'+artifact._id:null,stage:job?.stage ?? null,cancelRequested:job?.cancelRequested ?? false,
      jobId:job?._id ?? null,expiresAt:artifact?.expiresAt?.toISOString() ?? null};
  });
  return {items,page:{limit,hasMore,nextCursor:hasMore?cursorFor(visible.at(-1),ownerId,until,expires,q,status,secret):null},serverNow:now.toISOString(),filter:{q,status}};
}
