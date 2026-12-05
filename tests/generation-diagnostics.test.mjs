import test from 'node:test';
import assert from 'node:assert/strict';
import {safeDiagnostic,validationCategory} from '../scripts/generation-diagnostics.mjs';
test('timeouts and invalid plans have actionable safe diagnostics',()=>{
 assert.equal(safeDiagnostic(new DOMException('Planning deadline exceeded','TimeoutError'),'Planning scenes').code,'TIMEOUT');
 assert.equal(validationCategory(new Error('Planning deadline exceeded')),'provider_timeout');
 assert.equal(validationCategory(new Error('FreeModel returned an incomplete scene plan.')),'incomplete_output');
 assert.equal(safeDiagnostic({candidate:{private:true},message:'private narration'},'Planning scenes').code,'STORYBOARD_INVALID');
});
test('diagnostics allow only fixed categories and provider metadata',()=>{
 const error={provider:'Gemini',status:503,message:'secret key and topic',stack:'secret',candidate:{private:true}};
 assert.deepEqual(safeDiagnostic(error,'Planning scenes'),{code:'GEMINI_503',stage:'Planning scenes',provider:'Gemini',status:503});
 assert.equal(validationCategory({message:'private objects overlap'}),'object_layout');
 assert.equal(safeDiagnostic({code:'private-topic'},'private-topic').code,'GENERATION_FAILED');
});
