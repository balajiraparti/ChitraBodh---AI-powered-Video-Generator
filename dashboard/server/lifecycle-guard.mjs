// The production database always supplies accountGuards. Isolated legacy unit
// stores without it exercise only their own service, not lifecycle integration.
export async function touchOwner(store,ownerId,session){
 if(!store.accountGuards)return;
 const row=await store.accountGuards.findOne({_id:ownerId},{session});
 if(row?.state&&row.state!=='active')throw Object.assign(Error('Account deletion in progress'),{code:'ACCOUNT_DELETING'});
 await store.accountGuards.updateOne({_id:ownerId},{$inc:{epoch:1},$setOnInsert:{state:'active'}},{upsert:true,session});
}
export async function ownerDeleted(store,ownerId){
 if(!store.accountGuards)return false;
 return !!await store.accountGuards.findOne({_id:ownerId,state:{$in:['deleting','deleted']}});
}
export const liveProject={status:{$nin:['deleting','deleted']}};
export function inSession(collection,session){
 return new Proxy(collection,{get(target,name){
  const fn=target[name];if(typeof fn!=='function')return fn;
  const optionsAt={findOne:1,insertOne:1,deleteOne:1,deleteMany:1,updateOne:2,updateMany:2,findOneAndUpdate:2}[name];
  if(optionsAt===undefined)return fn.bind(target);
  return (...args)=>{args[optionsAt]={...args[optionsAt],session};return fn.apply(target,args);};
 }});
}
export async function ownerMutation(store,ownerId,work){
 for(let attempt=0;attempt<2;attempt++){
  try{return await store.client.withSession(session=>session.withTransaction(async()=>{
   await touchOwner(store,ownerId,session);return work(session);
  }));}catch(error){if(error.code!==11000||attempt)throw error;}
 }
}
// OAuth exchanges happen outside transactions; each database mutation is fenced.
export function ownerCollection(store,ownerId,collection){
 return new Proxy(collection,{get(target,name){
  if(!['insertOne','updateOne','findOneAndUpdate','deleteOne'].includes(name))return typeof target[name]==='function'?target[name].bind(target):target[name];
  return (...args)=>ownerMutation(store,ownerId,session=>inSession(target,session)[name](...args));
 }});
}
