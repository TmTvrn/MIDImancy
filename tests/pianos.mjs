// Modeled pianos in the engine: each of the six, pedals, loops, retriggers, seeking,
// panic, stems, full lists and a module that fails.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {make,render,send,read} from './lib/engine.mjs';
const module=new WebAssembly.Module(zlib.gunzipSync(fs.readFileSync(new URL('../blood/modules/piano.wasm.gz',import.meta.url))));
const bank=new Function(read('src/shared/bank.js')+';return {pianoBank,validPiano,pianoKnobs,pianoPresets}')(),none=()=>Array(7).fill(null);
const row=(id,o={})=>({id,preset:0,room:0,mix:null,gain:0,touch:1,knobs:{},...o}),on=(r,k=1)=>{const a=none();a[k]=r;return a};
const level=[50,75,70,80,100,0],curves=level.map(x=>[[0,x],[32,x]]),start=(e,o)=>e.instantiate({bpm:120,held:level,curves,auto:false,notes:[],...o});
// Level in dB of 50 ms from a time in seconds.
const at=(r,rate,s)=>{let x=0;const a=Math.round(s*rate),n=Math.round(.05*rate);for(let i=a;i<a+n;i++)x+=r.data[2*i]**2+r.data[2*i+1]**2;return 10*Math.log10(x/(2*n)+1e-20)};
assert.equal(bank.pianoBank.length,6);assert.equal(new BloodCount().n,6);
function BloodCount(){const api=new WebAssembly.Instance(module,{}).exports;api.__wasm_call_ctors();this.n=api.bs_piano_model_count();assert.equal(api.bs_piano_knob_count(),bank.pianoKnobs.length)}
for(const rate of [44100,48000]){
 const e=make(rate);
 for(const {id} of bank.pianoBank){
  const pianos=pedals=>({module,routes:on(row(id)),pedals:pedals?on(pedals):none()}),note=[[480,480,60,100,1]];
  const dry=render(start(e,{notes:note,pianos:pianos()}),rate*3);
  let first=0;while(Math.abs(dry.data[2*first])<1e-4)first++;
  // The note is due at half a second, and nothing sounds before it.
  assert(first>=rate/2&&first<rate/2+.001*rate,id+' starts at '+first/rate);
  assert(at(dry,rate,.6)>-30&&at(dry,rate,1.3)<-35,id+' rings and is damped');
  const down=render(start(e,{notes:note,pianos:pianos({64:[[0,127]]})}),rate*3),half=render(start(e,{notes:note,pianos:pianos({64:[[0,64]]})}),rate*3);
  assert(at(down,rate,1.3)>at(half,rate,1.3)+1&&at(half,rate,1.3)>at(dry,rate,1.3)+6,id+' half pedal lies between');
  const again=render(start(e,{notes:note,pianos:pianos()}),rate*3);assert.deepEqual(again.data,dry.data,id+' repeats exactly');
 }
}
const rate=48000,e=make(rate),run=(o,s=3)=>render(start(e,o),rate*s);
const wurli=(pedals,o)=>({module,routes:on(row('wurlitzer_200',o)),pedals:pedals?on(pedals):none()});
{// Sostenuto holds the key that was down, not the one after it.
 const r=run({notes:[[0,240,60,100,1],[480,240,72,100,1]],pianos:wurli({66:[[120,127]]})}),low=run({notes:[[0,240,60,100,1]],pianos:wurli({66:[[120,127]]})}),high=run({notes:[[480,240,72,100,1]],pianos:wurli({66:[[120,127]]})});
 assert(at(low,rate,1.5)>-45&&at(high,rate,1.5)<-60&&at(r,rate,1.5)>-45)}
