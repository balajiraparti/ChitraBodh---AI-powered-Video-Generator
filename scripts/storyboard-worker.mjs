import {config} from 'dotenv';
import {finiteWorker} from './worker-mode.mjs';
config({path:'.env',quiet:true});config({path:'dashboard/.env.local',override:true,quiet:true});
const {database}=await import('../dashboard/server/database.mjs');
const {processStoryboard}=await import('../dashboard/server/storyboards.mjs');
const {inferStoryboard}=await import('./storyboard-inference.mjs');
const store=await database();let stopping=false;
process.on('SIGINT',()=>{stopping=true});process.on('SIGTERM',()=>{stopping=true});
const heartbeat=()=>store.workerSlots.updateOne({_id:'storyboard-health'},{$set:{heartbeatAt:new Date()}},{upsert:true});
await heartbeat();
const pulse=setInterval(()=>heartbeat().catch(()=>console.error('Storyboard heartbeat failed')),10000);
console.log('Storyboard worker ready.');
try{while(!stopping){
 const worked=await processStoryboard(store,inferStoryboard);
 if(finiteWorker)break;
 if(!worked)await new Promise(r=>setTimeout(r,1000));
}}finally{clearInterval(pulse);await store.client.close();}
