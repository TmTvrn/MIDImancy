// What the Silk sounds are set to: controls, routes, layers and versions.
const silkControls=Object.fromEntries(silkBank.map(p=>[p.id,p.settings.slice()]));
const silkRoutes=Array(6).fill(null);
const silkLayers=Object.fromEntries(silkBank.map(v=>[v.id,false]));
let silkWet=true;
// Versions of the Foundry instruments, listed only when one is not the first.
const silkForms={};
function silkState(){
 const forms=Object.entries(silkForms).filter(([,version])=>version);
 return {routes:silkRoutes.slice(),settings:structuredClone(silkControls),layers:{...silkLayers},effect:silkWet,
  ...forms.length&&{forms:Object.fromEntries(forms)}}
}
// A document made before Foundry keeps its revision ID: untouched Foundry rows stay out of the hash.
function silkPrint(){
 const s=silkState();
 for(const p of silkBank)if(p.foundry&&!s.forms?.[p.id]&&!s.layers[p.id]&&!s.routes.includes(p.id)&&s.settings[p.id].join()===p.settings.join()){delete s.settings[p.id];delete s.layers[p.id]}
 return s
}
