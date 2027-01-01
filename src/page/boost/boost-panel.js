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
 // A machined dial over a hidden range input, which the arrow keys move.
 function dial(box,name,hint,home,read,write,done=()=>{}){
  const label=document.createElement('label'),input=document.createElement('input'),face=document.createElement('span'),text=document.createElement('span'),value=document.createElement('span');
  label.title=hint;text.className='silk-cap';text.textContent=name;face.className='silk-dial';face.setAttribute('aria-hidden','true');
  value.className='silk-value';value.setAttribute('aria-hidden','true');input.type='range';input.min=0;input.max=100;input.setAttribute('aria-label',name);
  label.append(text,face,input,value);$(box).append(label);
  const paint=()=>{const v=read();input.value=v;value.textContent=v;face.style.setProperty('--v',v*2.7+'deg')};
  const set=v=>{write(v);paint()};
  input.oninput=()=>set(+input.value);input.onchange=done;
  turnable(face,input,{set,done,home:()=>home});
  return paint
 }
 const keys=(box,names,pick)=>names.map((name,i)=>{const b=document.createElement('button');b.textContent=name;b.onclick=()=>pick(i);$(box).append(b);return b});
 const press=(list,i)=>list.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
 // Drum designer. A turned dial is heard when it is let go.
 let family='kick',part='mix',tap=null;
 const row=()=>polish.kit[family];
 function changed(){polishChanged([family]);if(!playing)hear()}
 // One hit through the speakers, for use while the song is stopped.
 function hear(){
  tap??=new AudioContext();tap.resume?.();
  const [l,r]=Object.values(kitHits(tap.sampleRate,[family]).kitHits)[0][0],b=tap.createBuffer(2,l.length,tap.sampleRate),s=tap.createBufferSource(),g=tap.createGain();
  b.copyToChannel(l,0);b.copyToChannel(r,1);g.gain.value=family==='hats'?1.6:family==='clap'?1.1:.8;s.buffer=b;s.connect(g);g.connect(tap.destination);s.start()
 }
 const familyKeys=keys('drumFamily',['Kick','Snare','Clap','Hats'],i=>{family=kitFamilies[i];show()});
 const formKeys=keys('drumForm',kitForms.kick,i=>{row()[0]=i;changed()});
 const drumDials=[['Punch','How hard the first instant hits'],['Body','The weight of the tone'],['Click','The bright edge at the front'],['Tail','How long it rings']]
  .map(([n,h],i)=>dial('drumDials',n,h,50,()=>row()[i+1],v=>row()[i+1]=v,changed));
 $('drumHear').onclick=hear;$('drumReset').onclick=()=>{polish.kit[family]=kitRow();changed()};
 // Character. Dials act while they turn.
 const laneKeys=keys('wearLane',['Lead','Keys','Bass','Reply','Pad','Pluck','Drums','Whole mix'],i=>{part=wearLanes[i];show()});
 const wearDials=[['Bite','Distorts lows, middle and highs separately. The loudness stays put.'],['Wobble','Tape that runs a little unevenly'],['Dust','Vinyl crackle and softer edges'],['Stutter','Repeats slices at the end of a phrase. Higher means more often.']]
  .map(([n,h],i)=>dial('wearDials',n,h,0,()=>polish.character[part][i],v=>{polish.character[part][i]=v;polishChanged()}));
 // Pedal. A row exists only for parts that have used one.
 let pedal=false;const plugged=()=>part==='mix'?null:polish.pedal[part]??pedalRow();
 const plug=(i,v)=>{const row=plugged();row[i]=v;if(i&&!row[0])row[0]=1;polish.pedal[part]=row;polishChanged()};
 const circuitKeys=keys('pedalForm',pedalForms,i=>plug(0,i));
 const pedalDials=[['Drive','How hard the circuit is pushed. The level stays close.'],['Tone','Dark to bright'],['Level','Louder or quieter than the part without the pedal']]
  .map(([n,h],i)=>dial('pedalDials',n,h,50,()=>(plugged()??pedalRow())[i+1],v=>plug(i+1,v)));
 const cabinet=document.createElement('button');cabinet.textContent='Cabinet';cabinet.title='A closed guitar speaker. Guitars need it. Synths can go without.';$('pedalDials').append(cabinet);
 cabinet.onclick=()=>plug(4,plugged()[4]?0:1);
 $('wearTab').onclick=()=>{pedal=false;show()};$('pedalTab').onclick=()=>{pedal=true;if(part==='mix')part='lead';show()};
 $('wearReset').onclick=()=>{if(pedal)delete polish.pedal[part];else polish.character[part]=[0,0,0,0];polishChanged()};
 function show(){
  press(familyKeys,kitFamilies.indexOf(family));formKeys.forEach((b,i)=>b.textContent=kitForms[family][i]);press(formKeys,row()[0]);drumDials.forEach(f=>f());
  press(laneKeys,wearLanes.indexOf(part));laneKeys.forEach((b,i)=>b.classList.toggle('worn',pedal?!!polish.pedal[wearLanes[i]]?.[0]:polish.character[wearLanes[i]].some(x=>x)));wearDials.forEach(f=>f());
  laneKeys.at(-1).disabled=pedal;$('wearDials').hidden=pedal;$('pedalForm').hidden=$('pedalDials').hidden=!pedal;
  $('wearTab').setAttribute('aria-pressed',String(!pedal));$('pedalTab').setAttribute('aria-pressed',String(pedal));
  $('wearHint').textContent=pedal?'A guitar pedal for one part, synth or sampled. Fifths suit it best.':'Rough it up. Choose one part or the whole mix. At zero, nothing changes.';
  if(pedal){press(circuitKeys,plugged()[0]);pedalDials.forEach(f=>f());cabinet.textContent='Cabinet '+(plugged()[4]?'on':'off');cabinet.setAttribute('aria-pressed',String(!!plugged()[4]))}
  for(const k in buttons)buttons[k].setAttribute('aria-checked',String(polish[k]));
  for(const k in text)buttons[k].disabled=!polish.power;
  $('boostOpen').setAttribute('aria-pressed',String(polish.power))
 }
 function set(o){
  if(!validPolish({...polish,...o}))throw Error('Expected true or false for power, carve, pump, punch, wide or master, a kit, a character or a pedal.');
  const {kit={},character={},...flips}=structuredClone(o);
  Object.assign(polish,flips);Object.assign(polish.kit,kit);Object.assign(polish.character,character);polishChanged(Object.keys(kit))
 }
 polishWatch.push(families=>{
  if(ctx)send(polishMessage(ctx.sampleRate,families));if(preview?.node)preview.node.port.postMessage(polishMessage(preview.node.context?.sampleRate??48000,families));show()
 });
 // Match loudness is a listening aid. It lasts as long as the panel and is never saved.
 let matched=false,measured=null,gap=null,turn=0;
 const info=text=>$('boostInfo').textContent=text;
 const level=()=>trimOutput(matched&&gap!==null&&(gap>0)===polish.power?10**(-Math.abs(gap)/20):1);
 async function match(){
  // The two mixes only need measuring again when something other than the main switch changed.
  const {polish:{power,...rest},samples,stems,room,...song}=mainOptions(),key=JSON.stringify([song,rest,samples?.routes,stems&&modeled.map((_,k)=>stems[k]&&[stemFor(k)?.key,stems[k].gain]),roomSaved()]);
  if(key===measured){level();return}
  const id=++turn;info('Measuring both mixes…');
  try{
   const found=await boostGain(()=>id===turn);if(id!==turn)return;
   gap=found;measured=key;level();
   info(gap===null?'Nothing to compare. This song is silent.':'Boost is '+Math.abs(gap).toFixed(1)+' dB '+(gap<0?'quieter':'louder')+'. '+(gap<0?'The plain mix':'Boost')+' is turned down to match.')
  }catch(e){if(id===turn)info('Cannot measure. '+e.message)}
 }
 function setMatch(on){
  matched=on;turn++;$('boostMatch').setAttribute('aria-checked',String(on));
  if(on){measured=null;return match()}
  level();info('Changes play straight away and save with the session.')
 }
 $('boostMatch').onclick=()=>setMatch(!matched);
 $('boost').onclose=()=>{if(matched)setMatch(false)};
 polishWatch.push(()=>{if(matched)match()});
 for(const k in buttons)buttons[k].onclick=()=>set({[k]:!polish[k]});
 $('boostOpen').onclick=()=>$('boost').showModal();
 $('boostEnsemble').onclick=()=>{window.midimancy.silk.skylight();$('boostInfo').textContent='Skylight set loaded. Restore V4 in Synths brings the old sounds back.'};
 (window.midimancy??={}).boost={read:()=>structuredClone(polish),set};show()
})();
