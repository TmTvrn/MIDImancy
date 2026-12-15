// Fuzz the readers of untrusted files: parseMidi, parseSfz, wavInfo/decodeWav
// and validateSession/restoreSession. Every input must parse or throw a plain
// Error with a message, quickly, without touching Object.prototype or
// allocating far more than the input holds.
//   node tests/fuzz.mjs [--seed N] [--iterations M] [--only midi|sfz|wav|session]
// With no options a fixed seed set runs. Failures print a hex reproducer.
import fs from 'node:fs';
import vm from 'node:vm';
import {fixtures,edgeFixtures} from './fixtures/midi/make.mjs';
const arg=(name,fallback)=>{const i=process.argv.indexOf('--'+name);return i<0?fallback:process.argv[i+1]};
const seeds=arg('seed')!==undefined?[+arg('seed')]:[1,2,3,4];
const iterations=+arg('iterations',250),only=arg('only');
const LIMIT=200,HANG=2000;
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const html=read('MIDImancy.html');
const [,,ui]=html.split(/<script[^>]*>/).map(part=>part.split('</script>')[0]);
const el=()=>({
 value:'',selectedIndex:0,clientWidth:700,clientHeight:320,style:{setProperty(){}},
 classList:{toggle(){}},children:[],append(child){this.children.push(child)},
 addEventListener(){},setAttribute(name,value){this[name]=value},querySelector:el,
 querySelectorAll:()=>[],getContext:()=>new Proxy({},{get:()=>()=>{}}),
 showModal(){this.open=true},close(){this.open=false}
});
const ids=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],el()]));
const ctx=vm.createContext({structuredClone,TextDecoder,devicePixelRatio:1,
 document:{getElementById:id=>ids[id],createElement:el,querySelectorAll:()=>[]}});
