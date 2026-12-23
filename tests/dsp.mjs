// A bounded performance and release test for the shipping processor.
import {make,save,render,send} from './engine.mjs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
const quick=process.argv.includes('--quick');
// --half 1 and --half 2 split the instruments, so two processes can share the work.
const half=+(process.argv[process.argv.indexOf('--half')+1]||0)*(process.argv.includes('--half')?1:0);
const routes=[null,'opal','atlas','copper','halo','cedar'];
const db=x=>20*Math.log10(Math.max(1e-12,x));
const rms=x=>Math.sqrt(x.reduce((s,a)=>s+a*a,0)/x.length);
const hash=x=>createHash('sha256').update(Buffer.from(x.buffer)).digest('hex');
const summary=[];
for(const rate of (quick?[48000]:[44100,48000,96000])){
 const {instantiate,opts,ui}=make(rate);
 const {phrase,bank,options}=new Function(ui.slice(0,ui.indexOf('function send'))+';return {phrase:silkPhrase,bank:silkBank,options:silkOptions}')();
 const names=bank.map(v=>v.id).filter((_,i)=>!half||i%2===half-1);
 const classic=instantiate();
 const base=fs.existsSync('flight.base')?make(rate,'flight.base').instantiate():null;
 const dryFrames=Math.round((quick?2:60*32/105)*rate);
 const original=render(classic,dryFrames);
 if(base)assert.equal(hash(original.data),hash(render(base,dryFrames).data));
 else assert(original.rms>.05&&original.peak<.92);
 const loopFrames=Math.round(rate*60*32/105);
 const opt={tone:'ember',silk:{routes}};
 const p=instantiate(opt);
 const bars=render(p,loopFrames*2);
 assert(bars.data.every(Number.isFinite)&&bars.peak<.92);
 assert(p.beat<.1);
 const join=loopFrames*2;
 const jump=Math.max(...[0,1].map(ch=>Math.abs(bars.data[join+ch]-bars.data[join+ch-2])));
 assert(jump<.05,'Unusually steep loop boundary');
 console.log(rate,'V4:',bars.ms,'ms for two loops, peak',bars.peak.toFixed(3),'boundary delta',jump.toFixed(5),'max voices',bars.high);
 for(const id of names){
  const v=instantiate(phrase(id,'touch',{}));
  const sweep=render(v,Math.round(10.10*rate));
  let previous=-Infinity;
  for(let i=0;i<6;i++){
   const level=db(rms(sweep.data.subarray(Math.round(i*1.10*rate)*2,Math.round((i*1.8+1.25)*rate)*2)));
   assert(level>previous+.05,id+' velocity response '+[level,previous]);
   previous=level
  }
  const a=instantiate(phrase(id,'compare',{}));
  const probe=render(a,10*rate);
  assert(probe.data.every(Number.isFinite));
  assert(probe.peak<.86&&probe.peak>.07);
  assert(Math.abs(probe.dc)<.0002);
  assert(probe.width<.90);
  assert(db(rms(probe.data.subarray(-Math.round(.12*rate))))<-58);
  if(['jet','atlas','caldera','monolith'].includes(id)){
   // Basses may open up above the low end, which itself stays centred.
   let mid=0,side=0,m=0,q=0;const c=1-Math.exp(-2*Math.PI*90/rate);let m2=0,q2=0;
   for(let i=0;i<probe.data.length;i+=2){
    m+=c*(probe.data[i]+probe.data[i+1]-m);q+=c*(probe.data[i]-probe.data[i+1]-q);m2+=c*(m-m2);q2+=c*(q-q2);
    mid+=m2*m2;side+=q2*q2
   }
   assert(Math.sqrt(side/mid)<.06&&probe.width<.5,id+' low end is off centre '+[Math.sqrt(side/mid),probe.width])
  }
  if(rate===48000){
   const b=instantiate(phrase(id,'compare',{effect:false}));
   const dry=render(b,10*rate);
   if(!['atlas','jet','caldera','monolith'].includes(id))assert.notEqual(hash(probe.data),hash(dry.data));
   assert.equal(hash(probe.data),hash(render(instantiate(phrase(id,'compare',{})),rate*10).data));
   const dupe=render(instantiate(phrase(id,'compare',{layers:{[id]:true}})),10*rate);
   assert.notEqual(hash(dupe.data),hash(probe.data));
  }
  summary.push({rate,id,rms:probe.rms,peak:probe.peak,dc:probe.dc,width:probe.width,ms:probe.ms})
 }
 // Reproduce dense chords and duplicate pitches with an abrupt all-notes-off.
 const dense=instantiate(options([],100,32,{layers:{halo:true}},false));
 for(let j=0;j<24;j++){
  send(dense,{on:{pitch:41+j,id:'halo',velocity:60,key:j}});
  render(dense,256)
 }
 assert.equal(dense.silk.steals,16);
 const sustain=render(dense,Math.round(.6*rate));
 assert.equal(dense.silk.count,32);
 send(dense,{panic:true});const end=render(dense,rate*4);
 assert.equal(dense.silk.count,0);assert(db(rms(end.data.subarray(-rate/2)))<-62);
 assert(end.data.every(Number.isFinite));
 console.log(rate,'stress:',sustain.ms,'ms for 600 ms with 32 voices, steals',dense.silk.steals,'tail dB',db(rms(end.data.subarray(-rate/2))).toFixed(2));
 // Each patch also has to survive extremes without NaNs or unstable feedback.
 if(!quick)for(const id of names){
  const extremes=instantiate(options([],110,32,{settings:{[id]:[100,100,100,100,100,100,100,100]}},false));
  for(let [pitch,vel] of [[22,1],[35,32],[62,70],[94,120],[102,127]]){
   send(extremes,{on:{pitch,id,velocity:vel,key:pitch}});
   const probe=render(extremes,Math.round(.19*rate));
   assert(probe.data.every(Number.isFinite));
   send(extremes,{off:pitch})
  }
  send(extremes,{reset:true});const reset=render(extremes,128);
  assert.equal(reset.peak,0)
 }
 console.log('PASS',rate)
}
fs.mkdirSync('renders',{recursive:true});
fs.writeFileSync('renders/dsp'+(half||'')+'.json',JSON.stringify(summary,null,2));
