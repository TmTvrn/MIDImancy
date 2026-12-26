// Sampler engine, SFZ subset, WAV decoder and library view. Generated tones
// only; no recorded or third-party audio.
//   node tests/sampler.mjs           assertions
//   node tests/sampler.mjs --json    also print one JSON summary line last
//   node tests/sampler.mjs --write   also write acceptance renders to renders/sampler/ at −20 LUFS
import fs from 'node:fs';
import vm from 'node:vm';
import v8 from 'node:v8';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {fixtures,wav,sine,saw,periodLoop,midiHz} from './fixtures/samples/make.mjs';
v8.setFlagsFromString('--expose-gc');
const gc=vm.runInNewContext('gc');
const root=fileURLToPath(new URL('..',import.meta.url));
const read=p=>fs.readFileSync(root+p,'utf8');
const RATE=48000,json=process.argv.includes('--json'),write=process.argv.includes('--write');
const S=new Function('sampleRate',read('src/engine/samples/sampler.js')+'\nreturn {SampleZone,SampleInstrument,SampleVoice,Sampler}')(RATE);
const F=new Function(read('src/page/samples/flac.js')+read('src/page/samples/sfz.js')+read('src/page/samples/sf2.js')+'\nreturn {parseSfz,decodeWav,wavInfo,parseSf2,sfzNote,sampleNoteFromName,planSampleImport,sampleZones}')();
const checks={},acceptance={},renders={};
// With --json a failing run still prints one summary line, marked failed.
let failure=null;
process.on('uncaughtExceptionMonitor',e=>{failure=e});
process.on('exit',code=>{if(json&&code)console.log(JSON.stringify({checks,acceptance,passed:false,error:String(failure?.message||'exit '+code)}))});
const fx=fixtures();
const selection=prefix=>Object.entries(fx).filter(([p])=>p.startsWith(prefix+'/')).map(([p,b])=>({name:p.split('/').at(-1),path:p,size:b.length,bytes:b}));
const db=x=>20*Math.log10(x);
const round=(x,d=3)=>+x.toFixed(d);
const span=(x,a,b)=>[Math.max(0,Math.round(a)),Math.min(x.length,Math.round(b))];
function rms(x,a=0,b=x.length){[a,b]=span(x,a,b);let e=0;for(let i=a;i<b;i++)e+=x[i]*x[i];return Math.sqrt(e/Math.max(1,b-a))}
function peak(x,a=0,b=x.length){[a,b]=span(x,a,b);let p=0;for(let i=a;i<b;i++)p=Math.max(p,Math.abs(x[i]));return p}
// Frequency from interpolated rising zero crossings.
function frequency(x,a,b){
 const t=[];for(let i=a+1;i<b;i++)if(x[i-1]<0&&x[i]>=0)t.push(i-1+x[i-1]/(x[i-1]-x[i]));
 return (t.length-1)/(t.at(-1)-t[0])*RATE
}
// A discontinuity beyond the local slope: |y[n+1]−2y[n]+y[n−1]|.
function curvature(x,a=1,b=x.length-1){[a,b]=span(x,a,b);let c=0;for(let i=Math.max(1,a);i<Math.min(b,x.length-1);i++)c=Math.max(c,Math.abs(x[i+1]-2*x[i]+x[i-1]));return c}
function finite(...xs){for(const x of xs)for(const v of x)if(!Number.isFinite(v))return false;return true}
// Integrated loudness, ITU-R BS.1770-4 at 48 kHz: K-weighting, 400 ms blocks, absolute and relative gates.
function lufs(L,R){
 const k=x=>{
  const y=new Float64Array(x.length);let a1=0,a2=0,b1=0,b2=0,c1=0,c2=0,d1=0,d2=0;
  for(let i=0;i<x.length;i++){
   const s=1.53512485958697*x[i]-2.69169618940638*a1+1.19839281085285*a2+1.69065929318241*b1-.73248077421585*b2;a2=a1;a1=x[i];b2=b1;b1=s;
   const h=s-2*c1+c2+1.99004745483398*d1-.99007225036621*d2;c2=c1;c1=s;d2=d1;d1=h;y[i]=h
  }
  return y
 };
 const kl=k(L),kr=k(R),size=.4*RATE,hop=.1*RATE,blocks=[];
 for(let s=0;s+size<=L.length;s+=hop){let e=0;for(let i=s;i<s+size;i++)e+=kl[i]*kl[i]+kr[i]*kr[i];blocks.push(e/size)}
 const loud=z=>-.691+10*Math.log10(z),mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
 const abs=blocks.filter(z=>loud(z)>-70);if(!abs.length)return -Infinity;
 const gate=loud(mean(abs))-10,rel=abs.filter(z=>loud(z)>gate);
 return loud(mean(rel))
}
// Render a sampler through timed events with sample-accurate starts.
function perform(sampler,events,seconds){
 const n=Math.round(seconds*RATE),L=new Float32Array(n),R=new Float32Array(n);
 const queue=events.map(e=>({...e,frame:Math.round(e.t*RATE)})).sort((a,b)=>a.frame-b.frame);
 let f=0,q=0;
 while(f<n){
  while(q<queue.length&&queue[q].frame<=f){
   const e=queue[q++];
   if(e.on)sampler.note(...e.on);if(e.off)sampler.noteOff(...e.off);
   if(e.pedal!==undefined)sampler.pedal(e.pedal);if(e.call)e.call(f)
  }
  const next=q<queue.length?Math.min(queue[q].frame,n):n,m=Math.min(128,next-f);
  sampler.render(L,R,f,m);f+=m
 }
 return {L,R}
}
function decoded(prefix){
 const plan=F.planSampleImport(selection(prefix)),p=plan.instruments[0];
 const dec=new Map(p.files.filter(f=>/\.wav$/i.test(f.name)).map(f=>[f.path,F.decodeWav(f.bytes)]));
 return {plan,p,...F.sampleZones(p.regions,dec),dec}
}

