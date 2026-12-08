import {readFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {deploymentEnvironment,deploymentCommand} from '../runtime.mjs';
// A read-only Secret Manager volume keeps values out of image/config/logs.
if(process.env.WORKER_SECRET_FILE){
 const values=JSON.parse(readFileSync(process.env.WORKER_SECRET_FILE,'utf8'));
 for(const [key,value] of Object.entries(values))if(typeof value==='string')process.env[key]=value;
}
const role=process.argv[2];
if(role==='dispatcher')await import('./server.mjs');
else{
 const child=spawn(process.execPath,deploymentCommand(role),{env:deploymentEnvironment(process.env),stdio:'inherit'});
 for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>child.kill(signal));
 child.on('error',()=>{console.error('Worker could not start');process.exitCode=1;});
 child.on('exit',code=>{process.exitCode=code??1;});
}
