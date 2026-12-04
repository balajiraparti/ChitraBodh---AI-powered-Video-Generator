import {config} from 'dotenv';
config({path:'dashboard/.env.local',quiet:true});
const {database}=await import('../dashboard/server/database.mjs');
const {artifactStorage}=await import('../dashboard/server/filebase.mjs');
const {cleanupLifecycle}=await import('../dashboard/server/lifecycle.mjs');
const {cleanupMedia}=await import('../dashboard/server/media.mjs');
const store=await database();

let stop=false;
process.on('SIGINT',()=>{stop=true});
process.on('SIGTERM',()=>{stop=true});
try{
  while(!stop){
    try{await cleanupLifecycle(store,artifactStorage);await cleanupMedia(store,artifactStorage);}catch{console.error('Cleanup unavailable; retrying');}
    if(process.argv.includes('--once'))break;
    await new Promise(r=>setTimeout(r,15000));
  }
}finally{await store.client.close();}