// 1. WAV decoding: PCM 8, 16, 24 and 32-bit, 32-bit float, mono and stereo, smpl and inst chunks.
{
 const ref=sine(997,.02,44100,.9),ref2=sine(331,.02,44100,-.5),formats=[];
 for(const [label,bits,float,tol] of [['pcm8',8,false,.5/128],['pcm16',16,false,.5/32768],['pcm24',24,false,.5/8388608],['pcm32',32,false,1e-9],['float32',32,true,1e-7]]){
  for(const data of [[ref],[ref,ref2]]){
   const w=F.decodeWav(wav({rate:44100,bits,float,data}));
   assert.equal(w.sampleRate,44100);assert.equal(w.frames,ref.length);assert.equal(w.data.length,data.length);assert.equal(w.bits,bits);
   for(let c=0;c<data.length;c++)for(let i=0;i<ref.length;i++)assert.ok(Math.abs(w.data[c][i]-data[c][i])<=tol,`${label} channel ${c} sample ${i}`)
  }
  formats.push(label)
 }
 formats.push('stereo');
 const w=F.decodeWav(wav({rate:22050,bits:16,data:[ref],unity:67,fine:25,loops:[[100,700]],inst:{note:67,fine:-3,gain:-2,lokey:60,hikey:72,lovel:1,hivel:127}}));
 assert.equal(w.unity,67);assert.ok(Math.abs(w.fine-25)<.01);assert.deepEqual(w.loops,[{type:0,start:100,end:700}]);
 assert.deepEqual(w.inst,{note:67,fine:-3,gain:-2,lokey:60,hikey:72,lovel:1,hivel:127});formats.push('smpl','inst');
 const cut=wav({rate:44100,bits:16,data:[ref]}).slice(0,-100),t=F.decodeWav(cut);
 assert.ok(t.frames<ref.length&&t.warnings.some(x=>/truncated/.test(x)));
 assert.throws(()=>F.decodeWav(new TextEncoder().encode('not a wave file at all')),/Not a WAV/);
 const adpcm=wav({rate:8000,bits:16,data:[ref]});new DataView(adpcm.buffer).setUint16(20,2,true);
 assert.throws(()=>F.decodeWav(adpcm),/not supported/);
 // NaN, infinities and absurd float levels decode as silence with a warning, so they never reach the bus.
 const floatWav=(bits,xs)=>{const w=bits/8,b=new DataView(new ArrayBuffer(44+xs.length*w)),u=new Uint8Array(b.buffer),tag=(p,s)=>{for(let i=0;i<4;i++)u[p+i]=s.charCodeAt(i)};
  tag(0,'RIFF');b.setUint32(4,36+xs.length*w,true);tag(8,'WAVE');tag(12,'fmt ');b.setUint32(16,16,true);b.setUint16(20,3,true);b.setUint16(22,1,true);
  b.setUint32(24,RATE,true);b.setUint32(28,RATE*w,true);b.setUint16(32,w,true);b.setUint16(34,bits,true);tag(36,'data');b.setUint32(40,xs.length*w,true);
  xs.forEach((x,i)=>bits===32?b.setFloat32(44+4*i,x,true):b.setFloat64(44+8*i,x,true));return u};
 for(const bits of [32,64]){
  const xs=Array.from({length:1200},(_,i)=>.5*Math.sin(i/10)),wild=[500,600,700,800,900];
  [NaN,Infinity,-Infinity,100,bits===64?1e300:-8].forEach((x,k)=>{xs[wild[k]]=x});
  const w=F.decodeWav(floatWav(bits,xs));
  assert.ok(finite(w.data[0]),`float${bits} decodes finite`);
  for(const i of wild)assert.equal(w.data[0][i],0,`float${bits} sample ${i} is silenced`);
  assert.ok(Math.abs(w.data[0][499]-xs[499])<1e-7&&Math.abs(w.data[0][1100]-xs[1100])<1e-7,'ordinary samples are kept');
  assert.ok(w.warnings.some(x=>/^5 samples were not a number or over \+18 dB/.test(x)),w.warnings.join());
  const s=new S.Sampler(4);s.load('f',[{data:w.data,sampleRate:RATE}]);s.note('f',60,100);
  const L=new Float32Array(1300),R=new Float32Array(1300);s.render(L,R,0,1300);
  assert.ok(finite(L,R)&&peak(L)<1,`float${bits} output stays finite`)
 }
 assert.deepEqual(F.decodeWav(floatWav(32,[.25,-.5])).warnings,[]);
 assert.throws(()=>F.parseSf2(Uint8Array.from([82,73,70,70,0,0,0,0,115,102,98,107])),/The SF2 file has no smpl chunk/);
 checks.wavFormats=formats
}

// 2. Note names and file-name roots.
{
 for(const [s,n] of [['c4',60],['C4',60],['c#4',61],['db4',61],['C-1',0],['g9',127],['b#3',60],['a0',21],['60',60]])assert.equal(F.sfzNote(s),n,s);
 assert.ok(Number.isNaN(F.sfzNote('h2')));
 for(const [s,n] of [['Harp C4.wav',60],['harp_db3.wav',49],['Strings A0 p.wav',21],['Kick 01.wav',null],['Big Bell F#5.wav',78]])assert.equal(F.sampleNoteFromName(s),n,s)
}

