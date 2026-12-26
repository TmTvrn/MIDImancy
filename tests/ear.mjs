// Listen: the note model finds the notes of our own V4 parts, whose score is known.
import assert from 'node:assert/strict';
import {make,render,read,split} from './lib/engine.mjs';
const {isDrums,createEar,hearDrums,decodeDrums,earWeights,findBeat,listenSong,isRecording}=new Function(read('src/page/listen/ear-model.js')+read('src/page/listen/ear.js')+read('src/page/listen/ear-drums.js')+read('src/page/listen/listen.js')+';return {isDrums,createEar,hearDrums,decodeDrums,earWeights,findBeat,listenSong,isRecording}')();
const ear=createEar(Uint8Array.from(Buffer.from(earWeights,'base64'))),{instantiate,opts}=make(),R=48000,seconds=9.2,unit=60/105/480,heard={};
assert.equal(createEar.toString().match(/\b(document|window\.|earWeights)\b/),null,'a worker can run it alone');
for(const [part,want] of [[0,.85],[3,.9],[6,.9]]){
 const {data}=render(instantiate({...opts,mix:Array.from({length:7},(_,k)=>+(k===part)),polish:{power:true,carve:true,pump:true,punch:true,wide:true,master:true}}),Math.round(R*seconds));
 // Down to 22,050 Hz with a windowed sinc.
 const n=Math.floor(seconds*22050),x=new Float32Array(n),step=R/22050;
 for(let i=0;i<n;i++){const c=i*step,a=Math.ceil(c)-24;let s=0;for(let k=a;k<a+48;k++){if(k<0||k>=data.length/2)continue;const d=(k-c)/step,w=.5+.5*Math.cos(Math.PI*(k-c)/24.5);s+=(data[2*k]+data[2*k+1])/2*w*(d?Math.sin(Math.PI*d*.94)/(Math.PI*d):.94)/step}x[i]=s}
 const notes=part===6?decodeDrums(hearDrums(x)):ear.decode(await ear.hear(x),{echo:6});heard[part]=notes;
 const kept=p=>part!==6||[35,36,38].includes(p),real=opts.notes.filter(n=>n[4]===part&&kept(n[2])&&n[0]*unit<seconds-.4),mine=notes.filter(n=>!n.doubt&&kept(n.pitch)&&n.start<seconds-.4),used=new Set();
 for(const n of real){const i=mine.findIndex((m,j)=>!used.has(j)&&m.pitch===n[2]&&Math.abs(m.start-n[0]*unit)<.075);if(i>=0)used.add(i)}
 const f=2*used.size/(real.length+mine.length);console.log('part '+part+': '+used.size+' of '+real.length+' notes, '+(mine.length-used.size)+' extra, F1 '+f.toFixed(2));assert(f>=want)
}
assert.throws(()=>listenSong([{name:'drums',drums:true,notes:heard[6]}],{bpm:105,first:0}),/lead beside/);
assert.equal(listenSong([{name:'a',notes:heard[3]},{name:'drums',drums:true,notes:heard[6]}],{bpm:105,first:0}).lanes[1].channel,9);
assert.deepEqual(['drums','song_drums','Drumkit','kit_2','no_drums','piano drums','Conundrum','drumless','kitchen','no-drums'].map(isDrums),[true,true,true,true,false,true,false,false,false,false]);
// Silence and noise make no notes and no errors.
assert.deepEqual(ear.decode(await ear.hear(new Float32Array(22050))),[]);
// Tempo and grid.
const beat=findBeat(heard[0].filter(n=>!n.doubt));assert.equal(beat.bpm,105);assert(beat.first<.04,'bar 1 starts with the tune: '+beat.first);
for(const bpm of [72,93.4,128,171]){
 const found=findBeat(Array.from({length:80},(_,i)=>({start:1.3+[0,1,2,3.5][i%4]*60/bpm+(i>>2)*240/bpm+.006*Math.sin(i*9),strength:.7}))).bpm;
 // Half and double tempo fit equally well. The panel lets the owner choose.
 assert([.5,1,2].some(k=>Math.abs(found-bpm*k)<.15),'tempo '+bpm+' read as '+found)
}
assert.equal(findBeat([]).bpm,120);
// Songs import like MIDI, with marks for review and no overlapping copies.
const song=listenSong([{name:'Lead',notes:heard[0]},{name:'Reply',notes:heard[3]}],{bpm:105,first:0,clean:false,snap:true});
assert.equal(song.lanes.length,2);
for(const l of song.lanes){const end=new Map();for(const [a,b,p,v,m] of l.events){assert(Number.isInteger(a)&&a%120===0&&b>a&&v>0&&v<128&&m.sourceSeconds>=0);assert(a>=(end.get(p)??0));end.set(p,b)}}
assert(song.lanes[1].events.some(e=>e[4].reason==='may be an echo'));
assert(listenSong([{name:'R',notes:heard[3]}],{bpm:105,first:0}).lanes[0].events.length<song.lanes[1].events.length);
assert.throws(()=>listenSong([{name:'x',notes:[]}],{bpm:100,first:0}),/No notes found/);
assert(isRecording({name:'a.FLAC'})&&isRecording({name:'x',type:'audio/mpeg'})&&!isRecording({name:'a.mid',type:'audio/midi'})&&!isRecording({name:'a.json'}));
console.log('Listen passed.');
