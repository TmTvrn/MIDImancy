// The draft of this session, or the title theme when its song is given.
function midiBytes(song){return song?themeMidi(song):draftMidi()}
// Format 0 at 480 PPQ and 96 BPM, 48 bars. Part 7 is the wildlife, which MIDI leaves out.
function themeMidi(song){
 const body=[0,255,81,3,9,137,104],events=[];let last=0;
 [75,4,35,10,89,12,0,60].forEach((program,channel)=>body.push(0,192+channel,program));
 for(const [t,d,n,v,k] of song.notes){if(k===7)continue;const ch=k===6?9:k;events.push([t,144+ch,n,v],[t+d,128+ch,n,0])}
 for(const [t,...data] of events.sort((a,b)=>order(a,b)||a[1]-b[1])){body.push(...vlq(t-last),...data);last=t}
 body.push(...vlq(Math.max(0,song.bars*1920-last)),255,47,0);
 const size=body.length;return new Uint8Array([77,84,104,100,0,0,0,6,0,0,0,1,1,224,77,84,114,107,size>>>24,size>>>16,size>>8,size&255,...body])
}
// A MIDI variable-length number.
function vlq(x){const a=[x&127];while(x>>=7)a.unshift(128|(x&127));return a}
// Format 1 at 480 PPQ: a conductor track with the name, 4/4 and the tempo map,
// then one track per part in part order with its source name and program
// (or the built-in one), controllers, bends, review flags and draft notes. A clip imported
// from format 0 goes back to one track. Events are [tick, order, ...bytes].
function draftMidi(){
 const builtin=[81,4,38,10,89,7].map((gm,k)=>silkBank.find(v=>v.id===(k?silkRoutes[k]:library[installed].id))?.gm??gm);
 const meta=(type,text)=>{const b=[...unescape(encodeURIComponent(text.toWellFormed?.()??text))].map(c=>c.charCodeAt(0));return [255,type,...vlq(b.length),...b]};
 const named=text=>[0,0,...meta(3,text)];
 const chunk=events=>{
  const body=[];let last=0;
  for(const [t,,...data] of events.sort((a,b)=>a[0]-b[0]||a[1]-b[1])){body.push(...vlq(t-last),...data);last=t}
  body.push(...vlq(Math.max(0,clipTicks-last)),255,47,0);
  return [77,84,114,107,body.length>>>24,body.length>>>16&255,body.length>>>8&255,body.length&255,...body]
 };
 const conductor=[named(clip.file?.name||clip.title),[0,1,255,88,4,4,2,24,8],
  ...(clip.tempos||[[0,clip.us]]).map(([t,us])=>[t,2,255,81,3,us>>16,us>>8&255,us&255])],tracks=[];
 for(let k=0;k<7;k++){
  if(!draft.some((n,i)=>n[4]===k&&!gone.has(i)))continue;
  const ch=k===6?9:k,from=clip.parts?.[k],program=from?.program??builtin[k],c=clip.controls?.[k]||{};
  const events=[named(from?.title||partNames[k])];
  if(program!==undefined)events.push([0,1,192+ch,program]);
  for(const [kind,cc] of [['sustain',64],['modulation',1],['expression',11]])for(const [t,v] of c[kind]||[])events.push([t,3,176+ch,cc,v]);
  for(const [t,v] of c.bend||[])events.push([t,3,224+ch,v+8192&127,v+8192>>7]);
  // Review flags go back out as the text markers trace.py writes, each just before its own
  // note-on, so the flags of a chord stay on their own notes. The sort keeps this order.
  draft.forEach(([t,d,n,v,part],i)=>{
   if(part!==k||gone.has(i))return;const f=flags?.[i];
   if(f&&f.sourceSeconds!==null)events.push([t,4,...meta(1,(f.reason?'flag: '+f.reason:'source')+' @'+f.sourceSeconds.toFixed(4))]);
   events.push([t,4,144+ch,n,v],[t+d,2,128+ch,n,0])
  });
  tracks.push(events)
 }
 const one=clip.file?.format===0,all=one?[[...conductor,...tracks.flatMap(e=>e.slice(1))]]:[conductor,...tracks];
 return new Uint8Array([77,84,104,100,0,0,0,6,0,one?0:1,0,all.length,1,224,...all.flatMap(chunk)])
}
$('midi').onclick=()=>download(midiBytes(),'audio/midi',fileStem()+'-draft.mid');
