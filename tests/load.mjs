// Real-time load of the shipping processor with every Silk bank in Banks/.
// Each bank runs in a fresh worker, so its first two seconds show a cold JIT,
// like a page that has just started. Then half a V4 loop is timed twice, in
// blocks of 128 frames.
//   node tests/load.mjs                 table and budget assertions
//   node tests/load.mjs --json          one JSON object, for the capture harness
//   node tests/load.mjs --bank "Moon Pool,Canopy"    only these
//   node tests/load.mjs --bank "Moon Pool" --alloc   also sample allocation
//   node tests/load.mjs --save          keep one V4 loop per bank in renders/load/
//   node tests/load.mjs --null          compare against the kept renders
// --save and --null also cover each instrument's 8 s comparison phrase, and
// --html renders/base.html picks another build to render from.
import {make,render,send,save,pageValue} from './lib/engine.mjs';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {PerformanceObserver} from 'node:perf_hooks';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const root=fileURLToPath(new URL('..',import.meta.url));
const rate=48000,budget=128/rate*1000,loopFrames=Math.round(rate*60*32/105);
const banks=fs.readdirSync(root+'Banks').filter(f=>f.endsWith('.json')).map(f=>f.slice(0,-5)).sort();
const readBank=name=>JSON.parse(fs.readFileSync(root+'Banks/'+name+'.json','utf8'));
// The shape the panel sends when a bank is recalled.
const bankOptions=b=>({silk:{routes:b.routes,settings:b.settings,layers:b.layers,effect:b.effect},tone:b.lead});
const pct=(s,q)=>s[Math.min(s.length-1,Math.floor(q*s.length))];
const ms=x=>+x.toFixed(3);
function stats(times){
 const s=Float64Array.from(times).sort();
 return {p50:ms(pct(s,.5)),p99:ms(pct(s,.99)),max:ms(s.at(-1)),over:times.filter(t=>t>budget).length}
}

async function profile({bank,alloc,enough}){
 const {instantiate}=make(rate);
 const proc=instantiate(bankOptions(readBank(bank)));
 const out=[[new Float32Array(128),new Float32Array(128)]];
 const gc=[];new PerformanceObserver(l=>gc.push(...l.getEntries())).observe({entryTypes:['gc']});
 const time=n=>{
  const t=new Float64Array(n);
  for(let b=0;b<n;b++){
   const a=process.hrtime.bigint();proc.process([],out);t[b]=Number(process.hrtime.bigint()-a)/1e6;
   voices=Math.max(voices,proc.silk.count)
  }
  return t
 };
 let voices=0;
 const cold=time(Math.round(2*rate/128));
 await new Promise(r=>setTimeout(r,20));
 const gc0=gc.length,heap=process.memoryUsage().heapUsed;
 let sampled=null,session=null;
 if(alloc){
  const {Session}=await import('node:inspector/promises');
  session=new Session();session.connect();
  await session.post('HeapProfiler.enable');
  await session.post('HeapProfiler.startSampling',{samplingInterval:1024,includeObjectsCollectedByMinorGC:true,includeObjectsCollectedByMajorGC:true})
 }
 const warm=time(Math.ceil(loopFrames/256));
 // The same bars again, from the same point of the loop: the slower of the two times of a block is usually a stall
 // of the machine rather than the engine, so the faster one is its steady cost. The faster time can only be lower,
 // so a first pass already under the limit settles the test on its own.
 let steady=warm,passes=1;
 if(!(stats(warm).p99<enough)){
  proc.port.onmessage({data:{reset:true}});time(Math.round(2*rate/128));
  const again=time(warm.length);steady=warm.map((t,i)=>Math.min(t,again[i]));passes=2
 }
 if(alloc){
  const {profile}=await session.post('HeapProfiler.stopSampling');
  sampled=profile.samples.reduce((a,s)=>a+s.size,0)
 }
 await new Promise(r=>setTimeout(r,20));
 const loopGc=gc.slice(gc0);
 return {bank,cold:stats(cold),warm:stats(warm),steady:stats(steady),voices,steals:proc.silk.steals,
  // Collections per pass, and allocation over both.
  gc:loopGc.length/passes,gcMs:ms(loopGc.reduce((a,e)=>a+e.duration,0)/passes),
  allocMB:sampled==null?null:+(sampled/2e6).toFixed(1),heapDeltaMB:+((process.memoryUsage().heapUsed-heap)/1e6).toFixed(1)}
}
if(!isMainThread){parentPort.postMessage(await profile(workerData));process.exit(0)}

const arg=k=>{const i=process.argv.indexOf(k);return i<0?null:process.argv[i+1]};
const flag=k=>process.argv.includes(k);
const json=flag('--json'),only=arg('--bank');
const list=only?only.split(","):banks;

