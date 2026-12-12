import {MongoClient} from 'mongodb';

let pending;
export function database(){
  return pending ??= connect().catch(error=>{pending=undefined;throw error});
}
async function connect(){
  if(!process.env.MONGODB_URI)throw Error('MONGODB_URI is required');
  const client=new MongoClient(process.env.MONGODB_URI,{serverSelectionTimeoutMS:5000});
  const db=client.db();
  const store={client};
  for(const name of ['accountGuards','lifecycleJobs','jobs','versions','projects','artifacts','workerSlots','preferences','instagramConnections','publishJobs','publishPayloads','mediaGrants'])store[name]=db.collection(name);
  for(const name of ['ideaCommands','ideaLocks','ideaPayloads','revisionInputs','revisionPlans','storyboardHeads','storyboardSnapshots','storyboardOperations','storyboardReceipts','approvedStoryboards'])store[name]=db.collection(name);
  try{
    await Promise.all([
      store.lifecycleJobs.createIndex({ownerId:1,scope:1,projectId:1},{unique:true}),
      store.lifecycleJobs.createIndex({state:1,lastAttemptAt:1,createdAt:1}),
      store.storyboardOperations.createIndex({ownerId:1,boardId:1},{unique:true,partialFilterExpression:{active:true}}),
      store.storyboardHeads.createIndex({ownerId:1,topicHash:1}),
      store.storyboardOperations.createIndex({active:1,state:1,leaseUntil:1,createdAt:1}),
      store.storyboardSnapshots.createIndex({boardId:1,revision:1},{unique:true}),
      store.storyboardSnapshots.createIndex({ownerId:1,_id:1}),
      store.publishJobs.createIndex({ownerId:1,key:1},{unique:true}),
      store.publishJobs.createIndex({ownerId:1,artifactId:1,accountIdSnapshot:1},{unique:true,partialFilterExpression:{duplicateBlocked:true}}),
      store.publishJobs.createIndex({ownerId:1,mode:1,createdAt:-1,_id:-1}),
      store.publishJobs.createIndex({projectId:1,ownerId:1,state:1,createdAt:-1,_id:-1}),
      store.publishJobs.createIndex({state:1,nextRunAt:1,leaseUntil:1}),
      store.publishJobs.createIndex({ownerId:1,artifactId:1,createdAt:-1,_id:-1}),
      store.publishPayloads.createIndex({expiresAt:1},{expireAfterSeconds:0}),
      store.mediaGrants.createIndex({expiresAt:1},{expireAfterSeconds:0}),
      ...['ideaCommands','ideaLocks','ideaPayloads','revisionInputs','revisionPlans','storyboardHeads','storyboardSnapshots','storyboardOperations','storyboardReceipts','approvedStoryboards'].map(name=>store[name].createIndex({expiresAt:1},{expireAfterSeconds:0})),
      store.jobs.createIndex({ownerId:1,key:1},{unique:true}),
      store.jobs.createIndex({ownerId:1},{unique:true,partialFilterExpression:{active:true}}),
      store.jobs.createIndex({state:1,createdAt:1,_id:1}),
      store.projects.createIndex({ownerId:1,createdAt:-1,_id:-1}),
      store.jobs.createIndex({projectId:1,ownerId:1,createdAt:-1,_id:-1}),
      store.projects.createIndex({ownerId:1,status:1,updatedAt:-1,_id:-1}),
      store.artifacts.createIndex({expiresAt:1,state:1}),
      db.collection('auth_limits').createIndex({expiresAt:1},{expireAfterSeconds:0}),
      ...[['user','email'],['verification','identifier'],['session','token']].map(([name,key])=>db.collection(name).createIndex({[key]:1},{unique:true}))
    ]);
    // Install per-board protection before removing the previous account-wide lock.
    // Old application instances must be stopped during rollout.
    try{await store.storyboardOperations.dropIndex('ownerId_1');}catch(error){if(![26,27].includes(error.code))throw error;}
    return {...store,db};
  }catch(error){await client.close();throw error;}
}
