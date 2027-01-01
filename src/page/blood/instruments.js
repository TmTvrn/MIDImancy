// The instrument panel. It shows one instrument at a time, as the part that plays it has
// it set, or as it would start. Keys here play it live: through the running song when a
// part has it, and through an engine of the panel's own when none does.
(()=>{
 const panel=$('instruments'),partWords=['Lead','Keys','Bass','Reply','Pad','Pluck','Drums'],keyNames=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
 const shelf=pianoBank.map(p=>({...p,family:'Pianos',way:'live'}));
 // What each piano was last set to while no part had it.
 const drafts=Object.fromEntries(pianoBank.map(p=>[p.id,freshPiano(p.id)]));
 let active=shelf[0],octave=60,own=null,starting=null,midiAccess=null,lastRow='';
 const keys=[],dials=[],down=new Map(),feet={64:0,66:0,67:0};
 const holders=()=>modeled.map((r,k)=>r?.id===active.id?k:-1).filter(k=>k>=0);
 const rowNow=()=>{const k=holders()[0];return k===undefined?drafts[active.id]:modeled[k]};
 // Every part that has the instrument moves together.
 function change(edit){
  const ks=holders(),row=structuredClone(rowNow());edit(row);drafts[active.id]=pianoRow(row);delete drafts[active.id].frozen;
  if(ks.length){for(const k of ks)modeled[k]=pianoRow(row);sendModeled();scoreMoved()}
  own?.node.port.postMessage({pianos:{routes:route(row)}});draw()
 }
 const route=row=>{const a=Array(7).fill(null);a[1]=pianoRow(row);return a};
 // Dials show what the voicing set until a hand moves them.
 const stands=(row,i)=>row.knobs[i]??(i===11&&row.room!==1?0:pianoPresets[row.preset][1][i]??pianoKnobs[i][4]);
 const shown=(i,v)=>{const [,unit,lo,hi]=pianoKnobs[i];return unit?v.toFixed(unit==='Hz'&&i===15?0:1)+(unit==='×'?'×':' Hz'):Math.round(100*(v-lo)/(hi-lo))+'%'};
 function build(){
  if(keys.length)return;
  for(const [id,list] of [['insPreset',pianoPresets.map(p=>p[0])],['insRoom',pianoRooms]])$(id).append(...list.map((name,i)=>new Option(name,i)));
  partWords.forEach((word,k)=>{const b=document.createElement('button');b.textContent=word;b.onclick=()=>use(k);$('insParts').append(b)});
  pianoKnobs.forEach(([name,unit,lo,hi],i)=>{
   const label=document.createElement('label'),input=document.createElement('input'),out=document.createElement('output');
   label.append(name,input,out);Object.assign(input,{type:'range',min:lo,max:hi,step:unit==='Hz'&&i===15?1:.01});
   input.oninput=()=>{const v=+input.value;change(r=>{if(i===11&&r.room>1)r.mix=Math.min(1,v/.85);else r.knobs[i]=v})};$('insDials').append(label);dials.push([label,input,out])
  });
  for(let i=0;i<13;i++){
   const b=document.createElement('button');b.classList.toggle('black',[1,3,6,8,10].includes(i));
   b.onpointerdown=e=>{if(e.button)return;e.preventDefault();b.setPointerCapture(e.pointerId);press('p'+e.pointerId,octave+i)};b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>lift('p'+e.pointerId);
   b.onclick=e=>{if(!e.detail){press('k'+i,octave+i);setTimeout(()=>lift('k'+i),600)}};$('insKeys').append(b);keys.push(b)
  }
 }
 function list(){
  const words=$('insFilter').value.toLowerCase().split(/\s+/).filter(Boolean),found=shelf.filter(x=>words.every(w=>(x.name+' '+x.family+' '+x.way).toLowerCase().includes(w))),box=$('insList');box.replaceChildren();
  let family='';
  for(const x of found){
   if(x.family!==family){family=x.family;const h=document.createElement('h3');h.className='ins-family';h.textContent=family;box.append(h)}
   const b=document.createElement('button'),name=document.createElement('b'),way=document.createElement('span');name.textContent=x.name;way.textContent=x.way==='live'?'Live':'Rendered';way.dataset.way=x.way;
   b.append(name,way);b.setAttribute('aria-pressed',String(x===active));b.onclick=()=>{release();active=x;list();draw();retune()};box.append(b)
  }
  $('insCount').textContent=found.length===shelf.length?shelf.length+' instruments':found.length?found.length+' of '+shelf.length:'Nothing matches.'
 }
 function draw(){
  if(!panel.open)return;
  const ks=holders(),row=rowNow(),job=stemJob&&ks.includes(stemJob.part)?stemJob:null;
  $('insKind').textContent=active.family+' · '+(active.way==='live'?'Live':'Rendered');$('insName').textContent=active.name;$('insAbout').textContent=active.description;
  $('insTrouble').hidden=!pianoTrouble;$('insTrouble').textContent=pianoTrouble&&pianoTrouble+' Your parts play their synths until it works.';
  [...$('insParts').children].forEach((b,k)=>{b.setAttribute('aria-pressed',String(ks.includes(k)));b.disabled=k===6;b.title=k===6?'A piano cannot play the drum part':''});
  $('insLevel').value=row.gain;$('insLevel').disabled=!ks.length;$('insLevelValue').textContent=(row.gain>0?'+':'')+row.gain+' dB';
  $('insPreset').value=row.preset;$('insRoom').value=row.room;
  const touch=[...$('insTouch').options].reduce((a,b)=>Math.abs(b.value-row.touch)<Math.abs(a.value-row.touch)?b:a);$('insTouch').value=touch.value;
  dials.forEach(([label,input,out],i)=>{
   const v=i===11&&row.room>1?.85*(row.mix??.18):stands(row,i);input.value=v;input.disabled=i===11&&!row.room;out.value=shown(i,v);label.classList.toggle('moved',i in row.knobs||i===11&&row.room>1&&row.mix!==null)
  });
  $('insFreezeRow').hidden=!ks.length;const frozen=ks.some(freezes),ready=ks.every(k=>stemFits(k));
  $('insFreeze').setAttribute('aria-pressed',String(frozen));$('insFreeze').textContent=frozen?'Unfreeze':'Freeze';
  $('insFreezeNote').textContent=job?'Freezing · '+Math.round(100*job.share)+'%':!frozen?'Playing live.'+(active.heavy?' Freeze a busy part to save power.':''):!ready?'Waiting to freeze.':ks.some(k=>strain.has(k))&&!ks.some(k=>modeled[k].frozen)?'Frozen, because this computer could not play it live.':'Frozen. It plays as rendered, and again after each edit.';
  $('insOctave').textContent=keyNames[octave%12]+(octave/12-1)+'–'+keyNames[octave%12]+octave/12;$('insDown').disabled=octave<=24;$('insUp').disabled=octave>=96;
  const held=new Set(down.values());
  keys.forEach((b,i)=>{const n=octave+i,name=keyNames[n%12]+(Math.floor(n/12)-1);b.textContent=name;b.setAttribute('aria-label',name);b.setAttribute('aria-pressed',String(held.has(n)))});
  $('insSoft').setAttribute('aria-pressed',String(feet[67]>0));$('insSost').setAttribute('aria-pressed',String(feet[66]>0));
  const foot=Math.round(100*feet[64]);$('insSustain').value=foot;$('insSustainValue').textContent=foot?foot<100?foot+'%':'Down':'Up'
 }
 async function use(k){
  const on=modeled[k]?.id===active.id,row=structuredClone(rowNow());release();
  await setModeled(k,on?null:row);
  $('insUseNote').textContent=on?partNames[k]+' is back on its synth.':pianoTrouble?'':active.name+' plays the '+partWords[k].toLowerCase()+' part.';draw()
 }
 // The song's engine when it runs and a part plays this live, or one of our own.
 async function engine(){
  const k=holders().find(k=>pianoReady(k)&&!(freezes(k)&&stemFits(k)));
  if(playing&&node&&k!==undefined)return {port:node.port,part:k};
  if(!own)await (starting??=(async()=>{
   try{
    pianoModule??=(await bloodModule('piano')).module;
    const c=new AudioContext();await c.resume();await loadEngine(c);
    const level=[50,75,70,80,100,0],n=engineNode(c,{...silkOptions([],120,32,silkState(),false),held:level,curves:level.map(x=>[[0,x],[32,x]]),live:true,pianos:{module:pianoModule,routes:route(rowNow())}});
    n.port.onmessage=e=>{if(e.data.blood){bloodFailed(e.data);shut()}};n.connect(c.destination);own={context:c,node:n}
   }finally{starting=null}
  })());
  return {port:own.node.port,part:1}
 }
 const retune=()=>own?.node.port.postMessage({pianos:{routes:route(rowNow())}});
 async function press(source,pitch,velocity=+$('insVelocity').value){
  if(pitch<21||pitch>108)return;down.set(source,pitch);draw();
  try{const e=await engine();if(down.get(source)===pitch)e.port.postMessage({press:{part:e.part,pitch,velocity}})}
  catch(e){down.delete(source);$('insTrouble').hidden=false;$('insTrouble').textContent=e.message}
 }
 function lift(source){
  const pitch=down.get(source);if(pitch===undefined)return;down.delete(source);
  if(![...down.values()].includes(pitch))everywhere({lift:{pitch}});draw()
 }
 // A key may have gone down in either engine, so both hear it come up.
 function everywhere(m){
  const of=part=>{const [name]=Object.keys(m);return {[name]:{part,...m[name]}}};
  own?.node.port.postMessage(of(1));if(node)for(const k of holders())node.port.postMessage(of(k))
 }
 function foot(pedal,value){feet[pedal]=value;everywhere({foot:{pedal,value}});draw()}
 function release(){for(const s of [...down.keys()])lift(s);for(const p in feet)if(feet[p])foot(+p,0)}
 function shut(){own?.node.port.postMessage({dispose:true});own?.context.close().catch(()=>{});own=null}
 function hear(e){
  const [status,a,b=0]=e.data,kind=status>>4;
  if(kind===9&&b)press('m'+a,a,b);else if(kind===8||kind===9)lift('m'+a);else if(kind===11&&a in feet)foot(a,b/127);else if(kind===11&&(a===120||a===123))release()
 }
 async function connect(){
  const b=$('insMidi');
  if(midiAccess){for(const i of midiAccess.inputs.values())i.onmidimessage=null;midiAccess.onstatechange=null;midiAccess=null;release();b.setAttribute('aria-pressed','false');b.textContent='MIDI keyboard';return}
  if(!navigator.requestMIDIAccess){$('insUseNote').textContent='This browser does not offer MIDI keyboards. Chrome and Edge do.';return}
  try{
   midiAccess=await navigator.requestMIDIAccess();
   const listen=()=>{const all=[...midiAccess.inputs.values()];for(const i of all)i.onmidimessage=hear;b.textContent=all.length?all.length>1?all.length+' keyboards':all[0].name||'MIDI keyboard':'Waiting for a keyboard'};
   midiAccess.onstatechange=listen;listen();b.setAttribute('aria-pressed','true')
  }catch{midiAccess=null;$('insUseNote').textContent='MIDI access was not allowed.'}
 }
 $('insOpen').onclick=()=>{build();const k=modeled.findIndex(Boolean);if(!holders().length&&k>=0)active=shelf.find(x=>x.id===modeled[k].id)??active;panel.showModal();list();draw()};
 $('insClose').onclick=()=>panel.close();panel.onclose=()=>{release();shut()};
 $('insFilter').oninput=list;$('insMidi').onclick=connect;
 $('insLevel').oninput=e=>change(r=>{r.gain=+e.target.value});
 $('insPreset').onchange=e=>change(r=>{r.preset=+e.target.value;r.knobs={};r.mix=null});
 $('insRoom').onchange=e=>change(r=>{r.room=+e.target.value;r.mix=null;delete r.knobs[11]});
 $('insTouch').onchange=e=>change(r=>{r.touch=+e.target.value});
 $('insReset').onclick=()=>change(r=>{const f=freshPiano(r.id);for(const x of ['preset','room','mix','touch','knobs'])r[x]=f[x]});
 $('insFreeze').onclick=()=>{const ks=holders(),on=ks.some(freezes);for(const k of ks){strain.delete(k);if(on)delete modeled[k].frozen;else modeled[k].frozen=true}sendModeled();scoreMoved();draw()};
 $('insDown').onclick=()=>{release();octave-=12;draw()};$('insUp').onclick=()=>{release();octave+=12;draw()};
 $('insVelocity').oninput=e=>{$('insVelValue').textContent=e.target.value};$('insSustain').oninput=e=>foot(64,e.target.value/100);
 $('insSoft').onclick=()=>foot(67,feet[67]?0:1);$('insSost').onclick=()=>foot(66,feet[66]?0:1);
 window.addEventListener('blur',release);
 modeledWatch.push(draw);
 window.midimancy.instruments={open:()=>$('insOpen').click(),list:()=>shelf.map(({id,name,family,way})=>({id,name,family,way})),read:()=>structuredClone(modeled),set:(part,row)=>setModeled(part,row&&{...freshPiano(row.id),...row}),ready:modeledSettled,stems:()=>[...stemsReady.keys()]}
})();
