import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mouthAt} from '../../js/core/lipsync.js';
const base=process.env.SEG7_URL||'http://localhost:8717';
const data=JSON.parse(readFileSync(new URL('../../assets/lipsync/narrator.json',import.meta.url)));
const b=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required','--mute-audio']});
try{
 const p=await b.newPage({viewport:{width:1400,height:1000}}),errors=[];
 p.on('pageerror',e=>errors.push(String(e)));
 await p.goto(base+'/narrator-preview.html');await p.waitForSelector('[data-lipsync="ready"]');
 await p.evaluate(()=>window.narratorPreview.audio.play());
 const samples=[];
 for(let i=0;i<30;i++){
  await p.waitForTimeout(80);
  samples.push(await p.evaluate(()=>{const {audio,figure}=window.narratorPreview;return {time:audio.currentTime,shape:figure.dataset.mouth}}));
 }
 assert.ok(new Set(samples.map(s=>s.shape)).size>=4,'several different phonetic poses while speaking');
 const cues=data.clips['s71.n.intro'].mouthCues;
 assert.ok(samples.filter(s=>[s.time-0.04,s.time,s.time+0.04].some(t=>mouthAt(cues,t,true)===s.shape)).length>=27,'poses follow audio clock');
 await p.evaluate(()=>window.narratorPreview.audio.pause());await p.waitForTimeout(80);
 assert.equal(await p.locator('.narrator-figure').getAttribute('data-mouth'),'X','pause rests');
 const cue=cues.find(c=>c.value==='D'&&c.end-c.start>0.1);
 await p.evaluate(t=>{const a=window.narratorPreview.audio;a.currentTime=t;return a.play()},cue.start+0.02);
 await p.waitForTimeout(30);
 assert.equal(await p.locator('.narrator-figure').getAttribute('data-mouth'),'D','seek selects correct cue');
 await p.evaluate(()=>{window.narratorPreview.media.clipId='s71.meera.fast'});await p.waitForTimeout(50);
 assert.equal(await p.locator('.narrator-figure').getAttribute('data-mouth'),'X','other speaker stays still');
 await p.evaluate(()=>{window.narratorPreview.media.clipId='s71.n.intro';window.narratorPreview.audio.pause()});
 await p.screenshot({path:'tests/e2e/screenshots/narrator-preview-desktop.png'});
 for(const viewport of [{width:390,height:844},{width:1440,height:810}]){
  await p.setViewportSize(viewport);
  const ratios=await p.locator('.narrator-rig').evaluate(el=>{const b=el.getBoundingClientRect(),m=el.querySelector('.narrator-mouth').getBoundingClientRect();return {x:(m.x-b.x)/b.width,y:(m.y-b.y)/b.height,w:m.width/b.width,h:m.height/b.height,overflow:document.documentElement.scrollWidth>innerWidth}});
  assert.ok(Math.abs(ratios.x-479/1122)<0.002 && Math.abs(ratios.y-376/1402)<0.002,'mouth stays aligned');assert.equal(ratios.overflow,false,'no horizontal overflow');
 }
 await p.setViewportSize({width:390,height:844});await p.screenshot({path:'tests/e2e/screenshots/narrator-preview-mobile.png',fullPage:true});
 // A failed rig fetch must retain the existing still image and usable audio.
 const fail=await b.newPage();await fail.route('**/lipsync/narrator.json',r=>r.fulfill({status:404,body:'missing'}));
 await fail.goto(base+'/narrator-preview.html');await fail.waitForSelector('[data-lipsync="unavailable"]');
 assert.ok(await fail.locator('.narrator-figure img').evaluate(i=>i.naturalWidth>0));
 assert.equal(await fail.locator('.narrator-mouth').count(),0);await fail.close();
 // Exercise the real Media controller in an actual lesson opening.
 const app=await b.newPage({viewport:{width:1440,height:810}});
 app.on('pageerror',e=>errors.push(String(e)));
 await app.goto(base+'/?speech=typed#/stage/7.2');
 await app.waitForSelector('.opening [data-lipsync="ready"]');
 await app.waitForFunction(()=>document.querySelector('.opening .narrator-figure')?.dataset.mouth!=='X');
 await app.waitForFunction(()=>Number(getComputedStyle(document.querySelector('.opening .narrator-figure')).opacity)>0.99);
 await app.waitForTimeout(200);
 await app.screenshot({path:'tests/e2e/screenshots/narrator-in-lesson.png'});
 await app.evaluate(()=>window.__seg7.media.stop());await app.waitForTimeout(60);
 assert.equal(await app.locator('.opening .narrator-figure').getAttribute('data-mouth'),'X','Media.stop rests');
 await app.evaluate(()=>{window.__seg7.media.play('s72.n.intro').catch(()=>{})});
 await app.waitForFunction(()=>document.querySelector('.opening .narrator-figure')?.dataset.mouth!=='X');
 await app.getByRole('button',{name:'Pause',exact:true}).click();await app.waitForTimeout(60);
 assert.equal(await app.locator('.opening .narrator-figure').getAttribute('data-mouth'),'X','shared clock pause rests');
 await app.getByRole('button',{name:'Resume',exact:true}).click();
 await app.waitForFunction(()=>document.querySelector('.opening .narrator-figure')?.dataset.mouth!=='X');
 await app.evaluate(()=>{window.testAbort=new AbortController();window.__seg7.media.play('s72.n.intro',{signal:window.testAbort.signal}).catch(()=>{})});
 await app.waitForFunction(()=>document.querySelector('.opening .narrator-figure')?.dataset.mouth!=='X');
 await app.evaluate(()=>window.testAbort.abort());await app.waitForTimeout(60);
 assert.equal(await app.locator('.opening .narrator-figure').getAttribute('data-mouth'),'X','abort rests');
 await app.evaluate(()=>{window.__seg7.media.play('s72.n.intro').catch(()=>{})});
 await app.waitForFunction(()=>window.__seg7.media.audio.readyState>=3 && !window.__seg7.media.audio.paused);
 await app.evaluate(()=>{const a=window.__seg7.media.audio;a.currentTime=a.duration-0.08});
 await app.waitForFunction(()=>window.__seg7.media.audio.ended);
 await app.waitForTimeout(50);
 assert.equal(await app.locator('.opening .narrator-figure').getAttribute('data-mouth'),'X','natural completion rests');
 await app.close();
 assert.deepEqual(errors,[]);
 console.log('PASS: audio-clock sync, distinct poses, pause, seeking, other speakers, responsive alignment, missing asset fallback.');
}finally{await b.close()}
