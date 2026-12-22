// Boost panel: one flip switch for each stage of the mix engine.
;(()=>{
 const text={carve:['Carve','Gives every part its own frequency range. The backing dips while the lead plays.'],
  pump:['Pump','Sidechain. Each kick pushes the other parts down for a moment.'],
  punch:['Punch','Layered drums, compression and warm saturation.'],
  wide:['Wide','Stereo width and a shared room. The bass stays in the centre.'],
  master:['Master','Glues the mix together and brings it up to release loudness.']};
 const buttons={power:$('boostPower')};
 for(const k in text){
  const b=document.createElement('button');b.className='boost-flip';b.setAttribute('role','switch');
  b.innerHTML='<i aria-hidden="true"></i><b>'+text[k][0]+'</b><small>'+text[k][1]+'</small>';$('boostRack').append(b);buttons[k]=b
 }
 function show(){
  for(const k in buttons)buttons[k].setAttribute('aria-checked',String(polish[k]));
  for(const k in text)buttons[k].disabled=!polish.power;
  $('boostOpen').setAttribute('aria-pressed',String(polish.power))
 }
 function set(o){
  if(!validPolish({...polish,...o}))throw Error('Expected true or false for power, carve, pump, punch, wide or master.');
  Object.assign(polish,o);polishChanged()
 }
 polishWatch.push(()=>{send({polish:{...polish}});if(preview)preview.node?.port.postMessage({polish:{...polish}});show()});
 for(const k in buttons)buttons[k].onclick=()=>set({[k]:!polish[k]});
 $('boostOpen').onclick=()=>$('boost').showModal();
 $('boostEnsemble').onclick=()=>{window.midimancy.silk.ensemble();$('boostInfo').textContent='Silk instruments loaded. Synths can restore the V4 tones.'};
 (window.midimancy??={}).boost={read:()=>({...polish}),set};show()
})();
