// The voice module follows a made-up singer whose notes, slides and syllables are known, says
// where it is unsure, and repairs without changing length. spectrum/compare.mjs goes further.
import assert from 'node:assert/strict';
import {source} from '../tools/source.mjs';
import {bloodModule} from './lib/blood.mjs';
const {BloodVoice,BloodHost,voicePresets,voiceJob,bloodJob}=new Function(source('blood','job','blood-voice')+';return {BloodVoice,BloodHost,voicePresets,voiceJob,bloodJob}')(),module=bloodModule('voice');
const near=(a,b,by,what)=>assert(Math.abs(a-b)<=by,what+': '+a+' against '+b),hz=k=>440*2**((k-69)/12);
let seed=3;const noise=()=>(seed=seed*16807%2147483647)/1073741823.5-1;
// Ten harmonics at a moving pitch. f0 gives Hz or 0.
function sing(rate,seconds,f0){let phase=0,a=0;return Float32Array.from({length:Math.round(rate*seconds)},(_,i)=>{const f=f0(i/rate);a+=((f?1:0)-a)*(f?.004:.01);if(f)phase+=f/rate;let v=0;for(let h=1;h<=10;h++)v+=Math.sin(2*Math.PI*h*phase)/h;return .18*a*v})}
const tune=[57,59,60,64,62,60,55,57],wave=t=>{const k=Math.floor(t/.5),u=t-k*.5;return k<tune.length&&u<.42?hz(tune[k]+.5*Math.sin(2*Math.PI*5.5*u)):0};
for(const rate of [44100,48000]){
 const x=sing(rate,4,wave),seen=[],v=new BloodVoice(module,{L:x,rate}),m=v.melody({progress:p=>seen.push(p)}),sure=m.notes.filter(n=>!n.doubt);
 assert.deepEqual(sure.map(n=>n.pitch),tune,rate+' Hz');assert.equal(seen.at(-1),1);
 for(const [i,n] of sure.entries()){near(n.start,i*.5,.03,'start');assert(n.confidence>.8&&n.cents<12&&n.cents>-12);const c=n.bend.map(b=>b[1]);assert(Math.max(...c)>30&&Math.min(...c)<-30,'the vibrato is in the bend');assert(n.bend.every(b=>b[0]>=0&&b[0]<n.end-n.start))}
 assert.equal(m.key.name,'A minor');v.close();assert.throws(()=>v.melody(),/cannot be tracked/)
}
// A slide of an octave is followed to within a few cents, across the joins of a long recording too.
const slide=t=>hz(57+12*(1-Math.cos(2*Math.PI*t/9))/2),long=sing(24000,68,slide),v=new BloodVoice(module,{L:long,rate:24000}),steps=[],t=performance.now(),line=v.pitch({progress:p=>steps.push(p)}),off=Array.from(line.hz,(f,i)=>f?Math.abs(1200*Math.log2(f/slide(i*line.hop))):1e4).slice(20,-20).sort((a,b)=>a-b);
console.log('68 s tracked in '+Math.round(performance.now()-t)+' ms in '+steps.length+' parts, off by '+off[off.length>>1].toFixed(1)+' cents, worst '+off.at(-1).toFixed(0));
assert(steps.length>1&&steps.every((p,i)=>!i||p>steps[i-1]));assert(off[off.length>>1]<2&&off.at(-1)<40);const stair=v.melody().notes;assert(stair.filter(n=>n.doubt).length>.75*stair.length,'a slide is not a scale');v.close();
// Only one side of a stereo recording carries the voice: it is found at full strength. Hiss makes no sure notes.
const one=sing(48000,2,t=>t>.2&&t<1.5?220:0),side=new BloodVoice(module,{L:one,R:new Float32Array(one.length),rate:48000});assert.deepEqual(side.melody().notes.filter(n=>!n.doubt).map(n=>n.pitch),[57]);side.close();
const hiss=new BloodVoice(module,{L:Float32Array.from({length:96000},()=>.1*noise()),rate:48000});assert.equal(hiss.melody().notes.filter(n=>!n.doubt).length,0);hiss.close();
// A steady beat of short knocks.
const knock=new Float32Array(48000*10);for(let b=0;b<20;b++)for(let i=0;i<2400;i++)knock[b*24000+4800+i]=.6*Math.exp(-i/300)*Math.sin(2*Math.PI*(b%2?900:140)*i/48000);
const kit=new BloodVoice(module,{L:knock,rate:48000}),beat=kit.beats();near(beat.beat.bpm,120,.3,'tempo');assert.equal(beat.hits.length,20);for(const [i,h] of beat.hits.entries())near(h.start,.1+i*.5,.01,'hit');assert(beat.hits.every(h=>!('confidence' in h)));kit.close();
// Two phrases of speech: eight syllables, a pause, and words spread over them.
const talk=[.3,.6,.9,1.2,2,2.3,2.6,2.9],speech=sing(48000,3.5,t=>{const s=talk.find(a=>t>=a&&t<a+.2);return s?hz(50-4*(t-s)-(s>2.8?3:0)):0}),s=new BloodVoice(module,{L:speech,rate:48000}),p=s.prosody({text:'one two three four, five is the end.'});
assert.equal(p.syllables.length,8);assert.equal(p.phrases.length,2);assert.equal(p.words.length,8);assert.equal(p.doubt,null);for(const [i,w] of p.words.entries())near(w.start,talk[i],.04,w.word);near(p.pauses[0].start,1.4,.08,'pause');assert(p.syllables.every(x=>x.bend.length&&x.pitch));
assert.match(s.prosody({text:'quite a lot more text than anyone said here'}).doubt,/word times may be wrong/);assert.deepEqual(s.prosody().words,[]);s.close();
// Repair keeps length and time and lands on its level. The cleaning presets quiet the hiss in a one
// second rest against the singing. The narrator presets level a voice, which does not.
const hissy=sing(48000,8,t=>t%2<1?wave(t%4):0).map(x=>x+.01*noise()),sick=new BloodVoice(module,{L:hissy,rate:48000}),power=(x,a,b)=>{let e=0;for(let k=0;k<4;k++)for(let i=Math.round(a*48000);i<b*48000;i++)e+=x[k*96000+i]**2;return 10*Math.log10(e)},clear=x=>power(x,.05,.4)-power(x,1.3,1.9);
assert.deepEqual(Object.keys(voicePresets).sort(),[...BloodVoice.order].sort());
for(const name of BloodVoice.order){
 const r=sick.repair(name);assert.equal(r.preset,name);assert.equal(r.audio.length,hissy.length);assert(r.audio.every(Number.isFinite));
 if(name==='raw')assert(r.audio.every((x,i)=>x===hissy[i]));else{near(r.lufs,-16.1,.3,name);assert(r.truePeak<=-1.4)}
 if(['institute','singing_clean','room_rescue'].includes(name))assert(clear(r.audio)>clear(hissy)+3,name+' cleans')
}
assert.throws(()=>sick.repair('nope'),/No repair/);assert.throws(()=>BloodVoice.prototype.repair.call({frames:96000*600}),/too long to repair/);near(sick.repair('institute',-20).lufs,-20,.3,'asked level');sick.close();
// At other rates the library answers at 48 kHz and says so. The voice still lasts as long.
const low=new BloodVoice(module,{L:sing(22050,4,wave),rate:22050});for(const name of ['raw','institute']){const r=low.repair(name);assert.equal(r.rate,48000);assert.equal(r.audio.length,192000)}low.close();
assert.throws(()=>new BloodVoice(module,{L:one,R:one.subarray(9),rate:48000}),/differ in length/);
assert.throws(()=>new BloodVoice(module,{L:new Float32Array(100),rate:48000}),/too short/);assert.throws(()=>new BloodVoice(module,{L:new Float32Array(9000),rate:8000}),/sample rate/);
const empty=new BloodVoice(module,{L:new Float32Array(48000),rate:48000});assert.throws(()=>empty.repair(),/too quiet/);assert.deepEqual(empty.melody().notes,[]);empty.close();
// The worker job: progress, results, errors and cancelling. A stand-in worker runs the same text.
const old={Worker:globalThis.Worker,make:URL.createObjectURL,drop:URL.revokeObjectURL};let text,ended=0;
URL.createObjectURL=b=>(text=b.text(),'x');URL.revokeObjectURL=()=>{};
globalThis.Worker=class{constructor(){this.run=text.then(t=>new Function('postMessage',t.replace(/\nonmessage=/,'\nreturn ')))}postMessage(data){this.run.then(f=>f(d=>this.gone||this.onmessage({data:d}))({data}))}terminate(){this.gone=true;ended++}};
const parts=[BloodHost,BloodVoice,voiceJob],got=[],ask={module,L:one,R:one,rate:48000},done=await bloodJob(parts,{...ask,ask:{melody:{},repair:{preset:'raw'}}},{progress:x=>got.push(x)});
assert.equal(done.melody.notes[0].pitch,57);assert.equal(done.repair.audio.length,one.length);assert.equal(got.at(-1),1);
const twice=[];await bloodJob(parts,{...ask,ask:{melody:{},prosody:{}}},{progress:x=>twice.push(x)});assert.deepEqual(twice,[.5,1]);
await assert.rejects(bloodJob(parts,{...ask,rate:9,ask:{}}),/sample rate/);
const stop=new AbortController(),job=bloodJob(parts,{...ask,ask:{melody:{}}},{signal:stop.signal});stop.abort();await assert.rejects(job,/Stopped/);assert.equal(ended,4);
Object.assign(URL,{createObjectURL:old.make,revokeObjectURL:old.drop});globalThis.Worker=old.Worker;
console.log('Voice passed.');
