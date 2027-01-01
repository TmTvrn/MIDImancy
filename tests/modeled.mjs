// Modeled instruments on the page: sessions, older files, the part they take over, and
// the pedals of an imported song.
import assert from 'node:assert/strict';
import {openPage} from './lib/page.mjs';
const {run}=openPage({setTimeout:()=>0,AbortController,Worker:class{},Option:class{}},ids=>{ids.noteHow.replaceChildren=()=>{}}),plain=x=>JSON.parse(JSON.stringify(x));
const factory=plain(run('session()'));assert(!('instruments' in factory),'A session without one keeps its older form');
// The module stays away here, so the synths keep their parts and the page says so.
run('bloodReady.set("piano",Promise.reject(Error("No module.")));bloodReady.get("piano").catch(()=>{})');
await run('midimancy.instruments.set(1,{id:"felt_upright",knobs:{0:.25},touch:1.3,frozen:true})');
assert.equal(run('partLabels[1].textContent'),'Felt Upright');assert.match(run('$("status").textContent'),/No module.*synths/);assert.equal(run('JSON.stringify(modeledPlay())'),'{}');
const saved=plain(run('session()')),row=saved.instruments[1];
assert.deepEqual(row,{id:'felt_upright',preset:3,room:1,mix:null,gain:0,touch:1.3,knobs:{0:.25},frozen:true});
// Opening an older file gives the part back. Opening the newer one restores it.
run('restoreSession('+JSON.stringify(factory)+')');assert.equal(run('modeled.some(Boolean)'),false);assert.deepEqual(plain(run('session()')),factory);
run('restoreSession('+JSON.stringify(saved)+')');assert.deepEqual(plain(run('session()')),saved);
const bad=(edit)=>{const s=structuredClone(saved);edit(s);assert.throws(()=>run('validateSession('+JSON.stringify(s)+')'),/Invalid modeled/)};
bad(s=>{s.instruments[1].id='grand'});bad(s=>{s.instruments[6]=row});bad(s=>{s.instruments[1].knobs={0:7}});bad(s=>{s.instruments.pop()});bad(s=>{s.samples=Array(7).fill(null);s.samples[1]={id:'x',name:'X',gain:0}});
// A Silk sound or a sample takes the part back.
run('clearSampled([1])');assert.equal(run('modeled[1]'),null);
// Sostenuto and the soft pedal survive an import, and a piano plays them as pedals.
const song=run(`(()=>{const e=[[0,480,60,100],[480,960,64,90]];return excerpt({format:1,division:480,us:500000,tempos:[[0,500000]],meters:[],name:'',lanes:[
 {track:1,channel:0,title:'Lead',program:0,controls:{},events:e},{track:2,channel:1,title:'Piano',program:0,controls:{sustain:[[0,127],[900,40],[1400,0]],sostenuto:[[10,127]],soft:[[0,127]]},events:e}]},0,1,'Pedals')})()`);
