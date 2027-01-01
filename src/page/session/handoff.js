// What a script or an agent can read and change. Other files add their own parts.
window.midimancy={revision,propose,apply,set:(name,v)=>hold(names.indexOf(name),v),read:()=>structuredClone({silk:silkState(),part:editing,lead:lead.map(id=>({id,ticks:draft[id][0],pitch:draft[id][2],locked:locks.has(id),flag:flagOf(id),sourceSeconds:flags?.[id]?.sourceSeconds??null})),original,beat,playing,auto,controls:Object.fromEntries(names.map((n,i)=>[n,p[i]])),held,muted:[...muted],solo:[...solo],tone:library[installed].id,previewTone:trial===null?null:currentCart().id,score:Object.fromEntries(names.map((n,i)=>[n,curves[i]]))})};
// The AI handoff dialog: prompts out, replies in. The prompts hash the whole take, so they
// are written when the dialog opens and after a change made inside it, not at every edit.
function handoff(){
 const state=window.midimancy.read(),rev=revision(),[low,high]=leadRange();
 const prompts=[
 'Transcribe the audio I attach into editable MIDI for MIDImancy. Inspect the actual audio, estimate tempo, downbeat, groove and time signature. Distinguish fundamentals from overtones by following partials across time. Compare recurring phrases. Separate melody, chords, bass, answer and percussion. Preserve expressive microtiming. Flag uncertain notes with timestamps and alternatives. Render a plain piano audition directly from the MIDI and compare against the recording. Return a type 1 MIDI, a listening preview, a short uncertainty list and your method. If audio or rendering tools are unavailable, state the limitation. Do not pretend to hear it.',
 'Propose a restrained melodic variation on this eight-bar phrase. Keep the recognisable hook, leave space for the reply and preserve approved notes. Use chord tones at structural arrivals and resolve passing dissonance. Favor a few timing or pitch changes over rewriting. Return ONLY JSON in the form {"revision":"'+rev+'","edits":[{"id":17,"ticks":342,"pitch":74}]} containing only changed notes, with real IDs, absolute integer starts 0–15359 and MIDI pitches '+low+'–'+high+'. No crossing the next attack. 480 ticks per quarter, 4/4, '+(clip.tempos?clip.tempos.map(([t,us])=>(60000000/us).toFixed(2)+' BPM from tick '+t).join(', '):bpm().toFixed(2)+' BPM')+'. '+(clip.imported?'':'Chords Cmaj9 D9 Em9 Gadd9 Cmaj9 D9 Am9 B7. ')+'Current lead including durations: '+JSON.stringify(state.lead.map(x=>({...x,duration:draft[x.id][1]})))+opinionPrompt(),
 'Design a musically deliberate 8-bar performance for '+library[installed].name+' ('+library[installed].label+')'+'. Animate phrase tails, reserve the widest detune for the last response, clear space before the drum fill and preserve headroom. Morph controls '+library[installed].control+' on this lead. Return ONLY JSON in the form {"revision":"'+rev+'","score":{...}} using all six keys inside score. Use 2–128 [beat,value] pairs per key, strictly increasing beats from 0 to 32 inclusive, values 0–100, matching first and last values for a smooth loop. Score: '+JSON.stringify(state.score)
 ];$('instructions').value=prompts[$('task').selectedIndex]
}
$('ai').onclick=()=>{handoff();$('panel').showModal()};
$('more').onclick=()=>{$('panel').querySelector(':scope > details').open=true;handoff();$('panel').showModal();$('score').focus()};
$('task').onchange=handoff;
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('instructions').value);$('io').textContent='Copied. Paste into your AI session.'}catch(e){$('instructions').select();$('io').textContent='Text selected. Press Command+C or Ctrl+C.'}};
// Content-based revision IDs survive reopening a session and returning to a take.
// Optional clip fields and review flags join the hash only when present, so older IDs never change.
// Flags go in as [id, reason, seconds] so the order of their properties cannot move the ID.
const clipExtras=['tempos','parts','file','controls'];
function revision(){
 const data=JSON.stringify([clip.title,clip.bar,clip.us,clip.imported,source,draft,[...locks].sort((a,b)=>a-b),library[installed].id,curves,held,auto,frozen,silkPrint(),
  ...gone.size?[['deleted',[...gone].sort((a,b)=>a-b)]]:[],...clipExtras.filter(k=>clip[k]!==undefined).map(k=>[k,clip[k]]),...flags?[['flags',Object.entries(flags).map(([id,f])=>[+id,f.reason,f.sourceSeconds])]]:[]]);
 let a=0x811c9dc5,b=0x9e3779b9;
 for(let i=0;i<data.length;i++){
  const unit=data.charCodeAt(i);
  a=Math.imul(a^unit,16777619);b=Math.imul(b^unit,0x85ebca6b)
 }
 return [a,b].map(n=>(n>>>0).toString(16).padStart(8,'0')).join('')
}
function reviewReply(x){
 if(!x||x.revision!==revision())throw Error('Missing or stale revision. Copy a fresh prompt for this take.');
 const lines=[];
 if(Array.isArray(x.edits)&&!('score' in x)){
  if(!x.edits.length||x.edits.length>lead.length)throw Error('Check the number of edits.');
  const seen=new Set(),range=leadRange(),trialNotes=draft.map(n=>n.slice());
  for(const e of x.edits){
   const n=trialNotes[e?.id];
   if(!n||!lead.includes(e.id)||seen.has(e.id)||!Number.isInteger(e.ticks)||!Number.isInteger(e.pitch))
    throw Error('Each edit needs a unique lead ID, integer ticks and pitch.');
   seen.add(e.id);
   const before=pname(n[2])+' @ '+n[0];
   if(!revise(e.id,e.ticks-n[0],e.pitch-n[2],trialNotes,range))throw Error('Note '+e.id+' is locked, unchanged or outside the allowed range.');
   const after=trialNotes[e.id];
   lines.push('#'+e.id+'   '+before+' → '+pname(after[2])+' @ '+after[0]+' ticks')
  }
 }else if(x.score&&!('edits' in x)){
  const next=validateScore(x.score);
  next.forEach((lane,k)=>{
   const before=JSON.stringify(curves[k]),after=JSON.stringify(lane);
   if(before!==after)lines.push(names[k]+'  [beat, value]\n'+before+'\n→ '+after);
   if(held[k]!==null)lines.push(names[k]+' hold '+held[k]+' → follow score')
  });
  if(!auto)lines.push('Automation paused → playing')
 }else throw Error('Include either edits or score.');
 if(!lines.length)throw Error('This proposal makes no changes.');
 return lines.join('\n\n')
}
let reviewed=null;
// Chat apps wrap JSON in a code block or a sentence. Take what lies between the outer braces.
function readReply(text){
 const a=text.indexOf('{'),b=text.lastIndexOf('}');
 if(a<0)throw Error('No JSON found. Paste the part of the reply from the first { to the last }.');
 try{return JSON.parse(text.slice(a,b+1))}
 catch{throw Error('This JSON is damaged or cut off. Copy the whole reply again, or ask for the JSON alone.')}
}
function clearReview(){
 reviewed=null;$('differences').textContent='';$('accept').disabled=true
}
$('reply').oninput=()=>{clearReview();$('receipt').textContent=''};
$('inspect').onclick=()=>{
 clearReview();
 try{
  const text=$('reply').value;
  $('differences').textContent=reviewReply(readReply(text));reviewed=text;$('accept').disabled=false;
  $('receipt').textContent='Review the changes above. The draft is untouched.'
 }catch(e){$('receipt').textContent=e.message}
};
$('accept').onclick=()=>{
 try{
  if(reviewed!==$('reply').value)throw Error('Preview this reply first.');
  const x=readReply(reviewed);reviewReply(x);
  if(x.edits)$('receipt').textContent=notesUpdated(propose(x.edits).length)+' Undo restores the previous take.';
  else{apply(x.score);$('receipt').textContent='Performance applied. Undo restores the previous controls.'}
  // A reply that changed nothing is not a new take.
  if(revision()!==x.revision)descend(x.revision,x.edits?'edits':'score');
  handoff()
 }catch(e){$('receipt').textContent=e.message}
 finally{clearReview()}
};

