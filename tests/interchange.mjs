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
const report={},edges={};
// Import, export and compare. The diff comes from the independent reader.
async function roundTrip(name,bytes,options){
 const loaded=await load(name,bytes,options);
 const entry={imported:loaded.imported,status:loaded.status,unsupported:loaded.summary};
 if(!loaded.imported)return {entry};
 const out=exported(),diff=diffSmf(readSmf(bytes),readSmf(out));
 const rev=studio.revision();studio.restoreSession(plain(studio.session()));
 Object.assign(entry,{notesExact:diff.notes.exact,notesIn:diff.notes.in,notesOut:diff.notes.out,events:diff.events,
  tempoMapIn:diff.tempoMap.in,tempoMapOut:diff.tempoMap.out,trackNamesIn:diff.trackNames.in,trackNamesOut:diff.trackNames.out,
  format:diff.format,division:diff.division,revisionStable:studio.revision()===rev});
 return {entry,diff,out}
}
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
  // A note that crosses the change is measured at its starting tempo: 680 ticks at 96 BPM, then 680 at 120.
  assert(Math.abs(run('performed([[7000,1360,60,100,3]])[0][1]')-1224)<1e-9);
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
  assert.equal(run('partLabels[6].textContent'),'Kit');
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

 // 4. Pedal, modulation, expression and bends stay with their parts and reach the engine.
 {
  assert((await load('expressive.mid',all['expressive.mid'])).imported);
  const controls=plain(run('clip.controls')),size=(k,kind)=>controls[k]?.[kind]?.length??0;
  assert.deepEqual([size(0,'modulation'),size(0,'bend'),size(1,'sustain'),size(2,'expression')],[33,8,17,16]);
  assert.deepEqual([controls[3],controls[6]],[null,null]);
  assert.deepEqual(controls[1].sustain.slice(-2),[[13460,127],[15360,0]]);
  // The state in force before the window opens it.
  assert.deepEqual(plain(run('windowControls({sustain:[[0,127],[500,0]],bend:[[10,300]],expression:[[0,127]]},100,1000,t=>t-100)')),
   {sustain:[[0,127],[400,0]],bend:[[0,300]]});
  const heard=plain(run('performed(notes)')),stored=plain(run('notes'));
  assert.equal(heard.length,stored.length);
  assert(stored.every(n=>n.length===5),'Stored notes keep five fields');
  const find=(list,t,pitch,k)=>list.find(n=>n[0]===t&&n[2]===pitch&&n[4]===k);
  // A held pedal carries the chord to the release on the next bar line.
  assert.deepEqual([find(stored,0,52,1)[1],find(heard,0,52,1)[1]],[1840,1920]);
  // CC11 70 then 110 shapes the bass velocities.
  assert.deepEqual([0,480,960].map(t=>find(heard,t,40,2)[3]),[53,43,68]);
  // Modulation deepens vibrato. A bend at the attack scoops into the note.
  assert.deepEqual(find(heard,0,64,0)[5],{bend:0,vib:1+80/127});
  assert.equal(find(heard,1920,72,0)[5].bend,-1200/8192*200);
  // Imported expression is audible through a Silk lead.
  studio.insert('ember');
  let Engine;
  vm.runInNewContext(engine,{sampleRate:48000,registerProcessor:(_,ctor)=>Engine=ctor,AudioWorkletProcessor:class{port={postMessage(){}}}});
  const render=options=>{
   const proc=new Engine({processorOptions:options}),out=[[new Float32Array(128),new Float32Array(128)]],pcm=[];
   for(let i=0;i<1.5*48000/128;i++){proc.process([],out);pcm.push(...out[0][0])}
   return pcm
  };
  const options=run('mainOptions()'),plainTake=render({...options,notes:run('notes.map(n=>n.slice())')}),expressive=render(options);
  assert.equal(options.tone,'ember');
  assert(expressive.some((x,i)=>Math.abs(x-plainTake[i])>1e-3),'Controllers change the Silk lead');
  const rev=studio.revision(),saved=plain(studio.session());
  for(const change of [s=>s.clip.controls[0].bend[0][1]=9000,s=>s.clip.controls[1].sostenuto=[[0,127]],s=>s.clip.controls[1].sustain.reverse(),
   s=>s.clip.controls[2]={},s=>s.clip.controls[0].modulation[0][0]=15361]){
   const bad=plain(saved);change(bad);assert.throws(()=>studio.restoreSession(bad),/controller/);assert.equal(studio.revision(),rev)
  }
  studio.restoreSession(saved);assert.equal(studio.revision(),rev);
  say('Pedal, modulation, expression and bends are kept per part and shape playback.')
 }

 // 5. Export: format 1 with a conductor track and one named track per part; format 0 sources stay format 0.
 {
  for(const [name,bytes] of Object.entries(fixtures())){
   const {entry,out}=await roundTrip(name,bytes);report[name]=entry;
   assert(entry.imported,name+': '+entry.status);
   assert.equal(entry.notesExact,entry.notesIn,name+' notes');
   assert.equal(entry.notesIn,169);assert.equal(entry.notesOut,169);
   for(const [kind,{in:a,out:b}] of Object.entries(entry.events))assert.equal(b,a,name+' '+kind);
   assert.deepEqual(entry.tempoMapOut,entry.tempoMapIn,name+' tempo map');
   assert.deepEqual(entry.trackNamesOut,entry.trackNamesIn,name+' track names');
   assert.deepEqual(entry.format,[name==='format0.mid'?0:1,name==='format0.mid'?0:1]);
   assert(entry.revisionStable,name+' revision');
   // Programs match part by part, and every part's controllers sit on its own channel.
   const src=readSmf(bytes),dst=readSmf(out),programs=smf=>smf.tracks.flatMap(t=>t.events.filter(e=>e.kind==='program').map(e=>[e.ch,e.program]));
   assert.deepEqual(programs(dst),programs(src));
   const controllers=smf=>smf.tracks.flatMap(t=>t.events.filter(e=>e.kind==='cc'||e.kind==='bend').map(e=>[e.tick,e.ch,e.cc??'bend',e.value])).sort().join();
   assert.equal(controllers(dst),controllers(src))
  }
  assert.deepEqual(report['tempo-map.mid'].tempoMapOut,[[0,96],[7680,120]]);
  // The V4 draft: a conductor and seven parts, built-in names and programs, lane 0 as the lead.
  studio.restoreSession(run('demoSession'));
  const v4=readSmf(exported());
  assert.equal(v4.format,1);
  assert.deepEqual(v4.tracks.map(t=>t.name),['Duath Maethor V4',...plain(run('partNames'))]);
  assert.deepEqual(v4.tracks.flatMap(t=>t.events.filter(e=>e.kind==='program').map(e=>e.program)),[81,4,38,10,89,7]);
  assert.deepEqual(v4.tracks[0].events.filter(e=>e.kind==='tempo').map(e=>e.us),[571429]);
  const again=ctx.excerpt(ctx.parseMidi(exported()),0,1,'Round trip');
  assert.deepEqual(plain(again.source).map(String).sort(),plain(run('source')).map(String).sort());
  // The pickup fixture exports its eight 4/4 bars from bar 2 at tick 0.
  const pickup=await roundTrip('pickup-meter.mid',all['pickup-meter.mid']);edges['pickup-meter.mid']=pickup.entry;
  assert.deepEqual(pickup.entry.events.meter,{in:3,out:1});
  assert.equal(pickup.entry.notesOut,169);
  const late=await roundTrip('late-tempo.mid',all['late-tempo.mid']);edges['late-tempo.mid']=late.entry;
  assert.deepEqual([late.entry.tempoMapIn,late.entry.tempoMapOut],[[[96,96]],[[0,120],[96,96]]]);
  assert.equal(late.entry.notesExact,169);
  say('Exports keep notes, tempo maps, meters, programs, controllers, bends, track names and format.')
 }

 // 6. The import panel says what it keeps and counts what it drops.
 {
  assert.equal(report['expressive.mid'].unsupported,'Keeps one tempo, 17 sustain, 33 modulation, 16 expression and 8 bend events, 3 programs and 4 track names. Drops: 0 events.');
  assert.match(report['tempo-map.mid'].unsupported,/^Keeps the tempo map \(1 change\), 17 sustain/);
  const odd=await load('unsupported.mid',all['unsupported.mid']);
  assert(odd.imported,odd.status);
  assert.equal(odd.summary,'Keeps one tempo, 17 sustain, 33 modulation, 16 expression and 8 bend events, 3 programs and 4 track names. '+
   'Drops: 2 CC7 volume, 1 marker, 1 SysEx, 1 aftertouch, 1 channel pressure.');
  // The reference reader does not skip unknown chunks, so it reads the file without one.
  const bytes=all['unsupported.mid'],plainFile=Uint8Array.from([...bytes.subarray(0,14),...bytes.subarray(26)]);
  const diff=diffSmf(readSmf(plainFile),readSmf(exported()));
  edges['unsupported.mid']={imported:true,unsupported:odd.summary,notesExact:diff.notes.exact,notesIn:diff.notes.in,events:diff.events};
  assert.equal(diff.notes.exact,169);
  assert.deepEqual(diff.events.otherCC,{in:2,out:0});
  // Choosing another bar refreshes the summary. A bar that cannot load clears it.
  ids.files.onclick();await ids.songFile.onchange(file('tempo-map.mid',all['tempo-map.mid']));
  assert.match(ids.unsupported.textContent,/tempo map \(1 change\)/);
  ids.startBar.value=5;ids.startBar.oninput();
  assert.match(ids.unsupported.textContent,/^Keeps one tempo, 9 sustain/);
  ids.startBar.value=9;ids.startBar.oninput();
  assert.equal(ids.unsupported.textContent,'');
  ids.filePanel.close();
  say('The import panel lists what is kept and counts what is dropped.')
 }

 // 7. Revision IDs recorded before tempo maps, provenance and controllers existed do not move.
 {
  const before={demo:'2b51e636a2421fa2',proposed:'b26243c9470bd795',approved:'69899119a3f49f25',bell:'a875df3546d949c1',
   held:'bbc571ee042f3d72',paused:'900423e9ff6f5575',suggested:'86adf23c4a790268',moonPool:'a73b58b2e1af30d6',tune:'9220dcf79f480e53'};
  const now={};
  studio.restoreSession(run('demoSession'));now.demo=studio.revision();
  studio.propose([{id:17,ticks:342,pitch:74}]);now.proposed=studio.revision();
  ids.approve.onclick();now.approved=studio.revision();
  studio.insert('bell');now.bell=studio.revision();
  studio.set('Bass',0);now.held=studio.revision();
  ids.auto.onclick();now.paused=studio.revision();
  run('propose(proposal())');now.suggested=studio.revision();
  studio.restoreSession(run('demoSession'));
  studio.silk.recall(JSON.parse(fs.readFileSync(new URL('../Banks/Moon Pool.json',import.meta.url),'utf8')));now.moonPool=studio.revision();
  studio.restoreSession(run('demoSession'));
  // The excerpt from session-test.mjs, saved by a build without the new optional fields.
  const track=body=>{const events=[...body,0,255,47,0];return [77,84,114,107,0,0,0,events.length,...events]};
  const song=Uint8Array.from([77,84,104,100,0,0,0,6,0,1,0,3,0,96,
   ...track([0,255,81,3,7,161,32,0,255,88,4,4,2,24,8]),
   ...track([0,145,38,100,131,48,129,38,0]),
   ...track([0,255,3,4,76,101,97,100,0,192,1,131,0,144,91,80,48,91,0,0,94,99,48,94,0])]);
  const older=plain(ctx.excerpt(ctx.parseMidi(song),1,2,'Excerpt'));
  assert.deepEqual(Object.keys(older.clip),['title','bar','us','imported','parts','file']);
  delete older.clip.parts;delete older.clip.file;
  studio.restoreSession(older);now.tune=studio.revision();
  assert.deepEqual(now,before);
  studio.restoreSession(run('demoSession'));
  say('Revision IDs from earlier builds are unchanged.')
 }
}catch(e){failure=e}
if(json)console.log(JSON.stringify({fixtures:report,edges,passed:!failure,...failure&&{error:String(failure.message)}}));
if(failure){if(!json)throw failure;process.exitCode=1}
else say('Interchange passed.');