run('restoreSession('+JSON.stringify(song)+')');
assert.deepEqual(plain(run('pedalCurves(1)')),{64:[[0,127],[900,40],[1400,0]],66:[[10,127]],67:[[0,127]]});
assert.equal(run('performed(notes).find(n=>n[4]===1)[1]'),900,'A synth holds the note to the pedal');
run('pianoTrouble="";pianoModule={};modeled[1]=freshPiano("jazz_grand")');
assert.equal(run('performed(notes).find(n=>n[4]===1)[1]'),480,'A piano lifts the key and holds the pedal');
assert.equal(run('modeledPlay().pianos.routes[1].id'),'jazz_grand');
// A stem is good until something it was made from moves. Its level is not part of it.
run('modeled[1].frozen=true;stemsReady.set(1,{key:stemKey(1,48000),left:new Float32Array(2),right:new Float32Array(2),rate:48000})');
assert.equal(run('modeledPlay().pianos.routes[1]'),null);assert(run('modeledPlay().stems[1]'));
run('modeled[1].gain=-3');assert.equal(run('modeledPlay().stems[1].gain'),-3);
run('modeled[1].knobs[0]=.1');assert.equal(run('modeledPlay().pianos.routes[1].knobs[0]'),.1);assert(!run('modeledPlay().stems'));
// Rendered instruments come from the catalog. The six pianos in it stay live, and no ID means two things.
assert.equal(run('catalogList.instruments.filter(x=>catalogOf(x.id)).length'),68);
assert.equal(run('new Set([...catalogList.instruments,...catalogList.kits].map(x=>x.id)).size'),83);
run('bloodReady.set("catalog",Promise.reject(Error("No module.")));bloodReady.get("catalog").catch(()=>{})');
run('restoreSession('+JSON.stringify(factory)+')');
await run('midimancy.instruments.set(0,{id:"solo_violin",articulation:"legato"})');await run('midimancy.instruments.set(6,{id:"jazz_brush",gain:-3})');
assert.equal(run('partLabels[6].textContent'),'Jazz brush');
// Without the module the synth keeps the part, and the page and an export both say why.
await run('freezeNext()');assert.match(run('$("status").textContent'),/No module.*synth/);assert.equal(run('JSON.stringify(modeledPlay())'),'{}');
await assert.rejects(run('modeledSettled(48000)'),/Solo Violin could not be rendered.*No module.*Nothing was exported/);
assert.throws(()=>run('modeledPlay(48000)'),/Solo Violin changed/);
// Articulations of single notes undo, and travel in the row of their part.
run('chosen=lead[2];$("noteHow").value="trill";$("noteHow").onchange()');const trill=run('String(lead[2])');
assert.equal(run('renderedJob(0).notes[2].articulation'),'trill');assert.equal(run('renderedJob(0).notes[1].articulation'),'legato');
run('$("undo").onclick()');assert.equal(run('renderedJob(0).notes[2].articulation'),'legato');
// A render draws often. The list of articulations someone has open stays as it is.
run('editing=0;drawNoteHow();var filled=0;$("noteHow").replaceChildren=()=>{filled++}');run('drawModeled();drawModeled()');assert.equal(run('filled'),0);run('modeled[0].articulation="trill";drawNoteHow()');assert.equal(run('filled'),1);run('modeled[0].articulation="legato"');
run('$("noteHow").value="trill";$("noteHow").onchange()');
const band=plain(run('session()'));
assert.deepEqual(band.instruments[0],{id:'solo_violin',gain:0,seed:1,dry:false,articulation:'legato',notes:{[trill]:'trill'}});assert.deepEqual(band.instruments[6],{id:'jazz_brush',gain:-3,seed:1,dry:false});
run('restoreSession('+JSON.stringify(factory)+')');assert.equal(run('Object.keys(noteMarks).length'),0);assert.deepEqual(plain(run('session()')),factory);
run('restoreSession('+JSON.stringify(band)+')');assert.deepEqual(plain(run('session()')),band);
for(const edit of [r=>{r[0].id='kazoo'},r=>{r[0].id='jazz_brush'},r=>{r[6].id='solo_violin'},r=>{r[0].seed=0},r=>{r[0].gain=99},r=>{r[0].dry=1},r=>{r[0].articulation='yodel'},r=>{r[0].notes={9999:'trill'}},r=>{r[0].notes={[trill]:'yodel'}},r=>{r[6].notes={}},r=>{r[0].frozen=true},r=>{r[0].id='toString'}]){
 const s=structuredClone(band);edit(s.instruments);assert.throws(()=>run('validateSession('+JSON.stringify(s)+')'),/Invalid modeled/)
}
// Everything a stem was made from moves its key. Its level does not.
const key=k=>run('stemKey('+k+')'),violin=key(0),kit=key(6);run('modeled[0].gain=3');assert.equal(key(0),violin);
run('modeled[0].seed=2');assert.notEqual(key(0),violin);run('modeled[0].seed=1;modeled[0].dry=true');assert.notEqual(key(0),violin);run('modeled[0].dry=false');assert.equal(key(0),violin);
run('chosen=lead[0];move(30,0)');assert.notEqual(key(0),violin);assert.equal(key(6),kit,'Another part has nothing to render again');run('$("undo").onclick()');assert.equal(key(0),violin);
run('bloodList.modules.catalog.sha256+="0"');assert.notEqual(key(0),violin);run('bloodList.modules.catalog.sha256=bloodList.modules.catalog.sha256.slice(0,-1)');
// An edit takes the stem from the running engine, and an undo gives it back at once.
run('stemsReady.set(0,{key:stemKey(0),left:new Float32Array(2),right:new Float32Array(2),rate:48000,unsupported:[]});var told=[];send=m=>{if(m.stems)told.push(m.stems[0]&&m.stems[0].rate)};node={};sendModeled()');
run('chosen=lead[0];move(30,0)');run('$("undo").onclick()');assert.deepEqual(plain(run('told')),[48000,null,48000]);run('node=null;stemsSent.clear();stemsReady.clear()');
// A stem made for another rate will do to listen, but an export wants its own.
run('stemsReady.set(0,{key:stemKey(0),left:new Float32Array(2),right:new Float32Array(2),rate:44100,unsupported:[]});stemsReady.set(6,{...stemsReady.get(0),key:stemKey(6),rate:48000})');
assert.deepEqual(plain(run('Object.entries(modeledPlay().stems).map(([k,s])=>[k,s.rate,s.gain])')),[['0',44100,9],['6',48000,4]]);
assert.throws(()=>run('modeledPlay(48000)'),/Solo Violin changed/);run('stemsReady.get(0).rate=48000');assert.deepEqual(plain(run('Object.keys(modeledPlay(48000).stems)')),['0','6']);
// A tempo map, pedals, expression, the wheel and bends, as the renderer takes them.
const moves=run(`(()=>{const e=[[0,480,60,127],[480,960,64,127],[960,1920,67,127]],controls={sustain:[[0,127],[900,0]],expression:[[0,127],[960,64]],modulation:[[480,127]],bend:[[480,4096]]};return excerpt({format:1,division:480,us:500000,tempos:[[0,500000],[480,1000000]],meters:[],name:'',lanes:[
 {track:1,channel:0,title:'Lead',program:0,controls,events:e},{track:2,channel:1,title:'Piano',program:0,controls,events:e}]},0,1,'Moves')})()`);