// One V4 loop per bank at 48 kHz, as float32 stereo. --save keeps a reference,
// --null reports the difference from it: maximum and RMS residual in dBFS.
if(flag('--save')||flag('--null')){
 const {instantiate,ui}=make(rate,arg('--html')??'MIDImancy.html'),db=x=>x>0?+(20*Math.log10(x)).toFixed(1):-Infinity;
 const [bank,phrase]=pageValue(ui,'[silkBank,silkPhrase]');
 const jobs=list.map(name=>[name,()=>render(instantiate(bankOptions(readBank(name))),loopFrames)]);
 if(!only)for(const {id} of bank)jobs.push([id,()=>render(instantiate(phrase(id,'compare',{})),8*rate)]);
 const rows=[];
 for(const [name,run] of jobs){
  const {data,peak}=run();
  const file='load/'+name.replace(/\s+/g,'-');
  if(flag('--save')){fs.mkdirSync(root+'renders/load',{recursive:true});save(file,data);rows.push({bank:name,peak:+peak.toFixed(4)});continue}
  const ref=new Float32Array(fs.readFileSync(root+'renders/'+file+'.f32').buffer.slice(0));
  let max=0,energy=0;
  for(let i=0;i<data.length;i++){const d=data[i]-ref[i];energy+=d*d;max=Math.max(max,Math.abs(d))}
  rows.push({bank:name,maxAbs:+max.toExponential(2),maxDbfs:db(max),rmsDbfs:db(Math.sqrt(energy/data.length))})
 }
 if(json)console.log(JSON.stringify(rows));else console.table(rows);
 process.exit(0)
}

// Budget: 2.67 ms per block in real time. The limit is set for a 2.1 GHz server
// core and scaled by how fast this machine runs the same arithmetic the page
// uses to spot a slow device, so a slower test runner is not a failure. The
// steady figure takes each block's faster time over two passes, and a bank over
// the limit is timed once more in a fresh worker; the better run counts.
const speed=(()=>{const src=fs.readFileSync(root+'src/page/silk/phrases.js','utf8');return new Function(src.slice(src.indexOf('function voiceSpeed'),src.indexOf('function slowDevice'))+';return Math.min(voiceSpeed(),voiceSpeed())')()/3.3})();
const limit={warmP99:ms(1.3*Math.max(1,speed)),speed:ms(speed)};
const time=bank=>new Promise((ok,fail)=>{
 const w=new Worker(new URL(import.meta.url),{workerData:{bank,alloc:flag('--alloc'),enough:json||flag('--alloc')||flag('--report')?0:limit.warmP99}});
 w.once('message',ok);w.once('error',fail)
});
const results=[];
for(const bank of list){
 let r=await time(bank);
 if(r.steady.p99>=limit.warmP99&&!flag('--report')){const again=await time(bank);if(again.steady.p99<r.steady.p99)r={...again,retried:true}}
 results.push(r)
}

// Forced steals. Hold a layered eight-note chord on top of a 32-voice bank for
// the whole loop, then play sixteen more notes over 32 held pads. A stolen voice
// must keep sounding through its short fade in the retiring pool. Any voice
// restarted while still audible is a cut, and its last output is the jump.
function steals(){
 const {instantiate,ui}=make(rate,arg('--html')??'MIDImancy.html');
 const options=pageValue(ui,'silkOptions');
 const watch=proc=>{
  const Voice=proc.silk.voices[0].constructor,begin=Voice.prototype.begin,log={cuts:0,jump:0};
  Voice.prototype.begin=function(...a){
   if(!this.dead){
    const lane=this.part,p=proc.p,mix=proc.mix,f=proc.silk.solo?1:mix[lane]*(lane===0?p[1]/75:lane===2?p[2]/70:lane===3?p[3]/80:1);
    log.cuts++;log.jump=Math.max(log.jump,Math.abs(this.left*f),Math.abs(this.right*f))
   }
   return begin.apply(this,a)
  };
  log.restore=()=>Voice.prototype.begin=begin;
  return log
 };
 const moon=instantiate(bankOptions(readBank('Moon Pool')));
 const a=watch(moon);
 render(moon,rate);
 [52,55,59,62,64,67,71,74].forEach((pitch,key)=>send(moon,{on:{pitch,id:'nacre',velocity:84,key}}));
 render(moon,loopFrames);a.restore();
 // Pads only. Follow each voice's own output, sample by sample, and compare its
 // largest step while it fades out with its largest step in the 20 ms before the
 // steal. One lost voice is far too quiet to find in the mix of 32. The same
 // steals with an instant fade show that the measure notices a real click.
 const fades=instant=>{
  const pads=instantiate(options([],100,32,{effect:false,settings:{halo:[20,20,50,0,50,50,0,50]}},false)),rack=pads.silk;
  const Voice=rack.voices[0].constructor,off=Voice.prototype.off,seen=new Map(),b=watch(pads);
  if(instant)Voice.prototype.off=function(s){off.call(this,s===.006?1e-6:s)};
  for(let j=0;j<32;j++){send(pads,{on:{pitch:36+j,id:'halo',velocity:80,key:j}});render(pads,128)}
  render(pads,rate);
  const plain=rack.run;let follow=null;
  rack.run=function(from,to){for(;from<to;from++){
   plain.call(this,from,from+1);
   for(const v of follow??this.voices){
    const x=v.dead?0:v.L[v.age-1&15],e=seen.get(v)??{last:x,step:0,fade:0};
    if(follow)e.fade=Math.max(e.fade,Math.abs(x-e.last));else e.step=Math.max(e.step,Math.abs(x-e.last));
    e.last=x;seen.set(v,e)
   }
  }};
  render(pads,960);
  for(let j=0;j<16;j++)send(pads,{on:{pitch:69+j,id:'halo',velocity:80,key:100+j}});
  follow=rack.retiring.filter(v=>seen.has(v));render(pads,512);
  b.restore();Voice.prototype.off=off;
  const rise=follow.map(v=>seen.get(v).fade/seen.get(v).step);
  return {steals:rack.steals,cuts:b.cuts,followed:follow.length,rise:+Math.max(...rise).toFixed(2)}
 };
 const pads=fades(false);
 return {bank:{steals:moon.silk.steals,cuts:a.cuts,worstCut:ms(a.jump)},pads,clicked:fades(true)}
}
const steal=steals();

