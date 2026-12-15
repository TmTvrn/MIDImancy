// An independent Standard MIDI File reader and writer for the Gauntlet checks.
// It shares no code with the workstation, so round-trip scores do not rely on
// the parser under test.
export function readSmf(input){
 const b=input instanceof Uint8Array?input:new Uint8Array(input);
 const text=(p,n)=>String.fromCharCode(...b.subarray(p,p+n));
 const u32=p=>(b[p]<<24|b[p+1]<<16|b[p+2]<<8|b[p+3])>>>0,u16=p=>b[p]<<8|b[p+1];
 if(text(0,4)!=='MThd')throw Error('Not a Standard MIDI File');
 const format=u16(8),count=u16(10),division=u16(12),tracks=[];
 let p=8+u32(4);
 for(let t=0;t<count&&p<b.length;t++){
  // Skip chunks that are not tracks, as the specification asks.
  if(text(p,4)!=='MTrk'){p+=8+u32(p+4);t--;continue}
  const end=p+8+u32(p+4);p+=8;
  let tick=0,status=0;const events=[],track={name:null,events};
  const vlq=()=>{let v=0,c;do{c=b[p++];v=v<<7|c&127}while(c&128);return v};
  while(p<end){
   tick+=vlq();
   let s=b[p];if(s&128)p++;else s=status;
   if(s===0xff){
    const type=b[p++],len=vlq(),data=b.subarray(p,p+len);p+=len;
    if(type===3&&track.name===null)track.name=new TextDecoder().decode(data);
    if(type===0x51)events.push({tick,kind:'tempo',us:data[0]<<16|data[1]<<8|data[2]});
    else if(type===0x58)events.push({tick,kind:'meter',num:data[0],den:2**data[1]});
    else if(type===3)events.push({tick,kind:'name',text:new TextDecoder().decode(data)});
    continue
   }
   if(s===0xf0||s===0xf7){const len=vlq();p+=len;events.push({tick,kind:'sysex'});continue}
   status=s;const ch=s&15,hi=s>>4;
   if(hi===8||hi===9){const pitch=b[p++],vel=b[p++];events.push({tick,kind:hi===9&&vel?'on':'off',ch,pitch,vel})}
   else if(hi===0xa){p+=2;events.push({tick,kind:'aftertouch',ch})}
   else if(hi===0xb){const cc=b[p++],value=b[p++];events.push({tick,kind:'cc',ch,cc,value})}
   else if(hi===0xc)events.push({tick,kind:'program',ch,program:b[p++]});
   else if(hi===0xd){p++;events.push({tick,kind:'pressure',ch})}
   else if(hi===0xe){const lo=b[p++],hb=b[p++];events.push({tick,kind:'bend',ch,value:(hb<<7|lo)-8192})}
  }
  p=end;tracks.push(track)
 }
 return {format,division,tracks}
}
// Pair note-ons with note-offs. Returns [{track,ch,tick,len,pitch,vel}].
export function notesOf(smf){
 const out=[];
 smf.tracks.forEach((t,ti)=>{
  const open=new Map();
  for(const e of t.events){
   const key=e.ch*128+e.pitch;
   if(e.kind==='on'){if(!open.has(key))open.set(key,[]);open.get(key).push(e)}
   else if(e.kind==='off'&&open.get(key)?.length){const on=open.get(key).shift();out.push({track:ti,ch:e.ch,tick:on.tick,len:e.tick-on.tick,pitch:e.pitch,vel:on.vel})}
  }
 });
 return out.sort((a,c)=>a.tick-c.tick||a.pitch-c.pitch)
}
// Compare a source file with an exported file. Notes match on tick, pitch,
// length and velocity; channel and track assignment may change.
export function diffSmf(a,b,tolerance=1){
 const count=(smf,f)=>smf.tracks.reduce((n,t)=>n+t.events.filter(f).length,0);
 const na=notesOf(a),nb=notesOf(b),pool=nb.slice();
 let exact=0,moved=0;
 for(const n of na){
  let i=pool.findIndex(m=>Math.abs(m.tick-n.tick)<=tolerance&&m.pitch===n.pitch&&Math.abs(m.len-n.len)<=tolerance&&m.vel===n.vel);
  if(i>=0){exact++;pool.splice(i,1);continue}
  i=pool.findIndex(m=>Math.abs(m.tick-n.tick)<=tolerance&&m.pitch===n.pitch);
  if(i>=0){moved++;pool.splice(i,1)}
 }
 const kinds={
  tempo:e=>e.kind==='tempo',meter:e=>e.kind==='meter',program:e=>e.kind==='program',bend:e=>e.kind==='bend',
  sustain:e=>e.kind==='cc'&&e.cc===64,modulation:e=>e.kind==='cc'&&e.cc===1,expression:e=>e.kind==='cc'&&e.cc===11,
  otherCC:e=>e.kind==='cc'&&![1,11,64].includes(e.cc)
 };
 const events=Object.fromEntries(Object.entries(kinds).map(([k,f])=>[k,{in:count(a,f),out:count(b,f)}]));
 const tempos=s=>s.tracks.flatMap(t=>t.events.filter(kinds.tempo).map(e=>[e.tick,+(60e6/e.us).toFixed(3)]));
 return {
  format:[a.format,b.format],division:[a.division,b.division],
  notes:{in:na.length,out:nb.length,exact,changed:moved,dropped:na.length-exact-moved,added:pool.length},
  events,tempoMap:{in:tempos(a),out:tempos(b)},
  trackNames:{in:a.tracks.map(t=>t.name).filter(Boolean),out:b.tracks.map(t=>t.name).filter(Boolean)}
 }
}
// Minimal writer for generated fixtures. events: [{tick,data:[...bytes]}]
export function writeSmf({format=1,division=480,tracks}){
 const bytes=[...'MThd'].map(c=>c.charCodeAt(0));
 const u32=v=>[v>>>24&255,v>>>16&255,v>>>8&255,v&255];
 bytes.push(...u32(6),0,format,0,tracks.length,division>>8,division&255);
 for(const events of tracks){
  const body=[];let last=0;
  for(const e of events.slice().sort((x,y)=>x.tick-y.tick||(x.order??0)-(y.order??0))){
   let d=e.tick-last,v=[d&127];last=e.tick;
   while(d>>=7)v.unshift(d&127|128);
   body.push(...v,...e.data)
  }
  body.push(0,0xff,0x2f,0);
  bytes.push(...[...'MTrk'].map(c=>c.charCodeAt(0)),...u32(body.length),...body)
 }
 return new Uint8Array(bytes)
}
