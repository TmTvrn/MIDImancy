// Factory Silk 03 · Astral presets. These files contain no notes or audio.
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
const astral=['terrarium','kinetik','mycelium','aether','sitara'];
store('Dub Temple','terrarium','zephyr',astral,['aether'],{
 terrarium:[54,62,42,72,50,52,14,50],kinetik:[46,42,30,0,50,48,16,50],
 mycelium:[48,54,34,48,50,55,10,50],aether:[50,70,58,72,54,46,6,38],
 sitara:[60,58,54,54,48,54,8,50],zephyr:[52,60,46,66,52,50,6,50]
});
store('Goa Dawn','mycelium','tachyon',['terrarium','kinetik','mycelium','aether','sitara'],['kinetik'],{
 kinetik:[60,64,22,0,46,44,24,34],mycelium:[64,74,38,52,48,60,22,50],
 tachyon:[62,56,34,54,48,54,18,50],helix:[62,62,40,60,48,56,12,50],
 aether:[56,74,52,62,50,48,8,50],sitara:[64,62,48,52,48,52,10,50]
});
store('Forest Grid','tachyon','tachyon',['terrarium','kinetik','helix','aether','sitara'],['tachyon'],{
 kinetik:[58,72,20,0,44,42,28,50],tachyon:[66,82,30,58,46,56,26,38],
 mycelium:[60,84,32,54,46,62,24,50],helix:[64,76,34,66,46,58,16,50],
 aether:[44,78,56,70,54,46,12,50],terrarium:[42,68,36,68,48,52,18,50]
});
store('Orbital Drift','aether','zephyr',['terrarium','caldera','helix','aether','sitara'],['aether'],{
 aether:[56,76,48,76,58,44,6,36],sitara:[54,64,42,58,50,52,8,40],
 zephyr:[48,64,50,68,54,48,4,50],terrarium:[48,58,44,74,52,50,10,50],
 helix:[50,54,46,66,52,54,6,50],caldera:[38,34,42,0,56,46,14,50]
});
