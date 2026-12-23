// Foundry instruments and the sound tools beside them: four real versions each,
// the drum designer, and a character box that is exactly transparent at zero.
import assert from 'node:assert/strict';
import {make,render,send} from './engine.mjs';
import {spawnSync} from 'node:child_process';
const rate=48000,{instantiate,opts,ui}=make(rate);
const {bank,phrase,options}=new Function(ui.slice(0,ui.indexOf('function send'))+';return {bank:silkBank,phrase:silkPhrase,options:silkOptions}')();
const db=x=>10*Math.log10(x+1e-12),power=(x,a=0,b=x.length)=>{let s=0;for(let i=a;i<b;i++)s+=x[i]*x[i];return s/(b-a)};
const apart=(x,y)=>{let d=0;for(let i=0;i<x.length;i++)d+=(x[i]-y[i])**2;return db(d/x.length)-db(power(x))};
const lufs=d=>+spawnSync('ffmpeg',['-hide_banner','-nostats','-f','f32le','-ar',''+rate,'-ac','2','-i','pipe:0','-af','ebur128','-f','null','-'],{input:Buffer.from(d.buffer),maxBuffer:1<<26}).stderr.toString().split('Summary:').at(-1).match(/I:\s+([-0-9.]+) LUFS/)[1];
const foundry=bank.filter(p=>p.foundry);assert.equal(foundry.length,5);
for(const p of foundry){
 assert.equal(p.forms.length,4);const takes=[];
 for(let f=0;f<4;f++){
  const r=render(instantiate(phrase(p.id,'compare',{forms:{[p.id]:f}})),10*rate);
  assert(r.data.every(Number.isFinite)&&r.peak<.86&&Math.abs(r.dc)<.0002&&r.width<.9,p.id+' '+f);
  assert(db(power(r.data,r.data.length-rate/5))<-58,p.id+' must fall silent');
  const l=lufs(r.data);assert(Math.abs(l+20)<.35,p.id+' '+p.forms[f][0]+' '+l+' LUFS');
  for(const t of takes)assert(apart(t,r.data)>-10,p.id+' versions must differ');takes.push(r.data);
  // The fundamental is where the key says, on a held note.
  const n=p.family==='Bass'?40:60,x=render(instantiate(options([[0,3840,n,90,0,null,p.id]],120,8,{forms:{[p.id]:f},effect:false})),3*rate).data;
  let best=[0,0];for(let c=-60;c<=60;c+=5){const w=2*Math.PI*440*2**((n-69)/12+c/1200)/rate;let a=0,b=0;for(let i=rate;i<3*rate;i++){const q=(1-Math.cos(Math.PI*(i-rate)/rate))*(x[2*i]+x[2*i+1]);a+=q*Math.cos(w*i);b+=q*Math.sin(w*i)}if(a*a+b*b>best[0])best=[a*a+b*b,c]}
  assert(Math.abs(best[1])<=20,p.id+' '+f+' is '+best[1]+' cents out')
 }
}
// An unknown version falls back to the first. Whole states without versions reset them.
const plain=phrase('comet','compare',{}),first=render(instantiate(plain),rate).data;
assert.deepEqual(render(instantiate(phrase('comet','compare',{forms:{comet:9}})),rate).data,first);
const back=instantiate(phrase('comet','compare',{forms:{comet:2}}));send(back,{silk:{routes:Array(6).fill(null),settings:{},layers:{}}});assert.deepEqual(render(back,rate).data,first);
// Drum designer.
const on={power:true,carve:true,pump:true,punch:true,wide:true,master:true},play=(p,n=4)=>render(instantiate({...opts,polish:{...on,...p}}),rate*n).data,base=play({});
const names=['kick','snare','clap','hats'],Loom=instantiate({...opts,polish:on}).constructor;
assert.deepEqual(play({kit:Object.fromEntries(names.map(k=>[k,[0,50,50,50,50]]))}),base,'Middle settings are the stock kit');
for(const k of names){
 const heard=k==='clap'?null:base,seen=[];
 for(let f=0;f<4;f++){
  const hits=Object.values(Loom.bakeFamily(k,[f,50,50,50,50]))[0][0][0];assert(hits.every(Number.isFinite));
  for(const s of seen){let d=0;for(let i=0;i<Math.min(s.length,hits.length);i++)d+=Math.abs(s[i]-hits[i]);assert(d>5,k+' versions must differ')}seen.push(hits);
  if(f&&heard)assert.notDeepEqual(play({kit:{[k]:[f,50,50,50,50]}}),base)
 }
 for(let j=1;j<5;j++)for(const v of [0,100]){const row=[0,50,50,50,50];row[j]=v;const h=Object.values(Loom.bakeFamily(k,row)).flat(2);assert(h.every(x=>x.every(Number.isFinite)));assert(Math.max(...h.map(x=>x.reduce((m,y)=>Math.max(m,Math.abs(y)),0)))<=.7401)}
}
// A longer tail is longer, and hits baked elsewhere replace the engine's own.
const len=v=>{const x=Loom.bakeFamily('kick',[1,50,50,50,v]).kick[0][0],i=Math.round(.3*rate);return db(power(x,i,i+2400))};assert(len(80)>len(20)+6);
const swap=instantiate({...opts,polish:on});send(swap,{kitHits:Loom.bakeFamily('kick',[2,50,50,50,50])});assert.deepEqual(render(swap,rate*4).data,play({kit:{kick:[2,50,50,50,50]}}));
// Character: zero changes nothing, every dial is heard, and bite keeps the level.
const zero=[0,0,0,0];assert.deepEqual(play({character:{mix:zero,lead:zero}}),base);
for(const lane of ['lead','bass','drums','mix'])for(let j=0;j<3;j++){
 const row=[0,0,0,0];row[j]=70;const x=play({character:{[lane]:row}});assert(x.every(Number.isFinite));assert(apart(base,x)>-45,lane+' dial '+j+' does nothing');
 if(!j)assert(Math.abs(db(power(x))-db(power(base)))<1.6,'Bite changed the level')
}
const chop=play({character:{mix:[0,0,0,100]}}),bar=Math.round(4*60/105*rate),q=bar/4;
const same=(x,a,b)=>apart(x.subarray(2*a,2*b),chop.subarray(2*a,2*b));
assert(same(base,Math.round(q*.2),Math.round(q*2.9))<-60,'Stutter waits for the last beat');assert(same(base,Math.round(q*3.3),Math.round(q*3.9))>-12,'Stutter repeats the last beat');
// Everything at once, switched live, stays safe and stops on reset.
const wild=instantiate({...opts,polish:on}),lanes=['lead','keys','bass','reply','pad','pluck','drums','mix'],w=render(wild,rate*4,i=>{if(i%4096===0)send(wild,{polish:{character:{[lanes[i/4096%8]]:[i/4096%3*50,i/4096%2*100,i/4096%4*33,i/4096%5*25]}}})});
assert(w.data.every(Number.isFinite)&&w.peak<=.86);
console.log('Foundry: 20 versions within 0.35 LU and 20 cents, drum designer and character box passed.');
