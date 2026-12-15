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

 // 8. Spectrum review flags: trace.py marks each note with its source time and flags the uncertain ones.
 {
  const {writeSmf}=await import('./gauntlet/smf.mjs');
  const text=(tick,words)=>({tick,order:-1,data:[0xff,1,words.length,...Buffer.from(words)]});
  const tone=(tick,len,pitch)=>[{tick,order:1,data:[0x90,pitch,80]},{tick:tick+len,order:0,data:[0x80,pitch,0]}];
  let lead=writeSmf({format:0,tracks:[[{tick:0,order:-2,data:[0xff,0x51,3,0x08,0xb8,0x15]},text(0,'source @0.0200'),...tone(0,420,64),
   text(480,'flag: check @0.5700'),...tone(480,420,67),text(960,'flag: no peak @1.1200'),...tone(960,700,71),text(1700,'Verse')]]});
  // Prefer a real trace when Python and FFmpeg are present.
  const {spawnSync}=await import('node:child_process'),os=await import('node:os'),path=await import('node:path');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'trace-')),rate=44100,pcm=Buffer.alloc(2*rate*2);
  for(let i=0;i<2*rate;i++){const t=i/rate,f=t<.55?329.63:t<1.1?392:493.88;pcm.writeInt16LE(Math.round(9000*Math.sin(2*Math.PI*f*t)),2*i)}
  const header=Buffer.alloc(44);header.write('RIFF',0);header.writeUInt32LE(36+pcm.length,4);header.write('WAVEfmt ',8);
  header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22);header.writeUInt32LE(rate,24);header.writeUInt32LE(2*rate,28);
  header.writeUInt16LE(2,32);header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(pcm.length,40);
  fs.writeFileSync(path.join(dir,'tone.wav'),Buffer.concat([header,pcm]));fs.writeFileSync(path.join(dir,'lead.txt'),'0.02 64 0.52\n0.57 67 1.07 *\n1.12 71 1.95\n');
  const trace=spawnSync('python3',[new URL('../spectrum/trace.py',import.meta.url).pathname,'tone.wav','--start','0','--length','2','--bpm','105','--notes','lead.txt','--out','.'],{cwd:dir,encoding:'utf8'});
  const traced=trace.status===0&&fs.existsSync(path.join(dir,'Lead.mid'))?new Uint8Array(fs.readFileSync(path.join(dir,'Lead.mid'))):null;
  fs.rmSync(dir,{recursive:true,force:true});
  if(traced){
   assert((await load('Lead.mid',traced)).imported);
   assert.deepEqual(plain(studio.read().lead.map(n=>[n.flag,n.sourceSeconds])),[[null,.02],['check',.57],[null,1.12]]);
   assert.match(ids.count.textContent,/1 flagged/)
  }else say('trace.py skipped: '+(trace.error?.message||trace.stderr.trim().split('\n').at(-1)));
  const loaded=await load('Lead.mid',lead);
  assert(loaded.imported);assert.match(loaded.summary,/Drops: 1 text\./);
  const read=()=>plain(studio.read().lead.map(n=>[n.flag,n.sourceSeconds]));
  assert.deepEqual(read(),[[null,.02],['check',.57],['no peak',1.12]]);
  assert.match(ids.count.textContent,/2 flagged/);
  run('chosen=lead[2];renderReview()');
  assert.match(ids.noteInfo.textContent,/Flag: no peak   ·   1\.12 s in source/);
  const rev=studio.revision(),saved=plain(studio.session());
  assert.deepEqual(saved.flags[2],{reason:'no peak',sourceSeconds:1.12});
  // Approving answers the flag. Undo restores it.
  ids.approve.onclick();
  assert.deepEqual(read()[2],[null,1.12]);assert.match(ids.count.textContent,/1 flagged/);
  ids.undo.onclick();
  assert.deepEqual(read()[2],['no peak',1.12]);
  studio.restoreSession(plain(saved));assert.deepEqual(plain(studio.session()),saved);assert.equal(studio.revision(),rev);
  // Export writes the marks back, so the next import sees the same flags.
  const back=ctx.parseMidi(exported());
  assert.deepEqual(plain(ctx.excerpt(back,0,1,'Again').flags),saved.flags);
  for(const change of [s=>s.flags[99]={reason:'check',sourceSeconds:1},s=>s.flags[1].reason='',s=>s.flags[1].sourceSeconds=-1,s=>s.flags=[]]){
   const bad=plain(saved);change(bad);assert.throws(()=>studio.restoreSession(bad),/flags/)
  }
  studio.restoreSession(run('demoSession'));
  assert('flag' in studio.read().lead[0]);assert.equal(studio.read().lead[0].flag,null);
  assert(!('flags' in studio.session()));
  say('Spectrum review flags import, show, clear on approval, undo and survive sessions.')
 }

 // 9. Revision lineage: accepted replies and suggestions record where each take came from.
 {
  studio.restoreSession(run('demoSession'));
  const start=studio.revision();
  ids.reply.value=JSON.stringify({revision:start,edits:[{id:17,ticks:342,pitch:74}]});ids.reply.oninput();ids.inspect.onclick();ids.accept.onclick();
  const accepted=studio.revision();
  assert.notEqual(accepted,start);
  assert.deepEqual(plain(studio.history()),[{id:accepted,parent:start,seed:null,kind:'edits'}]);
  ids.suggest.onclick();
  const suggested=studio.revision();
  assert.deepEqual(plain(studio.history()[1]),{id:suggested,parent:accepted,seed:0,kind:'suggest'});
  const score=plain(studio.read().score);score.Delay=[[0,20],[32,20]];
  ids.reply.value=JSON.stringify({revision:suggested,score});ids.reply.oninput();ids.inspect.onclick();ids.accept.onclick();
  assert.equal(studio.history()[2].kind,'score');
  // The lineage is not part of the revision, and it survives a session.
  const saved=plain(studio.session()),rev=studio.revision();
  assert.equal(saved.lineage.length,3);
  const without=plain(saved);delete without.lineage;studio.restoreSession(without);assert.equal(studio.revision(),rev);
  studio.restoreSession(saved);assert.deepEqual(plain(studio.history()),saved.lineage);
  for(const change of [s=>s.lineage[0].id='nope',s=>s.lineage[1].kind='merge',s=>s.lineage[1].seed=-1,s=>s.lineage={}]){
   const bad=plain(saved);change(bad);assert.throws(()=>studio.restoreSession(bad),/lineage/)
  }
  // Undo trims the lineage with the take it undoes.
  studio.restoreSession(run('demoSession'));
  ids.reply.value=JSON.stringify({revision:start,edits:[{id:17,ticks:342,pitch:74}]});ids.reply.oninput();ids.inspect.onclick();ids.accept.onclick();
  ids.suggest.onclick();assert.equal(studio.history().length,2);
  ids.undo.onclick();assert.equal(studio.history().length,1);
  ids.undo.onclick();assert.equal(studio.history().length,0);
  assert.equal(studio.revision(),start);assert(!('lineage' in studio.session()));
  say('Revision lineage records accepted replies and suggestions, survives sessions and follows undo.')
 }

 // 10. Text events that only start like a review marker. A marker is at most 64 bytes, so longer text is counted, never decoded whole.
 {
  const vlq=x=>{const a=[x&127];while(x>>=7)a.unshift(x&127|128);return a};
  // One note after the text. Buffers, because a 200 kB text is too long to spread into an array.
  const marked=words=>{
   const body=Buffer.concat([Buffer.from([0,0xff,1,...vlq(words.length)]),Buffer.from(words),Buffer.from([0,0x90,64,80,0x83,0x24,0x80,64,0,0,0xff,0x2f,0])]),size=Buffer.alloc(4);
   size.writeUInt32BE(body.length);return new Uint8Array(Buffer.concat([Buffer.from('MThd'),Buffer.from([0,0,0,6,0,0,0,1,1,224]),Buffer.from('MTrk'),size,body]))
  };
  for(const words of ['source @1.'+'5'.repeat(55),'flag: check @2.'+'0'.repeat(48)+'zz','source @1.5'+'0'.repeat(200000)]){
   const song=ctx.parseMidi(marked(words));
   assert.deepEqual(plain(song.lanes[0].events),[[0,420,64,80]],words.length+' bytes');
   assert.deepEqual(plain(song.dropped),{text:1})
  }
  // Exactly 64 bytes is still a marker.
  assert.deepEqual(plain(ctx.parseMidi(marked('flag: check @'+'1'.repeat(6)+'.'+'5'.repeat(44))).lanes[0].events[0][4]),{reason:'check',sourceSeconds:+('1'.repeat(6)+'.'+'5'.repeat(44))});
  // Running status survives a meta or SysEx event between channel messages. A track cannot open with it.
  const track=body=>{const b=[...body,0,255,47,0];return Uint8Array.from([77,84,104,100,0,0,0,6,0,0,0,1,1,224,77,84,114,107,0,0,0,b.length,...b])};
  const song=ctx.parseMidi(track([0,0x90,60,90,0,0xff,1,1,65,96,60,0,0,62,90,0,0xf0,1,0xf7,96,62,0]));
  assert.deepEqual(plain(song.lanes[0].events),[[0,96,60,90],[96,192,62,90]]);
  assert.deepEqual(plain(song.dropped),{text:1,SysEx:1});
  assert.throws(()=>ctx.parseMidi(track([0,0xff,1,1,65,0,60,90])),/Invalid running status/);
  say('Long text events that start like a review flag are counted as text. Running status survives meta and SysEx events.')
 }

 // 11. Flags on a lead chord. trace.py writes every marker at a tick before its note-ons; each note takes its own.
 {
  const {writeSmf}=await import('./gauntlet/smf.mjs');
  const text=(tick,words)=>({tick,order:-1,data:[0xff,1,words.length,...Buffer.from(words)]});
  const tone=(tick,len,pitch)=>[{tick,order:1,data:[0x90,pitch,80]},{tick:tick+len,order:0,data:[0x80,pitch,0]}];
  const chord=writeSmf({format:1,tracks:[[{tick:0,order:-2,data:[0xff,0x51,3,0x07,0xa1,0x20]}],
   [text(0,'flag: low @1.0000'),text(0,'flag: octave @1.0000'),...tone(0,480,60),...tone(0,480,64),text(960,'source @2.0000'),...tone(960,480,67)]]});
  const read=()=>plain(studio.read().lead.map(n=>[n.pitch,n.flag,n.sourceSeconds])).sort((a,b)=>a[0]-b[0]);
  const want=[[60,'low',1],[64,'octave',1],[67,null,2]];
  assert((await load('chord.mid',chord)).imported);
  assert.deepEqual(read(),want);
  // Export writes each marker just before its own note-on, so the flags come back on the same notes.
  assert((await load('chord-again.mid',exported())).imported);
  assert.deepEqual(read(),want);
  // A chord note without a marker does not take its neighbour's.
  const saved=plain(studio.session()),low=Object.keys(saved.flags).find(id=>saved.flags[id].reason==='low');
  delete saved.flags[low];studio.restoreSession(saved);
  assert((await load('chord-partial.mid',exported())).imported);
  assert.deepEqual(read(),[[60,null,null],[64,'octave',1],[67,null,2]]);
  // Flags are part of the revision. Approve then Unlock answers a flag, so the take and its export differ.
  assert((await load('chord.mid',chord)).imported);
  const rev=studio.revision(),bytes=exported();
  run('chosen=lead.find(i=>flags[i].reason==="octave")');ids.approve.onclick();ids.approve.onclick();
  assert.equal(run('locks.size'),0);assert.notDeepEqual(exported(),bytes);assert.notEqual(studio.revision(),rev);
  ids.undo.onclick();ids.undo.onclick();
  assert.deepEqual(exported(),bytes);assert.equal(studio.revision(),rev);
  studio.restoreSession(plain(studio.session()));assert.equal(studio.revision(),rev);
  say('Each note of a flagged lead chord keeps its own flag through export and import, and flags move the revision.')
 }

 // 12. A lineage at its 256-entry cap still follows undo. A reply that applies nothing adds no entry.
 {
  studio.restoreSession(run('demoSession'));
  const start=studio.revision(),full=plain(studio.session());
  full.lineage=Array.from({length:256},(_,i)=>({id:i.toString(16).padStart(16,'0'),parent:start,seed:null,kind:'edits'}));
  studio.restoreSession(full);
  ids.suggest.onclick();
  assert.equal(studio.history().length,256);assert.equal(studio.history().at(-1).kind,'suggest');
  ids.undo.onclick();
  assert.equal(studio.revision(),start);
  assert.deepEqual(plain(studio.history()),full.lineage.slice(1));
  // Review and accept check the same rules, so only a stub can make the apply step change nothing.
  ids.reply.value=JSON.stringify({revision:start,edits:[{id:17,ticks:342,pitch:74}]});ids.reply.oninput();ids.inspect.onclick();
  run('var realPropose=propose;propose=()=>[]');
  try{ids.accept.onclick()}finally{run('propose=realPropose')}
  assert.equal(studio.revision(),start);assert.equal(studio.history().length,255);
  studio.restoreSession(run('demoSession'));
  say('Undo trims the lineage at its cap, and a reply that changes nothing is not recorded.')
 }

 // 13. The cartridge Preview plays the lead as Play does: through performed(), with bends and modulation.
 {
  assert((await load('expressive.mid',all['expressive.mid'])).imported);
  let heard=null;
  const param={setValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){},setTargetAtTime(){}};
  Object.assign(ctx,{setTimeout:()=>0,clearTimeout(){},Blob:class{},URL:{createObjectURL:()=>'',revokeObjectURL(){}},
   AudioContext:class{currentTime=0;destination={};audioWorklet={addModule:async()=>{}};async resume(){};async suspend(){};async close(){};
    createGain(){return {gain:param,connect(){},disconnect(){}}}},
   AudioWorkletNode:class{constructor(_,name,o){heard=o.processorOptions;this.port={postMessage(){}}};connect(){};disconnect(){}}});
  run('page=0;chooseCart(1)');await run('audition()');
  assert(heard,ids.status.textContent);
  const want=plain(run('performed(notes).filter(n=>n[4]===0&&n[0]<1920)'));
  assert.deepEqual(plain(heard.notes),want);
  assert(want.some(n=>n[5]?.vib>1),'The first bar of the flute lead carries modulation');
  run('stopPreview();seat(false,false)');
  say('The cartridge Preview hears pedal, expression, bends and modulation like Play.')
 }

 // 14. The Silk WAV export and its play clock follow an imported tempo map, as the engine does.
 {
  ctx.createLoom=new Function(engine+';return createLoom')();
  assert((await load('tempo-map.mid',all['tempo-map.mid'])).imported);
  // The Current V4 mix scene: 32 beats and six more for the last chord to decay.
  const options=run('({...mainOptions(),once:true,duration:38,curves:curves.map(c=>[...c,[38,c.at(-1)[1]]])})');
  // Slow to fast: 16 beats at 96 BPM are 10 s, then 22 beats at 120 BPM are 11 s (not 23.75 s at 96).
  assert.equal(ctx.silkSeconds(options,38),21);
  // Fast to slow: 16 beats at 120 BPM are 8 s, then 22 beats at 60 BPM are 22 s (not 19 s at 120).
  assert.equal(ctx.silkSeconds({bpm:120,tempos:[[0,500000],[7680,1000000]]},38),30);
  assert.equal(ctx.silkSeconds({bpm:105},38),38*60/105);
  const rate=8000,wav=await ctx.silkWave(options,null,rate),frames=new DataView(wav).getUint32(40,true)/6;
  assert.equal(frames,21*rate);
  // The engine reaches its last beat in the same time.
  const Offline=ctx.createLoom(rate,class{port={postMessage(){}}},()=>{}),proc=new Offline({processorOptions:options});
  const out=[[new Float32Array(128),new Float32Array(128)]];let played=0;
  while(proc.process([],out)!==false&&played<rate*60)played+=128;
  assert(Math.abs(played-frames)<=128,played+' frames played, '+frames+' written');
  say('The Silk WAV export and its clock follow the tempo map.')
 }
}catch(e){failure=e}
if(json)console.log(JSON.stringify({fixtures:report,edges,passed:!failure,...failure&&{error:String(failure.message)}}));
if(failure){if(!json)throw failure;process.exitCode=1}
else say('Interchange passed.');
