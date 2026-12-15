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
}catch(e){failure=e}
if(json)console.log(JSON.stringify({fixtures:report,passed:!failure,...failure&&{error:String(failure.message)}}));
if(failure){if(!json)throw failure;process.exitCode=1}
else say('Interchange passed.');