// 3. SFZ subset: inheritance, note names, defines, comments, aliases and the unsupported report.
{
 const text=`// Hand-written for this test.
#define $KEY c#4
#define $SOFT 40
/* A block comment
   spanning lines <region> sample=ghost.wav */
<control> default_path=samples\\piano\\ note_offset=12
<global> volume=-3 ampeg_release=0.5 cutoff=1200
<master> pan=-20
<group> lovel=1 hivel=$SOFT tune=7 transpose=-1
<region> sample=Piano Soft C4.wav key=$KEY
<region> sample=Piano Soft E4.wav key=e4 pitch_keycenter=d4 lokey=c-1 // trailing comment
<group> lovel=41 hivel=127 loopmode=loop_sustain loopstart=100 loopend=900 ampeg_attack=0.01 ampeg_hold=0.02 ampeg_decay=0.3 ampeg_sustain=60
<region> sample=../hard/Piano Hard C4.wav lokey=48 hikey=71 pitch_keycenter=60 offset=12 end=44000 seq_length=2 amp_veltrack=50 pitch_keytrack=0
<region> sample=Piano Hard E4.wav lokey=h9 trigger=release
<region> sample=*sine key=72
<curve> curve_index=1 v000=0 v127=1
#include "more.sfz"
<region> sample=Late.wav key=a4 seq_length=2 fil_veltrack=1200
`;
 const r=F.parseSfz(text);
 assert.equal(r.regions.length,4);
 const [a,b,c,d]=r.regions;
 assert.equal(a.sample,'samples/piano/Piano Soft C4.wav');
 assert.deepEqual([a.lokey,a.hikey,a.root,a.lovel,a.hivel,a.tune,a.transpose,a.gain,a.pan,a.ampRelease],[61,61,61,1,40,7,-1,-3,-20,.5]);
 assert.deepEqual([b.lokey,b.hikey,b.root],[0,64,62],'lokey and pitch_keycenter after key= override it');
 assert.equal(c.sample,'samples/hard/Piano Hard C4.wav');
 assert.deepEqual([c.lovel,c.hivel,c.loopMode,c.loopStart,c.loopEnd,c.offset,c.end,c.ampAttack,c.ampHold,c.ampDecay,c.ampSustain,c.ampVeltrack,c.pitchKeytrack,c.tune,c.pan],
  [41,127,'loop_sustain',100,900,12,44000,.01,.02,.3,60,50,0,0,-20]);
 assert.deepEqual([d.sample,d.root,d.lovel,d.hivel],['samples/piano/Late.wav',69,41,127]);
 assert.deepEqual(r.unsupported,{note_offset:1,'trigger=release':1,'sample=*sine':1,'<curve>':1,'#include':1});
 assert.deepEqual([c.seqLength,c.seqPosition,c.cutoff,d.seqLength,d.filVeltrack,a.cutoff,a.filType,a.resonance],[2,1,1200,2,1200,1200,'lpf_2p',0]);
 for(const pattern of [/Line 14: lokey=h9 is not a valid value/,/Line 14: trigger=release regions are skipped/,/<curve> is not supported\. Skipped 3 opcodes/,/#include is not supported/,/generator \*sine/])
  assert.ok(r.warnings.some(w=>pattern.test(w)),String(pattern));
 assert.ok(!r.warnings.some(w=>/ghost/.test(w)),'block comments are removed');
 const loose=F.parseSfz('sample=a.wav\n<region> sample=b.wav $MISSING=1');
 assert.equal(loose.regions.length,1);assert.ok(loose.warnings.some(w=>/before any header/.test(w)));assert.ok(loose.warnings.some(w=>/\$MISSING is not defined/.test(w)));
 // Round robins and the low-pass are parsed, kept and no longer reported. Other filter types still are.
 const rr=F.parseSfz('<group> seq_length=2 key=60\n<region> sample=a1.wav seq_position=1\n<region> sample=a2.wav seq_position=2\n<group> key=62 cutoff=900 resonance=6\n<region> sample=b1.wav lorand=0 hirand=0.5\n<region> sample=b2.wav lorand=0.5 hirand=1 fil_veltrack=600\n<region> sample=c.wav key=64 cutoff=500 fil_type=hpf_2p\n<region> sample=d.wav key=65 fil_type=wah');
 assert.deepEqual(rr.regions.map(x=>[x.sample,x.seqLength,x.seqPosition,x.lorand,x.hirand,x.cutoff,x.resonance,x.filVeltrack]),
  [['a1.wav',2,1,0,1,null,0,0],['a2.wav',2,2,0,1,null,0,0],['b1.wav',1,1,0,.5,900,6,0],['b2.wav',1,1,.5,1,900,6,600],['c.wav',1,1,0,1,null,6,0],['d.wav',1,1,0,1,900,6,0]]);
 assert.deepEqual(rr.unsupported,{'fil_type=hpf_2p':1});
 assert.ok(rr.warnings.some(w=>/Line 7: fil_type=hpf_2p is not supported.*plays unfiltered/.test(w)));
 assert.ok(rr.warnings.some(w=>/Line 8: fil_type=wah is not a valid value/.test(w)));
 assert.ok(!rr.warnings.some(w=>/Round robin/.test(w)));
 const tone={sampleRate:RATE,data:[new Float32Array(8)],loops:[],unity:null,fine:0};
 const built=F.sampleZones(rr.regions.map(x=>({...x,file:'t'})),new Map([['t',tone]])).zones;
 assert.deepEqual(built.map(z=>[z.seqLength,z.seqPosition,z.lorand,z.hirand,z.cutoff,z.resonance,z.filVeltrack]),
  [[2,1,0,1,0,0,0],[2,2,0,1,0,0,0],[1,1,0,.5,900,6,0],[1,1,.5,1,900,6,600],[1,1,0,1,0,6,0],[1,1,0,1,900,6,0]]);
 // Crafted lines finish in linear time. Each of these took seconds when a pattern backtracked.
 const n=80000,slow=[];let worst=0;
 for(const [label,line] of [['long number','<region> tune='+'1'.repeat(n)+'x'],['long word','<region> '+'a'.repeat(n)],['word after <','<region> <'+'a'.repeat(n)],
  ['define with spaces','#define $a x'+' '.repeat(n)+'x'],['directive before U+2028','#include'+' '.repeat(n)+'x '],['slashes before U+2028','/'.repeat(n)+' '],
  ['undefined $ word','<region> sample=$'+'a'.repeat(n)],['long filter','<region> fil_type='+'a'.repeat(n)+'_'],['many long lines',('<region> '+'a'.repeat(4000)+'\n').repeat(20)],
  ['define growth','#define $a '+'x'.repeat(1<<20)+'\n<region> sample='+'$a'.repeat(600)]]){
  let ms=Infinity,out;
  // The machine may be busy: the best of three runs counts.
  for(let k=0;k<3&&ms>=100;k++){const t=performance.now();out=F.parseSfz(line);ms=Math.min(ms,performance.now()-t)}
  worst=Math.max(worst,ms);if(ms>=100)slow.push(`${label} ${ms.toFixed(0)} ms`);
  assert.ok(out.warnings.every(w=>w.length<200),label+': warnings quote at most 40 characters')
 }
 assert.deepEqual(slow,[],'80k-character lines parse in under 100 ms');
 const grown=F.parseSfz('#define $a '+'x'.repeat(1<<20)+'\n<region> sample='+'$a'.repeat(600)+'\n<region> sample=ok.wav');
 assert.deepEqual(grown.regions.map(x=>x.sample),['ok.wav']);assert.ok(grown.warnings.some(w=>/Line 2: its #define values make it longer than 65536 characters\. Skipped\./.test(w)));
 const spaced=F.parseSfz('#define $v  0.5  \n#define $e\n<region> sample=a.wav ampeg_release=$v');
 assert.equal(spaced.regions[0].ampRelease,.5);assert.ok(spaced.warnings.some(w=>/Line 2: malformed #define/.test(w)));
 assert.equal(F.parseSfz('<region> sample=a.wav tune='+'1'.repeat(41)).regions[0].tune,0,'a number longer than 40 characters is refused');
 assert.equal(F.parseSfz('<region> sample=a.wav x.y=1 1key=60 key=62').regions[0].root,62,'only a name after a space or > is an opcode');
 // Opcode names that are also Object.prototype names are reported under their own names.
 const proto=F.parseSfz('<region> sample=a.wav constructor=1 __proto__=1 toString=x hasOwnProperty=1 valueOf=2 constructor=3 loopmode=one_shot');
 assert.deepEqual(Object.entries(proto.unsupported),[['constructor',2],['__proto__',1],['toString',1],['hasOwnProperty',1],['valueOf',1]]);
 assert.equal(proto.regions[0].loopMode,'one_shot');assert.equal(Object.getPrototypeOf(proto.unsupported),Object.prototype);
 assert.equal(JSON.parse(JSON.stringify(proto.unsupported)).__proto__,1,'the report survives JSON as data');
 checks.sfzLinearMs=round(worst,1);
 checks.sfzUnsupported=r.unsupported;checks.sfzRegions=r.regions.length;checks.roundRobins='seq_length, seq_position, lorand, hirand';checks.filterOpcodes='cutoff, resonance, fil_veltrack, fil_type=lpf_2p'
}

// 4. Import plans from generated files: SFZ with layers, loose WAVs by name or smpl, a damaged SF2.
// tests/sf2.mjs imports a generated SoundFont through the plan and the library.
{
 const bellPlan=F.planSampleImport(selection('Velocity Bell')),p=bellPlan.instruments[0];
 assert.equal(bellPlan.instruments.length,1);assert.equal(p.name,'Velocity Bell');assert.equal(p.format,'sfz');
 assert.deepEqual(p.regions.map(r=>[r.sample,r.lokey,r.hikey,r.lovel,r.hivel,r.root]),[['layers/bell p.wav',48,83,1,50,60],['layers/bell mf.wav',48,83,51,100,60],['layers/bell f.wav',48,83,101,127,60]]);
 assert.deepEqual(p.unsupported,{'trigger=release':1});
 assert.ok(bellPlan.notes.some(n=>/LICENSE\.txt/.test(n)));
 assert.equal(p.downloadBytes,p.files.reduce((n,f)=>n+f.size,0));assert.equal(p.files.length,4);
 const harp=F.planSampleImport(selection('Loose Harp')).instruments[0];
 assert.equal(harp.name,'Loose Harp');
 assert.deepEqual(harp.regions.map(r=>[r.root,r.lokey,r.hikey]),[[48,0,51],[55,52,57],[60,58,66],[72,67,127]]);
 const sf2=F.planSampleImport([{name:'Grand.sf2',path:'Grand.sf2',size:12,bytes:Uint8Array.from([82,73,70,70,0,0,0,0,115,102,98,107])}]);
 assert.equal(sf2.instruments.length,0);assert.equal(sf2.errors[0],'Grand.sf2: The SF2 file has no smpl chunk.');
 const missing=F.planSampleImport(selection('Velocity Bell').filter(f=>!/bell f\.wav/.test(f.name)));
 assert.ok(missing.instruments[0].warnings.some(w=>/bell f\.wav was not in the selection/.test(w)));
 const sineZone=decoded('Test Sine').zones[0];
 assert.deepEqual([sineZone.root,sineZone.loopStart,sineZone.loopEnd],[60,...periodLoop(44100,midiHz(60),.25*44100)]);
 checks.importPlan={velocityBell:p.regions.length,looseHarp:harp.regions.length,sf2:'damaged file refused with message'}
}

// 5. Zone selection by key and velocity, with an overlapping layer.
{
 const data=[sine(440,.1,RATE)],z=(o,name)=>({data,sampleRate:RATE,name,...o});
 const inst=new S.SampleInstrument([z({lokey:0,hikey:59},'A'),z({lokey:60,hikey:127,lovel:1,hivel:63},'B'),z({lokey:60,hikey:127,lovel:64,hivel:127},'C'),z({lokey:55,hikey:65},'D')]);
 const names=(p,v)=>inst.find(p,v).map(x=>x.name).join('');
 assert.equal(names(59,100),'AD');assert.equal(names(60,10),'BD');assert.equal(names(60,64),'CD');assert.equal(names(70,127),'C');
 assert.equal(names(54,1),'A');assert.equal(names(70,0),'');
 const s=new S.Sampler(8);s.load('z',inst);assert.equal(s.note('z',60,100,.1),2,'a layered note starts two voices');
 checks.zoneSelection=true
}

// Shared generated zones.
const sineC4=decoded('Test Sine').zones[0];
const pad=(o={})=>({...sineC4,ampRelease:.3,...o});
const render=(zones,notes,seconds)=>{const s=new S.Sampler(32);s.load('i',zones);return {s,...perform(s,notes.map(([t,p,v,len])=>({t,on:['i',p,v,len]})),seconds)}};

// 6. Pitch accuracy of transposed playback, with tune, sample-rate conversion and both interpolations.
{
 let worst=0;
 for(const [pitch,tune,interpolation] of [[60,0,'cubic'],[67,0,'cubic'],[48,0,'cubic'],[72,37,'cubic'],[61,0,'linear'],[55,-50,'linear']]){
  const {L}=render([pad({tune,interpolation})],[[0,pitch,127,null]],1);
  const f=frequency(L,.2*RATE,.95*RATE),expect=midiHz(pitch)*2**(tune/1200),cents=1200*Math.log2(f/expect);
  assert.ok(Math.abs(cents)<2,`pitch ${pitch} tune ${tune} ${interpolation}: ${cents.toFixed(3)} cents`);
  worst=Math.max(worst,Math.abs(cents))
 }
 checks.pitchCents=round(worst,4)
}

// 7. Gain in dB, the velocity curve and the pan law.
{
 const level=(o,vel=127)=>rms(render([pad(o)],[[0,60,vel,null]],.5).L,.1*RATE,.5*RATE);
 const gain=db(level({gain:-6})/level({}));
 assert.ok(Math.abs(gain+6)<.02,'volume=-6 gives −6 dB: '+gain);
 const vel=db(level({},64)/level({},127)),flat=db(level({ampVeltrack:0},64)/level({ampVeltrack:0},127));
 assert.ok(Math.abs(vel-db((64/127)**2))<.02,'velocity 64 follows (v/127)²: '+vel);
 assert.ok(Math.abs(flat)<.02,'amp_veltrack=0 ignores velocity');
 const pans=[-100,-50,0,50,100].map(pan=>{const {L,R}=render([pad({pan})],[[0,60,127,null]],.4);return [rms(L,.1*RATE),rms(R,.1*RATE)]});
 const unity=rms(render([pad({pan:-100})],[[0,60,127,null]],.4).L,.1*RATE);
 const power=pans.map(([l,r])=>(l*l+r*r)/(unity*unity));
 assert.ok(power.every(p=>Math.abs(p-1)<.002),'mono pan keeps constant power');
 assert.ok(Math.abs(pans[2][0]/unity-Math.SQRT1_2)<.001&&Math.abs(pans[2][0]-pans[2][1])<1e-6,'centre is −3 dB per side');
 assert.ok(pans[4][0]<1e-6&&pans[0][1]<1e-6,'hard pans silence the other side');
 const st=sineC4.data[0],stereo={...pad(),data:[st,st.map(x=>-x)],channels:2};
 const c=render([stereo],[[0,60,127,null]],.4),mono=rms(render([pad({pan:-100})],[[0,60,127,null]],.4).L,.1*RATE);
 assert.ok(Math.abs(rms(c.L,.1*RATE)/mono-1)<.001&&Math.abs(rms(c.R,.1*RATE)/mono-1)<.001,'stereo zones pass at unity when centred');
 checks.gainDb=round(gain,3);checks.velocityDb64=round(vel,3);checks.panLaw={law:'constant power (mono), balance (stereo)',centreDb:round(db(pans[2][0]/unity),3),powerSpread:round(Math.max(...power)-Math.min(...power),5)}
}

// 8. Loop seams: the jump where playback wraps stays under 5 % of peak and matches the local slope.
{
 let worst=0,worstExcess=0,seams=0;
 for(const pitch of [60,67,48]){
  const s=new S.Sampler(2);s.load('i',[pad()]);s.note('i',pitch,127);
  const v=s.voices.find(x=>!x.dead),n=2*RATE,L=new Float32Array(n),R=new Float32Array(n),wraps=[];
  for(let i=0;i<n;i++){const before=v.pos;s.render(L,R,i,1);if(v.pos<before)wraps.push(i+1)}
  const top=peak(L,.1*RATE),c=curvature(L,.05*RATE);
  for(const i of wraps)if(i>1&&i<n-1){
   // The criterion is 5 % of peak. A pure tone above 380 Hz steps more than
   // that every sample, so there the seam must not exceed the tone's own slope.
   const jump=Math.abs(L[i]-L[i-1])/top,slope=2*Math.PI*midiHz(pitch)/RATE;
   assert.ok(jump<=slope*1.01,`seam at pitch ${pitch} steps no more than the tone itself`);
   if(slope<.05)worst=Math.max(worst,jump);
   worstExcess=Math.max(worstExcess,Math.abs(L[i+1]-2*L[i]+L[i-1])/top);seams++
  }
  assert.ok(wraps.length>5,'the render crosses the seam');
  // A pure tone curves by ω² of its peak per sample. Allow 0.1 % of peak beyond that.
  const natural=(2*Math.PI*midiHz(pitch)/RATE)**2;
  assert.ok(c/top<natural+.001,`no discontinuity anywhere after the onset at pitch ${pitch}: ${c/top}`)
 }
 assert.ok(worst<.05,'seam jump '+worst);
 // Loop points at or past 2^31 clamp to the sample end instead of wrapping negative.
 const blank=[new Float32Array(1000)],zone=o=>{const z=new S.SampleZone({data:blank,...o});return [z.loopStart,z.loopEnd,z.loopMode]};
 assert.deepEqual(zone({loopStart:100,loopEnd:3e9}),[100,999,'loop_continuous']);
 assert.deepEqual(zone({loopStart:2**31,loopEnd:2**32-1}),[999,999,'no_loop']);
 assert.deepEqual(zone({loopStart:100.7,loopEnd:500.9}),[100,500,'loop_continuous']);
 checks.loopSeamJump=round(worst,4);checks.loopSeamCurvature=round(worstExcess,5);checks.loopSeams=seams
}

// 9. Release tails decay below −60 dB before the voice ends, and unlooped sample ends fade.
{
 const {s,L}=render([pad({ampRelease:.3})],[[0,60,127,.5]],1.2);
 const before=rms(L,.45*RATE,.5*RATE),win=.01*RATE;
 let prev=Infinity,steepest=0,last=0;
 for(let i=.5*RATE;i+win<=L.length;i+=win){
  const r=rms(L,i,i+win);
  if(r>0)last=i;
  if(r>before*10**-3.5&&prev<Infinity)steepest=Math.max(steepest,db(prev/r));
  assert.ok(r<=prev*1.02+1e-9,'release decays monotonically');prev=r
 }
 const at=rms(L,.8*RATE-win/2,.8*RATE+win/2);
 assert.ok(Math.abs(db(at/before)+60)<3,'−60 dB at the stated release time: '+db(at/before));
 const end=peak(L,last,last+win);
 assert.ok(end/before<1e-3,'the voice ends below −60 dB');
 assert.ok(rms(L,.75*RATE,.76*RATE)>0,'no truncation before the release time');
 assert.ok(steepest<3,'no window drops more than 3 dB in 10 ms: '+steepest);
 assert.equal(s.count,0);
 // A file cut off mid-cycle still ends without a click.
 const chopped=sine(261.6256,.25,RATE,.8).subarray(0,Math.round(.2003*RATE));
 const z=render([{data:[chopped],sampleRate:RATE,root:60,loopMode:'one_shot'}],[[0,60,127,null]],.4).L;
 assert.ok(Math.abs(chopped.at(-1))>.3,'the test file ends off zero');
 assert.ok(curvature(z,.19*RATE)<.01,'unlooped end fades over 2 ms');
 checks.releaseTailDb=round(db(end/before),1);checks.releaseAtTimeDb=round(db(at/before),2)
}

// 10. Stealing: oldest first, released before held, with a fade of at least 2 ms.
{
 const s=new S.Sampler(2);s.load('i',[pad({gain:-3})]);
 let stolenAt=0;const alive=[];
 const events=[{t:0,on:['i',45,127,null]},{t:.1,on:['i',52,127,null]},{t:.3,on:['i',57,127,null],call:f=>{stolenAt=f}}];
 const n=Math.round(.5*RATE),L=new Float32Array(n),R=new Float32Array(n);
 for(let f=0,q=0;f<n;f++){
  while(q<events.length&&Math.round(events[q].t*RATE)===f){const e=events[q++];s.note(...e.on);if(e.call)e.call(f)}
  s.render(L,R,f,1);if(stolenAt)alive.push(s.retiring.some(v=>!v.dead))
 }
 assert.equal(s.steals,1);
 const fade=alive.indexOf(false);
 assert.ok(fade>=.002*RATE&&fade<.02*RATE,'steal fade lasts 2–20 ms: '+fade);
 let jump=0;for(let i=stolenAt-200;i<stolenAt+1200;i++)jump=Math.max(jump,Math.abs(L[i]-L[i-1]),Math.abs(R[i]-R[i-1]));
 assert.ok(jump<.05,'steal jump '+jump);
 const order=new S.Sampler(2);order.load('i',[pad()]);
 order.note('i',60,100);order.note('i',62,100);order.noteOff('i',62);order.note('i',64,100);
 assert.deepEqual(order.voices.map(v=>v.key).sort(),[60,64],'a released voice is stolen before an older held one');
 // A 12-note chord over 32 sounding voices steals 12 and every one of them fades: no hard cut on the bus.
 {
  const dc=new Float32Array(RATE).fill(.5),wide=new S.Sampler(32);
  wide.load('i',[{data:[dc],sampleRate:RATE,ampVeltrack:0,ampAttack:.01,loopMode:'loop_continuous',loopStart:0,loopEnd:RATE-1}]);
  const n=4096,L=new Float32Array(n),R=new Float32Array(n);
  for(let i=0;i<32;i++)wide.note('i',30+i,127);
  wide.render(L,R,0,1024);
  for(let i=0;i<12;i++)wide.note('i',80+i,127);
  assert.equal(wide.steals,12);assert.equal(wide.active(),44,'all 12 stolen voices are still fading');
  wide.render(L,R,1024,n-1024);
  let step=0;for(let i=1;i<n;i++)step=Math.max(step,Math.abs(L[i]-L[i-1]),Math.abs(R[i]-R[i-1]));
  assert.ok(step<=.05,'chord steal jump '+step);assert.equal(wide.active(),32);
  checks.chordStealJump=round(step,4)
 }
 // A pool of zero (or a bad count) still has one voice, and the next note steals it.
 for(const size of [0,-4,NaN,.5]){
  const one=new S.Sampler(size);one.load('i',[pad()]);
  assert.equal(one.voices.length,1,'pool of '+size);assert.equal(one.note('i',60,100),1);assert.equal(one.note('i',62,100),1);
  assert.equal(one.steals,1);assert.deepEqual(one.voices.map(v=>v.key),[62])
 }
 checks.stealJump=round(jump,4);checks.stealFadeMs=round(fade/RATE*1000,2)
}

// 11. No allocation while rendering or starting notes. Interpreted code boxes
// numbers, so each path is measured after it has warmed up as it would on the audio thread.
{
 const s=new S.Sampler(32);s.load('i',[pad(),{...pad(),lokey:72,hikey:127,channels:2,data:[sineC4.data[0],sineC4.data[0]]}]);
 for(let k=0;k<32;k++)s.note('i',48+k,100);
 const L=new Float32Array(128),R=new Float32Array(128);
 const heap=(warm,runs,fn)=>{for(let k=0;k<warm;k++)fn(k);gc();const before=process.memoryUsage().heapUsed;for(let k=0;k<runs;k++)fn(k);return process.memoryUsage().heapUsed-before};
 const growth=heap(4000,10000,()=>s.render(L,R,0,128));
 const notes=heap(40000,10000,k=>{s.noteOff('i',48+k%32);s.note('i',48+k%32,90)});
 assert.ok(s.count>=32,'all voices stayed busy');
 assert.ok(growth<64*1024,'render: heap grew '+growth+' bytes over 10,000 blocks');
 assert.ok(notes<64*1024,'note on and off: heap grew '+notes+' bytes over 10,000 pairs');
 const t=performance.now();for(let k=0;k<2000;k++)s.render(L,R,0,128);
 checks.allocationBytes=growth;checks.noteAllocationBytes=notes;checks.renders=10000;checks.blockMs32Voices=round((performance.now()-t)/2000,4)
}

// 11b. Round robins and the per-zone low-pass.
{
 const data=[sine(440,.05,RATE)],z=(name,o)=>({data,sampleRate:RATE,name,...o});
 const zones=()=>[z('A',{lokey:60,hikey:60,seqLength:2,seqPosition:1}),z('B',{lokey:60,hikey:60,seqLength:2,seqPosition:2}),
  z('C',{lokey:62,hikey:62,seqLength:3,seqPosition:1}),z('D',{lokey:62,hikey:62,seqLength:3,seqPosition:2}),z('E',{lokey:62,hikey:62,seqLength:3,seqPosition:3}),
  z('X',{lokey:64,hikey:64,lorand:0,hirand:.25}),z('Y',{lokey:64,hikey:64,lorand:.25,hirand:.5}),z('Z',{lokey:64,hikey:64,lorand:.5,hirand:1})];
 const s=new S.Sampler(8),inst=s.load('r',zones());
 // The name of the zone each note started; exactly one voice per note.
 const play=p=>{assert.equal(s.note('r',p,100,.01),1,'one zone of the set per note');let name='';for(const v of s.voices)if(!v.dead&&v.serial===s.serial)name=v.zone.name;return name};
 const run=(p,n)=>Array.from({length:n},()=>play(p)).join('');
 assert.equal(inst.find(60,100).map(x=>x.name).join(''),'A');assert.equal(inst.find(60,100).length,1,'looking ahead does not advance the set');
 assert.equal(run(60,6),'ABABAB','two-way sequence alternates');
 assert.equal(play(62),'C','each key group keeps its own position');assert.equal(play(60),'A');assert.equal(run(62,5),'DECDE');
 s.reset();assert.equal(run(60,3)+run(62,3),'ABACDE','a transport reset starts every set over');
 s.reset();const first=run(64,400);s.reset();const again=run(64,400);
 assert.equal(first,again,'the same seed repeats the random choices');
 const share=c=>first.split(c).length-1;
 assert.ok(Math.abs(share('X')-100)<40&&Math.abs(share('Y')-100)<40&&Math.abs(share('Z')-200)<50,`random shares ${share('X')}/${share('Y')}/${share('Z')} of 400`);
 inst.reseed(12345);const other=run(64,400);assert.notEqual(other,first,'another seed chooses differently');
 inst.reseed(12345);assert.equal(run(64,400),other);
 const take=()=>{const q=new S.Sampler(8);q.load('r',zones());return perform(q,Array.from({length:24},(_,k)=>({t:k*.02,on:['r',64,100,.01]})),.6)};
 const one=take(),two=take();
 assert.deepEqual(one.L,two.L,'two renders of a random round robin are identical');
 checks.roundRobin={sequence:'ABABAB',threeWay:'CDECDE',randomShares:[share('X'),share('Y'),share('Z')],seeded:true,renderRepeats:true};

 // Low-pass on a band-limited saw at 100 Hz: 480 samples per period, so 50 periods give exact bins.
 const tooth=[saw(100,.8,RATE)],base={data:tooth,sampleRate:RATE,root:60,ampVeltrack:0};
 const bin=(x,hz)=>{let re=0,im=0;for(let i=9600;i<33600;i++){const w=2*Math.PI*hz*i/RATE;re+=x[i]*Math.cos(w);im+=x[i]*Math.sin(w)}return Math.hypot(re,im)};
 const tone=(o,vel=127)=>render([{...base,...o}],[[0,60,vel,null]],.75).L;
 const dry=tone({}),wet=tone({cutoff:400}),loss=(x,hz)=>db(bin(x,hz)/bin(dry,hz));
 const at=[100,400,800,1600].map(hz=>round(loss(wet,hz),2));
 assert.ok(finite(wet));
 assert.ok(Math.abs(at[0])<.2,'passband is flat: '+at[0]+' dB at a quarter of the cutoff');
 assert.ok(Math.abs(at[1]+3.01)<.2,'−3 dB at the cutoff, measured '+at[1]);
 assert.ok(at[2]<=-10&&at[2]>-14,'two poles: at least 10 dB down at twice the cutoff, measured '+at[2]);
 assert.ok(at[3]<=-20&&at[3]>-27,'two poles: at least 20 dB down at four times the cutoff, measured '+at[3]);
 const peaky=round(loss(tone({cutoff:400,resonance:12}),400),2);
 assert.ok(Math.abs(peaky-8.99)<.3,'resonance=12 lifts the cutoff 12 dB over Butterworth, measured '+peaky);
 // fil_veltrack=1200 opens the filter an octave at full velocity and not at all near zero.
 const open=round(loss(tone({cutoff:400,filVeltrack:1200}),800),2),shut=round(loss(tone({cutoff:400,filVeltrack:1200},1),800),2);
 assert.ok(Math.abs(open+3.01)<.2,'full velocity moves the cutoff to 800 Hz, measured '+open);
 assert.ok(Math.abs(shut-at[2])<.3,'velocity 1 leaves it near 400 Hz, measured '+shut);
 const st=render([{...base,cutoff:400,channels:2,data:[tooth[0],tooth[0]]}],[[0,60,127,null]],.75);
 assert.ok(Math.abs(db(bin(st.R,800)/bin(st.L,800)))<1e-6,'both channels are filtered alike');
 // Silence in: the filter state must not sink into subnormals or leave the voice ringing.
 const quiet=new S.Sampler(2);quiet.load('q',[{data:[new Float32Array(4800)],sampleRate:RATE,cutoff:200,loopMode:'loop_continuous',loopStart:0,loopEnd:4799}]);
 const q=perform(quiet,[{t:0,on:['q',60,100,null]}],.5);
 assert.ok(peak(q.L)<1e-15&&Math.abs(quiet.voices.find(v=>!v.dead).l2)>1e-30,'a silent input leaves a bias far above subnormal');
 // No allocation with filtered stereo voices and round-robin note starts.
 const hot=new S.Sampler(32);hot.load('i',[{...pad(),cutoff:900,resonance:6,filVeltrack:600,seqLength:2,seqPosition:1},{...pad(),cutoff:1500,seqLength:2,seqPosition:2,channels:2,data:[sineC4.data[0],sineC4.data[0]]},
  {...pad(),lorand:0,hirand:.5,cutoff:700},{...pad(),lorand:.5,hirand:1}]);
 for(let k=0;k<16;k++)hot.note('i',48+k,100);
 assert.equal(hot.count,32);assert.ok(hot.voices.filter(v=>v.filter).length>=16);
 const L=new Float32Array(128),R=new Float32Array(128);
 const heap=(warm,runs,fn)=>{for(let k=0;k<warm;k++)fn(k);gc();const before=process.memoryUsage().heapUsed;for(let k=0;k<runs;k++)fn(k);return process.memoryUsage().heapUsed-before};
 const growth=heap(4000,10000,()=>hot.render(L,R,0,128));
 const notes=heap(40000,10000,k=>{hot.noteOff('i',48+k%16);hot.note('i',48+k%16,90)});
 assert.ok(finite(L,R)&&hot.count>=32);
 assert.ok(growth<64*1024,'filtered render: heap grew '+growth+' bytes over 10,000 blocks');
 assert.ok(notes<64*1024,'round-robin note on and off: heap grew '+notes+' bytes over 10,000 pairs');
 checks.filter={cutoffHz:400,dbAtQuarter:at[0],dbAtCutoff:at[1],dbAt2x:at[2],dbAt4x:at[3],resonance12Db:peaky,veltrackOpenDb:open,veltrackShutDb:shut,
  allocationBytes:growth,noteAllocationBytes:notes}
}

// 12. Sustain pedal and the port protocol.
{
 const s=new S.Sampler(8);
 s.message({load:{id:'p',zones:[pad({ampRelease:.2})]}});
 s.message({pedal:true});s.message({on:{id:'p',pitch:60,velocity:100}});
 const L=new Float32Array(RATE),R=new Float32Array(RATE);
 s.render(L,R,0,4800);s.message({off:{id:'p',pitch:60}});s.render(L,R,4800,19200);
 assert.ok(rms(L,19200,24000)>.9*rms(L,2400,4800),'the pedal holds a released key');
 s.message({pedal:false});s.render(L,R,24000,24000);
 assert.equal(s.count,0,'pedal up releases');
 s.message({on:{id:'p',pitch:60,velocity:100}});s.message({unload:'p'});s.render(L,R,0,2400);
 assert.equal(s.count,0,'unload fades voices out');assert.equal(s.note('p',60,100),0);
 // A per-note trim scales the voice; reset silences at once.
 s.load('q',[pad()]);
 const trim=g=>{s.reset();s.note('q',60,127,null,g);const a=new Float32Array(9600),b=new Float32Array(9600);s.render(a,b,0,9600);return rms(a,4800)};
 assert.ok(Math.abs(trim(.5)/trim(1)-.5)<1e-6,'note gain is linear');
 s.reset();assert.equal(s.count,0);assert.ok(s.voices.every(v=>v.dead))
}

// 13. Acceptance renders from the roadmap, with generated instruments.
{
 const bellZones=decoded('Velocity Bell').zones,cym=F.decodeWav(fx['Cymbal/Cymbal.wav']);
 const cymbalZone={data:cym.data,sampleRate:cym.sampleRate,root:60,pitchKeytrack:0,loopMode:'one_shot',lokey:49,hikey:49};
 const clicks=x=>curvature(x,.003*RATE);
 const store=(name,L,R,extra={})=>{
  assert.ok(finite(L,R),name+' is finite');
  const loud=lufs(L,R);renders[name]={lufs:round(loud,2),peak:round(Math.max(peak(L),peak(R)),4),...extra};
  if(write){
   const g=10**((-20-loud)/20);fs.mkdirSync(root+'renders/sampler',{recursive:true});
   fs.writeFileSync(root+`renders/sampler/${name}.wav`,wav({rate:RATE,bits:32,float:true,data:[L.map(x=>x*g),R.map(x=>x*g)]}))
  }
 };
 // Rising velocity sweep across three layers: every note louder than the one before.
 {
  const s=new S.Sampler(32);s.load('b',bellZones);
  const vels=Array.from({length:16},(_,i)=>Math.round(8+i*119/15));
  const {L,R}=perform(s,vels.map((v,i)=>({t:i*.3,on:['b',60,v,.2]})),16*.3+.8);
  const peaks=vels.map((_,i)=>peak(L,i*.3*RATE,(i*.3+.15)*RATE));
  assert.ok(peaks.every((p,i)=>!i||p>peaks[i-1]),'velocity sweep rises monotonically '+vels.map((v,i)=>v+':'+peaks[i].toFixed(4)).join(' '));
  assert.ok(clicks(L)<.05&&clicks(R)<.05,'velocity sweep has no clicks');
  acceptance.velocitySweepMonotonic=true;store('velocity-sweep',L,R,{steps:16,rangeDb:round(db(peaks.at(-1)/peaks[0]),1)})
 }
 // Repeated note at constant velocity: equal peaks.
 {
  const s=new S.Sampler(32);s.load('b',bellZones);
  // Each release (0.6 s to −60 dB) ends before the next attack, so the peaks compare like for like.
  const {L,R}=perform(s,Array.from({length:8},(_,i)=>({t:i*.9,on:['b',64,90,.25]})),8*.9+.6);
  const peaks=Array.from({length:8},(_,i)=>peak(L,i*.9*RATE,(i*.9+.1)*RATE)),spread=db(Math.max(...peaks)/Math.min(...peaks));
  assert.ok(spread<.1,'repeated notes match within 0.1 dB: '+spread);
  assert.ok(clicks(L)<.05&&clicks(R)<.05,'repeated note has no clicks');
  acceptance.repeatedNote={notes:8,spreadDb:round(spread,3)};store('repeated-note',L,R)
 }
 // Legato: each note starts before the previous one ends.
 {
  const s=new S.Sampler(32);s.load('p',[pad({ampRelease:.25,ampAttack:.02})]);
  const line=[60,62,64,65,67,69,71,72];
  const {L,R}=perform(s,line.map((p,i)=>({t:i*.4,on:['p',p,96,.46]})),line.length*.4+.8);
  const c=Math.max(clicks(L),clicks(R)),steals=s.steals;
  assert.ok(c<.01,'legato joins without clicks: '+c);assert.equal(steals,0);
  acceptance.legato={notes:line.length,overlapMs:60,maxCurvature:round(c,5)};store('legato',L,R)
 }
 // Long sustain under the pedal, then a sudden release.
 {
  const s=new S.Sampler(32);s.load('p',[pad({ampRelease:.35,ampAttack:.01})]);
  const ev=[{t:0,pedal:true},...[48,55,60,64].map((p,i)=>({t:i*.05,on:['p',p,90,.2]})),{t:3,pedal:false}];
  const {L,R}=perform(s,ev,4);
  const held=rms(L,2.5*RATE,2.9*RATE)/rms(L,.4*RATE,.8*RATE),tail=Math.max(1e-6,rms(L,3.5*RATE,3.6*RATE)/rms(L,2.8*RATE,2.95*RATE));
  assert.ok(held>.9,'the pedal sustains past the key releases');
  assert.ok(db(tail)<-60,'the sudden release decays below −60 dB: '+db(tail));
  assert.ok(Math.max(clicks(L),clicks(R))<.01,'pedal release has no clicks: '+Math.max(clicks(L),clicks(R)));
  acceptance.pedalRelease={heldRatio:round(held,3),tailDb:round(db(tail),1)};store('pedal-release',L,R)
 }
 // Exposed cymbal-like decay: the full tail plays and falls smoothly.
 {
  const s=new S.Sampler(4);s.load('c',[cymbalZone]);
  const {L,R}=perform(s,[{t:.05,on:['c',49,120,.1]}],3.4);
  const w=.1*RATE,bands=[];for(let i=.05*RATE;i+w<=3.05*RATE;i+=w)bands.push(rms(L,i,i+w));
  const rises=bands.slice(1).map((b,i)=>db(b/bands[i])),last=db(rms(L,3.0*RATE,3.04*RATE)/Math.max(...bands));
  assert.ok(rises.every(d=>d<.5),'cymbal decay never rises');
  assert.ok(last<-60,'cymbal tail reaches −60 dB: '+last);
  assert.ok(rms(L,2.9*RATE,2.95*RATE)>0,'one-shot plays to the end of the file despite the early note-off');
  acceptance.cymbalDecay={seconds:3,endDb:round(last,1)};store('cymbal-decay',L,R)
 }
 // Full mix at matched loudness.
 {
  const s=new S.Sampler(32);s.load('b',bellZones);s.load('p',[pad({gain:-10,ampAttack:.05,ampRelease:.4})]);s.load('c',[{...cymbalZone,gain:-6}]);
  const ev=[];
  [[48,55,64],[45,52,60],[41,48,57],[43,50,59]].forEach((chord,i)=>chord.forEach(p=>ev.push({t:i*1.5,on:['p',p,80,1.45]})));
  [72,74,76,79,76,74,72,71].forEach((p,i)=>ev.push({t:.25+i*.75,on:['b',p-12,70+i*6,.5]}));
  ev.push({t:0,on:['c',49,110,.1]},{t:3,on:['c',49,90,.1]});
  const {L,R}=perform(s,ev,7);
  const loud=lufs(L,R),g=10**((-20-loud)/20),nl=L.map(x=>x*g),nr=R.map(x=>x*g),matched=lufs(nl,nr);
  assert.ok(Math.abs(matched+20)<.3,'mix matches −20 LUFS');assert.ok(peak(nl)<1&&peak(nr)<1,'matched mix does not clip');
  acceptance.fullMix={lufs:round(matched,2),peak:round(Math.max(peak(nl),peak(nr)),3),steals:s.steals};store('full-mix',L,R)
 }
 acceptance.renders=renders;acceptance.written=write?'renders/sampler/':null
}

// 14. Library view in a simulated DOM: import, rights, audition, filter, demo, protocol, uninstall.
{
 const html=read('src/page/samples/library.html');
 const all=[];
 class El{
  constructor(tag,id){this.tagName=tag.toUpperCase();this.id=id||'';this.children=[];this.attrs={};this.dataset={};this.hidden=false;this.disabled=false;this.value='';this.className='';this.text='';this.open=false;this.listeners={};all.push(this)}
  get textContent(){return this.text+this.children.map(c=>c.textContent).join('')}
  set textContent(t){this.text=String(t);this.children=[]}
  append(...n){this.children.push(...n)}
  replaceChildren(...n){this.children=n;this.text=''}
  setAttribute(k,v){this.attrs[k]=String(v)}
  getAttribute(k){return this.attrs[k]??null}
  addEventListener(k,f){this.listeners[k]=f}
  focus(){doc.activeElement=this}
  click(){this.onclick?.()}
  showModal(){this.open=true}
  close(){this.open=false}
 }
 const ids=Object.fromEntries([...html.matchAll(/<(\w+)[^>]*\bid="([^"]+)"/g)].map(m=>[m[2],new El(m[1],m[2])]));
 for(const [id,el] of Object.entries(ids)){const v=new RegExp(`id="${id}"[^>]*value="([^"]*)"`).exec(html);if(v)el.value=v[1]}
 const doc={activeElement:null,getElementById:id=>ids[id]||null,createElement:t=>new El(t),createElementNS:(_,t)=>new El(t)};
 const ctx=vm.createContext({document:doc,TextEncoder,TextDecoder,crypto,console,Float32Array,Uint8Array,ArrayBuffer,DataView,Map,Set,Promise,setTimeout,performance});
 ctx.window=ctx;ctx.globalThis=ctx;ctx.fetch=async()=>({ok:false});
 vm.runInContext('var sampleRate=48000;\n'+read('src/engine/samples/sampler.js')+'\n'+read('src/page/samples/flac.js')+'\n'+read('src/page/samples/sfz.js')+'\n'+read('src/page/samples/sf2.js')+"\nconst partNames=Array(7).fill('Part'),parts=partNames,partLabels=[],send=()=>{},nameParts=()=>{};let node=null;"+read('src/page/samples/sampled.js')+'\n'+read('src/page/samples/library.js'),ctx);
 const api=ctx.midimancy.sampler,text=id=>ids[id].textContent,plain=x=>JSON.parse(JSON.stringify(x));
 assert.equal(typeof ctx.openLibrary,'function');
 await api.open();
 assert.equal(ids.library.open,true);assert.equal(api.list().length,0);assert.match(text('libEmpty'),/No instruments yet/);
 assert.equal(api.read().storage,'memory');
 // Real File objects, as a file input gives them. Blob has its own bytes() method in newer runtimes.
 const r=await api.import(selection('Velocity Bell').map(f=>new File([f.bytes],f.name)));
 assert.equal(r.instruments.length,1);
 const bellItem=api.list()[0];
 assert.equal(bellItem.zones,3);assert.equal(bellItem.ready,false);
 assert.equal(bellItem.downloadBytes,selection('Velocity Bell').filter(f=>!/LICENSE/.test(f.name)).reduce((n,f)=>n+f.size,0));
 assert.ok(bellItem.installedBytes>bellItem.downloadBytes&&bellItem.installedBytes<bellItem.downloadBytes+8000,'installed = files + manifest');
 assert.equal(bellItem.ramBytes,3*2*2*RATE*4,'RAM counts the decoded Float32 buffers');
 assert.equal(bellItem.decodedBytes,bellItem.ramBytes);
 assert.ok(bellItem.files.every(f=>/^[0-9a-f]{64}$/.test(f.sha256)),'files carry SHA-256 checksums');
 assert.match(text('libReportBody'),/trigger=release × 1/);assert.match(text('libReportBody'),/trigger=release × 1/);assert.match(text('libReportBody'),/LICENSE\.txt/);
 assert.equal(ids.libReport.open,true);
 assert.match(text('libRightsNote'),/Add a source and license before use/);
 assert.equal(ids.libKeys.children.length,13);assert.ok(ids.libKeys.children.every(b=>b.disabled));assert.equal(ids.libKeys.children[0].textContent,'C4');
 await assert.rejects(api.audition(bellItem.id,60,30),/source and license/);
 ids.libSource.value='Generated by tests/fixtures/samples/make.mjs';ids.libSource.oninput();ids.libSource.onchange();
 await api.setRights(bellItem.id,{license:'Test tone, no third-party audio'});
 assert.equal(api.list()[0].ready,true);assert.ok(ids.libKeys.children.every(b=>!b.disabled));
 const heard=await api.audition(bellItem.id,60,30);
 assert.deepEqual(plain(heard.zones.map(z=>[z.name,z.lovel,z.hivel,z.loop])),[['bell p.wav',1,50,false]]);
 assert.ok(heard.peak>0&&heard.frames>.9*RATE&&heard.played===false);
 assert.match(text('libZone'),/C4 at velocity 30: bell p\.wav · root C4 · keys C3–B5 · velocity 1–50 · loop no/);
 assert.ok(ids.libMap.children.some(c=>c.attrs.class==='lib-zone hit'),'the zone map highlights the matched zone');
 const demo=await api.demo();
 assert.ok(demo.demo&&demo.ready&&demo.zones===6,'demo instrument is generated, labelled and ready');
 assert.deepEqual(plain(Object.keys(demo.unsupported).sort()),[],'the demo low-pass is inside the subset now');
 assert.match(text('libFormat'),/GENERATED TEST TONE/);
 const tone=await api.audition(demo.id,62,110);
 assert.ok(tone.zones.length===1&&tone.zones[0].loop&&/hard/.test(tone.zones[0].name));
 assert.equal(api.list().find(m=>m.id===bellItem.id).ramBytes,null,'only the selected instrument stays decoded');
 assert.equal((await api.demo()).id,demo.id,'demo() reuses the generated instrument');
 ids.libFilter.value='bell';ids.libFilter.oninput();
 assert.equal(ids.libList.children.length,1);
 ids.libFilter.value='nothing here';ids.libFilter.oninput();
 assert.equal(ids.libList.children.length,0);assert.match(text('libEmpty'),/No instruments match/);
 ids.libFilter.value='';ids.libFilter.oninput();
 const {message,transfer}=await api.message(demo.id);
 assert.equal(message.sampler.load.zones.length,6);assert.equal(transfer.length,6,'one transferable buffer per recording');
 const engine=new S.Sampler(4);engine.message(structuredClone(message.sampler,{transfer}));
 assert.equal(engine.note(demo.id,60,100),1);
 await api.select(bellItem.id);ids.libUninstall.onclick();
 assert.equal(ids.libConfirm.hidden,false);assert.match(text('libConfirmText'),/Remove Velocity Bell and its 4 files/);
 ids.libKeep.onclick();assert.equal(ids.libConfirm.hidden,true);assert.equal(api.list().length,2);
 await api.uninstall(bellItem.id);
 assert.deepEqual(plain(api.list().map(m=>m.name)),['Test tone (generated)']);assert.match(text('libStatus'),/uninstalled/);
 const sf2=await api.import([{name:'Grand.sf2',bytes:Uint8Array.from([82,73,70,70,0,0,0,0,115,102,98,107])}]);
 assert.match(sf2.errors[0],/Grand\.sf2: The SF2 file has no smpl chunk/);assert.match(text('libReportBody'),/Not imported/);
 checks.library={importInstalledBytes:bellItem.installedBytes,downloadBytes:bellItem.downloadBytes,ramBytes:bellItem.ramBytes,
  rightsRequired:true,filter:true,uninstall:true,demoZones:demo.zones,protocol:true,sf2:'damaged file refused with message'}
}

const summary={checks,acceptance,passed:true};
console.log('sampler: pitch',checks.pitchCents,'cents · seam',checks.loopSeamJump,'· tail',checks.releaseTailDb,'dB · steal',checks.stealJump,'· heap',checks.allocationBytes,'B · block',checks.blockMs32Voices,'ms at 32 voices');
console.log('acceptance:',Object.entries(renders).map(([k,v])=>`${k} ${v.lufs} LUFS`).join(' · '));
if(json)console.log(JSON.stringify(summary));
