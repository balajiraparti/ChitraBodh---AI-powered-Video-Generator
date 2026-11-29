import test from 'node:test';
import assert from 'node:assert/strict';
import {localEnvironment,localCommands} from '../deploy/local.mjs';
test('local startup replaces stale tunnel origins without changing credentials or remote deployment environment',()=>{
 const source={BETTER_AUTH_URL:'https://expired.trycloudflare.com',CHITRABODH_PUBLIC_URL:'https://production.example',MONGODB_URI:'test-uri',BETTER_AUTH_SECRET:'test-secret',INSTAGRAM_REDIRECT_URI:'https://production.example/callback'};
 const env=localEnvironment(source);
 assert.equal(env.BETTER_AUTH_URL,'http://127.0.0.1:3000');assert.equal(env.CHITRABODH_PUBLIC_URL,env.BETTER_AUTH_URL);
 assert.equal(env.MONGODB_URI,source.MONGODB_URI);assert.equal(env.BETTER_AUTH_SECRET,source.BETTER_AUTH_SECRET);assert.equal(env.INSTAGRAM_REDIRECT_URI,source.INSTAGRAM_REDIRECT_URI);
 assert.equal(source.BETTER_AUTH_URL,'https://expired.trycloudflare.com');
 assert.equal(localEnvironment({LOCAL_DASHBOARD_PORT:'3001'}).BETTER_AUTH_URL,'http://127.0.0.1:3001');
 for(const port of ['0','65536','abc','3000 --hostname 0.0.0.0'])assert.throws(()=>localEnvironment({LOCAL_DASHBOARD_PORT:port}));
});
test('local all-in-one starts both processing workers without automatically publishing Instagram posts',()=>{
 assert.equal(localCommands('3000').length,1);
 const commands=localCommands('3000',true);assert.equal(commands.length,3);
 assert.ok(commands.some(c=>c.includes('scripts/storyboard-worker.mjs')));assert.ok(commands.some(c=>c.includes('scripts/generation-worker.mjs')));
 assert.ok(!commands.flat().includes('scripts/publishing-worker.mjs'));
});
