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
 // A machined dial over a hidden range input. Drag, use the arrow keys, or double-click to reset.
 function dial(box,name,hint,home,read,write,done=()=>{}){
  const label=document.createElement('label'),input=document.createElement('input'),face=document.createElement('span'),text=document.createElement('span'),value=document.createElement('span');
  label.title=hint;text.className='silk-cap';text.textContent=name;face.className='silk-dial';face.innerHTML=scale;face.setAttribute('aria-hidden','true');
  value.className='silk-value';value.setAttribute('aria-hidden','true');input.type='range';input.min=0;input.max=100;input.setAttribute('aria-label',name);
  label.append(text,face,input,value);$(box).append(label);
  const paint=()=>{const v=read();input.value=v;value.textContent=v;face.style.setProperty('--v',v*2.7+'deg')};
  const set=v=>{write(Math.max(0,Math.min(100,Math.round(v))));paint()};
  input.oninput=()=>set(+input.value);input.onchange=done;
  face.onpointerdown=e=>{
   if(e.button!==0)return;e.preventDefault();input.focus();face.setPointerCapture(e.pointerId);let y=e.clientY,v=read();
   face.onpointermove=m=>{v=Math.max(0,Math.min(100,v+(y-m.clientY)*(m.shiftKey?.15:.7)));y=m.clientY;set(v)};
   face.onpointerup=face.onpointercancel=()=>{face.onpointermove=face.onpointerup=face.onpointercancel=null;done()}
  };
  face.ondblclick=()=>{set(home);done()};
  return paint
 }
 const keys=(box,names,pick)=>names.map((name,i)=>{const b=document.createElement('button');b.textContent=name;b.onclick=()=>pick(i);$(box).append(b);return b});
 const press=(list,i)=>list.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
 // Drum designer. A turned dial is heard when it is let go.
 const forms={kick:['Studio','Deep','Tight','Dusty'],snare:['Studio','Crack','Gate','Snap'],clap:['Studio','Wide','Tight','Hall'],hats:['Studio','Crisp','Soft','Digital']};
 let family='kick',part='mix',tap=null;
 const row=()=>polish.kit[family];
 function changed(){polishChanged([family]);if(!playing)hear()}
 // One hit through the speakers, for use while the song is stopped.
 function hear(){
  tap??=new AudioContext();tap.resume?.();
  const [l,r]=Object.values(kitHits(tap.sampleRate,[family]).kitHits)[0][0],b=tap.createBuffer(2,l.length,tap.sampleRate),s=tap.createBufferSource(),g=tap.createGain();
  b.copyToChannel(l,0);b.copyToChannel(r,1);g.gain.value=family==='hats'?1.6:family==='clap'?1.1:.8;s.buffer=b;s.connect(g);g.connect(tap.destination);s.start()
 }
 const familyKeys=keys('drumFamily',['Kick','Snare','Clap','Hats'],i=>{family=polishKits[i];show()});
 const formKeys=keys('drumForm',forms.kick,i=>{row()[0]=i;changed()});
 const drumDials=[['Punch','How hard the first instant hits'],['Body','The weight of the tone'],['Click','The bright edge at the front'],['Tail','How long it rings']]
  .map(([n,h],i)=>dial('drumDials',n,h,50,()=>row()[i+1],v=>row()[i+1]=v,changed));
 $('drumHear').onclick=hear;$('drumReset').onclick=()=>{polish.kit[family]=[0,50,50,50,50];changed()};
 // Character. Dials act while they turn.
 const laneKeys=keys('wearLane',['Lead','Keys','Bass','Reply','Pad','Pluck','Drums','Whole mix'],i=>{part=polishLaneNames[i];show()});
 const wearDials=[['Bite','Distorts lows, middle and highs separately. The loudness stays put.'],['Wobble','Tape that runs a little unevenly'],['Dust','Vinyl crackle and softer edges'],['Stutter','Repeats slices at the end of a phrase. Higher means more often.']]
  .map(([n,h],i)=>dial('wearDials',n,h,0,()=>polish.character[part][i],v=>{polish.character[part][i]=v;polishChanged()}));
 $('wearReset').onclick=()=>{polish.character[part]=[0,0,0,0];polishChanged()};
 function show(){
  press(familyKeys,polishKits.indexOf(family));formKeys.forEach((b,i)=>b.textContent=forms[family][i]);press(formKeys,row()[0]);drumDials.forEach(f=>f());
  press(laneKeys,polishLaneNames.indexOf(part));laneKeys.forEach((b,i)=>b.classList.toggle('worn',polish.character[polishLaneNames[i]].some(x=>x)));wearDials.forEach(f=>f());
  for(const k in buttons)buttons[k].setAttribute('aria-checked',String(polish[k]));
  for(const k in text)buttons[k].disabled=!polish.power;
  $('boostOpen').setAttribute('aria-pressed',String(polish.power))
 }
 function set(o){
  if(!validPolish({...polish,...o}))throw Error('Expected true or false for power, carve, pump, punch, wide or master, a kit or a character.');
  const {kit={},character={},...flips}=structuredClone(o);
  Object.assign(polish,flips);Object.assign(polish.kit,kit);Object.assign(polish.character,character);polishChanged(Object.keys(kit))
 }
 polishWatch.push(families=>{
  if(ctx)send(polishMessage(ctx.sampleRate,families));if(preview?.node)preview.node.port.postMessage(polishMessage(preview.node.context?.sampleRate??48000,families));show()
 });
 for(const k in buttons)buttons[k].onclick=()=>set({[k]:!polish[k]});
 $('boostOpen').onclick=()=>$('boost').showModal();
 $('boostEnsemble').onclick=()=>{window.midimancy.silk.skylight();$('boostInfo').textContent='Skylight set loaded. Restore V4 in Synths brings the old sounds back.'};
 (window.midimancy??={}).boost={read:()=>structuredClone(polish),set};show()
})();
