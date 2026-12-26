// Sampled parts, the FLAC decoder, choke groups and the pedal in the shipping engine.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {make,render,send,split,read} from './lib/engine.mjs';
const root=fileURLToPath(new URL('..',import.meta.url)),R=48000;
execFileSync('node',[root+'tools/packs.mjs','--check'],{stdio:'inherit'});
const {parseSfz,decodeFlac,sampleZones}=new Function(read('src/page/samples/flac.js')+read('src/page/samples/sfz.js')+';return {parseSfz,decodeFlac,sampleZones}')();
// Exact against FFmpeg for every bit depth and block type FLAC packs may use.
const tmp=fs.mkdtempSync(root+'renders/.packs-');
try{
 for(const [bits,ch,src] of [[16,1,'sine=440'],[16,2,'anoisesrc=c=pink:a=.9'],[24,2,'anoisesrc=c=white'],[16,2,'aevalsrc=0.9*sin(3000*t*t)|0.9*sin(3000*t*t)+0.01*random(0)'],[16,1,'anullsrc']]){
  const w=tmp+'/a.wav',f=tmp+'/a.flac',ff=(...x)=>execFileSync('ffmpeg',['-y','-v','error',...x],{maxBuffer:1e8});
  ff('-f','lavfi','-i',src,'-t','0.7','-ar',R,'-ac',ch,'-c:a','pcm_s'+bits+'le',w);ff('-i',w,...bits>16?['-sample_fmt','s32']:[],f);
  const raw=ff('-i',w,'-f','s'+bits+'le','-'),o=decodeFlac(fs.readFileSync(f));assert.equal(o.frames,.7*R);
  for(let i=0;i<o.frames;i++)for(let c=0;c<ch;c++){const p=(i*ch+c)*bits/8;assert.equal(o.data[c][i],bits===16?raw.readInt16LE(p):Math.fround(raw.readIntLE(p,3)/8388608))}
  const cut=fs.readFileSync(f);assert.throws(()=>decodeFlac(cut.subarray(0,cut.length>>1)),/cut off|damaged/)
 }
}finally{fs.rmSync(tmp,{recursive:true})}
const tone=(hz,seconds=2,amp=9000)=>Int16Array.from({length:seconds*R},(_,i)=>Math.round(amp*Math.sin(2*Math.PI*hz*i/R)));
const zone=(o={})=>({root:60,sampleRate:R,data:[tone(261.63)],ampRelease:.05,...o});
const level=(x,a,b)=>{let s=0;for(let i=2*a|0;i<(2*b|0);i++)s+=x[i]*x[i];return 10*Math.log10(s/(2*(b-a))+1e-12)};
const {instantiate,opts}=make(),on={power:true,carve:true,pump:true,punch:true,wide:true,master:true};
const samples=(k,zones,gain=0)=>({routes:Array.from({length:7},(_,i)=>i===k?{id:'t',gain}:null),load:{t:zones}});
const beat=R*60/105;
for(const polish of [undefined,on]){
 // One sampled note starts on its frame, whatever part of a block that is.
 const notes=[[480,480,60,100,4]],p=render(instantiate({...opts,notes,polish,samples:samples(4,[zone()])}),beat*3).data,silent=render(instantiate({...opts,notes:[],polish}),beat*3).data;
 let first=0;while(Math.abs(p[2*first]-silent[2*first])<1e-7)first++;const late=polish?96:0;
 assert(Math.abs(first-beat-late)<4,'starts at '+first+', expected '+(beat+late));
 assert(level(p,beat*1.2,beat*1.9)>-45);assert(level(p,beat*2.4,beat*3)<level(p,beat*1.2,beat*1.9)-12,'ends with the note');
 // A part without a sample, or a key without one, keeps its synth.
 const synth=render(instantiate({...opts,notes,polish}),beat*3).data;
 assert.deepEqual(render(instantiate({...opts,notes,polish,samples:samples(1,[zone()])}),beat*3).data,synth);
 assert.deepEqual(render(instantiate({...opts,notes,polish,samples:samples(4,[zone({lokey:70,hikey:80})])}),beat*3).data,synth);
 // Mute, a live change and unloading are safe.
 const e=instantiate({...opts,polish,samples:samples(0,[zone()])}),x=render(e,R*3,i=>{if(i===R/2*2)send(e,{samples:{routes:Array(7).fill(null),load:{},unload:['t']}});if(i===128*400)send(e,{samples:samples(2,[zone()])})});
 assert(x.data.every(Number.isFinite)&&x.peak<=1&&x.delta<render(instantiate({...opts,polish}),R*3).delta+.1,'no click');
 assert(render(instantiate({...opts,notes,polish,mix:Array(7).fill(0),samples:samples(4,[zone()])}),beat*2).peak<1e-3,'muted')
}
// A sampled kick still drives the sidechain.
{
 const hold=[[0,7680,52,90,4]],kick=[[1920,60,36,110,6]],quiet=[zone({lokey:36,hikey:36,gain:-90})],run=n=>render(instantiate({...opts,notes:n,polish:{...on,master:false,wide:false,punch:false},samples:samples(6,quiet)}),beat*5).data;
 const a=run([...hold,...kick]),b=run(hold);assert(level(a,beat*4+600,beat*4+1500)<level(b,beat*4+600,beat*4+1500)-6,'the pump follows a sampled kick')
}
const Loom=new Function(split('MIDImancy.html')[0]+';return createLoom')()(R,class{port={postMessage(){}}},()=>{}),{Sampler,Pedal}=Loom;
// A closed hat silences the open one. Both ring on without the group.
for(const choke of [true,false]){
 const {regions,unsupported}=parseSfz('<group> loop_mode=one_shot '+(choke?'group=1 off_by=1':'')+'\n<region> sample=o.wav key=46\n<region> sample=c.wav key=42 volume=-90');assert.deepEqual(unsupported,{});
 for(const r of regions)r.file=r.sample;const w={data:[tone(3000)],loops:[],sampleRate:R};
 const s=new Sampler(8,R),L=new Float32Array(R),Q=new Float32Array(R);s.load('k',sampleZones(regions,new Map([['o.wav',w],['c.wav',w]])).zones);
 s.note('k',46,100);s.render(L,Q,0,R/4);s.note('k',42,100);s.render(L,Q,R/4,3*R/4);
 let tail=0;for(let i=R/3;i<R*.9;i++)tail=Math.max(tail,Math.abs(L[i]));assert.equal(tail<1e-3,choke)
}
// Pedal: silent when off, gated when idle, steady in level, and bounded.
{
 const run=(row,f,n=R)=>{const p=new Pedal(),o=new Float64Array(n);p.set(row);p.reset();for(let i=0;i<n;i+=128){const L=Float64Array.from({length:128},(_,j)=>f(i+j)),Q=L.slice();p.run(L,Q,128);assert.deepEqual(L,Q);for(let j=0;j<128&&i+j<n;j++)o[i+j]=L[j]}return o};
 const rms=x=>{let s=0;for(let i=9600;i<x.length;i++)s+=x[i]**2;return 10*Math.log10(s/(x.length-9600)+1e-20)},fifth=a=>i=>a*(Math.sin(i*2*Math.PI*82.4/R)+Math.sin(i*2*Math.PI*123.5/R));
 assert(new Pedal().idle);
 for(const form of [1,2,3]){
  const low=rms(run([form,40,50,50,1],fifth(.1))),high=rms(run([form,100,50,50,1],fifth(.1)));
  assert(Math.abs(high-low)<5,'Drive changes tone more than level: '+low+' '+high);assert(high>-30&&high<-10);
  assert(run([form,100,100,100,0],fifth(4)).every(x=>Math.abs(x)<4));assert(rms(run([form,100,50,50,1],i=>1e-4*Math.sin(i*1.7)))<-55,'hiss is gated');
  // Difference tones are what a power chord is made of: 41 Hz from 82 and 123.
  const o=run([form,80,50,50,0],fifth(.1));let a=0,b=0;for(let i=9600;i<R;i++){a+=o[i]*Math.cos(i*2*Math.PI*41.2/R);b+=o[i]*Math.sin(i*2*Math.PI*41.2/R)}assert(20*Math.log10(Math.hypot(a,b)/(R-9600)*2)>-60)
 }
 const with_=pedal=>render(instantiate({...opts,polish:{...on,pedal}}),R*2).data,plain=with_({});
 assert.deepEqual(with_({lead:[0,80,50,50,1]}),plain,'an unplugged pedal changes nothing');
 const lead=with_({lead:[2,80,50,50,1]});let d=0;for(let i=0;i<lead.length;i++)d+=(lead[i]-plain[i])**2;assert(10*Math.log10(d/lead.length)>-40);
 const e=instantiate({...opts,polish:on}),x=render(e,R*2,i=>{if(i%9600===0)send(e,{polish:{...on,pedal:i/9600%2?{bass:[1+i/9600%3,90,60,50,i/19200%2|0]}:{}}})});assert(x.data.every(Number.isFinite)&&x.peak<=.86)
}
// Pedal circuits fade in and out, and idle filters settle to true zero.
{
 const step=x=>{let m=0;for(let i=1;i<x.length;i++)m=Math.max(m,Math.abs(x[i]-x[i-1]));return m};
 const go=(p,n,o=[],amp=.3)=>{for(let k=0;k<n;k++){const L=Float64Array.from({length:128},()=>amp*Math.sin(2*Math.PI*110*go.t++/R)),Q=L.slice();if(!p.idle)p.run(L,Q,128);o.push(...L)}return o};go.t=0;
 for(const [a,b] of [[0,2],[0,3],[1,2],[2,1],[3,1],[2,0]]){
  const p=new Pedal();go.t=0;p.set([a,50,50,50,0]);p.reset();const before=step(go(p,200)),during=go(p,2),x=(p.set([b,50,50,50,0]),go(p,80,during)),after=step(go(p,100));
  assert(step(x)<1.6*Math.max(before,after),`circuit ${a} to ${b} clicks: ${step(x)} ${before} ${after}`);assert.equal(p.idle,!b);if(b)assert.equal(p.form,b)
 }
 const p=new Pedal();p.set([2,50,50,50,1]);p.reset();go(p,100);go(p,3000,[],0);
 for(const s of p.sides)for(const h of [s.up,s.down])for(const v of [...h.a,...h.b])assert(v===0||Math.abs(v)>1e-300,'subnormal '+v)
}
// A sampled note starts on its frame wherever that falls in a span.
{
 const click=zone({attack:0}),first=ticks=>{const x=render(instantiate({...opts,notes:[[ticks,480,60,110,4]],polish:null,samples:samples(4,[click])}),R*2.4).data;let i=0;while(i<x.length&&Math.abs(x[i])<1e-5)i++;return (i>>1)-Math.ceil(ticks*60/105/480*R)};
 const late=[0,480,840,960].map(first);assert(Math.max(...late)-Math.min(...late)<=1,'late by '+late)
}
// A round robin may rest. Only a key the instrument lacks goes to the synth.
{
 const run=notes=>render(instantiate({...opts,notes,polish:null,samples:samples(4,[zone({seqLength:2,seqPosition:1})])}),R*1.2).data,one=[0,240,60,100,4],two=[480,240,60,100,4];
 assert.deepEqual(run([one,two]),run([one]),'the resting turn stays silent')
}
// Taking the sampled sound off a part lets the hall ring out instead of freezing it.
{
 const e=instantiate({...opts,notes:[[0,960,60,120,4]],polish:null,samples:samples(4,[zone()])});
 const x=render(e,R*6,i=>{if(Math.abs(i-R)<64)send(e,{samples:{routes:Array(7).fill(null)}});if(Math.abs(i-R*5)<64)send(e,{samples:samples(4,[zone()])})}).data;
 assert(level(x,R*5+4000,R*5.5)<-60,'no burst '+level(x,R*5+4000,R*5.5))
}
console.log('Sampled parts, FLAC, choke groups and the pedal passed.');
