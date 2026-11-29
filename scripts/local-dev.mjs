import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {config} from 'dotenv';
import {localEnvironment,localCommands} from '../deploy/local.mjs';

process.chdir(fileURLToPath(new URL('..',import.meta.url)));
config({path:'.env',quiet:true});
config({path:'dashboard/.env.local',override:true,quiet:true});
const env=localEnvironment(process.env),all=process.argv.includes('--all');
console.log(`Local dashboard: ${env.BETTER_AUTH_URL}`);
console.log('Uses your configured MongoDB, AI and storage accounts. Existing queued work may be processed when workers start.');
const children=[];let stopping=false;
function stop(code=0){
 if(stopping)return;stopping=true;process.exitCode=code;
 for(const child of children){
  if(child.exitCode!==null||!child.pid)continue;
  if(process.platform==='win32')spawn('taskkill',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore',windowsHide:true});
  else child.kill('SIGTERM');
 }
}
for(const args of localCommands(env.LOCAL_DASHBOARD_PORT,all)){
 const child=spawn(process.execPath,args,{env,stdio:'inherit',windowsHide:true});children.push(child);
 child.on('error',error=>{console.error(`Local process failed: ${error.code||'START_FAILED'}`);stop(1)});
 child.on('exit',code=>{if(!stopping)stop(code||1)});
}
process.on('SIGINT',()=>stop());process.on('SIGTERM',()=>stop());
