// Factory settings only. These files contain no notes or audio.
import {make} from './engine.mjs';
import fs from 'node:fs';
const {ui}=make();
const bank=new Function(ui.slice(0,ui.indexOf('function send'))+';return silkBank')();
function store(name,selected,lead,routes,layers,edits){
 const settings=Object.fromEntries(bank.map(p=>[p.id,edits[p.id]??p.settings]));
 const preset={format:'MIDImancy Silk',version:2,selected,lead,routes:[null,...routes],
  settings,layers:Object.fromEntries(bank.map(p=>[p.id,layers.includes(p.id)])),effect:true};
 fs.writeFileSync('Banks/'+name+'.json',JSON.stringify(preset,null,2)+'\n')
}
const standard=['velour','caldera','lumen','nacre','cedar'];
store('Resonance','nacre','mistral',standard,[],{});
store('Moon Pool','nacre','mistral',standard,['nacre'],{
 nacre:[39,68,47,63,59,38,7,35],lumen:[31,27,26,59,61,58,3,50],
 velour:[39,39,32,48,56,42,15,50],caldera:[30,17,35,0,63,44,18,50],
 cedar:[48,65,32,50,54,60,6,50],mistral:[38,58,33,53,56,50,4,28]});
store('Canopy','cedar','ember',['orbit','atlas','lumen','moire','cedar'],['cedar','orbit'],{
 cedar:[62,76,33,31,47,51,12,35],brook:[49,36,29,33,53,61,0,50],
 orbit:[45,71,28,32,48,55,21,43],velour:[65,25,38,28,46,46,13,50],
 atlas:[56,57,28,0,49,44,12,50],ember:[47,63,42,39,47,52,8,50],
 moire:[41,68,34,52,46,52,7,50],lumen:[51,25,41,49,48,56,4,50]});
store('Below the Archive','moire','mistral',['velour','caldera','copper','moire','cedar'],['moire','caldera'],{
 moire:[26,71,56,61,64,37,10,34],nacre:[30,42,48,55,48,48,12,50],
 velour:[29,54,56,40,59,49,21,50],caldera:[34,60,48,0,56,48,33,38],
 atlas:[41,22,50,0,61,46,20,50],cedar:[39,78,53,52,57,63,16,50],
 copper:[23,39,54,46,58,61,9,50],mistral:[28,71,49,58,60,54,17,50]});