// A non-finite value is caught within a block and counted, and filter state
// in the space and rack does not sink into subnormal numbers during silence.
function guards(){
 const {instantiate}=make(rate);
 const proc=instantiate(bankOptions(readBank('Moon Pool')));
 render(proc,rate);
 proc.silk.voices.find(v=>!v.dead).gain=NaN;
 render(proc,256);
 const recovered=render(proc,rate).data.every(Number.isFinite);
 const quiet=instantiate({silk:{routes:[null,'velour',null,null,'nacre',null]},notes:[],tone:'mistral'});
 [60,64,67].forEach(pitch=>send(quiet,{on:{pitch,id:'nacre',velocity:90,key:pitch}}));
 render(quiet,rate/2);[60,64,67].forEach(k=>send(quiet,{off:k}));render(quiet,4*rate);
 const tiny=x=>x!==0&&Math.abs(x)<2.2250738585072014e-308;
 let subnormal=0;
 const scan=(o,seen=new Set())=>{
  if(!o||typeof o!=='object'||seen.has(o))return;seen.add(o);
  if(o instanceof Float64Array||o instanceof Float32Array){for(const x of o)subnormal+=tiny(x);return}
  for(const k of Object.keys(o)){const x=o[k];if(typeof x==='number')subnormal+=tiny(x);else if(k!=='patch'&&k!=='slot'&&k!=='parent')scan(x,seen)}
 };
 scan(quiet.silk.fx);for(const k of ['hpL','hpR','sideLow','sideLow2'])subnormal+=tiny(quiet.silk[k]);
 return {faults:proc.silk.faults,recovered,subnormal}
}
const guard=guards();

const report={rate,budgetMs:ms(budget),limit,banks:Object.fromEntries(results.map(r=>[r.bank,{...r,bank:undefined}])),steal,guard};
if(json)console.log(JSON.stringify(report));
else{
 console.table(results.map(r=>({bank:r.bank,p50:r.warm.p50,p99:r.warm.p99,steady99:r.steady.p99,max:r.warm.max,over:r.warm.over,
  coldMax:r.cold.max,coldOver:r.cold.over,voices:r.voices,steals:r.steals,gc:r.gc,gcMs:r.gcMs,...(r.allocMB!=null?{allocMB:r.allocMB}:{})})));
 console.log('steals',JSON.stringify(steal));console.log('guards',JSON.stringify(guard))
}
if(!flag('--report')){
 for(const r of results){
  assert(r.steady.p99<limit.warmP99,r.bank+' steady p99 '+r.steady.p99+' ms');
  assert(r.voices<=32)
 }
 assert(steal.bank.steals>0&&steal.pads.steals===16);
 assert.equal(steal.bank.cuts+steal.pads.cuts,0,'A stolen voice was cut instead of faded');
 assert(steal.pads.followed===16&&steal.pads.rise<1.5,'A stolen voice steps '+steal.pads.rise+' times its usual size');
 assert(steal.clicked.rise>2*steal.pads.rise,'The click measure misses a cut voice');
 assert(guard.faults===1&&guard.recovered,'Non-finite output was not recovered');
 assert.equal(guard.subnormal,0,'Subnormal filter state')
}
