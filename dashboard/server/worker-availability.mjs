// A recent dispatcher check proves the bounded worker route is available even
// when no container is running. This never refreshes an active job's lease.
export async function batchWorkerAvailable(store,role,now=new Date(),options={}){
 const control=await store.workerSlots.findOne({_id:'cloud-run-health',validUntil:{$gt:now}},options);
 return control?.roles?.includes(role)===true;
}
