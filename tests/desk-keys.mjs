// Produce step grid: names, roving focus, keyboard edits and coalesced slider sends, in Chromium.
// Needs Playwright (optional axe-core via AXE=path); exits 0 with a notice when it is absent.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
const require=createRequire(import.meta.url);
let chromium;
try{({chromium}=require('playwright'))}catch{console.log('desk-keys skipped: Playwright not installed');process.exit(0)}
// Served over HTTP: file:// pages fall back from the worklet, which hides the message port.
const html=readFileSync(new URL('../MIDImancy.html',import.meta.url));
const server=createServer((q,r)=>{r.setHeader('content-type','text/html');r.end(html)});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
try{
 const page=await browser.newPage({viewport:{width:1400,height:900}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 // Count production configs posted to the audio thread.
 await page.addInitScript(()=>{
  window.sends=0;const post=MessagePort.prototype.postMessage;
  MessagePort.prototype.postMessage=function(m,...a){if(m?.production)window.sends++;return post.call(this,m,...a)}
 });
 await page.goto('http://127.0.0.1:'+server.address().port+'/#produce');
 await page.waitForSelector('#pdGrid button.on');
 const steps='#pdGrid button:not(.pdname)';
 // (a) every lit step's name contains its visible text (the kick diamond is a symbol, not text)
 const bad=await page.$$eval('#pdGrid button.on',a=>a.filter(b=>b.textContent!=='◆'&&!b.getAttribute('aria-label').includes(b.textContent)).length);
 assert.equal(bad,0);
 // (b) one Tab stop in the grid's steps, and it is the selected step
 const stops=()=>page.$$eval(steps,a=>a.filter(b=>b.tabIndex===0).length);
 assert.equal(await page.$$eval(steps,a=>a.length),112);assert.equal(await stops(),1);
 const where=()=>page.evaluate(()=>{
  const k=[...pdGrid.children].indexOf(document.activeElement);return [Math.floor(k/17)-1,k%17-1]
 });
 await page.focus(steps+'[tabindex="0"]');
 const [r,c]=await where();assert.deepEqual([r,c],[5,0]);
 await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowUp');
 assert.deepEqual(await where(),[4,2]);assert.equal(await stops(),1);
 await page.keyboard.press('ArrowLeft');await page.keyboard.press('ArrowLeft');await page.keyboard.press('ArrowLeft');
 assert.deepEqual(await where(),[4,0]);// clamps at the lane start
 await page.keyboard.press('End');assert.deepEqual(await where(),[4,15]);
 for(let i=0;i<9;i++)await page.keyboard.press('ArrowDown');
 assert.deepEqual(await where(),[6,15]);
 await page.keyboard.press('Home');await page.keyboard.press('ArrowUp');await page.keyboard.press('ArrowRight');
 assert.deepEqual(await where(),[5,1]);
 // Enter and Space toggle and keep focus on the same step; Shift+Enter only inspects
 const state=()=>page.evaluate(()=>document.activeElement.getAttribute('aria-pressed')+document.activeElement.className);
 const pressed=async()=>(await state()).startsWith('true');
 const was=await pressed();
 await page.keyboard.press('Enter');assert.equal(await pressed(),!was);assert.deepEqual(await where(),[5,1]);
 assert.match(await state(),/selected/);assert.equal(await stops(),1);
 await page.keyboard.press('Space');assert.equal(await pressed(),was);assert.deepEqual(await where(),[5,1]);
 await page.keyboard.press('ArrowDown');const before=await pressed();
 await page.keyboard.press('Shift+Enter');
 assert.equal(await pressed(),before);assert.deepEqual(await where(),[6,1]);assert.match(await state(),/selected/);
 assert.match(await page.textContent('#pdEdit b'),/^Slice · 2/);
 // (c) focus and selection are told apart
 const rings=await page.evaluate(()=>{
  const f=document.activeElement,s=getComputedStyle(f).outlineStyle;f.blur();return [s,getComputedStyle(f).outlineStyle]
 });
 assert.notEqual(rings[0],rings[1]);
 // (d) a burst of slider inputs sends at most once per frame, and change flushes the last value
 await page.click('#pdPlay');
 await page.waitForFunction(()=>pdPlay.textContent.includes('Stop'));
 const sent=await page.evaluate(()=>new Promise(done=>{
  const s=document.querySelector('#pdTools input[type=range]'),base=sends;
  for(let i=0;i<40;i++){s.value=i/100;s.dispatchEvent(new Event('input'))}
  const burst=sends-base;
  s.dispatchEvent(new Event('change'));const flushed=sends-base;
  requestAnimationFrame(()=>requestAnimationFrame(()=>done([burst,flushed,sends-base,s.value])))
 }));
 assert.deepEqual(sent.slice(0,3),[0,1,1]);
 await page.click('#pdPlay');
 if(process.env.AXE){
  await page.addScriptTag({content:readFileSync(process.env.AXE,'utf8')});
  const v=await page.evaluate(async()=>(await axe.run('#pdGrid',{runOnly:['label-content-name-mismatch']})).violations.flatMap(x=>x.nodes).length);
  assert.equal(v,0);
 }
 assert.deepEqual(errors,[]);
 console.log('desk keys: names, roving focus, toggle, inspect, focus ring and coalesced sends passed')
}finally{await browser.close();server.close()}
