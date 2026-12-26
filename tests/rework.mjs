// Only numeric probes, no audio files. Run with node tests/rework.mjs.
import assert from 'node:assert/strict';
import {read} from './lib/engine.mjs';
const factory=new Function('sampleRate',read('src/engine/dsp.js')+read('src/engine/produce/rework.js')+';return Rework');
const sine=(n,f,r=n)=>Float32Array.from({length:n},(_,j)=>Math.sin(2*Math.PI*f*j/r));
function amplitude(data,f,rate){
 let x=0,y=0;
 for(let j=0;j<data.length;j++){
  const phase=2*Math.PI*f*j/rate;
  x+=data[j]*Math.cos(phase);y+=data[j]*Math.sin(phase)
 }
 return 2*Math.hypot(x,y)/data.length
}
for(const rate of [44100,48000,96000]){
 const Rework=factory(rate),deck=new Rework();
 deck.next(.175,-.095);
 assert.equal(deck.left,.175);assert.equal(deck.right,-.095);
 assert.equal(deck.trigger(),0);
 // Both channels must use one pitch-synchronous displacement. Use two
 // harmonics of the same pitch so a common period exists in each grain.
 const left=sine(rate,440),right=sine(rate,880);
 deck.load({left,right});
 assert.equal(deck.trigger({start:.25,end:.75,reverse:true}),rate/2);
 for(let j=0;j<rate/4;j++){
  deck.next();
  if(j>.005*rate){
   assert.equal(deck.left,left[.75*rate-1-j]);
   assert.equal(deck.right,right[.75*rate-1-j])
  }
 }
 const dry=deck.print({pitch:-12,stretch:1.75});
 assert.equal(dry.rate,rate);assert.equal(dry.left.length,1.75*rate);
 for(const [data,hz] of [[dry.left,220],[dry.right,440]])
  assert(amplitude(data.subarray(rate/4,rate*1.25),hz,rate)>.94);
 // A bounce must leave the current reverse playback position intact.
 deck.next();assert.equal(deck.left,left[rate/2-1]);deck.stop();
 for(let j=0;j<.006*rate;j++)deck.next();
 assert.equal(deck.left,0);assert.equal(deck.right,0);
 // Guard against reading a neighbouring transient from outside the selection.
 const edge=new Float32Array(rate).fill(1);edge.fill(0,rate/4,3*rate/4);
 deck.load({left:edge});
 const isolated=deck.print({start:.25,end:.75,pitch:19,stretch:2.3,reverse:true,grain:12});
 assert(isolated.left.every(x=>x===0));
 deck.load({left,rate:rate/2});
 assert.equal(deck.trigger({stretch:.5}),rate);
 deck.reset();
 // Distinguish a true frequency translation from ring modulation.
 for(const shift of [-85,37]){
  const rack=new Rework({shift}),out=new Float32Array(rate);
  for(let j=0;j<rate;j++){rack.next(left[j]);out[j]=rack.left}
  assert(amplitude(out,440+shift,rate)>.98);
  assert(amplitude(out,440-shift,rate)<.02)
 }
 const fx={crunch:1,comb:.94,phaser:.86,shift:-63};
 const rack=new Rework(fx);rack.load({left,right});
 const o={start:.17,end:.38,grain:19,stretch:1.7,reverse:true,tail:.125,pitch:8};
 const a=rack.print(o);assert(a.left.every(Number.isFinite));
 assert.deepEqual(a,rack.print(o));
 rack.configure({order:['shift','comb','phaser','crunch']});
 const b=rack.print(o);assert.notDeepEqual(a.left,b.left);
 rack.load(a);assert.equal(rack.trigger(),a.left.length);
 for(let i=0;i<rate;i++){
  if(i===128)rack.configure({phaser:0,shift:365,comb:1});
  if(i===1300)rack.trigger({pitch:-24,grain:10,stretch:.25});
  rack.next();assert(Math.abs(rack.left)<5&&Math.abs(rack.right)<5)
 }
 console.log(rate,'slice isolation, stereo pitch, print, insert order and sideband rejection passed')
}
// Denormals and NaN. After any insert chain falls silent every piece of
// feedback state must be exactly zero or still a comfortably normal number,
// and one bad input sample must not latch in the feedback paths.
{
 const rate=48000,Rework=factory(rate);
 const state=c=>[c.lo,c.hi,c.mid0,c.top0,c.dc,c.fb,c.memory,c.delay,...c.stages,...c.quad,...c.line];
 const clean=deck=>[...state(deck.a),...state(deck.b)].every(v=>v===0||Math.abs(v)>=1e-15);
 const fx={crunch:1,comb:.94,phaser:.86,shift:-63};
 const loud=new Rework(fx);
 for(let j=0;j<rate;j++)loud.next(.7*Math.sin(j*.031),.5*Math.sin(j*.047));
 // The live signal is far above the threshold, so the flush never touched it.
 assert(state(loud.a).some(v=>Math.abs(v)>.01));
 let block=0,settled=-1;
 for(let j=0;j<60*rate;j++){
  loud.next();
  // Block boundaries are where the flush runs, so check right after each one.
  if(loud.tick%128===1){
   assert(clean(loud)||settled<0,'state left the flushed set after settling');
   if(settled<0&&clean(loud)&&state(loud.a).every(v=>v===0)&&state(loud.b).every(v=>v===0))settled=block;
   block++
  }
 }
 assert(settled>=0,'insert state never reached exact zero');
 assert.equal(loud.left,0);assert.equal(loud.right,0);assert.equal(loud.faults,0);
 // The same check without the flush must fail, or this test proves nothing.
 const raw=new Rework(fx);raw.guard=()=>{};
 for(let j=0;j<rate;j++)raw.next(.7*Math.sin(j*.031),.5*Math.sin(j*.047));
 for(let j=0;j<60*rate;j++)raw.next();
 assert(!clean(raw),'unflushed state should hold subnormal or sub-threshold values');
 for(const bad of [NaN,Infinity,-Infinity]){
  const deck=new Rework(fx);
  for(let j=0;j<4096;j++)deck.next(.3*Math.sin(j*.02));
  deck.next(bad,bad);
  for(let j=0;j<rate;j++)deck.next(.3*Math.sin(j*.02));
  assert.equal(deck.faults,1);
  assert(Number.isFinite(deck.left)&&Number.isFinite(deck.right)&&Math.abs(deck.left)>1e-4);
  assert(state(deck.a).every(Number.isFinite)&&state(deck.b).every(Number.isFinite))
 }
 console.log('denormal flush settled to exact zero after',settled,'blocks of silence; NaN and Infinity recover in one fault')
}
