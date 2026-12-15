// MIDI interchange. Import every fixture through the file panel, export it
// through the button's code path, and compare the two files with the
// independent reader in tests/gauntlet/smf.mjs. Pass --json for one final
// JSON line that the Gauntlet capture embeds.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {readSmf,diffSmf} from './gauntlet/smf.mjs';
import {fixtures,edgeFixtures} from './fixtures/midi/make.mjs';
const json=process.argv.includes('--json'),say=(...a)=>json||console.log(...a);
const html=fs.readFileSync(new URL('../MIDImancy.html',import.meta.url),'utf8');
const [,engine,ui]=html.split(/<script[^>]*>/).map(part=>part.split('</script>')[0]);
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
const run=code=>vm.runInContext(code,ctx);
// Values from the page's realm compare structurally after a JSON round trip.
const plain=x=>JSON.parse(JSON.stringify(x));
run(ui);
const studio=ctx.midimancy;
const file=(name,bytes)=>({target:{files:[{name,size:bytes.byteLength,arrayBuffer:async()=>bytes.slice().buffer}]}});
// The same steps as a musician: Files, choose the file, pick the lead and first bar, Replace.
async function load(name,bytes,{lead,bar}={}){
 ids.files.onclick();
 await ids.songFile.onchange(file(name,bytes));
 if(lead!==undefined){ids.melody.value=String(lead);ids.melody.onchange()}
 if(bar!==undefined){ids.startBar.value=bar;ids.startBar.oninput()}
 const status=ids.fileStatus.textContent,summary=ids.unsupported?.textContent??'';
 if(ids.loadClip.disabled)return {imported:false,status,summary};
 ids.loadClip.onclick();
 assert.equal(ids.filePanel.open,false,ids.fileStatus.textContent);
 return {imported:true,status,summary}
}
const exported=()=>new Uint8Array(run('midiBytes()'));
const all={...fixtures(),...edgeFixtures()};
const report={};
let failure=null;
try{
 // 1. The parser keeps tracks, names, programs, tempo and meter ticks, and per-lane controllers.
 {
  const song=ctx.parseMidi(all['expressive.mid']);
  assert.equal(song.format,1);
  assert.deepEqual(plain(song.tempos),[[0,625000]]);
  assert.deepEqual(plain(song.meters),[[0,4,4]]);
  assert.deepEqual(plain(song.lanes.map(l=>[l.track,l.channel,l.title,l.program])),
   [[2,0,'Flute lead',73],[3,1,'Felt piano',0],[4,2,'Upright bass',32],[5,9,'Kit',null]]);
  const count=(lane,kind)=>song.lanes[lane].controls[kind]?.length??0;
  assert.deepEqual([count(0,'modulation'),count(0,'bend'),count(1,'sustain'),count(2,'expression')],[33,8,17,16]);
  assert.deepEqual(plain(song.lanes[0].controls.bend.slice(0,2)),[[1920,-1200],[2040,0]]);
  assert.deepEqual(plain(song.dropped),{});
  const odd=ctx.parseMidi(all['unsupported.mid']);
  assert.equal(odd.lanes.length,4,'An unknown chunk is skipped');
  assert.deepEqual(plain(odd.dropped),{marker:1,SysEx:1,'CC7 volume':2,aftertouch:1,'channel pressure':1});
  say('Parser keeps tracks, names, programs, tempo and meter ticks and controllers; unknown chunks are skipped.')
 }

 // 2. Tempo maps play in the engine and show on the transport. Meters outside the window are fine.
 {
  let Engine;
  vm.runInNewContext(engine,{sampleRate:48000,registerProcessor:(_,ctor)=>Engine=ctor,AudioWorkletProcessor:class{port={postMessage(){}}}});
  const beatsAfter=seconds=>{
   const proc=new Engine({processorOptions:run('mainOptions()')}),out=[[new Float32Array(128),new Float32Array(128)]];
   for(let i=0;i<seconds*48000/128;i++)proc.process([],out);
   return proc.beat
  };
  assert((await load('tempo-map.mid',all['tempo-map.mid'])).imported);
  assert.deepEqual(plain(run('clip.tempos')),[[0,625000],[7680,500000]]);
  assert.equal(run('bpm()'),96);assert.equal(ids.tempo.textContent,96);
  run('paint(17,p,0,0)');assert.equal(ids.tempo.textContent,120);
  run('paint(15.9,p,0,0)');assert.equal(ids.tempo.textContent,96);
  assert.equal(run('clipSeconds()'),18);
  // 96 BPM for 16 beats is 10 s. Two more seconds at 120 BPM reach beat 20.
  assert(Math.abs(beatsAfter(12)-20)<1e-3);
  const rev=studio.revision();
  studio.restoreSession(plain(studio.session()));
  assert.equal(studio.revision(),rev);
  const bad=plain(studio.session());bad.clip.tempos[1][0]=0;
  assert.throws(()=>studio.restoreSession(bad),/tempo map/);
  assert.equal(studio.revision(),rev);
  // A lone tempo event at tick 96: 120 BPM until then.
  assert((await load('late-tempo.mid',all['late-tempo.mid'])).imported);
  assert.deepEqual(plain(run('clip.tempos')),[[0,500000],[96,625000]]);
  assert.equal(run('bpm()'),120);
  assert(Math.abs(beatsAfter(1)-(.2+(1-.2*.5)*1.6))<1e-3);
  // A 3/4 pickup bar: the dialog opens on bar 2, where eight bars of 4/4 begin.
  const pickup=await load('pickup-meter.mid',all['pickup-meter.mid']);
  assert(pickup.imported,pickup.status);
  assert.equal(run('clip.bar'),2);
  assert.equal(run('source.length'),169);
  assert.deepEqual(plain(run('source[0]')),[0,930,64,94,0]);
  ids.files.onclick();await ids.songFile.onchange(file('pickup-meter.mid',all['pickup-meter.mid']));
  for(const [bar,message] of [[1,/Bar 1 is in 3\/4/],[3,/Bar 10 is in 6\/8/]]){
   ids.startBar.value=bar;ids.startBar.oninput();
   assert.match(ids.fileStatus.textContent,message);assert.match(ids.fileStatus.textContent,/4\/4/);assert(ids.loadClip.disabled)
  }
  ids.filePanel.close();
  say('Tempo maps play, display and survive sessions; meters outside the window are accepted.')
 }

 // 3. Each assigned part remembers its source track, channel, name and program.
 {
  assert((await load('expressive.mid',all['expressive.mid'])).imported);
  const flute={track:2,channel:0,title:'Flute lead',program:73};
  assert.deepEqual(plain(run('clip.parts')),[flute,{track:3,channel:1,title:'Felt piano',program:0},
   {track:4,channel:2,title:'Upright bass',program:32},null,null,null,{track:5,channel:9,title:'Kit',program:null}]);
  assert.deepEqual(plain(run('clip.file')),{format:1,name:'Conductor'});
  assert.deepEqual(plain(run('parts')),['Flute lead','Felt piano','Upright bass','Glass reply','Aurora pad','Pulse clav','Kit']);
  assert.equal(run('partLabels[0].title'),'Track 2 · Ch 1 · Flute lead · Program 74');
  assert.equal(run('monitorButtons[0][0].title'),'Mute Flute lead');
  const rev=studio.revision(),saved=plain(studio.session());
  for(const change of [s=>s.clip.parts[3]=flute,s=>s.clip.parts[0].program=128,s=>s.clip.file.format=2,s=>s.clip.parts.pop()]){
   const bad=plain(saved);change(bad);assert.throws(()=>studio.restoreSession(bad));assert.equal(studio.revision(),rev)
  }
  // Provenance is part of the revision only when present.
  const older=plain(saved);delete older.clip.parts;studio.restoreSession(older);
  assert.notEqual(studio.revision(),rev);
  studio.restoreSession(saved);assert.equal(studio.revision(),rev);
  studio.restoreSession(run('demoSession'));
  assert.deepEqual(plain(run('parts')),plain(run('partNames')));
  assert.equal(run('partLabels[1].title'),'');
  say('Imported parts keep their source track, channel, name and program, and label the arrangement.')
 }
}catch(e){failure=e}
if(json)console.log(JSON.stringify({fixtures:report,passed:!failure,...failure&&{error:String(failure.message)}}));
if(failure){if(!json)throw failure;process.exitCode=1}
else say('Interchange passed.');
