import fs from 'node:fs';
import {make} from './lib/engine.mjs';
import {openPage} from './lib/page.mjs';
import assert from 'node:assert/strict';

const {ids,ctx,run}=openPage();
const {session,restoreSession,propose,insert,set,apply}=ctx.midimancy;
const original=session();
for(const polish of [{power:1},{kit:{kick:[9,50,50,50,50]}},{character:{lead:[1,2]}}]){
 assert.throws(()=>restoreSession({...original,polish}),/Invalid Boost settings/);assert.deepEqual(session(),original)
}
const sorted=rows=>rows.map(row=>row.join(',')).sort();
const midi=run('midiBytes()');
const reimport=ctx.excerpt(ctx.parseMidi(midi),0,1,'Round trip');
assert.equal(reimport.clip.us,571429);
assert.deepEqual([...sorted(reimport.source)],sorted(original.source));
assert.equal(reimport.source.length,518);

assert.equal(propose([{id:17,ticks:342,pitch:74}]).length,1);
ids.approve.onclick();
insert('bell');
const score=original.score;
const automation={...score,Delay:[[0,10],[8,34],[32,10]]};
apply(automation);
set('Bass',0);
ids.auto.onclick();
run('monitorButtons[2][0].onclick();monitorButtons[5][0].onclick()');
ids.original.onclick();
const saved=session();
assert.deepEqual(saved.locks,[17]);
assert.equal(saved.tone,'bell');
assert.equal(saved.held[2],0);
assert.equal(saved.auto,false);
assert.deepEqual(saved.muted,[1]);
assert.deepEqual(saved.solo,[2]);
assert.deepEqual(saved.score,automation);
restoreSession(original);
assert.deepEqual(session(),original);
restoreSession(JSON.parse(JSON.stringify(saved)));
assert.deepEqual(session(),saved);
assert.deepEqual(structuredClone(run('notes')),saved.source);
ids.draft.onclick();
assert.equal(run('draft[17][0]'),342);
assert.equal(propose([{id:17,ticks:350,pitch:76}]).length,0);
// Sampled parts and pedals are saved only when used, and an instrument that is not
// installed keeps its place.
assert(!('samples' in session()));
{
 const plain=session(),with_=structuredClone(plain);with_.samples=Array(7).fill(null);with_.samples[4]={id:'pack-nylon',name:'Nylon Guitar',gain:-3};
 with_.polish={...with_.polish,pedal:{lead:[2,60,50,50,1]}};
 restoreSession(with_);assert.deepEqual(structuredClone(session().samples),with_.samples);assert.deepEqual(structuredClone(session().polish.pedal),with_.polish.pedal);
 assert.equal(run('partLabels[4].textContent'),'Nylon Guitar');assert.deepEqual(structuredClone(run('Object.keys(mainOptions())')).includes('samples'),false,'the synth plays until it is installed');
 // Trying a cartridge does not lose a sampled lead, and one synth leaves the other parts alone.
 run('restoreSampled(sampled.map((r,k)=>k<2?{id:"pack-harp",name:"Folk Harp",gain:-2}:null))');
 const kept=structuredClone(session().samples),silk=run('window.midimancy.silk');
 silk.ensemble();assert.equal(session().samples,undefined);silk.restore();assert.deepEqual(structuredClone(session().samples),kept);
 restoreSession(plain);assert.deepEqual(session(),plain)
}
const baseline=session();
for(const breakFile of [
 s=>s.version++,s=>s.source[0][0]=-1,s=>s.draft[17][1]++,s=>s.locks=[9999],
 s=>s.solo=[7],s=>s.held[0]=101,s=>s.tone='missing',s=>s.chosen=0,
 s=>s.samples=[null],s=>s.samples=Array(7).fill({id:'../x',name:'x',gain:0}),s=>s.samples=Array(7).fill({id:'x',name:'x',gain:99}),
 s=>s.polish={pedal:{lead:[4,0,0,0,0]}},s=>s.polish={pedal:{mix:[1,0,0,0,0]}},s=>s.score.Morph[0][0]=3,s=>s.score.Lead[1]=[1,4,8],s=>s.draft[1][2]++
]){
 const bad=session();breakFile(bad);assert.throws(()=>restoreSession(bad));assert.deepEqual(session(),baseline)
}

