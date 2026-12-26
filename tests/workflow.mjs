// Everyday use: pasted AI replies, keys, interrupted sound, edited notes in the
// arrangement and the loudness match in Boost.
import assert from 'node:assert/strict';
import {openPage} from './lib/page.mjs';
import {split} from './lib/engine.mjs';
const heard={},wait=ms=>new Promise(r=>setTimeout(r,ms));
let audio,dialog=null;
class AudioContext{
 state='suspended';sampleRate=48000;currentTime=0;destination={};audioWorklet={addModule:async()=>{}};
 constructor(){audio=this}
 go(state){if(this.state!==state){this.state=state;this.onstatechange?.()}}
 async resume(){this.go('running')} async suspend(){this.go('suspended')} async close(){this.go('closed')}
 createGain(){const g={gain:{value:1,setTargetAtTime(v){this.value=v}},connect(){}};this.speaker??=g;return g}
}
class AudioWorkletNode{port={postMessage(){}};connect(){}disconnect(){}}
const createLoom=new Function(split('MIDImancy.html')[0]+';return createLoom')();
const {ids,ctx,run,studio}=openPage({AudioContext,AudioWorkletNode,createLoom,Blob,URL,performance,setTimeout,clearTimeout,addEventListener(type,fn){(heard[type]??=[]).push(fn)}},
 ids=>{for(const id of ['play','undo'])ids[id].click=()=>{if(!ids[id].disabled)return ids[id].onclick()}});
ctx.document.querySelector=()=>dialog;

// Replies come wrapped in code fences and sentences.
const body=()=>JSON.stringify({revision:studio.revision(),edits:[{id:17,ticks:342,pitch:74}]},null,1);
const paste=text=>{ids.reply.value=text;ids.reply.oninput();ids.inspect.onclick();return ids.receipt.textContent};
for(const wrap of [s=>s,s=>'```json\n'+s+'\n```',s=>'Here is a variation:\n\n```\n'+s+'\n```\nEnjoy!']){
 assert.match(paste(wrap(body())),/Review the changes/);assert.equal(ids.accept.disabled,false);
 ids.accept.onclick();assert.match(ids.receipt.textContent,/^1 note updated/);assert.equal(studio.read().lead[1].ticks,342);ids.undo.onclick()
}
assert.match(paste('Sorry, I cannot.'),/No JSON found/);assert.match(paste('```json\n{"revision":"x","edits":[{"id":1}'),/damaged or cut off/);assert.match(paste('{"revision":"x","edits":[]}'),/stale/);
assert(ids.accept.disabled);

// Keys. Fields, buttons and dialogs keep theirs.
const press=(key,inside=[],mods={})=>{
 const e={key,target:{closest:s=>s.split(/,(?![^(]*\))/).some(x=>inside.includes(x))||null},preventDefault(){this.defaultPrevented=true},...mods};
 for(const fn of heard.keydown)fn(e);return !!e.defaultPrevented
};
studio.propose([{id:17,ticks:342,pitch:74}]);
assert(!press('z',['textarea'],{ctrlKey:true}));dialog={};assert(!press('z',[],{ctrlKey:true}));dialog=null;
assert(!press('z',[],{ctrlKey:true,shiftKey:true}));assert.equal(studio.read().lead[1].ticks,342);
assert(press('z',[],{metaKey:true}));assert.equal(studio.read().lead[1].ticks,372);
assert(!press(' ',['button']));assert(!press(' ',['textarea']));assert(!press('x'));assert.equal(run('playing'),false);
assert(press(' ',['button','#grid']));await wait(20);assert.equal(run('playing'),true);assert.match(ids.play.textContent,/Pause/);
assert(press(' ',[],{repeat:true}));await wait(20);assert.equal(run('playing'),true);

// The button follows the sound when something else stops or starts it.
audio.go('interrupted');assert.equal(run('playing'),false);assert.match(ids.play.textContent,/Play/);assert.match(ids.status.textContent,/interrupted/);
audio.go('running');assert.equal(run('playing'),true);assert.match(ids.play.textContent,/Pause/);
await ids.play.onclick();assert.equal(run('playing'),false);assert.doesNotMatch(ids.status.textContent,/interrupted/);
await ids.play.onclick();assert.equal(run('playing'),true);

// Edited lead notes stand out in the arrangement, and only in the draft.
const marks=()=>run(`(()=>{const seen=[],keep=draw;draw=()=>[{set fillStyle(c){this.c=c},fillRect(x,y,w,h){if(this.c==='#cdb3ff')seen.push(h)}},1536,350];arrangement();draw=keep;return seen})()`);
assert.equal(marks().length,0);ids.suggest.onclick();assert.deepEqual([...marks()],Array(9).fill(5));
ids.original.onclick();assert.equal(marks().length,0);ids.draft.onclick();assert.equal(marks().length,9);ids.undo.onclick();assert.equal(marks().length,0);

// The meter reads a 997 Hz sine at -20 dBFS in both channels as -20 LUFS.
const meter=ctx.loudnessMeter(),tone=Float32Array.from({length:48000},(_,i)=>.1*Math.sin(2*Math.PI*997*i/48000));meter.add(tone,tone);
assert(Math.abs(meter.read()+20)<.1,meter.read());assert.equal(ctx.loudnessMeter().read(),null);

// Matching turns the louder mix down at the speakers only, and ends with the panel.
const saved=JSON.stringify(studio.session()),settled=async()=>{for(let i=0;i<300&&/Measuring/.test(ids.boostInfo.textContent);i++)await wait(100)};
ids.boostMatch.onclick();assert.equal(ids.boostMatch['aria-checked'],'true');await settled();
const gap=+ids.boostInfo.textContent.match(/([\d.]+) dB louder/)[1];assert(gap>2&&gap<8,ids.boostInfo.textContent);
assert(Math.abs(20*Math.log10(audio.speaker.gain.value)+gap)<.06);
ids.boostPower.onclick();await wait(0);assert.equal(audio.speaker.gain.value,1);ids.boostPower.onclick();await wait(0);assert(audio.speaker.gain.value<1);
ids.boost.onclose();assert.equal(audio.speaker.gain.value,1);assert.equal(ids.boostMatch['aria-checked'],'false');assert.equal(JSON.stringify(studio.session()),saved);
// Closing while it measures leaves the level alone.
ids.boostMatch.onclick();ids.boost.onclose();await wait(100);assert.equal(audio.speaker.gain.value,1);
console.log('Pasted replies, keys, interruptions, edit marks and loudness match ('+gap+' dB) passed.');
