import {test} from 'node:test';
import assert from 'node:assert/strict';
import {deploymentOpen,executionActive,dispatch,roles} from '../deploy/cloud-run/dispatcher.mjs';
import {batchWorkerAvailable} from '../dashboard/server/worker-availability.mjs';

test('deployment window fails closed when absent, invalid or expired',()=>{
 const now=new Date('2026-12-08T00:00:00Z');
 for(const value of [undefined,'invalid','2026-12-07T00:00:00Z'])assert.equal(deploymentOpen({WORKERS_ENABLED_UNTIL:value},now),false);
 assert.equal(deploymentOpen({WORKERS_ENABLED_UNTIL:'2026-12-09T00:00:00Z'},now),true);
});
test('pending or running executions block launch, including subsequent pages',async()=>{
 let calls=0;
 assert.equal(await executionActive(async()=>++calls===1?{executions:[{completionTime:'done'}],nextPageToken:'next'}:{executions:[{createTime:'pending'}]},'job'),true);
 assert.equal(calls,2);
 assert.equal(await executionActive(async()=>({executions:[{completionTime:'done'}]}),'job'),false);
 await assert.rejects(()=>executionActive(async()=>{throw Error('unavailable')},'job'));
});
function fakeStore(){
 const rows=new Map(),health=[];
 const control={findOne:async f=>rows.get(f._id),updateOne:async(f,u)=>{
  if(!rows.has(f._id))rows.set(f._id,{_id:f._id,...u.$setOnInsert});
 },findOneAndUpdate:async(f,u)=>{
  const row=rows.get(f._id);
  if(!row||(f.until&&row.until>f.until.$lte)||(f.count&&row.count>=f.count.$lt))return null;
  Object.assign(row,u.$set);if(u.$inc)row.count+=u.$inc.count;return row;
 }};
 return {rows,health,db:{collection:()=>control},workerSlots:{deleteOne:async()=>health.push('deleted'),updateOne:async(f,u)=>health.push(u.$set)},
 jobs:{findOne:async()=>({_id:'pending'})},storyboardOperations:{findOne:async()=>null},publishJobs:{findOne:async()=>null}};
}
const env={GCP_PROJECT:'test-project',GCP_REGION:'us-central1',WORKERS_ENABLED_UNTIL:'2026-12-15T00:00:00Z'};
test('dispatcher avoids idle AI jobs, enforces launch locks and daily caps',async()=>{
 const store=fakeStore(),now=new Date('2026-12-08T00:00:00Z'),runs=[];
 const request=async(path)=>{if(path.endsWith(':run'))runs.push(path);return {};};
 await dispatch(store,env,request,now);
 assert.equal(runs.length,2); // video and periodic cleanup
 await dispatch(store,env,request,now);assert.equal(runs.length,2);
 store.rows.set('budget:2026-12-08:generation',{count:roles.generation.limit});
 const result=await dispatch(store,env,request,new Date(+now+100000));
 assert.ok(result.blocked.includes('generation'));assert.ok(!result.available.includes('generation'));
});
test('ambiguous launch consumes allowance and is not immediately retried',async()=>{
 const store=fakeStore(),now=new Date('2026-12-08T00:00:00Z');let calls=0;
 const request=async(path)=>{if(path.endsWith(':run')){calls++;throw Error('timeout');}return {};};
 await dispatch(store,env,request,now);await dispatch(store,env,request,now);
 assert.equal(calls,2);assert.equal(store.rows.get('budget:2026-12-08:generation').count,1);
});
test('expired dispatcher clears readiness without any provider calls',async()=>{
 const store=fakeStore();const result=await dispatch(store,{},()=>{throw Error('must not call')});
 assert.equal(result.status,'paused');assert.deepEqual(store.health,['deleted']);
});
test('batch availability only accepts a fresh role-scoped readiness record',async()=>{
 const now=new Date();let filter;
 const store={workerSlots:{findOne:async f=>{filter=f;return {roles:['storyboard']}}}};
 assert.equal(await batchWorkerAvailable(store,'generation',now),false);
 assert.equal(await batchWorkerAvailable(store,'storyboard',now),true);
 assert.equal(filter.validUntil.$gt,now);
});
