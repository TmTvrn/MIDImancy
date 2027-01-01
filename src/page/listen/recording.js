// The recording behind a draft. After Listen, each part keeps its own recording in memory
// for this visit: heard in place of the synths at the same playhead, drawn behind the notes
// and checked by the second listener. Sessions do not store it. It is one channel at 22,050 Hz,
// which is enough for that. A repair reads the file itself again (repair.js).
let recording=null,hearing=false;
const recordingSound=[];
// The frame of the note model at a time in the recording. The steps match ear.js.
const earFrame=t=>{const x=t*22050+2048,w=Math.floor(x/36164);return Math.min((w+1)*142-1,w*142+Math.floor((x-w*36164)/256))};
function setRecording(next){
 stopRecording();recording=next;hearing=false;const b=$('hearRecording');b.hidden=!next;b.setAttribute('aria-pressed','false');levelRecording();drawRecording();drawOpinion()
}
// Each one fades before it ends, so a stop or a jump does not click.
const stopRecording=()=>{for(const s of recordingSound.splice(0)){s.gain.gain.cancelScheduledValues(ctx.currentTime);s.gain.gain.setTargetAtTime(0,ctx.currentTime,.005);s.source.stop(ctx.currentTime+.03)}};
// Mute and Solo work on the recordings too, so one part can be compared alone.
function levelRecording(){
 if(ctx&&monitor)monitor.gain.setTargetAtTime(hearing?0:1,ctx.currentTime,.01);
 for(const s of recordingSound)s.gain.gain.setTargetAtTime(hearing&&audible(s.part)?1:0,ctx.currentTime,.01)
}
// Called with every playhead message: the beat, and the audio clock when it sounded.
// Starts the recordings together, and again after a jump.
function followRecording(at,time){
 if(!recording||!hearing||!ctx){if(recordingSound.length)stopRecording();return}
 if(!Number.isFinite(time))time=ctx.currentTime;
 const began=time-recording.origin-at*recording.beat;
 if(!recordingSound.length||Math.abs(recordingSound[0].began-began)>.06){
  stopRecording();
  for(const p of recording.parts.values())if(!p.buffer){p.buffer=ctx.createBuffer(1,p.sound.length,22050);p.buffer.copyToChannel(p.sound,0);p.sound=null}
  const when=ctx.currentTime+.03,from=when-began;
  for(const [part,{buffer}] of recording.parts){
   const source=ctx.createBufferSource(),gain=ctx.createGain();
   source.buffer=buffer;gain.gain.value=0;source.connect(gain);gain.connect(ctx.destination);
   source.onended=()=>{source.disconnect();gain.disconnect()};
   source.start(when+Math.max(0,-from),Math.max(0,from));recordingSound.push({source,gain,part,began})
  }
 }
 levelRecording()
}
function drawRecording(){
 const c=$('heard'),part=recording?.parts.get(editing);c.hidden=!part?.loud;if(!part?.loud)return;
 const columns=480,g=c.getContext('2d');c.width=columns;c.height=rows;
 const image=g.createImageData(columns,rows),{loud,top}=part;
 for(let x=0;x<columns;x++){
  const f=earFrame(recording.origin+(page*8+x*8/columns)*recording.beat);if(f<0||(f+1)*88>loud.length)continue;
  for(let p=0;p<88;p++){
   const y=rowOf(p+21);if(!(y>=0&&y<rows))continue;
   const v=Math.max(0,1+(10*Math.log10(loud[f*88+p]+1e-10)-top)/36),i=4*(y*columns+x);
   image.data[i]=134;image.data[i+1]=241;image.data[i+2]=205;image.data[i+3]=Math.min(1,v)**1.5*120
  }
 }
 g.putImageData(image,0,0)
}
// Which recording each part of the loaded excerpt came from.
function recordingFor({tracks,bpm,first,snap},song,bar,picks){
 const parts=new Map();
 picks.forEach((lane,part)=>{
  const t=lane>=0&&tracks[song.lanes[lane].track-1];if(!t)return;
  let top=-100;for(const v of t.loud??[]){const d=10*Math.log10(v+1e-10);if(d>top)top=d}parts.set(part,{sound:t.sound,loud:t.loud,top,file:t.file})
 });
 return {parts,snap:!!snap,beat:60/bpm,origin:first+(bar-1)*240/bpm}
}
$('hearRecording').onclick=()=>{hearing=!hearing;$('hearRecording').setAttribute('aria-pressed',String(hearing));if(!hearing)stopRecording();levelRecording();
 $('status').textContent=hearing?'Playing your recording. Press Recording again for the synths.':'Playing the synths.'};
