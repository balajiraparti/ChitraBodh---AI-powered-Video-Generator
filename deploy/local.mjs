export function localEnvironment(env){
 const port=env.LOCAL_DASHBOARD_PORT||'3000';
 if(!/^\d+$/.test(port)||+port<1||+port>65535)throw Error('LOCAL_DASHBOARD_PORT must be 1–65535');
 const origin=`http://127.0.0.1:${port}`;
 return {...env,NODE_ENV:'development',LOCAL_DASHBOARD_PORT:port,BETTER_AUTH_URL:origin,CHITRABODH_PUBLIC_URL:origin};
}
export function localCommands(port,all=false){
 const commands=[['node_modules/next/dist/bin/next','dev','dashboard','--webpack','--hostname','127.0.0.1','--port',port]];
 if(all)commands.push(['--import','tsx','scripts/storyboard-worker.mjs'],['--import','tsx','scripts/generation-worker.mjs']);
 return commands;
}
