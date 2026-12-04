import test from 'node:test';
import assert from 'node:assert/strict';
import {VOICES,isSupportedVoice} from '../src/voices';
// @ts-ignore Server module is JavaScript.
import {narratorChoices,narratorVoiceId} from '../dashboard/server/narrators.mjs';
test('only Will and Matilda are offered and legacy saved choices resolve consistently',()=>{
 const choices=narratorChoices();
 assert.deepEqual(choices.map((v:any)=>v.name),['Will','Matilda']);
 assert.deepEqual(choices.map((v:any)=>narratorVoiceId(v.id)),VOICES.map(v=>v.id));
 assert.ok(choices.every((v:any)=>v.available));
 assert.equal(narratorVoiceId('adam'),'bIHbv24MWmeRgasZH58o');
 assert.equal(narratorVoiceId('monika-sogam'),'XrExE9yKIg1WjnnlVkGX');
 assert.throws(()=>narratorVoiceId('unknown'));
 assert.equal(isSupportedVoice('pNInz6obpgDQGcFmaJgB'),false);
 assert.equal(isSupportedVoice('C3aqZfd4M0h7Ys5tWGIS'),false);
});
