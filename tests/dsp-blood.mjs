// The engine with its block loops in Blood plays what the JavaScript plays, in every
// instrument, tone, pedal and mix. Each case is rendered both ways and compared.
//   node tests/dsp-blood.mjs            all cases
//   node tests/dsp-blood.mjs --time     the two engines in turn on the V4 mixes, in percent of real time
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {make,render,send,pageValue,read} from './lib/engine.mjs';
import {openPage} from './lib/page.mjs';
const R=48000,{instantiate,opts,ui}=make(R),bank=pageValue(ui,'silkBank'),on={power:true,carve:true,pump:true,punch:true,wide:true,master:true};
const blood={dsp:new WebAssembly.Module(zlib.gunzipSync(fs.readFileSync(new URL('../blood/modules/dsp.wasm.gz',import.meta.url))))};
if(process.argv.includes('--time')){
 // One process, so read the difference, not the level: other work on the machine moves both.
 const out=[[new Float32Array(128),new Float32Array(128)]],routes=[null,'aurora','monolith','talon','reverie','cedar'];
 for(const [name,o] of Object.entries({v4:opts,'v4 boost':{...opts,polish:on},silk:{...opts,silk:{routes}},'silk boost':{...opts,silk:{routes},polish:on}})){
  const engines=[undefined,blood].map(b=>instantiate({...o,blood:b})),times=[[],[]];
  for(let i=0;i<30*R/128;i++)for(const k of i&1?[1,0]:[0,1]){const t=performance.now();engines[k].process([],out);times[k].push(performance.now()-t)}
  console.log(name.padEnd(11),times.map((t,k)=>{const s=t.slice(1000).sort((a,b)=>a-b);return ['JavaScript','Blood'][k]+' '+(s.reduce((a,b)=>a+b)/s.length*R/1280).toFixed(2)+'% p99 '+s[Math.floor(.99*s.length)].toFixed(3)+' ms worst '+s.at(-1).toFixed(2)+' ms'}).join(' | '))
 }
 process.exit()
}
let count=0,same=0,worst=-Infinity;
const go=(name,o,seconds=3,callback)=>{
 const a=render(instantiate(o),R*seconds,callback).data,e=instantiate({...o,blood}),k=e.silk?.fx.k,room=k?.host.memory;
 const b=render(e,R*seconds,callback).data;let peak=0,off=0;
 if(!o.production){assert(k,name+' runs without the module');assert.equal(k.host.memory,room,name+' grew its memory');assert.equal(k.host.trap,0)}
 for(let i=0;i<a.length;i++){assert(Number.isFinite(b[i]),name+' is not finite');peak=Math.max(peak,Math.abs(a[i]));off=Math.max(off,Math.abs(a[i]-b[i]))}
 const db=20*Math.log10(off/peak);assert(off===0||db<-100,name+' differs by '+db.toFixed(1)+' dB');
 count++;if(off===0)same++;worst=Math.max(worst,db)
};
go('v4',opts,20);go('v4 boost',{...opts,polish:on},20);
for(const t of openPage().run('library.map(l=>l.id)'))go('tone '+t,{...opts,tone:t},4);
for(const form of [1,2,3])go('pedal '+form,{...opts,polish:{...on,pedal:{lead:[form,70,60,50,form&1],bass:[form,20,50,50,1]}}},4);
go('pedal live',{...opts,polish:on},4,(i,e)=>{if(i%24064===0)send(e,{polish:{...on,pedal:i/24064%3?{lead:[i/24064%3,60,50,50,1]}:{}}})});
for(const b of bank)for(let f=0;f<Math.max(1,b.forms?.length??0);f++)
 go('silk '+b.id+f,{notes:[[0,900,b.id==='atlas'?36:60,100,1],[480,900,67,70,1],[960,480,72,120,1]],polish:null,silk:{routes:[null,b.id,null,null,null,null],effect:true,forms:{[b.id]:f}}},2.5);
const tone=Int16Array.from({length:R*2},(_,i)=>9000*Math.sin(2*Math.PI*261.63*i/R)),zones=[{root:60,sampleRate:R,data:[tone],ampRelease:.05}],samples={routes:Array.from({length:7},(_,i)=>i%2?{id:'t',gain:-3}:null),load:{t:zones}};
go('sampled',{...opts,samples},5);go('sampled boost',{...opts,polish:on,samples},5);
const {productionScore}=new Function(read('src/shared/bank.js')+read(fs.readdirSync(new URL('../src',import.meta.url),{recursive:true}).filter(f=>f.endsWith('sequence.js')).map(f=>'src/'+f)[0])+';return {productionScore}')(),p=productionScore(Object.fromEntries(bank.map(b=>[b.id,b.settings])));
go('produce',{production:p,once:true},12);go('produce sampled',{production:{...p,samples:[null,{id:'t',name:'T'},null]},samples:{load:{t:zones}}},12);
// The longest echo at the highest rate fits, with a pedal on every part. A module that cannot start leaves the JavaScript.
const high=make(192000),slow=high.instantiate({...opts,bpm:20,blood,polish:{...on,pedal:Object.fromEntries(['lead','keys','bass','reply','pad','pluck','drums'].map(k=>[k,[1,50,50,50,1]]))}});
const k=slow.silk.fx.k,room=k?.host.memory;assert(room);render(slow,12800);assert.equal(k.host.memory,room);
assert.equal(instantiate({...opts,blood:{dsp:{}}}).silk.fx.k,undefined);
// So do a rate or a tempo whose delays are too short for a stretch of the hall, or too long for its memory.
assert.equal(make(16000).instantiate({...opts,blood}).silk.fx.k,undefined);
for(const bpm of [1,30000])assert.equal(instantiate({...opts,bpm,blood}).silk.fx.k,undefined);
// Broken numbers in the sends and the returns are cleared the same way in both, and the music goes on.
for(const bad of [NaN,Infinity,1e300])go('fault '+bad,{...opts,polish:on,silk:{routes:[null,'aurora',null,null,null,null]}},3,(i,e)=>{
 if(i===24064){const f=e.silk.fx,run=f.run;f.run=(a,b)=>{f.run=run;for(const d of f.input)d.fill(bad);f.run(a,b)};e.polish.backL.fill(bad)}
 if(i===48000)assert(e.silk.faults>0,'The fault was not met')
});
console.log('Blood loops:',count,'renders,',same,'bit identical, largest difference',worst===-Infinity?'none':worst.toFixed(1)+' dB')
