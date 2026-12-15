// SoundFont 2 import. The SF2 is built here from generated sines; no third-party audio.
//   node tests/sf2.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('..',import.meta.url));
const F=new Function(fs.readFileSync(root+'src/sf2.js','utf8')+'\nreturn {parseSf2,sf2Plan,sf2Decode}')();
const RATE=32000;
const cat=(...parts)=>{const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let at=0;for(const p of parts){out.set(p,at);at+=p.length}return out};
const str=(s,n=s.length)=>{const b=new Uint8Array(n);for(let i=0;i<s.length&&i<n;i++)b[i]=s.charCodeAt(i);return b};
const u16=(...xs)=>new Uint8Array(new Uint16Array(xs.map(x=>x&0xffff)).buffer);
const u32=(...xs)=>new Uint8Array(new Uint32Array(xs).buffer);
const chunk=(id,body)=>cat(str(id),u32(body.length),body,new Uint8Array(body.length&1));
const list=(type,...subs)=>chunk('LIST',cat(str(type),...subs));
const range=(lo,hi)=>lo|hi<<8;
// A sine whose loop covers whole periods, so the seam is continuous.
const period=64,loopA=640,loopB=loopA+period*20,len=2400;
const tone=(amp,phase=0)=>Int16Array.from({length:len},(_,i)=>Math.round(amp*32767*Math.sin(2*Math.PI*i/period+phase)));
function build({mods=1,extraGen=true,stereo=true}={}){
 const mono=tone(.5),left=tone(.4),right=tone(.4,.5),pad=new Int16Array(46);
 const pcm=cat(...[mono,pad,left,pad,right,pad].map(a=>new Uint8Array(a.buffer)));
 const at=k=>k*(len+46);
 const sh=(name,k,pitch,link,type)=>cat(str(name,20),u32(at(k),at(k)+len,at(k)+loopA,at(k)+loopB,RATE),new Uint8Array([pitch,-7&255]),u16(link,type));
 const shdr=cat(sh('Sine mono',0,69,0,1),sh('Sine L',1,60,2,4),sh('Sine R',2,60,1,2),sh('EOS',0,0,0,0).fill(0,20));
 // Instrument: global zone, a looped low zone, and a stereo pair above it.
 const igens=[
  [[38,1200],[8,9000]].slice(0,extraGen?2:1),                                       // global: release 2 s, filter (unsupported)
  [[43,range(0,59)],[58,57],[54,1],[34,0],[35,-1200],[36,1200],[37,200],[48,60],[52,-10],[2,8],[53,0]],
  ...(stereo?[[[43,range(60,127)],[44,range(1,100)],[17,-500],[51,-12],[53,1]],[[43,range(60,127)],[44,range(1,100)],[17,500],[51,-12],[53,2]]]:[])
 ];
 // Preset: global attenuation, then one zone that narrows the keys and shifts tuning.
 const pgens=[[[48,40]],[[43,range(24,96)],[52,5],[38,1200],[5,50],[41,0]]];
 const table=(zones,m)=>{
  const bag=[],gen=[];let g=0,k=0;
  for(const z of zones){bag.push(u16(g,k));for(const [op,x] of z)gen.push(u16(op,x));g+=z.length;k+=m;m=0}
  bag.push(u16(g,k));gen.push(u16(0,0));
  return {bag:cat(...bag),gen:cat(...gen),count:zones.length,mod:new Uint8Array(10*(k+1))}
 };
 const i=table(igens,mods),p=table(pgens,mods);
 return cat(str('RIFF'),u32(0),str('sfbk'),
  list('INFO',chunk('ifil',u16(2,1)),chunk('INAM',str('Test Font\0'))),
  list('sdta',chunk('smpl',pcm)),
  list('pdta',
   chunk('phdr',cat(str('Sine Pad',20),u16(5,1,0),u32(0,0,0),str('EOP',20),u16(0,0,p.count),u32(0,0,0))),
   chunk('pbag',p.bag),chunk('pmod',p.mod),chunk('pgen',p.gen),
   chunk('inst',cat(str('Sine Inst',20),u16(0),str('EOI',20),u16(i.count))),
   chunk('ibag',i.bag),chunk('imod',i.mod),chunk('igen',i.gen),chunk('shdr',shdr)))
}
const fix=b=>{new DataView(b.buffer).setUint32(4,b.length-8,true);return b};
const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<=eps,`${a} is not ${b}`);
const file=fix(build());
const sf=F.parseSf2(file);
assert.equal(sf.name,'Test Font');
assert.equal(sf.presets.length,1);
const preset=sf.presets[0];
assert.deepEqual([preset.name,preset.bank,preset.program],['Sine Pad',1,5]);
assert.equal(preset.zones.length,2,'the stereo pair is one zone');
const [low,high]=preset.zones;
// Ranges are the intersection of preset and instrument.
assert.deepEqual([low.name,low.lokey,low.hikey,low.lovel,low.hivel],['Sine mono',24,59,0,127]);
assert.deepEqual([high.lokey,high.hikey,high.lovel,high.hivel],[60,96,1,100]);
assert.equal(low.root,57,'overridingRootKey wins');
assert.equal(high.root,60,'the sample header gives the root');
near(low.tune,-10+5-7);near(high.tune,-1200+5-7);
near(low.gain,-(60+40)/10);near(high.gain,-4);
// Loop: start moved by 8, end is the last frame inside the loop.
assert.deepEqual([low.loopMode,low.loopStart,low.loopEnd],['loop_continuous',loopA+8,loopB-1]);
assert.deepEqual([high.loopMode,high.loopStart,high.loopEnd],['no_loop',undefined,undefined]);
near(low.ampAttack,1);near(low.ampHold,.5);near(low.ampDecay,2);near(low.ampSustain,10);
near(low.ampRelease,4); // instrument 2 s plus preset +1200 timecents
assert.equal(high.ampAttack,0);assert.equal(high.ampSustain,100);near(high.ampRelease,4);
assert.equal(low.pitchKeytrack,100);
// Audio.
assert.deepEqual([low.channels,low.sampleRate,low.data[0].length],[1,RATE,len]);
near(low.data[0][16],.5,1e-4);
near(low.data[0][low.loopStart-8],low.data[0][low.loopEnd+1],1e-4);
assert.deepEqual([high.channels,high.data.length,high.data[1].length,high.pan],[2,2,len,0]);
near(high.data[0][16],.4,1e-4);assert.notEqual(high.data[0][16],high.data[1][16]);
// Everything not applied is counted.
assert.deepEqual(preset.unsupported,{modLfoToPitch:1,initialFilterFc:1,modulator:2});
assert.deepEqual(sf.unsupported,preset.unsupported);
assert.deepEqual(F.parseSf2(fix(build({mods:0,extraGen:false}))).unsupported,{modLfoToPitch:1});
assert.deepEqual(sf.warnings,[]);
// Accepts an ArrayBuffer and an offset view alike.
assert.equal(F.parseSf2(file.buffer).presets[0].zones.length,2);
assert.equal(F.parseSf2(cat(new Uint8Array(3),file).subarray(3)).presets[0].zones.length,2);
// Library plan and decode round trip, with regions that survive JSON.
const plan=F.sf2Plan({name:'Test.sf2',path:'fonts/Test.sf2',bytes:file});
assert.equal(plan.instruments.length,1);
const p=plan.instruments[0];
assert.deepEqual([p.name,p.format,p.regions.length,p.files[0].path,p.downloadBytes],['Sine Pad','sf2',2,'fonts/test.sf2',file.length]);
assert.ok(p.regions.every(r=>!('data' in r)&&r.file==='fonts/test.sf2'));
const back=F.sf2Decode(JSON.parse(JSON.stringify(p.regions)),[{path:'fonts/test.sf2',bytes:file}]);
assert.deepEqual(back.warnings,[]);
assert.equal(back.zones.length,2);
assert.deepEqual(back.zones[0].data[0],low.data[0]);
assert.equal(back.zones[0].loopEnd,loopB-1);
assert.equal(back.decoded.get('fonts/test.sf2').data.length,3);
assert.equal(F.sf2Decode(p.regions,[]).zones.length,0);
// Malformed input: a clear error, never a hang or a raw RangeError.
const clear=(bytes,pattern)=>assert.throws(()=>F.parseSf2(bytes),e=>e instanceof Error&&!(e instanceof RangeError)&&!(e instanceof TypeError)&&pattern.test(e.message),String(pattern));
clear(new Uint8Array(0),/Not an SF2 file/);
clear(undefined,/Not an SF2 file/);
clear(str('RIFF\0\0\0\0WAVEfmt '),/Not an SF2 file/);
clear(fix(file.slice(0,file.length-40)),/damaged/);
clear(fix(cat(str('RIFF'),u32(0),str('sfbk'))),/no smpl chunk/);
{const b=file.slice();b.set(u32(0xffffffff),16);clear(b,/damaged/)}
// Bag indices that run backwards.
{const b=file.slice(),s=String.fromCharCode(...b),at=s.indexOf('ibag')+8;b.set(u16(900),at);clear(b,/damaged/)}
// Every truncation and a spread of single-byte corruptions end quickly, with a result or an Error.
const t0=Date.now();let thrown=0;
for(let n=0;n<file.length;n+=7){try{F.parseSf2(file.slice(0,n))}catch(e){assert.ok(e instanceof Error&&!(e instanceof RangeError)&&!(e instanceof TypeError),`cut at ${n}: ${e}`);thrown++}}
const pdta=String.fromCharCode(...file).indexOf('pdta');
for(let at=pdta;at<file.length;at++)for(const x of [0,255]){
 const b=file.slice();b[at]=x;
 try{F.parseSf2(b)}catch(e){assert.ok(e instanceof Error&&!(e instanceof RangeError)&&!(e instanceof TypeError),`byte ${at}=${x}: ${e.stack}`);thrown++}
}
assert.ok(thrown>100);
console.log(`sf2: ok (${thrown} malformed inputs rejected cleanly, ${Date.now()-t0} ms)`);
