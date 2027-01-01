// A second opinion on one part. The draft came from the note model. The voice module follows one
// pitch at a time through the same recording, and where the two differ this makes proposals.
// It changes nothing itself. Times are seconds of the recording. The measurements behind the
// limits are in spectrum/README.md.
// Why a part cannot be checked at all, or ''. Chords pull a single line between their notes.
function opinionBars(notes){
 if(notes.length<4)return 'This part has too few notes to compare.';
 const s=notes.slice().sort((a,b)=>a.start-b.start),together=s.filter((n,i)=>[s[i-1],s[i+1]].some(o=>o&&Math.abs(o.start-n.start)<.05&&(o.pitch-n.pitch)%12&&Math.min(o.end,n.end)-Math.max(o.start,n.start)>.08)).length;
 return together>.3*s.length?'This part has chords. The second listener follows one note at a time, so it cannot check them.':''
}
// notes are the draft's, [{id, start, end, pitch, flag?}]. heard are the voice module's.
// A proposal is {kind, ids, start, end, pitch, confidence, reason, doubt, slide}. The kinds:
//  pitch    another key for a note            timing  another start
//  split    a held note struck again          join    a repeat that is one held note
//  remove   a note the second listener lacks  add     a note the draft lacks
//  slide    the same note, reached by a slide
function secondOpinion(notes,heard){
 const {agreements,disagreements,gaps}=compareNotes([{name:'draft',notes},{name:'second',notes:heard}]),proposals=[],agreed=[];
 const sure=heard.filter(n=>!n.doubt),share=heard.length?sure.length/heard.length:0,lasts=(a,b,c,d)=>Math.min(b,d)-Math.max(a,c);
 // What the second listener was doing during a note of the draft.
 const during=(a,b)=>heard.filter(n=>lasts(a,b,n.start,n.end)>.02).sort((x,y)=>lasts(a,b,y.start,y.end)-lasts(a,b,x.start,x.end));
 let unclear=0;
 const put=(kind,d,v,reason)=>{
  // It gives no opinion where it doubts itself.
  if(!v||v.doubt){unclear++;return}
  // A note that goes has no slide to keep.
  proposals.push({kind,ids:d.map(n=>n.id),start:v.start,end:v.end,pitch:v.pitch,confidence:v.confidence,reason,doubt:d[0]?.flag||null,slide:kind==='join'||kind==='remove'?null:noteSlide(v)})
 };
 const at=(item,list)=>{const n=item.notes.find(x=>x.from===list);return n&&(list==='draft'?notes:heard)[n.index]};
 for(const g of agreements){
  const d=at(g,'draft'),v=at(g,'second'),slide=noteSlide(v);if(!v.doubt)agreed.push(d.id);
  if(!v.doubt&&slide)proposals.push({kind:'slide',ids:[d.id],start:v.start,end:v.end,pitch:v.pitch,confidence:v.confidence,reason:'Both heard this note.',doubt:d.flag||null,slide})
 }
 for(const g of disagreements){
  const d=at(g,'draft'),v=at(g,'second');
  if(g.kind==='octave')put('pitch',[d],v,'The listeners are an octave apart.');
  else if(g.kind==='pitch')put('pitch',[d],v,'The listeners hear different keys.');
  else if(g.kind==='timing')put('timing',[d],v,'The listeners hear it start '+Math.round(1000*g.late)+' ms apart.');
  else if(d){
   const held=heard.find(n=>n.pitch===d.pitch&&n.start<d.start&&n.end>d.start+.02),before=notes.filter(n=>n!==d&&n.pitch===d.pitch&&n.start<d.start).sort((a,b)=>b.start-a.start)[0];
   if(held&&before&&before.start>held.start-.08)put('join',[d,before],{...held,start:d.start,end:d.end},'The second listener hears one held note here.');
   else put('remove',[d],held&&{...held,start:d.start,end:d.end},'The second listener hears no new note here.')
  }else{
   const held=notes.filter(n=>n.pitch===v.pitch&&n.start<v.start&&n.end>v.start+.02).sort((a,b)=>b.start-a.start)[0];put('split',[held],v,'The second listener hears the note struck again.')
  }
 }
 for(const g of gaps){
  const d=at(g,'draft'),v=at(g,'second');
  if(v){put('add',[],v,'Only the second listener hears this note.');continue}
  const other=during(d.start,d.end)[0];
  if(other?.doubt)unclear++;else proposals.push({kind:'remove',ids:[d.id],start:d.start,end:d.end,pitch:d.pitch,confidence:other?.confidence??null,reason:other?'The second listener hears another note here.':'The second listener hears nothing here.',doubt:d.flag||null,slide:null})
 }
 // Changes to notes come first, then slides, each in time.
 proposals.sort((a,b)=>(a.kind==='slide')-(b.kind==='slide')||a.start-b.start||a.pitch-b.pitch);
 const both=agreements.length/Math.max(1,Math.min(notes.length,heard.length));
 // One voice ends a note before the next. A part whose notes ring on is an instrument, where the second
 // listener is often wrong without a doubt.
 const s=notes.slice().sort((a,b)=>a.start-b.start),rings=s.filter((n,i)=>i&&s[i-1].end-n.start>.06).length/Math.max(1,notes.length);
 // Good: it was sure of nearly all it heard, which on known material meant its proposals helped.
 const trust=share<.3||both<.3?'none':share>=.9&&both>=.5&&rings<=.25?'good':'mixed';
 return {trust,agreed,proposals,unclear,share}
}
// The slide into a note, from its bend: {from, to, seconds} in cents, or null. Cents count from where the
// note settles, so a voice that is a little flat all through does not count as sliding.
function noteSlide({bend,start,end}){
 if(!bend||bend.length<6)return null;
 const middle=bend.slice(bend.length>>1).map(b=>b[1]).sort((a,b)=>a-b),rest=middle[middle.length>>1],from=bend[0][1]-rest,swing=Math.max(...middle)-Math.min(...middle);
 if(Math.abs(from)<Math.max(80,.8*swing)||bend[0][0]>.06)return null;
 const there=bend.find(b=>Math.abs(b[1]-rest)<=Math.max(25,swing/2));
 return there&&there[0]<=.5*(end-start)?{from,seconds:there[0],curve:bend.filter(b=>b[0]<there[0]).map(([t,c])=>[t,c-rest])}:null
}
