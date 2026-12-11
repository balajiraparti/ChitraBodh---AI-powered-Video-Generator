// Run against a local dashboard: npm install --prefix .local-runs/ui-qa --no-save playwright
// Then: node tests/landing-video.browser.mjs (Chrome installed; LANDING_TEST_URL optional).
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require(require.resolve('playwright',{paths:[process.cwd()+'/.local-runs/ui-qa']}));
const base=process.env.LANDING_TEST_URL||'http://localhost:4174/';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,channel:'chrome'});
const checks=[];
try{
 const context=await browser.newContext({viewport:{width:1440,height:1000}});
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 let mediaRequests=0;page.on('request',r=>{if(r.url().endsWith('.mp4'))mediaRequests++});
 await page.goto(base,{waitUntil:'networkidle'});
 const video=page.locator('.scene-study video'),figure=page.locator('.scene-study'),frame=page.locator('.scene-study-frame');
 await page.getByRole('button',{name:'Watch with sound',exact:true}).waitFor();
 assert.equal(mediaRequests,0);checks.push('No video download on initial load');
 if(process.env.CAPTURE_LANDING)await page.screenshot({path:'.local-runs/landing-desktop.png',fullPage:false});
 await frame.hover();await page.waitForTimeout(50);await page.locator('h1').hover();await page.waitForTimeout(300);assert.equal(mediaRequests,0);checks.push('Passing the pointer across the preview does not fetch video');
 await frame.hover();await page.waitForTimeout(1000);
 assert.equal(await figure.getAttribute('data-mode'),'preview');assert.equal(await video.evaluate(v=>v.muted),true);assert.equal(await video.evaluate(v=>v.paused),false);
 checks.push('Hover starts muted playback');
 await page.waitForTimeout(4200);assert.equal(await figure.getAttribute('data-mode'),'idle');assert.equal(await video.evaluate(v=>v.paused),true);checks.push('Preview stops automatically after four seconds');
 await page.locator('h1').hover();await frame.hover();await page.waitForTimeout(500);await page.locator('h1').hover();assert.equal(await video.evaluate(v=>v.paused),true);checks.push('Pointer exit stops preview');
 await frame.hover();await page.waitForTimeout(500);await page.getByRole('button',{name:'Stop preview',exact:true}).focus();await page.keyboard.press('Enter');assert.equal(await page.locator('[data-watch]').evaluate(el=>el===document.activeElement),true);checks.push('Stopping preview preserves keyboard focus');
 const watch=page.getByRole('button',{name:'Watch with sound',exact:true});await watch.focus();await page.keyboard.press('Enter');await page.waitForTimeout(300);
 assert.equal(await figure.getAttribute('data-mode'),'watch');assert.equal(await video.evaluate(v=>v.muted),false);assert.equal(await video.evaluate(v=>v.controls),true);assert.equal(await video.evaluate(v=>v.paused),false);
 await page.locator('h1').hover();assert.equal(await video.evaluate(v=>v.paused),false);checks.push('Keyboard starts audible playback; native controls remain; pointer exit does not interrupt');
 await page.getByRole('button',{name:'Pause video',exact:true}).click();assert.equal(await video.evaluate(v=>v.paused),true);
 await page.getByRole('button',{name:'Resume video',exact:true}).click();await page.locator('.landing-details').scrollIntoViewIfNeeded();await page.waitForTimeout(400);assert.equal(await video.evaluate(v=>v.paused),true);checks.push('Pause/resume and offscreen suspension work');
 await page.emulateMedia({reducedMotion:'reduce'});await page.reload({waitUntil:'networkidle'});await frame.hover();await page.waitForTimeout(500);assert.equal(await figure.getAttribute('data-mode'),'idle');assert.equal(await frame.evaluate(el=>getComputedStyle(el).transform),'none');checks.push('Reduced motion disables hover playback and frame movement');
 await page.getByRole('button',{name:'Watch with sound',exact:true}).click();await page.waitForTimeout(300);assert.equal(await video.evaluate(v=>v.paused),false);checks.push('Reduced motion keeps deliberate playback available');
 await context.close();
 const mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const mp=await mobile.newPage();await mp.goto(base,{waitUntil:'networkidle'});
 assert.equal(await mp.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);if(process.env.CAPTURE_LANDING)await mp.screenshot({path:'.local-runs/landing-mobile.png',fullPage:true});assert.equal(await mp.getByText('Hover for a silent preview',{exact:true}).count(),0);
 await mp.getByRole('button',{name:'Watch with sound',exact:true}).tap();await mp.waitForTimeout(300);assert.equal(await mp.locator('video').evaluate(v=>v.playsInline&&!v.paused),true);checks.push('390px mobile layout has no overflow; tap starts inline playback');
 await mobile.close();
 const narrow=await browser.newContext({viewport:{width:320,height:740},isMobile:true,hasTouch:true});const np=await narrow.newPage();await np.goto(base,{waitUntil:'networkidle'});assert.equal(await np.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);checks.push('320px layout has no horizontal overflow');await narrow.close();
 const saver=await browser.newContext({viewport:{width:1440,height:1000}});await saver.addInitScript(()=>Object.defineProperty(navigator,'connection',{value:{saveData:true},configurable:true}));const sp=await saver.newPage();await sp.goto(base,{waitUntil:'networkidle'});await sp.locator('.scene-study-frame').hover();await sp.waitForTimeout(500);assert.equal(await sp.locator('.scene-study').getAttribute('data-mode'),'idle');checks.push('Data saver prevents automatic video requests');await saver.close();
 const broken=await browser.newContext();const bp=await broken.newPage();await bp.route('**/media/water-cycle.mp4',route=>route.abort());await bp.goto(base,{waitUntil:'networkidle'});await bp.getByRole('button',{name:'Watch with sound',exact:true}).click();await bp.getByRole('status').filter({hasText:/could not/}).waitFor();assert.equal(await bp.getByRole('link',{name:/Open video/}).isVisible(),true);checks.push('Media failure shows a readable recovery message and direct link');await broken.close();
 const delayed=await browser.newContext({viewport:{width:1440,height:1000}});await delayed.addInitScript(()=>{const original=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){return new Promise((resolve,reject)=>setTimeout(()=>original.call(this).then(resolve,reject),500))}});const dp=await delayed.newPage();await dp.goto(base,{waitUntil:'networkidle'});await dp.locator('.scene-study-frame').hover();await dp.waitForTimeout(300);await dp.locator('h1').hover();await dp.waitForTimeout(1000);assert.equal(await dp.locator('video').evaluate(v=>v.paused),true);assert.equal(await dp.locator('.scene-study').getAttribute('data-mode'),'idle');checks.push('A late playback promise cannot restart an abandoned hover');await delayed.close();
 assert.deepEqual(errors,[]);checks.push('No desktop runtime errors');
 console.log(JSON.stringify({passed:checks},null,2));
}finally{await browser.close()}
