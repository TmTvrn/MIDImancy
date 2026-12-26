// In-memory measurements of the mono kick/bass bus, with no browser or media files.
import assert from 'node:assert/strict';
import {read} from './lib/engine.mjs';
const make=new Function('sampleRate',read('src/engine/dsp.js')+read('src/engine/produce/pocket.js')+';return Pocket');
for(const rate of [44100,48000,96000]){
 const Pocket=make(rate);
 const v=new Pocket(140,{tail:100});
 // After the pitch sweep the kick must resolve to the requested note.
 v.kick(33);
 const crossings=[];
 let last=0;
 for(let i=0;i<rate*.30;i++){
  const x=v.next();
  if(i>rate*.14&&last<0&&x>=0)crossings.push(i-x/(x-last));
  last=x
 }
 assert(crossings.length>=5);
 const hz=rate*(crossings.length-1)/(crossings.at(-1)-crossings[0]);
 assert(Math.abs(hz-55)<.03);
 assert.equal(v.kickOut,0);
 // Measure the signed correlation only where both oscillators are active.
 for(const bpm of [90,140,165]){
  for(const phase of [0,50,100]){
   const p=new Pocket(bpm,{phase});p.kick();
   let k=0,b=0,both=0;
   for(let i=0;i<p.beat*.4;i++){
    if(i===Math.round(p.beat/4))p.bass();
    p.next();
    if(i<p.beat/4)continue;
    both+=p.kickOut*p.bassOut;
    k+=p.kickOut**2;b+=p.bassOut**2
   }
   const correlation=both/Math.sqrt(k*b);
   assert((phase===50?1:-1)*correlation>.65,`${bpm} BPM, shift ${phase}, correlation ${correlation}`)
  }
 }
 // Maximum duck fully mutes a sustained bass and recovers before beat two.
 v.reset();v.configure({duck:100});
 v.bass(33,100,1);
 for(let i=0;i<rate*.05;i++)v.next();
 v.kick();v.next();
 assert.equal(v.duck,1);
 for(let i=0;i<rate*.01;i++)v.next();
 assert.equal(v.duck,0);assert.equal(Math.abs(v.bassOut),0);
 for(let i=0;i<v.beat*.4;i++)v.next();
 assert.equal(v.duck,1);
 // Groove delays alternate bass hits, without pushing the next accent.
 v.reset();v.configure({groove:100,bite:100});
 for(const step of [1,2,3]){
  v.pattern(step);
  const delay=step%2?Math.round(.08*v.beat):0;
  for(let i=0;i<=delay;i++)assert.equal(v.next(),0);
  assert(v.next()>0);
  for(let i=delay+2;i<Math.round(v.beat/4);i++)assert(Math.abs(v.next())<.6);
  assert.equal(v.bassOut,0)
 }
 v.pattern(1);v.reset();
 for(let i=0;i<v.beat;i++)assert.equal(v.next(),0);
 console.log(rate,'Hz pocket timing, pitch, phase, duck and reset passed')
}