run('restoreSession('+JSON.stringify(moves)+');modeled[0]=freshRow("solo_violin");modeled[1]=freshRow("acoustic_guitar")');
const job=plain(run('renderedJob(0)')),picked=plain(run('renderedJob(1)'));
assert.deepEqual(job.notes.map(n=>[n.at,n.length]),[[0,.5],[.5,1],[1.5,2]]);assert.deepEqual(job.notes.map(n=>n.velocity),[1,1,1]);
assert.deepEqual(job.lanes.dynamics.map(x=>[x.at,+x.value.toFixed(3)]),[[0,.5],[.5,1],[1.5,.504]]);assert.deepEqual(job.lanes.bend,[{at:.5,value:1}]);
// Thousands of controller points do not hold up the page, and the last of several on one tick counts.
run('var was=clip.controls;clip.controls=was.map((c,k)=>k===1?{expression:Array.from({length:16000},(_,i)=>[i>>1,i%2?127:1])}:c)');assert.equal(run('renderedJob(1).notes[1].velocity'),1);
{const t=performance.now();for(let i=0;i<20;i++)run('stemKey(1)');assert((performance.now()-t)/20<50)}run('clip.controls=was');
assert.deepEqual(job.lanes.sustain.map(x=>x.value),[1,0,1]);assert.equal(job.lanes.sustain[2].at,run('clipSeconds()'));
assert.deepEqual(picked.notes.map(n=>+n.velocity.toFixed(3)),[1,1,.504],'A plucked string takes expression as velocity');assert.deepEqual(Object.keys(picked.lanes),['sustain','bend','modulation']);
assert.deepEqual(plain(run('renderGaps([{lane:"modulation",type:"lane"},{note:0,type:"key",value:71,played:false},{note:1,type:"stand-in",value:"shaker",played:true}],[{key:71},{key:70}],true)')),['The modulation wheel has no effect on drums.','Whistle (71) is not in this kit: 1 hit left out.','Maracas (70) plays shaker instead: 1 hit.']);
// A band gives every part an instrument whose range holds the V4 notes, and the way back is exact.
run('restoreSession('+JSON.stringify(band)+')');run('$("insBand").replaceChildren=()=>{}');
for(const [name,...ids] of plain(run('midimancy.instruments.bands()'))){
 await run('midimancy.instruments.band('+JSON.stringify(name)+')');assert.deepEqual(plain(run('modeled.map(r=>r.id)')),ids);const s=plain(run('session()'));run('validateSession('+JSON.stringify(s)+')');
 for(let k=0;k<6;k++)assert(run(`(()=>{const x=catalogList.instruments.find(x=>x.id==='${ids[k]}');return source.every(n=>n[4]!==${k}||n[2]>=x.low&&n[2]<=x.high)})()`),name+' '+ids[k])
}
await run('midimancy.instruments.band("before")');assert.deepEqual(plain(run('session()')),band);
// The way back belongs to the sounds someone chose, not to the first ones of the day, and not to another song.
await run('midimancy.instruments.band("Jazz club")');await run('midimancy.instruments.set(0,{id:"oboe"})');const mine=plain(run('modeled'));await run('midimancy.instruments.band("Tavern")');await run('midimancy.instruments.band("before")');assert.deepEqual(plain(run('modeled')),mine);
await run('midimancy.instruments.band("Tavern")');run('restoreSession('+JSON.stringify(factory)+')');await assert.rejects(run('midimancy.instruments.band("before")'),/no band/);
await Promise.all([run('midimancy.instruments.band("Jazz club")'),run('midimancy.instruments.band("Toy box")')]);assert.equal(run('bandName'),'Toy box');
// A marked note keeps its articulation while its part is back on a synth.
run('restoreSession('+JSON.stringify(band)+')');await run('midimancy.instruments.set(0,null)');const resting=plain(run('session()'));assert.deepEqual(resting.articulations,{[trill]:'trill'});
run('restoreSession('+JSON.stringify(resting)+')');assert.deepEqual(plain(run('session()')),resting);resting.articulations={[trill]:'yodel'};assert.throws(()=>run('validateSession('+JSON.stringify(resting)+')'),/Invalid articulations/);
console.log('Modeled and rendered instruments: sessions, older files, pedals, stems and mapping passed.');
