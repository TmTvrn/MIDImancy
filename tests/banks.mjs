// Factory presets in Banks/. They hold settings only, no notes or audio.
// Run after adding or changing an instrument.
//   node tests/banks.mjs            check that every file is current
//   node tests/banks.mjs --write    write them
import {make,pageValue} from './lib/engine.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const write=process.argv.includes('--write'),bank=pageValue(make().ui,'silkBank');
function store(name,selected,lead,routes,layers,edits){
 const settings=Object.fromEntries(bank.map(p=>[p.id,edits[p.id]??p.settings]));
 const preset={format:'MIDImancy Silk',version:2,selected,lead,routes:[null,...routes],
  settings,layers:Object.fromEntries(bank.map(p=>[p.id,layers.includes(p.id)])),effect:true};
 const file=new URL('../Banks/'+name+'.json',import.meta.url),text=JSON.stringify(preset,null,2)+'\n';
 if(write)fs.writeFileSync(file,text);
 else assert.equal(fs.readFileSync(file,'utf8'),text,name+' is out of date. Run node tests/banks.mjs --write')
}
// Silk 02 · Resonance
const standard=['velour','caldera','lumen','nacre','cedar'];
store('Resonance','nacre','mistral',standard,[],{});
store('Moon Pool','nacre','mistral',standard,['nacre'],{
 nacre:[39,68,47,63,59,38,7,35],lumen:[31,27,26,59,61,58,3,50],
 velour:[39,39,32,48,56,42,15,50],caldera:[30,17,35,0,63,44,18,50],
 cedar:[48,65,32,50,54,60,6,50],mistral:[38,58,33,53,56,50,4,28]});
store('Canopy','cedar','ember',['orbit','atlas','lumen','moire','cedar'],['cedar','orbit'],{
 cedar:[62,76,33,31,47,51,12,35],
 orbit:[45,71,28,32,48,55,21,43],velour:[65,25,38,28,46,46,13,50],
 atlas:[56,57,28,0,49,44,12,50],ember:[47,63,42,39,47,52,8,50],
 moire:[41,68,34,52,46,52,7,50],lumen:[51,25,41,49,48,56,4,50]});
store('Below the Archive','moire','mistral',['velour','caldera','copper','moire','cedar'],['moire','caldera'],{
 moire:[26,71,56,61,64,37,10,34],nacre:[30,42,48,55,48,48,12,50],
 velour:[29,54,56,40,59,49,21,50],caldera:[34,60,48,0,56,48,33,38],
 atlas:[41,22,50,0,61,46,20,50],cedar:[39,78,53,52,57,63,16,50],
 copper:[23,39,54,46,58,61,9,50],mistral:[28,71,49,58,60,54,17,50]});
// Silk 03 · Astral
const astral=['terrarium','caldera','mycelium','nacre','sitara'];
store('Dub Temple','terrarium','mistral',astral,['nacre'],{
 terrarium:[54,62,42,72,50,52,14,50],caldera:[46,42,30,0,50,48,16,50],
 mycelium:[48,54,34,48,50,55,10,50],nacre:[50,90,58,72,54,46,6,38],
 sitara:[60,58,54,54,48,54,8,50],mistral:[24,60,46,66,52,50,6,50]
});
store('Goa Dawn','mycelium','tachyon',['terrarium','caldera','mycelium','nacre','sitara'],['caldera'],{
 caldera:[60,64,22,0,46,44,24,34],mycelium:[64,74,38,52,48,60,22,50],
 tachyon:[62,56,34,54,48,54,18,50],helix:[62,62,40,60,48,56,12,50],
 nacre:[56,89,52,62,50,48,8,50],sitara:[64,62,48,52,48,52,10,50]
});
store('Forest Grid','tachyon','tachyon',['terrarium','caldera','helix','nacre','sitara'],['tachyon'],{
 caldera:[58,72,20,0,44,42,28,50],tachyon:[66,82,30,58,46,56,26,38],
 mycelium:[60,84,32,54,46,62,24,50],helix:[64,76,34,66,46,58,16,50],
 nacre:[44,96,56,70,54,46,12,50],terrarium:[42,68,36,68,48,52,18,50]
});
store('Orbital Drift','nacre','mistral',['terrarium','caldera','helix','nacre','sitara'],['nacre'],{
 nacre:[56,92,48,76,58,44,6,36],sitara:[54,64,42,58,50,52,8,40],
 mistral:[28,64,50,68,54,48,4,50],terrarium:[48,58,44,74,52,50,10,50],
 helix:[50,54,46,66,52,54,6,50],caldera:[38,34,42,0,56,46,14,50]
});
console.log('Factory banks '+(write?'written':'are current'))
