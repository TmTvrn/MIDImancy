function midiBytes(song){
 const vlq=x=>{let a=[x&127];while(x>>=7)a.unshift(128|(x&127));return a};
 let body=song?[0,255,81,3,9,137,104]:[],last=0;
 const programs=song?[75,4,35,10,89,12,0,60]:[81,4,38,10,89,7];
 if(!song&&typeof installed!=='undefined'){
  programs.forEach((p,k)=>{
   const patch=silkBank.find(v=>v.id===(k===0?library[installed].id:silkRoutes[k]));
   if(patch)programs[k]=patch.gm
  })
 }
 programs.forEach((p,c)=>body.push(0,192+c,p));
 // The draft exports one track per part. The line above supplies the built-in program of each melodic part.
 if(!song)return draftMidi(body.filter((_,i)=>i%3===2));
 const ev=[];for(let [t,d,n,v,k] of song.notes){if(k===7)continue;let ch=k===6?9:k;ev.push([t,144+ch,n,v],[t+d,128+ch,n,0])}
 for(let [t,...data] of ev.sort((a,b)=>order(a,b)||a[1]-b[1])){body.push(...vlq(t-last),...data);last=t}
 body.push(...vlq(Math.max(0,92160-last)),255,47,0);
 const size=body.length;return new Uint8Array([77,84,104,100,0,0,0,6,0,0,0,1,1,224,77,84,114,107,size>>>24,size>>>16,size>>8,size&255,...body])
}
// Format 1 at 480 PPQ: a conductor track with the name, 4/4 and the tempo map,
// then one track per part in part order with its source name and program
// (or the built-in one), controllers, bends, review flags and draft notes. A clip imported
// from format 0 goes back to one track. Events are [tick, order, ...bytes].
function draftMidi(builtin){
 const vlq=x=>{let a=[x&127];while(x>>=7)a.unshift(128|(x&127));return a};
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
window.midimancy={revision,propose,apply,set:(name,v)=>hold(names.indexOf(name),v),read:()=>structuredClone({silk:silkState(),part:editing,lead:lead.map(id=>({id,ticks:draft[id][0],pitch:draft[id][2],locked:locks.has(id),flag:flagOf(id),sourceSeconds:flags?.[id]?.sourceSeconds??null})),original,beat,playing,auto,controls:Object.fromEntries(names.map((n,i)=>[n,p[i]])),held,muted:[...muted],solo:[...solo],tone:library[installed].id,previewTone:trial===null?null:currentCart().id,score:Object.fromEntries(names.map((n,i)=>[n,curves[i]]))})};
