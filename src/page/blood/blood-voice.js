// Hears and repairs one voice or any single line. The module (blood/voice/) sits beside the page
// and loads on first use. Everything it finds carries source time in seconds. A doubtful note also
// says why. Chords and full mixes are beyond it: it follows one pitch at a time.
const voicePresets={
 institute:'Clear speech: less noise, quieter breaths, softer clicks and s sounds',
 institute_soft:'The same, gentler on sharp s sounds',
 narrator:'Narration with level and tone evened out. Keeps background hiss',
 warm_narrator:'Narration with more body',
 singing_clean:'Singing: light repair that keeps breath and dynamics',
 room_rescue:'A roomy, humming or noisy recording',
 percussive:'Beatboxing: rumble and loudness only',
 raw:'No change'
};
class BloodVoice{
 static order=['raw','institute','institute_soft','narrator','warm_narrator','singing_clean','room_rescue','percussive'];
 static why={[-10]:'The recording is empty.',[-11]:'The recording is too short. It needs a quarter of a second.',[-12]:'The recording is longer than 15 minutes.',[-13]:'The sample rate must be between 16 and 192 kHz.',[-14]:'The recording is too quiet to work with.',[-15]:'No voice was found.',[-17]:'No repair has that name.'};
 constructor(module,{L,R=L,rate}){
  if(L.length!==R.length)throw Error('The two channels differ in length.');
  this.rate=rate;this.frames=L.length;this.host=new BloodHost(module);
  const n=L.length,at=this.host.reserve(4*n+16),to=R===L?at:this.host.reserve(4*n+16),why=this.host.reserve(4);
  this.host.view(Float32Array,at,n).set(L);if(to!==at)this.host.view(Float32Array,to,n).set(R);
  this.h=this.host.api.voice_open(rate,at,n,to,n,why);const code=this.host.view(Int32Array,why,1)[0];
  for(const p of new Set([at,to,why]))this.host.release(p);
  if(!this.h)throw Error(BloodVoice.why[code]??'The recording could not be opened.')
 }
 answer(n){
  if(n<0)throw Error(BloodVoice.why[n]??'The voice module refused this request ('+n+').');
  const at=this.host.reserve(n+1);this.host.api.voice_text(this.h,at,n);const text=new TextDecoder().decode(this.host.view(Uint8Array,at,n));this.host.release(at);return JSON.parse(text)
 }
 // Pitch every hop: hz is 0 where nothing is sung, sure runs 0 to 1, level is in dB.
 pitch({low=60,high=1100,hop=5,strict=.45,progress}={}){
  const n=this.host.api.voice_pitch(this.h,low,high,hop,strict);if(n<0)throw Error('This pitch range cannot be tracked.');
  for(let done=0;done<n;progress?.(done/n))done=this.host.api.voice_pitch_step(this.h);
  const at=this.host.reserve(12*n+16),step=this.host.api.voice_track(this.h,at,n,at+4*n,n,at+8*n,n),all=this.host.view(Float32Array,at,3*n).slice();this.host.release(at);
  return this.line={hop:step/this.rate,hz:all.subarray(0,n),sure:all.subarray(n,2*n),level:all.subarray(2*n)}
 }
 // Cents from a key over a stretch of the line, as [seconds from its start, cents], about every 20 ms.
 bend(start,end,pitch){
  const {hop,hz}=this.line,out=[],wide=Math.max(1,Math.round(.02/hop));
  for(let i=Math.ceil(start/hop);i*hop<end&&i<hz.length;i+=wide){let sum=0,n=0;for(let k=i;k<i+wide&&k<hz.length&&k*hop<end;k++)if(hz[k]){sum+=1200*Math.log2(hz[k]/440)+6900-100*pitch;n++}if(n)out.push([+(i*hop-start).toFixed(4),Math.round(sum/n)])}
  return out
 }
 melody({split=80,least=80,dip=6,gap=40,...range}={}){
  this.pitch(range);
  const out=this.answer(this.host.api.voice_melody(this.h,split,least,dip,gap));
  this.tempo(out.beat);
  const middle=i=>{const near=out.notes.slice(Math.max(0,i-3),i+4).map(n=>n.pitch).sort((a,b)=>a-b);return near[near.length>>1]};
  for(const [i,n] of out.notes.entries()){
   // The library rounds to keys after removing the singer's own tuning. cents is from concert pitch.
   n.cents=Math.round(n.cents+out.tuning);n.bend=this.bend(n.start,n.end,n.pitch);
   const body=n.bend.slice(Math.floor(n.bend.length*.1),Math.ceil(n.bend.length*.9)).map(b=>b[1]),spread=body.length?Math.max(...body)-Math.min(...body):0,edge=k=>body.slice(...k).reduce((a,b)=>a+b,0)/Math.max(1,body.slice(...k).length),third=Math.ceil(body.length/3),slide=body.length>3?edge([-third])-edge([0,third]):0;
   // A long slide arrives as a stair of touching keys, each one bending on into the next.
   const way=Math.sign(slide),joins=(a,b)=>a&&b&&b.start-a.end<.02&&b.pitch-a.pitch===way,stair=Math.abs(slide)>40&&(joins(out.notes[i-1],n)||joins(n,out.notes[i+1]));
   // Two notes ringing together look like one far below them.
   n.doubt=Math.abs(n.pitch-middle(i))>14?'far from the notes around it':stair?'part of a slide':Math.abs(slide)>90?'slides '+(slide>0?'up ':'down ')+(Math.abs(slide)/100).toFixed(1)+' semitones':spread>300?'pitch jumps about':n.confidence<.75?'unclear pitch':n.velocity<=.3?'faint':n.end-n.start<.1?'very short':Math.abs(n.cents-out.tuning)>38?'between two keys':null
  }
  return out
 }
 tempo(beat){beat.doubt=!beat.bpm?'no steady beat':beat.confidence<.5?'uncertain tempo':null;if(!beat.bpm)beat.bpm=beat.downbeat=null}
 // The library gives every hit the same confidence, so none is passed on.
 beats({mouth=false,bpm=0,low=60,high=180}={}){const out=this.answer(this.host.api.voice_beats(this.h,+mouth,bpm,low,high));this.tempo(out.beat);return out}
 // Phrases, syllables, stress and pauses. Words are spread over the syllables it hears, so give the exact text.
 prosody({text='',bpm=0,high=600,...range}={}){
  this.pitch({high,...range});
  const words=new TextEncoder().encode(text),at=this.host.reserve(words.length+1);this.host.view(Uint8Array,at,words.length).set(words);
  const out=this.answer(this.host.api.voice_prosody(this.h,at,words.length,bpm));this.host.release(at);
  const guess=out.words.reduce((n,w)=>n+w.syllables,0);
  for(const s of out.syllables){s.bend=s.pitch?this.bend(s.start,s.end,Math.round(s.pitch)):[];s.doubt=s.contour==='unvoiced'?'no clear pitch':null}
  // One syllable too many or too few moves every word after it.
  out.doubt=out.words.length&&guess!==out.syllables.length?'The text has about '+guess+' syllables and '+out.syllables.length+' were heard, so word times may be wrong.':null;
  return out
 }
 // The repaired voice is one channel, even from a stereo recording, and lasts as long. Below 44.1 or
 // above 96 kHz the library works and answers at 48 kHz, so read the rate from the report. removed
 // holds what each step took out.
 repair(preset='institute',lufs=0){
  // A repair needs about 88 bytes a sample, and a module's memory ends at 4 GB.
  if(this.frames>44e6)throw Error('This recording is too long to repair at this sample rate. Use a shorter part, or 48 kHz.');
  const report=this.answer(this.host.api.voice_repair(this.h,BloodVoice.order.indexOf(preset)>>>0,lufs)),take=(part,n)=>{const at=this.host.reserve(4*n+4),code=this.host.api.voice_audio(this.h,part,at,n),out=code?new Float32Array(0):this.host.view(Float32Array,at,n).slice();this.host.release(at);return out};
  return {...report,audio:take(0,report.frames),removed:{clicks:take(1,report.frames),sharp:take(2,report.frames),breaths:take(3,report.frames)}}
 }
 close(){this.host.api.voice_close(this.h);this.h=0n}
}
// ask is {melody}, {beats}, {prosody} or {repair}, each with its options. Several may go together.
function voiceJob({module,L,R,rate,ask},progress){
 // Melody and prosody each track the pitch over their own range, so together they share the progress.
 const voice=new BloodVoice(module,{L,R,rate}),result={},give=[],both=ask.melody&&ask.prosody,part=from=>both?x=>progress((from+x)/2):progress;
 if(ask.melody){result.melody=voice.melody({...ask.melody,progress:part(0)});result.line=voice.line}
 if(ask.beats)result.beats=voice.beats(ask.beats);
 if(ask.prosody){result.prosody=voice.prosody({...ask.prosody,progress:part(1)});result.line=voice.line}
 if(result.line)give.push(result.line.hz.buffer);
 if(ask.repair){const {preset,lufs}=ask.repair,r=result.repair=voice.repair(preset,lufs);give.push(r.audio.buffer,...Object.values(r.removed).map(x=>x.buffer))}
 return {result,give}
}
// Hears or repairs a recording off the page's thread. how takes {progress, signal}. Progress runs
// through the pitch pass alone: a repair works on the whole take at once and reports none.
async function hearVoice({L,R=L,rate},ask,how){
 const {module}=await bloodModule('voice');return bloodJob([BloodHost,BloodVoice,voiceJob],{module,L,R,rate,ask},how)
}
