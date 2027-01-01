// Modeled instruments on the page: sessions, older files, the part they take over, and
// the pedals of an imported song.
import assert from 'node:assert/strict';
import {openPage} from './lib/page.mjs';
const {run}=openPage(),plain=x=>JSON.parse(JSON.stringify(x));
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
console.log('Modeled instruments: sessions, older files, pedals and stems passed.');