ctx.window=ctx;
vm.runInContext(ui,ctx);
// The sample readers run from source in their own realm, as tests/sampler.mjs loads them.
const sfzCtx=vm.createContext({TextDecoder});
vm.runInContext(read('src/sfz.js'),sfzCtx);
// Mulberry32. The same seed always gives the same inputs.
function prng(seed){let a=seed>>>0;return()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
let rnd=prng(1);
const int=n=>Math.floor(rnd()*n),pick=a=>a[int(a.length)];
const hex=b=>Buffer.from(b).toString('hex');
const protoKeys=c=>vm.runInContext('Object.getOwnPropertyNames(Object.prototype).length+Object.getOwnPropertyNames(Array.prototype).length',c);
const hostProto=()=>Object.getOwnPropertyNames(Object.prototype).length+Object.getOwnPropertyNames(Array.prototype).length;
const base={page:protoKeys(ctx),sfz:protoKeys(sfzCtx),host:hostProto()};
const failures=new Map();let runs=0;
function fail(target,why,repro,seed){
 const key=target+': '+why.replace(/\d+/g,'N').slice(0,140);
 const old=failures.get(key);
 if(!old||repro.length<old.repro.length)failures.set(key,{why,repro,seed,count:(old?.count||0)+1});else old.count++
}
// Run one input. call runs inside the realm with a hard timeout so a hang is reported, not suffered.
function attempt(target,c,expr,input,repro,seed,check){
 runs++;c.__in=input;
 const script=new vm.Script(expr);
 const once=()=>{const t=performance.now();let out,err;try{out=script.runInContext(c,{timeout:HANG})}catch(e){err=e}return {out,err,ms:performance.now()-t}};
 let r=once();
 // The machine may be busy. A slow run only counts when it stays slow.
 if(r.ms>LIMIT&&r.err?.code!=='ERR_SCRIPT_EXECUTION_TIMEOUT'){const again=[once(),once()];r.ms=Math.min(r.ms,...again.map(x=>x.ms))}
 if(r.err?.code==='ERR_SCRIPT_EXECUTION_TIMEOUT')fail(target,'hang (over '+HANG+' ms)',repro,seed);
 else if(r.ms>LIMIT)fail(target,'slow ('+Math.round(r.ms)+' ms)',repro,seed);
 if(r.err&&r.err.code!=='ERR_SCRIPT_EXECUTION_TIMEOUT'){
  const e=r.err,line=String(e?.stack||'').split('\n').find(l=>/evalmachine/.test(l))?.trim()||'';
  if(e?.name!=='Error'||typeof e.message!=='string'||!e.message.trim())fail(target,'unclear error '+(e?.name||typeof e)+': '+String(e?.message).slice(0,90)+' '+line,repro,seed)
 }else if(!r.err&&check){const bad=check(r.out);if(bad)fail(target,bad,repro,seed)}
 if(protoKeys(c)!==(c===ctx?base.page:base.sfz)||hostProto()!==base.host||({}).polluted!==undefined)fail(target,'prototype pollution',repro,seed);
 return r
}
// Byte mutations: flips, truncation, splices from other seeds, inflated length fields.
function mutate(bytes,corpus){
 let b=Uint8Array.from(bytes);
 for(let n=1+int(4);n--;){
  const kind=int(9),at=int(b.length+1);
  if(kind===0&&b.length)b[int(b.length)]=int(256);
  else if(kind===1&&b.length)b[int(b.length)]^=1<<int(8);
  else if(kind===2)b=b.slice(0,at);
  else if(kind===3){const o=pick(corpus),s=int(o.length),e=s+int(Math.min(64,o.length-s)+1);b=Uint8Array.from([...b.subarray(0,at),...o.subarray(s,e),...b.subarray(at)])}
  else if(kind===4&&b.length>4){const p=int(b.length-3);b.set(pick([[0xff,0xff,0xff,0xff],[0x7f,0xff,0xff,0xff],[0xff,0xff,0xff,0x7f],[0,0,0,0],[0x80,0,0,0],[0,0,0,0x80]]),p)}
  else if(kind===5&&b.length){const p=int(b.length),e=p+int(Math.min(32,b.length-p)+1);b=Uint8Array.from([...b.subarray(0,p),...b.subarray(e)])}
  else if(kind===6&&b.length){const p=int(b.length);b[p]=pick([0,1,0x7f,0x80,0xff,0xf0,0xf7,0x90,0x2f])}
  else if(kind===7&&b.length){const p=int(b.length),e=p+int(Math.min(48,b.length-p)+1);b=Uint8Array.from([...b.subarray(0,e),...b.subarray(p,e),...b.subarray(e)])}
  else if(kind===8&&b.length>1){const p=int(b.length-1);b[p]=0xff;b[p+1]=pick([1,3,0x2f,0x51,0x58,0x7f])}
 }
 return b
}
// ---- MIDI
const u32=n=>[n>>>24,n>>>16&255,n>>>8&255,n&255];
const smf=(events,{format=0,count=1,division=480}={})=>Uint8Array.from([0x4d,0x54,0x68,0x64,0,0,0,6,0,format,0,count,division>>8,division&255,0x4d,0x54,0x72,0x6b,...u32(events.length),...events]);
const ascii=s=>[...s].map(c=>c.charCodeAt(0));
const midiSeeds=[...Object.values({...fixtures(),...edgeFixtures()}),
 smf([0,0x90,60,100,96,0x80,60,0,0,0xff,0x2f,0]),
 // Text events shaped like the review flags the exporter writes.
 smf([0,0xff,1,ascii('source @1.5').length,...ascii('source @1.5'),0,0x90,60,100,96,0x80,60,0,0,0xff,0x2f,0]),
 smf([0,0xff,1,ascii('flag: late @12').length,...ascii('flag: late @12'),0,0x90,60,100,96,0x80,60,0,0,0xff,0x2f,0]),
 smf([0,0xff,1,65,...ascii('source @1.'+'5'.repeat(54)+'x'),0,0x90,60,100,96,0x80,60,0,0,0xff,0x2f,0]),
 // Longer than the 64 bytes the importer checks before it reads the whole text.
 smf([0,0xff,1,67,...ascii('source @1.'+'5'.repeat(53)+'\n\nxy'),0,0x90,60,100,96,0x80,60,0,0,0xff,0x2f,0]),
 smf([0,0xff,1,70,...ascii('source @1.'+'5'.repeat(54)+'zzzzzz'),0,0x90,60,100,96,0x80,60,0,0,0xff,0x2f,0]),
 smf([0,0xff,1,0x8c,0x80,0,...ascii('source @1.'+'5'.repeat(54)),...Array(196608-64).fill(48),0,0x90,60,100,96,0x80,60,0,0,0xff,0x2f,0]),
 smf([0,0xff,3,5,...ascii('Title'),0,0xf0,3,1,2,0xf7,0,0xff,0x51,3,7,0xa1,0x20,0,0xff,0x58,4,4,2,24,8,0,0xb0,1,64,0,0xe0,0,64,0,0xc0,5,0,0x90,60,100,96,60,0,0,0xff,0x2f,0])];
function fuzzMidi(seed,n){
 for(let i=0;i<n;i++){
  const b=i<midiSeeds.length?midiSeeds[i]:mutate(pick(midiSeeds),midiSeeds);
  attempt('parseMidi',ctx,'parseMidi(__in)',b,hex(b),seed,song=>{
   const notes=song.lanes.reduce((a,l)=>a+l.events.length,0);
   if(notes>100000||notes*3>b.length)return 'more notes than the bytes can hold ('+notes+')';
   if(song.lanes.some(l=>l.events.some(e=>e[4]&&!Number.isFinite(e[4].sourceSeconds))))return 'review flag with a time that is not a number';
   if(!Number.isInteger(song.us)||song.lanes.some(l=>l.events.some(e=>!(e[1]>=e[0])||e[2]>127)))return 'accepted file with invalid values'
  })
 }
}
// ---- WAV
const le32=n=>[n&255,n>>>8&255,n>>>16&255,n>>>24];
const le16=n=>[n&255,n>>8&255];
const riff=chunks=>{const body=chunks.flatMap(([id,d])=>[...ascii(id),...le32(d.length),...d,...(d.length&1?[0]:[])]);return Uint8Array.from([...ascii('RIFF'),...le32(body.length+4),...ascii('WAVE'),...body])};
const fmt=(code,ch,rate,bits,extra=[])=>['fmt ',[...le16(code),...le16(ch),...le32(rate),...le32(rate*ch*bits/8),...le16(ch*bits/8),...le16(bits),...extra]];
const noise=n=>Array.from({length:n},(_,i)=>i*37&255);
const wavSeeds=[
 riff([fmt(1,1,44100,16),['data',noise(64)]]),riff([fmt(1,2,48000,24),['data',noise(96)]]),riff([fmt(1,1,8000,8),['data',noise(33)]]),
 riff([fmt(1,2,44100,32),['data',noise(64)]]),riff([fmt(3,2,44100,32),['data',noise(64)]]),riff([fmt(3,1,44100,64),['data',noise(64)]]),
 riff([fmt(0xfffe,6,48000,16,[...le16(22),...le16(16),...le32(63),...le16(1),...noise(14)]),['data',noise(120)]]),
 riff([fmt(1,1,22050,16),['smpl',[...le32(0),...le32(0),...le32(45351),...le32(67),...le32(1<<30),...le32(0),...le32(0),...le32(1),...le32(0),...le32(0),...le32(0),...le32(4),...le32(20),...le32(0),...le32(0)]],
  ['inst',[67,253,254,60,72,1,127]],['LIST',noise(9)],['data',noise(64)]])];
function fuzzWav(seed,n){
 for(let i=0;i<n;i++){
  const b=i<wavSeeds.length?wavSeeds[i]:mutate(pick(wavSeeds),wavSeeds);
  for(const fn of ['wavInfo','decodeWav'])attempt(fn,sfzCtx,fn+'(__in)',b,hex(b),seed,w=>{
   if(!(w.frames>=0)||!Number.isInteger(w.frames)||!(w.channels>0))return 'accepted file with invalid frames or channels';
   if(w.frames*w.align>b.length)return 'frames beyond the file ('+w.frames+' x '+w.align+')';
   if(w.loops.length>b.length/24)return 'more loops than the bytes can hold';
   if(w.data&&w.data.reduce((a,d)=>a+d.length,0)>b.length)return 'decoded more samples than bytes'
  })
 }
}
// ---- SFZ
const sfzSeeds=[
 '<control> default_path=Samples/\n<global> ampeg_release=0.4 volume=-3\n<group> lokey=c3 hikey=b4 loop_mode=loop_continuous\n<region> sample=a.wav key=60 lovel=1 hivel=90\n<region> sample=b.wav pitch_keycenter=c#4 tune=12 pan=-20 offset=10 end=2000\n',
 '#define $KEY 62\n#include "x.sfz"\n/* block\ncomment */<master>seq_length=2<region>sample=..\\up\\c.wav key=$KEY trigger=release // tail\n<curve> v000=0 v127=1\n<effect> bus=main\n',
 'sample=loose.wav\nstray text\n<region> sample=*sine lorand=0.5 hirand=1 seq_position=2 loopstart=4 loopend=9 end=-1\n'];
const sfzWords=['<region>','<group>','<global>','<master>','<control>','<curve>','<>','<','>','=','$','#define ','#include ','/*','*/','//','\n','\r','\\','sample=','key=','__proto__=1 ',
 'constructor=1 ','toString=x ','hasOwnProperty=1 ','valueOf=2 ','<__proto__>','<constructor>','#define $__proto__ x\n','$__proto__','#define $constructor <region>\n','$constructor',
 'key=1e999 ','tune=NaN ','offset=4294967296 ','end=-1 ','loop_mode=','default_path=','seq_position=0 ','lokey=c-1 ','hikey=g9 ','key=h4 ','volume=-1e-999 ','ampeg_attack=.5e1 ',' '.repeat(2000),'a='.repeat(500),'<'.repeat(500),'$a'.repeat(500),'/*'.repeat(300)];
function fuzzSfz(seed,n){
 for(let i=0;i<n;i++){
  let s=i<sfzSeeds.length?sfzSeeds[i]:pick(sfzSeeds);
  if(i>=sfzSeeds.length)for(let k=1+int(5);k--;){
   const at=int(s.length+1),kind=int(4);
   if(kind===0)s=s.slice(0,at)+pick(sfzWords)+s.slice(at);
   else if(kind===1)s=s.slice(0,at)+String.fromCharCode(int(pick([128,0x3000,0x10000])))+s.slice(at);
   else if(kind===2)s=s.slice(0,at)+s.slice(at+int(20));
   else{const p=int(s.length);s=s.slice(0,at)+s.slice(p,p+int(60))+s.slice(at)}
  }
  attempt('parseSfz',sfzCtx,'parseSfz(__in)',s,hex(Buffer.from(s,'utf8')),seed,r=>{
   if(r.regions.length>s.length)return 'more regions than characters';
   for(const z of r.regions)for(const [k,v] of Object.entries(z)){
    if(typeof v==='number'&&!Number.isFinite(v))return 'region field '+k+' is not finite';
    if(typeof v==='function'||v&&typeof v==='object')return 'region field '+k+' is not a plain value'
   }
   if(Object.keys(r.unsupported).some(k=>/native code|\[object/.test(k)))return 'unsupported opcode reported under a mangled name: '+Object.keys(r.unsupported).find(k=>/native code|\[object/.test(k));
   if(!['unsupported','warnings','regions','defaultPath'].every(k=>k in r))return 'missing result field'
  })
 }
}
// ---- Sessions
const file=(name,bytes)=>({target:{files:[{name,size:bytes.byteLength,arrayBuffer:async()=>bytes.slice().buffer}]}});
const plain=x=>JSON.parse(JSON.stringify(x));
const sessions=[];
async function sessionSeeds(){
 const studio=ctx.midimancy;
 sessions.push(plain(studio.session()));
 ids.files.onclick();
 await ids.songFile.onchange(file('expressive.mid',fixtures()['expressive.mid']));
 if(!ids.loadClip.disabled){ids.loadClip.onclick();sessions.push(plain(studio.session()))}
 studio.restoreSession(plain(sessions[0]))
}
const deep=n=>{let v=0;for(let i=0;i<n;i++)v=[v];return v};
const evil=()=>pick([NaN,Infinity,-Infinity,-0,-1,0,1,2**31,2**53,1e308,.5,'','x','__proto__','x'.repeat(1e5),null,undefined,true,false,[],{},[[]],[null],
 JSON.parse('{"__proto__":{"polluted":1}}'),JSON.parse('{"constructor":{"prototype":{"polluted":1}}}'),JSON.parse('{"length":4294967295}'),
 deep(3000),Array(50000).fill(0),Array(5000).fill([0,1,60,64,0]),new Array(1e6),{toString:null,valueOf:null},'9007199254740993']);
// Walk to a random place in the JSON tree and change it.
function mutateJson(s){
 for(let n=1+int(3);n--;){
  let node=s;
  for(let d=int(6);d--;){
   const keys=Object.keys(node),k=pick(keys);
   if(k===undefined||node[k]===null||typeof node[k]!=='object')break;
   node=node[k]
  }
  const keys=Object.keys(node),kind=int(7);
  if(Array.isArray(node)){
   if(kind===0)node.length=int(node.length+1);
   else if(kind===1)node.push(evil());
   else if(kind===2&&node.length)node.splice(int(node.length),0,structuredClone(pick(node)));
   else if(kind===3&&node.length<4096)for(let k=int(20000);k--;)node.push(node.length?node[0]:0);
   else if(kind===4&&node.length&&typeof node[0]==='number')node[int(node.length)]+=pick([1,-1,128,-128,1e6,.5]);
   else if(node.length)node[int(node.length)]=evil();else node.push(evil())
  }else if(kind===0&&keys.length)delete node[pick(keys)];
  else if(kind===1)Object.defineProperty(node,pick(['__proto__','constructor','toString','hasOwnProperty','length','0','-1','1e3']),{value:evil(),enumerable:true,writable:true,configurable:true});
  else if(kind===2&&keys.length){const k=pick(keys);if(typeof node[k]==='number')node[k]+=pick([1,-1,128,-128,1e6,.5]);else node[k]=evil()}
  else if(keys.length)node[pick(keys)]=evil()
 }
 return s
}
const show=v=>{try{return JSON.stringify(v,(k,x)=>typeof x==='number'&&!Number.isFinite(x)?String(x):x===undefined?'undefined':x)}catch{return '[unserialisable]'}};
function fuzzSession(seed,n){
 const good=show(ctx.midimancy.session());
 for(let i=0;i<n;i++){
  const s=mutateJson(plain(pick(sessions))),text=show(s);
  const repro=text.length>1500?text.slice(0,1500)+'…':text;
  const v=attempt('validateSession',ctx,'validateSession(__in)',structuredCloneSafe(s),repro,seed);
  const r=attempt('restoreSession',ctx,'midimancy.restoreSession(__in)',s,repro,seed);
  if(!v.err!==!r.err&&!/Wait for playback/.test(r.err?.message||''))fail('restoreSession','validate and restore disagree',repro,seed);
  if(!r.err){
   // An accepted session must save again and reopen as itself.
   try{const again=plain(ctx.midimancy.session());ctx.midimancy.restoreSession(again);if(show(ctx.midimancy.session())!==show(again))fail('restoreSession','accepted session does not round trip',repro,seed)}
   catch(e){fail('restoreSession','accepted session cannot be saved and reopened: '+e.message,repro,seed)}
  }
  // A rejected or accepted file must leave the factory session reachable.
  try{ctx.midimancy.restoreSession(plain(sessions[0]))}catch(e){fail('restoreSession','factory session no longer opens: '+e.message,repro,seed)}
  if(r.err&&show(ctx.midimancy.session())!==good)fail('restoreSession','state drifted after a rejected session',repro,seed)
 }
}
function structuredCloneSafe(v){try{return structuredClone(v)}catch{return v}}
// ---- Run
const targets={midi:fuzzMidi,wav:fuzzWav,sfz:fuzzSfz,session:fuzzSession};
await sessionSeeds();
const started=performance.now(),heap=process.memoryUsage().rss;
let peak=heap;
for(const seed of seeds)for(const [name,fn] of Object.entries(targets)){
 if(only&&only!==name)continue;
 rnd=prng(seed*1000003+name.length*7919+name.charCodeAt(0));
 fn(seed,name==='session'?Math.ceil(iterations/2):iterations);
 peak=Math.max(peak,process.memoryUsage().rss)
}
const seconds=((performance.now()-started)/1000).toFixed(1),grew=Math.round((peak-heap)/1048576);
// No input is over a few hundred kilobytes, so a large rise means a length field was trusted.
if(grew>1024)fail('process','memory grew by '+grew+' MB','',seeds[0]);
for(const [key,f] of failures)console.log('FAIL '+key+'\n  seed '+f.seed+', seen '+f.count+' time'+(f.count>1?'s':'')+'\n  '+f.why+'\n  repro: '+(f.repro.length>3000?f.repro.slice(0,3000)+'… ('+f.repro.length/2+' bytes)':f.repro));
console.log(`${failures.size?'FAILED':'Fuzz passed'}: ${runs} inputs, seeds ${seeds.join(',')}, ${seconds} s, memory +${grew} MB${failures.size?', '+failures.size+' distinct failure'+(failures.size>1?'s':''):''}.`);
process.exit(failures.size?1:0);
