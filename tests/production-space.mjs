// Processor-only tests. Exercise the same unbundled sources as the worklet.
import assert from 'node:assert/strict';
import {read} from './lib/engine.mjs';
const {StepTimeline,OrbitSpace}=new Function(read('src/engine/dsp.js')+read('src/engine/produce/timeline.js')+read('src/engine/produce/orbit-space.js')+';return {StepTimeline,OrbitSpace}')();

const rows=[Array(32).fill(80),new Uint8Array(32).fill(80),Array(32).fill(80)];
const timing=new Int8Array(32);
timing[1]=10;timing[2]=-10;
const config={rows,bars:2,bpm:120,timing,automation:{
 depth:[0,null,1],sweep:new Float32Array([.25,.75]),level:[.5]
}};
const seq=new StepTimeline(config,48000);
assert.equal(seq.frames,192000);
assert.equal(seq.stepFrames,6000);
assert.equal(seq.events.length,96);
assert.deepEqual(seq.events.slice(3,9).map(e=>e.frame),[6480,6480,6480,11520,11520,11520]);
assert.equal(seq.value('missing',50,.4),.4);
assert.equal(seq.value('level',185000),.5);
assert.equal(seq.value('sweep',3000),.5);
assert.equal(seq.value('depth',3000),.15625);
assert.equal(seq.value('depth',12000),1);
assert.equal(seq.value('depth',102000),.5);
assert.equal(seq.value('depth',-1),seq.value('depth',seq.frames-1));
assert.equal(seq.value('depth',seq.frames),0);
const locked=seq.events.filter(e=>e.row<2);
seq.configure({swing:1,human:1,transition:1});
assert.deepEqual(seq.events.filter(e=>e.row<2),locked);
assert.deepEqual(seq.events,new StepTimeline(seq.config,48000).events);
const free=seq.events.filter(e=>e.row===2);
assert(free[1].frame>locked[2].frame);
assert(free.at(-1).velocity>80);
seq.configure({rows:[[],[],rows[2]]});
assert.deepEqual(seq.events,free);
seq.configure({rows,locked:[],human:0,swing:1,transition:0});
assert.equal(seq.events[3].frame,8480);
assert(rows.every(row=>row.every(v=>v===80)));
const fast=new StepTimeline({bars:8,bpm:239,swing:1,human:1,locked:[],
 rows:[new Uint8Array(128).fill(127)],timing:Array.from({length:128},(_,i)=>i%2?75:-75)},44100);
assert.equal(fast.frames,Math.round(128*15*44100/239));
fast.events.forEach((e,i)=>{
 assert.equal(e.step,i);
 assert(e.frame>=0&&e.frame<fast.frames&&e.velocity<=127);
 if(i)assert(e.frame>fast.events[i-1].frame)
});

const dry={delay:0,room:0,hall:0,motion:0};
for(const rate of [44100,48000,96000]){
 const fx=new OrbitSpace(rate,120,dry);
 fx.process(.24,-.13);
 assert.equal(fx.left,.24);assert.equal(fx.right,-.13);
 fx.reset();
 const tap=Math.round(.75*rate/2);
 // A single throw with regular sends closed. Its feedback alternates sides.
 for(let i=0;i<=tap*2;i++){
  const hit=+(i===0);
  fx.process(hit,hit,0,hit);
  if(i&&i<tap)assert.equal(Math.abs(fx.left)+Math.abs(fx.right),0);
  if(i===tap)assert(fx.left>fx.right&&fx.right>0);
  if(i===tap*2)assert(fx.right>fx.left&&fx.left>0)
 }
 function impulse(key){
  fx.configure({...dry,[key]:1});
  fx.reset();
  let first=0,late=0,side=0;
  for(let i=0;i<2*rate;i++){
   const hit=+(i===0);
   fx.process(hit,hit,hit);
   const {left,right}=fx;
   if(!first&&i&&(left||right))first=i;
   side+=(left-right)**2;
   if(i>1.5*rate)late+=left**2+right**2
  }
  assert(side>.001);
  return {first,late}
 }
 const room=impulse('room'),hall=impulse('hall');
 assert(room.first<hall.first&&room.late<1e-8&&hall.late>1e-5);
 function motionWidth(hz){
  fx.configure({...dry,motion:1});
  fx.reset();
  let side=0;
  for(let i=0;i<rate;i++){
   const x=Math.sin(2*Math.PI*i*hz/rate);
   fx.process(x,x);
   side+=(fx.left-fx.right)**2
  }
  return side/rate
 }
 const high=motionWidth(1100);
 assert(high>.01&&motionWidth(40)<.1*high);
 fx.configure({motion:1,room:1,hall:1,delay:1,tone:1,feedback:1});
 fx.reset();
 let peak=0;
 for(let i=0;i<rate*3;i++){
  if(i===rate)fx.configure({beats:.5},146);
  if(i===rate+1)fx.configure({beats:.25},132);
  const x=.25*Math.sin(2*Math.PI*i*361/rate);
  fx.process(x,x,1,1);
  peak=Math.max(peak,Math.abs(fx.left),Math.abs(fx.right))
 }
 assert(peak>.25&&peak<4);
 fx.reset();fx.process(0,0);
 assert.equal(fx.left,0);assert.equal(fx.right,0);
 console.log(rate,'timing, automation, delay and spatial checks passed')
}