// Format 1 at 96 PPQ, one tempo track, running status, a program change,
// velocity-zero note-offs and a sustained bass crossing the left boundary.
function track(body){
 const events=[...body,0,255,47,0];
 return [77,84,114,107,0,0,0,events.length,...events]
}
const song=Uint8Array.from([77,84,104,100,0,0,0,6,0,1,0,3,0,96,
 ...track([0,255,81,3,7,161,32,0,255,88,4,4,2,24,8]),
 ...track([0,145,38,100,131,48,129,38,0]),
 ...track([0,255,3,4,76,101,97,100,0,192,1,131,0,144,91,80,48,91,0,0,94,99,48,94,0])]);
const parsed=ctx.parseMidi(song);
assert.match(parsed.lanes[1].label,/Lead/);
const clip=ctx.excerpt(parsed,1,2,'Excerpt');
assert.deepEqual(structuredClone(clip.source),[[0,240,91,80,0],[0,240,38,100,1],[240,240,94,99,0]]);
assert.equal(clip.clip.us,500000);
assert.throws(()=>ctx.excerpt(parsed,1,3,'Silent'),/silent/);
for(const n of [0,1,8,12,20,song.length-1])assert.throws(()=>ctx.parseMidi(song.slice(0,n)));
const bad=song.slice();bad[12]=128;assert.throws(()=>ctx.parseMidi(bad),/quarter/);
const file=(name,bytes)=>({target:{files:[{name,size:bytes.byteLength,arrayBuffer:async()=>bytes.buffer}]}});
ids.files.onclick();
await ids.songFile.onchange(file('Tune.mid',song));
ids.melody.value='1';ids.melody.onchange();ids.startBar.value=2;ids.startBar.oninput();
assert.equal(ids.loadClip.disabled,false);
assert.deepEqual(session(),baseline);
ids.loadClip.onclick();
assert.equal(ids.filePanel.open,false);
assert.equal(ids.tempo.textContent,120);
assert.equal(ids.suggest.disabled,true);
assert.equal(run('bpm()'),120);
assert.equal(propose([{id:0,ticks:0,pitch:92}]).length,1);
ids.approve.onclick();
const imported=session();assert.equal(imported.source[0][2],91);
assert.equal(imported.draft[0][2],92);
restoreSession(original);
ids.files.onclick();
await ids.songFile.onchange(file('my.midimancy.json',new TextEncoder().encode(JSON.stringify(imported))));
ids.loadClip.onclick();
assert.deepEqual(session(),imported);
assert.equal(ctx.parseMidi(run('midiBytes()')).us,500000);
const processor=make().instantiate(run('({notes,curves,held,auto,bpm:bpm()})'));
const out=[[new Float32Array(128),new Float32Array(128)]];
for(let i=0;i<375;i++)processor.process([],out);
assert(Math.abs(processor.beat-2)<1e-8);
console.log('Sessions, file controls, 518-note round trip, multitrack excerpt and tempo passed.');

// Large projects can be reduced to a deliberate seven-part arrangement.
const large={division:480,us:600000,lanes:Array.from({length:12},(_,i)=>({
 channel:i,events:[[0,18000,40+i,88]],label:'Part '+i
}))};
const subset=ctx.excerpt(large,11,1,'Large',[1,-1,7,3,4,9]);
assert.deepEqual(structuredClone(subset.source.map(n=>[n[2],n[4]])),[[51,0],[41,1],[47,3],[43,4],[44,5],[49,6]]);
assert(subset.source.every(n=>n[1]===15360));
assert.throws(()=>ctx.excerpt(large,0,1,'Duplicate',[1,1,2,3,4,9]),/only one part/);
restoreSession(original);
run('beat=8');
ids.auto.onclick();
const paused=session();
assert.equal(paused.frozen[0],43);
restoreSession(paused);
assert.equal(run('targets(0)[0]'),43);
assert.equal(run('targets(27)[0]'),43);
ids.auto.onclick();
assert.equal(run('targets(0)[0]'),8);
ids.undo.onclick();
assert.deepEqual(session(),paused);
console.log('Part selection, right-edge trimming and paused automation passed.');

