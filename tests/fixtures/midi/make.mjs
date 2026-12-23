// Original MIDI fixtures for interchange tests. Every note here was written for
// these tests. Run directly to write the .mid files beside this script.
import {writeSmf} from '../../gauntlet/smf.mjs';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
const Q=480,BAR=4*Q;
const meta=(tick,type,bytes)=>({tick,order:-2,data:[0xff,type,bytes.length,...bytes]});
const name=text=>meta(0,3,[...new TextEncoder().encode(text)]);
const tempo=(tick,bpm)=>{const us=Math.round(60e6/bpm);return meta(tick,0x51,[us>>16&255,us>>8&255,us&255])};
const meter=(tick,n,d)=>meta(tick,0x58,[n,Math.log2(d),24,8]);
const note=(ch,tick,len,pitch,vel)=>[{tick,order:1,data:[0x90|ch,pitch,vel]},{tick:tick+len,order:0,data:[0x80|ch,pitch,0]}];
const cc=(ch,tick,n,v)=>({tick,order:-1,data:[0xb0|ch,n,v]});
const program=(ch,p)=>({tick:0,order:-1,data:[0xc0|ch,p]});
const bend=(ch,tick,v)=>{const x=v+8192;return {tick,order:-1,data:[0xe0|ch,x&127,x>>7&127]}};
// E minor, eight bars. A rising call, a falling answer and a held close.
const melody=[[0,64,2],[2,67,1],[3,71,1],[4,72,3],[7,71,1],[8,69,2],[10,67,2],[12,66,4],
 [16,64,2],[18,67,1],[19,71,1],[20,74,3],[23,72,1],[24,71,2],[26,69,1],[27,67,1],[28,64,4]];
const chords=[[52,55,59],[48,52,55],[55,59,62],[50,54,57],[52,55,59],[48,52,55],[45,48,52],[47,51,54]];
function parts(ch=[0,1,2]){
 const lead=[name('Flute lead'),program(ch[0],73)],keys=[name('Felt piano'),program(ch[1],0)],bass=[name('Upright bass'),program(ch[2],32)],kit=[name('Kit')];
 for(const [beat,pitch,beats] of melody){
  const t=beat*Q,len=beats*Q-30;
  lead.push(...note(ch[0],t,len,pitch,70+(beat%4===0?24:beat%2?0:12)));
  if(beats>=3){lead.push(bend(ch[0],t,-1200),bend(ch[0],t+120,0))}
 }
 for(let i=0;i<=32;i++)lead.push(cc(ch[0],i*Q*2/2,1,Math.round(40+40*Math.sin(i/32*Math.PI))));
 chords.forEach((c,bar)=>{
  const t=bar*BAR;
  keys.push(cc(ch[1],t,64,0),cc(ch[1],t+20,64,127));
  c.forEach((p,k)=>keys.push(...note(ch[1],t+k*40,BAR-80,p,58+k*4)));
  bass.push(cc(ch[2],t,11,70),cc(ch[2],t+2*Q,11,110));
  for(let b=0;b<4;b++)bass.push(...note(ch[2],t+b*Q,Q-60,c[0]-12+(b===3?7:0),b?78:96))
 });
 keys.push(cc(ch[1],8*BAR,64,0));
 for(let bar=0;bar<8;bar++)for(let s=0;s<8;s++){
  const t=bar*BAR+s*Q/2;
  if(s%4===0)kit.push(...note(9,t,100,36,110));
  if(s%4===2)kit.push(...note(9,t,100,38,96));
  kit.push(...note(9,t,60,42,s%2?62:84))
 }
 return [lead,keys,bass,kit]
}
export function fixtures(){
 const [lead,keys,bass,kit]=parts();
 return {
  // Format 1, one tempo, named tracks, programs, pedal, modulation, expression and bends.
  'expressive.mid':writeSmf({format:1,tracks:[[name('Conductor'),meter(0,4,4),tempo(0,96)],lead,keys,bass,kit]}),
  // The same music with a tempo change at bar 5.
  'tempo-map.mid':writeSmf({format:1,tracks:[[name('Conductor'),meter(0,4,4),tempo(0,96),tempo(4*BAR,120)],lead,keys,bass,kit]}),
  // Format 0. Every part on one track.
  'format0.mid':writeSmf({format:0,tracks:[[name('Glass study'),meter(0,4,4),tempo(0,105),...lead.slice(1),...keys.slice(1),...bass.slice(1),...kit.slice(1)]]})
 }
}
// Edge cases for the importer. They are not whole-file round trips, so the
// capture's interchange table stays on the three fixtures above.
export function edgeFixtures(){
 const [lead,keys,bass,kit]=parts();
 const late=e=>e.data[0]===0xff||(e.data[0]&0xf0)===0xc0?e:{...e,tick:e.tick+3*Q};
 const coda=[...note(0,3*Q+8*BAR,3*Q,64,80)];
 return {
  // The only tempo event is at tick 96. The standard 120 BPM applies before it.
  'late-tempo.mid':writeSmf({format:1,tracks:[[name('Conductor'),meter(0,4,4),tempo(96,96)],lead,keys,bass,kit]}),
  // A 3/4 pickup bar, eight bars of 4/4 from bar 2 and a 6/8 coda after them.
  'pickup-meter.mid':writeSmf({format:1,tracks:[[name('Conductor'),meter(0,3,4),tempo(0,96),meter(3*Q,4,4),meter(3*Q+8*BAR,6,8)],
   [...lead.map(late),...note(0,2*Q,Q-30,59,64),...coda],keys.map(late),bass.map(late),kit.map(late)]}),
  // Events the workstation cannot keep: SysEx, aftertouch, channel pressure, volume, a marker and an unknown chunk.
  'unsupported.mid':chunk(writeSmf({format:1,tracks:[[name('Conductor'),tempo(0,100),meta(0,6,[...new TextEncoder().encode('Verse')])],
   [...lead,{tick:0,order:-3,data:[0xf0,3,0x7e,0x7f,0xf7]},cc(0,0,7,100),cc(0,960,7,90),{tick:480,order:-1,data:[0xa0,64,30]},{tick:960,order:-1,data:[0xd0,40]}],keys,bass,kit]}))
 }
}
// Insert a chunk of an unknown type after the header. Readers must skip it.
function chunk(smf){
 const extra=[...'XFIH'].map(c=>c.charCodeAt(0)).concat([0,0,0,4,1,2,3,4]);
 return Uint8Array.from([...smf.subarray(0,14),...extra,...smf.subarray(14)])
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const dir=fileURLToPath(new URL('.',import.meta.url)),all={...fixtures(),...edgeFixtures()};
 for(const [file,bytes] of Object.entries(all))fs.writeFileSync(dir+file,bytes);
 console.log('Wrote',Object.keys(all).join(', '))
}
