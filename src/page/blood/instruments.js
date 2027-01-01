// The instrument panel. It shows one instrument at a time, as the part that plays it has
// it set, or as it would start. Keys here play it live: through the running song when a
// part has it, and through an engine of the panel's own when none does.
(()=>{
 const panel=$('instruments'),partWords=['Lead','Keys','Bass','Reply','Pad','Pluck','Drums'],keyNames=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
 // The pianos play live. Everything else in the catalog is rendered, in the order a player would look.
 const families=['Keys','Strings','Horns','Woodwinds','Mallets','Synths','Hybrids','Plates & Texture','Found Objects'];
 const shelf=[...pianoBank.map(p=>({...p,family:'Pianos',way:'live'})),
  ...catalogList.instruments.filter(x=>catalogOf(x.id)).map(x=>({...x,description:x.about,way:'rendered'})).sort((a,b)=>families.indexOf(a.family)-families.indexOf(b.family)),
  ...catalogList.kits.map(x=>({...x,description:x.about,family:'Drum kits',kit:true,way:'rendered'}))];
 // An instrument for every part at once, in the order of the parts. Each one can play the notes the V4 song has for it.
 const bands=[['Tavern','solo_violin','accordion','upright_bass','recorder','chamber_strings','mandolin','chamber_folk'],
  ['Jazz club','alto_sax','jazz_grand','upright_bass','muted_trumpet','tonewheel_organ','jazz_guitar','jazz_brush'],
  ['Concert hall','oboe','concert_harp','tuba','concert_flute','chamber_strings','pizzicato_strings','orchestral'],
  ['Engine room','scream_sax','rhodes_mk1','reese','glass','swell','fm_pluck','electronic'],
  ['Toy box','music_box','kalimba','electric_bass','celesta','bowed_glass','hand_chimes','hyper_tight']];
 let bandSet='';const soundsNow=()=>JSON.stringify([modeled,sampled]);
 function drawBand(){$('insBand').replaceChildren(new Option('Choose',''),...bands.map(([name])=>new Option(name,name)),...bandBefore?[new Option('As it was before','before')]:[]);$('insBand').value=bandName}
 // Replaces what every part plays. The way back holds the modeled and the sampled instruments.
 async function useBand(name){
  const band=bands.find(b=>b[0]===name);if(!band&&!(name==='before'&&bandBefore))throw Error('There is no band called '+name+'.');
  quiet();release();
  if(band){
   // From band to band the way back stays. Anything changed by hand since is worth a new one.
   if(!bandBefore||soundsNow()!==bandSet)bandBefore={modeled:structuredClone(modeled),sampled:structuredClone(sampled)};
   sampled.fill(null);syncSampled();const done=restoreModeled(band.slice(1).map(freshRow));bandSet=soundsNow();bandName=name;drawBand();await done;if(bandName!==name)return
  }else{const {modeled:rows,sampled:packs}=bandBefore;bandBefore=null;bandName='';restoreSampled(packs);await restoreModeled(rows)}
  send({notes:performed(notes)});active=shelf.find(x=>x.id===modeled[0]?.id)??active;drawBand();if(panel.open)list();draw();
  $('insUseNote').textContent=band?'':'Every part has its earlier sound again.';draw()
 }
 // What each instrument was last set to while no part had it.
 const drafts=Object.fromEntries(shelf.map(x=>[x.id,freshRow(x.id)]));
 const megabytes=(bloodList.modules.catalog.packed/1e6).toFixed(1)+' MB';
 let active=shelf[0],listed=new Map(),octave=60,own=null,starting=null,midiAccess=null,lastRow='';
 const keys=[],dials=[],down=new Map(),feet={64:0,66:0,67:0};
 const holders=()=>modeled.map((r,k)=>r?.id===active.id?k:-1).filter(k=>k>=0);
 const rowNow=()=>{const k=holders()[0];return k===undefined?drafts[active.id]:modeled[k]};
 // Every part that has the instrument moves together.
 function change(edit){
  const ks=holders(),row=structuredClone(rowNow());edit(row);drafts[active.id]=modeledRow(row);delete drafts[active.id].frozen;
  if(ks.length){for(const k of ks)modeled[k]=modeledRow(row);sendModeled();scoreMoved()}
  if(active.way==='live')own?.node.port.postMessage({pianos:{routes:route(row)}});draw()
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
  const words=$('insFilter').value.toLowerCase().split(/\s+/).filter(Boolean),found=shelf.filter(x=>words.every(w=>(x.name+' '+x.family+' '+x.way).toLowerCase().includes(w))),box=$('insList');box.replaceChildren();listed=new Map();
  let family='';
  for(const x of found){
   if(x.family!==family){family=x.family;const h=document.createElement('h3');h.className='ins-family';h.textContent=family;box.append(h)}
   const b=document.createElement('button'),name=document.createElement('b'),way=document.createElement('span');name.textContent=x.name;way.textContent=x.way==='live'?'Live':'Rendered';way.dataset.way=x.way;
   b.append(name,way);b.setAttribute('aria-pressed',String(x===active));listed.set(x,b);b.onclick=()=>choose(x);box.append(b)
  }
  $('insCount').textContent=found.length===shelf.length?shelf.length+' instruments':found.length?found.length+' of '+shelf.length:'Nothing matches.'
 }
 // The list stays as it is, so a keyboard keeps its place among the names.
 function choose(x){
  release();quiet();heard='';listed.get(active)?.setAttribute('aria-pressed','false');active=x;listed.get(x)?.setAttribute('aria-pressed','true');if(!bandName)$('insUseNote').textContent='';draw();retune()
 }
 function draw(){
  if(!panel.open)return;
  // A part changed by hand ends the band, wherever that happened.
  if(bandName&&bands.find(b=>b[0]===bandName).some((id,i)=>i&&modeled[i-1]?.id!==id)){bandName='';$('insUseNote').textContent='';drawBand()}
  if(bandName){
   const parts=modeled.map((_,k)=>k).filter(renders),made=parts.filter(k=>stemFits(k)).length,lost=parts.filter(stemFailed).length;
   $('insUseNote').textContent=made===parts.length?bandName+' plays every part.':made+lost===parts.length?bandName+' plays, but '+lost+(lost>1?' parts stay':' part stays')+' on the synth.':bandName+' is getting ready · '+made+' of '+parts.length+' parts rendered. Synths play the others.'
  }
  const ks=holders(),row=rowNow(),live=active.way==='live',job=stemJob&&ks.includes(stemJob.part)?stemJob:null;
  $('insKind').textContent=active.family+' · '+(active.way==='live'?'Live':'Rendered');$('insName').textContent=active.name;$('insAbout').textContent=active.description;
  const trouble=live&&pianoTrouble;$('insTrouble').hidden=!trouble;$('insTrouble').textContent=trouble&&trouble+' Your parts play their synths until it works.';
  [...$('insParts').children].forEach((b,k)=>{b.setAttribute('aria-pressed',String(ks.includes(k)));b.disabled=(k===6)!==!!active.kit;b.title=!b.disabled?'':k===6?'Only a drum kit can play the drum part':'A drum kit plays the drum part'});
  $('insLevel').value=row.gain;$('insLevel').disabled=!ks.length;$('insLevelValue').textContent=(row.gain>0?'+':'')+row.gain+' dB';
  for(const id of ['insVoice','insDials','insAudition'])$(id).hidden=!live;
  $('insMidi').disabled=!live;$('insRender').hidden=live;$('insFreezeRow').hidden=!live||!ks.length;
  if(!live){drawRender(ks,row,job);return}
  $('insPreset').value=row.preset;$('insRoom').value=row.room;
  const touch=[...$('insTouch').options].reduce((a,b)=>Math.abs(b.value-row.touch)<Math.abs(a.value-row.touch)?b:a);$('insTouch').value=touch.value;
  dials.forEach(([label,input,out],i)=>{
   const v=i===11&&row.room>1?.85*(row.mix??.18):stands(row,i);input.value=v;input.disabled=i===11&&!row.room;out.value=shown(i,v);label.classList.toggle('moved',i in row.knobs||i===11&&row.room>1&&row.mix!==null)
  });
  const frozen=ks.some(freezes),ready=ks.every(k=>stemFits(k));
  $('insFreeze').setAttribute('aria-pressed',String(frozen));$('insFreeze').textContent=frozen?'Unfreeze':'Freeze';
  $('insFreezeNote').textContent=job?'Freezing · '+Math.round(100*job.share)+'%':!frozen?'Playing live.'+(active.heavy?' Freeze a busy part to save power.':''):!ready?'Waiting to freeze.':ks.some(k=>strain.has(k))&&!ks.some(k=>modeled[k].frozen)?'Frozen, because this computer could not play it live.':'Frozen. It plays as rendered, and again after each edit.';
  $('insOctave').textContent=keyNames[octave%12]+(octave/12-1)+'–'+keyNames[octave%12]+octave/12;$('insDown').disabled=octave<=24;$('insUp').disabled=octave>=96;
  const held=new Set(down.values());
  keys.forEach((b,i)=>{const n=octave+i,name=keyNames[n%12]+(Math.floor(n/12)-1);b.textContent=name;b.setAttribute('aria-label',name);b.setAttribute('aria-pressed',String(held.has(n)))});
  $('insSoft').setAttribute('aria-pressed',String(feet[67]>0));$('insSost').setAttribute('aria-pressed',String(feet[66]>0));
  const foot=Math.round(100*feet[64]);$('insSustain').value=foot;$('insSustainValue').textContent=foot?foot<100?foot+'%':'Down':'Up'
 }
 // Where the render of this instrument stands, and what it left out.
 function drawRender(ks,row,job){
  const note=$('insRenderNote'),trouble=ks.map(k=>!stemFits(k)&&stemTrouble.get(k)).find(Boolean),ready=ks.length>0&&ks.every(k=>stemFor(k)),busy=job||hearing;
  const meanwhile=ks.length?' The synth plays until it is ready.':'';
  note.textContent=busy?(busy.phase==='fetch'?'Downloading the instruments · '+megabytes+'.':'Rendering · '+Math.round(100*busy.share)+'%.')+(ready?'':meanwhile):
   trouble?(trouble.stopped?'Stopped.':'This could not be rendered. '+trouble.message)+' The synth plays the part.':
   heard?heard:!ks.length?(bloodReady.has('catalog')?'':'The first use downloads '+megabytes+'. ')+'Choose a part, or hear it first.':
   ready?'Rendered. It plays as written, and renders again after each edit.':'Waiting to render.'+meanwhile;
  note.classList.toggle('warn',!!trouble&&!trouble.stopped&&!busy);
  const turns=['insStop','insAgain','insHear'].map($),held=turns.find(b=>b===document.activeElement);
  $('insStop').hidden=!busy;$('insAgain').hidden=!trouble||!!busy;$('insHear').hidden=!!busy;$('insShare').hidden=!busy;
  // The button under a keyboard may have gone. Its successor takes the focus.
  if(held?.hidden)turns.find(b=>!b.hidden)?.focus();
  if(busy&&busy.phase!=='fetch')$('insShare').value=busy.share;else $('insShare').removeAttribute('value');
  const can=active.articulations??[];$('insHowRow').hidden=$('insHowNote').hidden=!can.length;
  if(can.length&&$('insHow').dataset.id!==active.id){$('insHow').dataset.id=active.id;$('insHow').replaceChildren(...['normal',...can].map(a=>new Option(artName(a),a)))}
  $('insHow').value=row.articulation??'normal';$('insDry').value=row.dry?'1':'';
  const made=ks.map(k=>stemFor(k)).find(Boolean),gaps=made?renderGaps(made.unsupported,made.notes,active.kit):[];
  $('insGaps').hidden=!gaps.length;$('insGapList').replaceChildren(...gaps.map(text=>{const li=document.createElement('li');li.textContent=text;return li}));
  // The keys the part uses, by the names the note editor gives them, and what the kit plays for each.
  $('insKit').hidden=!active.kit;if(!active.kit)return;
  const used=[...new Set((original?source:draft).filter((n,i)=>n[4]===6&&(original||!gone.has(i))).map(n=>n[2]))].sort((a,b)=>a-b);
  $('insKitMap').replaceChildren(...used.map(key=>{
   const hit=active.keys.find(x=>x[0]===key),line=document.createElement('div'),from=document.createElement('dt'),to=document.createElement('dd');
   from.textContent=drumName(key)+' · '+key;to.textContent=hit?catalogList.pieces[hit[1]].name+(hit[4]?' · stand-in':''):'Left out';line.append(from,to);return line
  }))
 }
 // A short phrase on the instrument as it is set, without touching the part.
 let hearing=null,heard='';
 async function sound(){
  quiet();const {id,gain,articulation,dry,seed}=rowNow(),cancel=new AbortController(),mine=hearing={phase:'fetch',share:0,stop:()=>cancel.abort(Error('Stopped.'))};heard='';draw();
  const c=new AudioContext(),top=active.home+12>active.high?-1:1;
  try{
   await c.resume();
   await Promise.race([bloodModule('catalog'),new Promise((_,no)=>cancel.signal.addEventListener('abort',()=>no(cancel.signal.reason)))]);
   mine.phase='render';draw();
   const notes=active.kit?[36,42,38,42,36,36,38,46].map((key,i)=>({at:i*.28,key,velocity:i%2?.55:.8})):
    [[0,0,.5],[.5,4,.5],[1,7,.5],[1.5,12,1.2]].map(([at,up,length],i)=>({at,length,key:active.home+top*up,velocity:.6+.08*i,...articulation&&{articulation}}));
   const out=await renderCatalog({[active.kit?'kit':'instrument']:id,notes,rate:c.sampleRate,seed,dry,tail:3,trim:true},{signal:cancel.signal,progress:x=>{mine.share=x;draw()}});
   const buffer=c.createBuffer(2,out.frames,out.rate),play=c.createBufferSource(),level=c.createGain();buffer.copyToChannel(out.left,0);buffer.copyToChannel(out.right,1);
   play.buffer=buffer;level.gain.value=10**((gain+(catalogTrim[id]??0))/20);play.connect(level);level.connect(c.destination);
   phrase={context:c};play.onended=()=>{if(phrase?.context===c)quiet()};play.start()
  }catch(e){c.close().catch(()=>{});if(!cancel.signal.aborted)heard='This could not be rendered. '+e.message}
  finally{if(hearing===mine)hearing=null;draw()}
 }
 let phrase=null;
 function quiet(){hearing?.stop();hearing=null;phrase?.context.close().catch(()=>{});phrase=null}
 async function use(k){
  const on=modeled[k]?.id===active.id,row=structuredClone(rowNow());release();
  await setModeled(k,on?null:row);
  $('insUseNote').textContent=on?partNames[k]+' is back on its synth.':active.way!=='live'||pianoTrouble?'':active.name+' plays the '+partWords[k].toLowerCase()+' part.';draw()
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
 const retune=()=>active.way==='live'&&own?.node.port.postMessage({pianos:{routes:route(rowNow())}});
 async function press(source,pitch,velocity=+$('insVelocity').value){
  if(active.way!=='live'||pitch<21||pitch>108)return;down.set(source,pitch);draw();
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
 $('insOpen').onclick=()=>{build();const k=modeled.findIndex(Boolean);if(!holders().length&&k>=0)active=shelf.find(x=>x.id===modeled[k].id)??active;panel.showModal();drawBand();list();draw()};
 $('insClose').onclick=()=>panel.close();panel.onclose=()=>{release();quiet();shut()};
 $('insBand').onchange=e=>{const name=e.target.value;if(name)useBand(name).catch(x=>{$('insUseNote').textContent=x.message})};
 $('insFilter').oninput=list;$('insMidi').onclick=connect;
 $('insLevel').oninput=e=>change(r=>{r.gain=+e.target.value});
 $('insHear').onclick=sound;$('insStop').onclick=()=>{hearing?hearing.stop():stemJob?.stop()};$('insAgain').onclick=()=>{for(const k of holders())renderAgain(k)};
 $('insHow').onchange=e=>change(r=>{r.articulation=e.target.value==='normal'?undefined:e.target.value});
 $('insDry').onchange=e=>change(r=>{r.dry=!!e.target.value});$('insTake').onclick=()=>change(r=>{r.seed=r.seed%999+1});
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
 window.midimancy.instruments={open:()=>$('insOpen').click(),list:()=>shelf.map(({id,name,family,way})=>({id,name,family,way})),read:()=>structuredClone(modeled),bands:()=>structuredClone(bands),band:useBand,set:(part,row)=>setModeled(part,row&&{...freshRow(row.id),...row}),trouble:k=>stemTrouble.get(k)?.message??'',ready:modeledSettled,stems:()=>[...stemsReady.keys()]}
})();
