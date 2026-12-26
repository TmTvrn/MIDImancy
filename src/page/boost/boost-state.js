// Boost switches. A session stores them only when one is off.
// The drum designer and the character box live beside them, saved when they are used.
const wearLanes=[...mixLanes,'mix'],untouched=String(kitRow());
const polish={power:true,carve:true,pump:true,punch:true,wide:true,master:true,
 pedal:{},kit:kitDefault(),character:Object.fromEntries(wearLanes.map(k=>[k,[0,0,0,0]]))},polishWatch=[];
const knobRow=(r,n)=>Array.isArray(r)&&r.length===n&&Array.from(r).every(x=>Number.isFinite(x)&&x>=0&&x<=100);
const knobSet=(o,names,ok)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).every(k=>names.includes(k)&&ok(o[k]));
const validPolish=o=>!!o&&typeof o==='object'&&Object.keys(o).every(k=>Object.hasOwn(polish,k)&&(
 k==='kit'?knobSet(o.kit,kitFamilies,r=>knobRow(r,5)&&Number.isInteger(r[0])&&r[0]<4):k==='pedal'?knobSet(o.pedal,mixLanes,r=>knobRow(r,5)&&Number.isInteger(r[0])&&r[0]<4&&r[4]<2&&Number.isInteger(r[4])):k==='character'?knobSet(o.character,wearLanes,r=>knobRow(r,4)):typeof o[k]==='boolean'));
// Drum families changed by hand are synthesized here, so the audio thread never waits.
const bakers=new Map();
function kitHits(rate,families){
 if(!families?.length)return {};
 if(!bakers.has(rate))bakers.set(rate,offlineEngine(rate).bakeFamily);
 return {kitHits:Object.assign({},...families.map(f=>bakers.get(rate)(f,polish.kit[f])))}
}
const polishMessage=(rate,families)=>({polish:{...polish},...kitHits(rate,families)});
// families lists the drum families whose sound changed.
function polishChanged(families=[]){for(const f of polishWatch)f(families)}
// Only what differs from a fresh page.
function polishSaved(){
 const o={},flips=Object.keys(polish).filter(k=>typeof polish[k]==='boolean');
 if(flips.some(k=>!polish[k]))for(const k of flips)o[k]=polish[k];
 const kit=Object.entries(polish.kit).filter(([,r])=>String(r)!==untouched),wear=Object.entries(polish.character).filter(([,r])=>r.some(x=>x));
 if(kit.length)o.kit=Object.fromEntries(kit);if(wear.length)o.character=Object.fromEntries(wear);
 const pedals=Object.entries(polish.pedal).filter(([,r])=>r[0]);if(pedals.length)o.pedal=Object.fromEntries(pedals);
 return Object.keys(o).length?structuredClone(o):null
}
function polishRestore(o){
 for(const k in polish)if(typeof polish[k]==='boolean')polish[k]=o?.[k]??true;
 for(const k of kitFamilies)polish.kit[k]=o?.kit?.[k]?.slice()??kitRow();
 for(const k of wearLanes)polish.character[k]=o?.character?.[k]?.slice()??[0,0,0,0];
 polish.pedal=structuredClone(o?.pedal??{});
 polishChanged(kitFamilies)
}