// Optional local songs exercise the complete picker without bundling recordings.
for(const fileName of process.argv.slice(2)){
 const bytes=new Uint8Array(fs.readFileSync(fileName));
 ids.files.onclick();
 await ids.songFile.onchange(file(fileName.split('/').at(-1),bytes));
 assert.equal(ids.loadClip.disabled,false,ids.fileStatus.textContent);
 const summary=ids.fileStatus.textContent;
 ids.loadClip.onclick();
 assert.equal(ids.filePanel.open,false);
 const selected=session();
 assert(selected.clip.imported);
 const revision=ctx.midimancy.revision();
 restoreSession(original);
 restoreSession(JSON.parse(JSON.stringify(selected)));
 assert.equal(ctx.midimancy.revision(),revision);
 assert.deepEqual(session(),selected);
 const exported=ctx.parseMidi(run('midiBytes()'));
 assert.equal(exported.lanes.reduce((count,lane)=>count+lane.events.length,0),selected.draft.length);
 console.log(summary+' · reopened and exported');
}

// Silk banks are a backwards-compatible extension of session v1.
const beforeSilk=session();
const sounds=ctx.midimancy.silk;
const preset=JSON.parse(fs.readFileSync('Banks/Moon Pool.json','utf8'));
sounds.recall(preset);
const withSilk=session(),revSilk=ctx.midimancy.revision();
assert.deepEqual(withSilk.silk,preset);
assert.equal(withSilk.tone,'mistral');
sounds.set('nacre',[22,64,57,61,39,50,20,43]);
assert.notEqual(ctx.midimancy.revision(),revSilk);
restoreSession(JSON.parse(JSON.stringify(withSilk)));
assert.deepEqual(session(),withSilk);
assert.equal(ctx.midimancy.revision(),revSilk);
for(const change of [s=>s.silk.settings.cedar[7]=150,s=>s.silk.routes[2]='orbit',s=>s.silk.lead='jet']){
 const bad=structuredClone(withSilk);change(bad);
 assert.throws(()=>restoreSession(bad));
 assert.deepEqual(session(),withSilk)
}
// Sessions can carry both the retired row and its successor. An assigned
// retired voice keeps its controls, and the original input remains intact.
const older=structuredClone(withSilk);
older.tone=older.silk.lead='zephyr';
older.silk.routes=[null,'velour','kinetik','lumen','aether','brook'];
older.silk.selected='aether';
const replacements={brook:'cedar',kinetik:'caldera',aether:'nacre',zephyr:'mistral'};
for(const [i,id] of Object.keys(replacements).entries()){
 older.silk.settings[id]=[23+i,75,34,12,88,12,11,44];older.silk.layers[id]=true
}
restoreSession(older);
const converted=session();
assert.equal(converted.tone,'mistral');
assert.equal(converted.silk.selected,'nacre');
assert.deepEqual(Array.from(converted.silk.routes),[null,'velour','caldera','lumen','nacre','cedar']);
for(const [old,id] of Object.entries(replacements)){
 assert.deepEqual(converted.silk.settings[id],older.silk.settings[old]);
 assert.equal(converted.silk.layers[id],true);
 assert(!(old in converted.silk.settings))
}
assert.equal(older.tone,'zephyr');
restoreSession(converted);
assert.deepEqual(session(),converted);
older.silk.settings.kinetik[0]=101;
assert.throws(()=>restoreSession(older));
assert.deepEqual(session(),converted);
const legacy=structuredClone(beforeSilk);delete legacy.silk;
restoreSession(legacy);
assert(session().silk.routes.every(x=>x===null));
assert(session().silk.layers.nacre===false);
assert.equal(session().tone,legacy.tone);
console.log('Silk session round trip, revision, transactional validation and legacy defaults passed.');