// Soft pedal and a firm touch both lower the level.
{const n=[[0,480,60,70,1]],plain=run({notes:n,pianos:wurli()},1);
 assert(run({notes:n,pianos:wurli({67:[[0,127]]})},1).rms<plain.rms&&run({notes:n,pianos:wurli(null,{touch:1.7})},1).rms<plain.rms&&run({notes:n,pianos:wurli(null,{gain:-12})},1).rms<plain.rms*.4)}
{// Round the loop: the last key goes up on time, and a pedal left down is lifted at bar 1.
 const song=[[0,120,48,100,1],[15300,300,60,100,1]],p=start(e,{notes:song,pianos:wurli({64:[[960,127]]})});
 send(p,{seek:31});const part=p.pianos.parts[1];render(p,rate);assert.equal(part.down,0);assert.equal(part.want[0],0);
 // A retrigger ends the old note first, and the old end does not cut the new one.
 const two=start(e,{notes:[[0,480,60,100,1],[240,960,60,100,1]],pianos:wurli()});render(two,rate*.6|0);assert.equal(two.pianos.parts[1].down,1);assert(two.pianos.parts[1].ends[60]>0);render(two,rate*.8|0);assert.equal(two.pianos.parts[1].down,0)}
{// Seeking into a held note, under a held pedal, sounds at once.
 const p=start(e,{notes:[[0,7680,60,110,1]],pianos:wurli({64:[[10,127]]})});send(p,{seek:8});const r=render(p,rate);
 assert(at(r,rate,.05)>-35);assert.equal(p.pianos.parts[1].want[0],1);send(p,{panic:true});assert(at(render(p,rate),rate,.5)<-80);
 // Keys and pedals under a hand.
 send(p,{press:{part:1,pitch:64,velocity:100}});assert(at(render(p,rate>>1),rate,.1)>-35);send(p,{lift:{part:1,pitch:64}});send(p,{foot:{part:1,pedal:64,value:0}});render(p,rate>>1);assert(at(render(p,rate),rate,.5)<-60)}
{// More notes at one moment than a block can carry: releases and pedals still get through.
 const many=Array.from({length:400},(_,i)=>[0,60,21+i%88,90,1]),p=start(e,{notes:many,pianos:wurli({64:[[0,127],[120,0]]})});const r=render(p,rate*2);
 assert(r.peak<1&&Number.isFinite(r.rms));assert.equal(p.pianos.parts[1].down,0);console.log('after a full list',at(r,rate,1.8).toFixed(0),'dB');assert(at(r,rate,1.8)<-80)}
{// A stem of a part plays back as the part did, twice round, and its tail rings over the loop.
 const notes=Array.from({length:16},(_,i)=>[i*960,i===15?940:700,48+i*3%24,80+i,1]),pianos=wurli({64:[[14400,127]]}),bpm=240,o={notes,bpm,pianos};
 const whole=start(e,{...o,raw:true,once:true,duration:40,curves:level.map(x=>[[0,x],[40,x]]),pianos:wurli({64:[[14400,127],[15360,0]]})}),s=render(whole,rate*10),left=new Float32Array(s.data.length/2),right=left.slice();
 for(let i=0;i<left.length;i++){left[i]=s.data[2*i];right[i]=s.data[2*i+1]}
 const live=run(o,20),frozen=run({...o,pianos:undefined,stems:{1:{left,right,rate,gain:0}}},20);
 // Each strike has its own small noise, so the second pass is alike in level and the first in every sample.
 const diff=(a,b)=>{let x=0;for(let i=Math.round(a*rate)*2;i<b*rate*2;i++)x=Math.max(x,Math.abs(live.data[i]-frozen.data[i]));return x};
 console.log('stem against live, largest difference',diff(0,7.9).toExponential(1),'then',diff(8.1,15).toExponential(1));assert(diff(0,7.9)<1e-3);
 for(let t=.1;t<15.5;t+=.25)assert(Math.abs(at(live,rate,t)-at(frozen,rate,t))<2||at(live,rate,t)<-50,'level at '+t+': '+at(live,rate,t)+' '+at(frozen,rate,t))}
// Changing instruments under a ringing note does not click.
{const p=start(e,{notes:[[0,7000,60,110,1]],pianos:wurli()});render(p,rate);send(p,{pianos:{routes:none()}});const r=render(p,4800);assert(r.delta<.08,'step '+r.delta)}
{// A module that cannot start leaves the synth playing and says so.
 const said=[],p=start(e,{notes:[[0,480,60,100,1]]});p.port.postMessage=m=>said.push(m);send(p,{pianos:{module:new WebAssembly.Module(Uint8Array.of(0,97,115,109,1,0,0,0)),routes:on(row('jazz_grand'))}});
 assert.equal(said[0].blood,'piano');send(p,{reset:true});assert(render(p,4800).rms>1e-4)}
// The dial defaults and ranges are the ones the module has.
for(const [,own] of bank.pianoPresets)for(const k in own)assert(own[k]>=bank.pianoKnobs[k][2]&&own[k]<=bank.pianoKnobs[k][3]);
for(const bad of [null,{},row('grand'),row('jazz_grand',{preset:9}),row('jazz_grand',{knobs:{16:1}}),row('jazz_grand',{knobs:{0:2}}),row('jazz_grand',{gain:NaN}),row('jazz_grand',{touch:0})])assert(!bank.validPiano(bad));
// Seven of the largest fit in the memory the module starts with. Growing would slow the engine.
{const api=new WebAssembly.Instance(module,{}).exports;api.__wasm_call_ctors();const memory=api.memory.buffer;
 for(let k=0;k<6;k++)for(const h of Array.from({length:7},()=>api.bs_piano_create(k,96000,128,0,0,-1,1n)))api.bs_piano_destroy(h);
 assert.equal(api.memory.buffer,memory,'The module grew its memory')}
console.log('Pianos: onset, pedals, loop, retrigger, seek, panic, overflow, stem and failure passed.');
