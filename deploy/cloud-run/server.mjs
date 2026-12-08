import {createServer} from 'node:http';
import {database} from '../../dashboard/server/database.mjs';
import {dispatch} from './dispatcher.mjs';
let running=false;
// Cloud Run IAM rejects unauthenticated callers before this private service.
const server=createServer(async(req,res)=>{
 res.setHeader('Content-Type','application/json');
 if(req.method!=='POST'||req.url!=='/tick'){res.writeHead(404);res.end('{}');return;}
 if(running){res.writeHead(409);res.end('{"error":"BUSY"}');return;}
 running=true;
 try{res.end(JSON.stringify(await dispatch(await database(),process.env)));}
 catch{console.error('Dispatcher unavailable');res.writeHead(503);res.end('{"error":"UNAVAILABLE"}');}
 finally{running=false;}
});
server.listen(Number(process.env.PORT||8080),'0.0.0.0');
process.on('SIGTERM',()=>server.close(()=>process.exit(0)));
