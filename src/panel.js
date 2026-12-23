// Seconds from the start to a beat. An imported tempo map ([tick at 480 PPQ, µs per
// quarter]) is followed as the engine follows it, its last tempo held past the clip.
function silkSeconds(options,beat){
 const map=options.tempos?.length>1?options.tempos:null;
 if(!map)return beat*60/options.bpm;
 return map.reduce((s,[t,us],i)=>s+Math.max(0,Math.min(beat*480,map[i+1]?.[0]??Infinity)-t)/480*us/1e6,0)
}
// Standalone PCM export. The same processor runs on the worklet audio thread,
// in this chunked renderer and in the offline test harness.
async function silkWave(options,progress,rate=48000){
 const Offline=createLoom(rate,class{port={postMessage(){}}},()=>{});
 const engine=new Offline({processorOptions:options});
 const frames=Math.round(silkSeconds(options,options.duration)*rate);
 const bytes=frames*6,buffer=new ArrayBuffer(44+bytes);
 const view=new DataView(buffer),ascii=(p,s)=>{for(let i=0;i<s.length;i++)view.setUint8(p+i,s.charCodeAt(i))};
 const u16=(i,x)=>view.setUint16(i,x,true),u32=(i,x)=>view.setUint32(i,x,true);
 ascii(0,'RIFF');u32(4,36+bytes);ascii(8,'WAVEfmt ');u32(16,16);
 u16(20,1);u16(22,2);u32(24,rate);u32(28,6*rate);u16(32,6);u16(34,24);
 ascii(36,'data');u32(40,bytes);
 const out=[[new Float32Array(128),new Float32Array(128)]];
 let pos=44;
 for(let base=0;base<frames;base+=128){
  engine.process([],out);
  for(let j=0;j<128&&base+j<frames;j++){
   const tail=Math.min(1,(frames-base-j-1)/(.025*rate));
   for(let ch=0;ch<2;ch++){
    const x=Math.round(8388607*Math.max(-1,Math.min(1,out[0][ch][j]))*tail);
    view.setUint8(pos++,x);view.setUint8(pos++,x>>8);view.setUint8(pos++,x>>16)
   }
  }
  if(base%16384===0&&progress){
   if(progress(base/frames)===false)return null;
   await new Promise(resolve=>setTimeout(resolve,0))
  }
 }
 return buffer
}
;(()=>{
 const panel=$('silkPanel'),select=$('silkMode'),main=$('silkPlay');
 const order=silkBank.map(p=>p.id);
 const pageOf=p=>silkPages.findIndex(group=>group.includes(p));
 const byId=id=>silkBank.find(v=>v.id===id);
 const lanes=['lead','keys','bass','reply','pad','clav'];
 const auditionNames={solo:'Signature phrase',compare:'Same phrase',touch:'Velocity sweep',mix:'Current V4 mix',astral:'The Listening Tree',song:'Glasshouse Express'};
 const white=[0,2,4,5,7,9,11],letters='awsedftgyhujkolp;'.split('');
 const pressed=new Map(),sustained=new Set(),tabs=[],keys=[],previous=[];
 let active=silkII[0],oct=silkII[0].oct,hold=false,velocity=83,initial=null;
 let context=null,ready=null,live=null,player=null,scope=null,screen=0,renderId=0,drawCounter=0;
 let generation=0,exporting=false,playId=0;
 // Four version keys, shown for the Foundry instruments.
 const formKeys=[0,1,2,3].map(j=>{
  const el=document.createElement('button');el.onclick=()=>version(j);$('silkForms').append(el);return el});
 function version(j){
  if(!active.forms||(silkForms[active.id]??0)===j)return;
  remember();silkForms[active.id]=j;broadcast();refresh();
  if(player&&!['mix','song','astral'].includes(player.mode))play();else if(!player)now(active.name+'  ·  '+active.forms[j][0])
 }
 const nameOf=p=>['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][p%12]+(Math.floor(p/12)-1);
 const now=x=>{$('silkNow').textContent=x};
 const status=x=>{$('silkRouteInfo').textContent=x};
 const mode=()=>Object.hasOwn(auditionNames,select.value)?select.value:'solo';
 function auditionOptions(id,scene){
  if(scene!=='mix')return {...silkPhrase(id,scene,silkState()),polish:{...polish}};
  // Six additional beats leave the last chord room to decay.
  const duration=38;
  return {bpm:bpm(),frozen:frozen?.slice(),once:true,duration,notes:performed(notes).map(n=>n.slice()),...clip.tempos&&{tempos:clip.tempos},
   silk:silkState(),polish:{...polish},tone:currentCart().id,mix:parts.map((_,i)=>+audible(i)),
   auto,held:auto?held.slice():p.slice(),
   curves:curves.map(c=>[...c.map(pt=>pt.slice()),[duration,c.at(-1)[1]]])}
 }
 const sendTo=(target,m)=>target?.node.port.postMessage(m);
 const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
 const waveform=new Float32Array(1024);
 // One control: the hidden range input keeps the value, the dial shows it.
 function turn(x,j){$('sf'+j).value=x;$('sv'+j).textContent=x;$('dsv'+j).style.setProperty('--v',x*2.7+'deg')}
 let shown='';
 function scopePaint(){
  const canvas=$('silkScope'),g=canvas.getContext('2d');
  if(!g||!canvas.clientWidth)return;
  const w=canvas.clientWidth,h=canvas.clientHeight,r=Math.min(window.devicePixelRatio||1,2);
  if(canvas.width!==Math.round(w*r)||canvas.height!==Math.round(h*r)){canvas.width=Math.round(w*r);canvas.height=Math.round(h*r)}
  g.setTransform(r,0,0,r,0,0);g.clearRect(0,0,w,h);
  const tint=active.ink,fade=g.createLinearGradient(0,0,w,0);
  fade.addColorStop(0,tint+'50');fade.addColorStop(.25,tint);fade.addColorStop(.75,tint);fade.addColorStop(1,tint+'50');
  const bloom=g.createRadialGradient(w*.5,h*.5,2,w*.5,h*.5,w*.6);
  bloom.addColorStop(0,tint+'27');bloom.addColorStop(1,tint+'00');g.fillStyle=bloom;g.fillRect(0,0,w,h);
  let peak=0,start=0;
  if(scope){
   scope.getFloatTimeDomainData(waveform);
   for(let i=0;i<waveform.length;i++)peak=Math.max(peak,Math.abs(waveform[i]));
   for(let i=1;i<350;i++)if(waveform[i-1]<0&&waveform[i]>=0){start=i;break}
  }
  const liveDisplay=peak>.0002,m=order.indexOf(active.id)+1;
  g.strokeStyle=fade;
  for(let j=0;j<18;j++){
   g.globalAlpha=j===9?.94:.10+.17*(1-Math.abs(j-9)/9);
   g.lineWidth=j===9?1.6:.86;
   g.beginPath();
   for(let i=0;i<330;i++){
    const u=i/329,phase=6.28318*(u*2.3+j*.016);
    const trace=liveDisplay?waveform[start+Math.min(650,Math.floor(630*u)+j)]*.69/Math.max(.15,peak):
      (.50*Math.sin(phase)+.22*Math.cos(phase*(1.3+.13*m))+.16*Math.sin(phase*2.95+.18*j));
    const x=w*u,y=h*(.51+.32*trace+.018*(j-9)*Math.sin(Math.PI*u));
    if(!i)g.moveTo(x,y);else g.lineTo(x,y)
   }
   g.stroke()
  }
  g.globalAlpha=1;$('silkMeter').textContent=liveDisplay?Math.round(20*Math.log10(peak))+' dBFS':'READY'
 }
 function animate(){
  if(!panel.open)return;
  if(drawCounter++%3===0)scopePaint();
  screen=requestAnimationFrame(animate)
 }
 function mark(){
  const down=new Set([...pressed.values()].map(o=>o.pitch));
  for(const v of sustained)down.add(v.pitch);
  if(player)for(const n of player.options.notes){
   if(n[0]>player.beat*480)break;
   if(n[4]!==6&&n[0]+n[1]>=player.beat*480)down.add(n[2])
  }
  keys.forEach((key,i)=>key.classList.toggle('held',down.has((oct+1)*12+i)))
 }
 function octave(n){
  oct=Math.min(6,Math.max(1,n));$('silkOctave').textContent='C'+oct+'–C'+(oct+2);
  $('silkDown').disabled=oct===1;$('silkUp').disabled=oct===6;
  keys.forEach((el,i)=>{const name=nameOf((oct+1)*12+i)+(letters[i]?' ('+letters[i].toUpperCase()+')':'');el.setAttribute('aria-label',name);el.title=name});
  mark()
 }
 function refresh(){
  const i=order.indexOf(active.id);
  panel.style.setProperty('--honey',active.ink);
  $('silkName').textContent=active.name;
  const page=pageOf(active);
  $('silkPage').value=String(page);
  tabs.forEach((el,j)=>{el.hidden=pageOf(silkBank[j])!==page});
  $('silkFamily').textContent=String(i+1).padStart(2,'0')+'  /  '+active.voice;
  const pairName=byId(silkPairs[active.id][0]).name;
  $('silkInfo').textContent=active.description;
  $('silkForms').hidden=!active.forms;
  active.forms?.forEach(([name],j)=>{formKeys[j].textContent=name;formKeys[j].setAttribute('aria-pressed',String((silkForms[active.id]??0)===j))});
  $('silkLayer').textContent='+ '+pairName;
  $('sf7').disabled=!silkLayers[active.id];
  $('silkLayer').title='Layer '+pairName+' on new notes';
  $('silkLayer').setAttribute('aria-pressed',String(silkLayers[active.id]));
  $('silkUse').textContent='Use on '+lanes[active.home];
  $('silkUndo').disabled=!previous.length;
  $('silkDry').setAttribute('aria-pressed',String(!silkWet));
  $('silkHold').setAttribute('aria-pressed',String(hold));
  $('silkRevert').disabled=!initial;
  tabs.forEach((el,j)=>el.setAttribute('aria-pressed',String(j===i)));
  silkControls[active.id].forEach(turn);
  if(shown!==active.id){shown=active.id;$('silkArt').innerHTML=artwork(shown)}
  if(panel.open)scopePaint()
 }
 function broadcast(){
  moved.clear();if(frame)cancelAnimationFrame(frame);frame=0;
  const m={silk:silkState()};send(m);sendTo(live,m);sendTo(player,m);
  if(preview)sendTo(preview,m);
  handoff()
 }
 // A fader drag fires input events faster than the display refreshes. Coalesce them into
 // one message per animation frame that carries only the moved sounds' rows. The change
 // event flushes at once, so every audio node receives the final value.
 const moved=new Set();let frame=0;
 function flush(){
  if(frame)cancelAnimationFrame(frame);frame=0;if(!moved.size)return;
  const settings={};for(const id of moved)settings[id]=silkControls[id].slice();moved.clear();
  const m={silk:{settings}};send(m);sendTo(live,m);sendTo(player,m);
  if(preview)sendTo(preview,m);
  handoff()
 }
 function remember(){
  const snap={id:active.id,values:silkControls[active.id].slice(),wet:silkWet,layer:silkLayers[active.id],form:silkForms[active.id]??0};
  const last=previous.at(-1);
  if(last&&last.id===snap.id&&last.wet===snap.wet&&last.layer===snap.layer&&last.form===snap.form&&last.values.every((x,i)=>x===snap.values[i]))return;
  previous.push(snap);if(previous.length>64)previous.shift();
  $('silkUndo').disabled=false
 }
 function patch(id,replay=true){
  const selected=byId(id);if(!selected)throw Error('Unknown sound');
  const wasPlaying=!!player&&!['mix','song','astral'].includes(player.mode);
  allOff();active=selected;octave(selected.oct);
  refresh();
  if(wasPlaying&&replay)play();
  else if(!player)now(active.voice)
 }
 function applyRoutes(routes,lead){
  routes.forEach((id,k)=>{
   silkRoutes[k]=id;
   if(k>0)silkTitles[k].textContent=byId(id)?.name??parts[k]
  });
  if(lead&&lead!==library[installed].id)window.midimancy.insert(lead);
  broadcast();refresh();
  if(player?.mode==='mix')play()
 }
 const keep=()=>initial??={lead:library[installed].id,routes:silkRoutes.slice(),forms:{...silkForms},kit:structuredClone(polish.kit)};
 function install(all){
  keep();
  const page=pageOf(active);
  const ensembles=[
   [null,'opal','atlas','copper','halo','cedar'],
   [null,'velour','caldera','lumen','nacre','cedar'],
   [null,'terrarium','caldera','mycelium','nacre','sitara'],
   [null,'velour','atlas','pewter','sirocco','spring'],
   [null,'aurora','monolith','talon','reverie','cedar']
  ];
  const leads=['ember','mistral','tachyon','mistral','comet'];
  const routes=all?ensembles[page].slice():silkRoutes.slice();
  if(!all&&active.home!==0)routes[active.home]=active.id;
  const lead=all?leads[page]:active.home===0?active.id:library[installed].id;
  applyRoutes(routes,lead);
  status((all?'Ensemble loaded':active.name+' on '+lanes[active.home])+'. Close and press Play.')
 }
 // The versions that stay clearest of each other, with drums to match.
 function skylight(){
  keep();Object.assign(silkForms,{comet:1,aurora:3,monolith:3,talon:3,reverie:2});
  Object.assign(polish.kit,{kick:[2,50,50,50,50],snare:[1,50,50,50,50],clap:[1,50,50,50,50],hats:[1,50,50,50,50]});polishChanged(polishKits);
  applyRoutes([null,'aurora','monolith','talon','reverie','cedar'],'comet');
  status('Skylight set loaded. Close and press Play.')
 }
 function restore(){
  if(!initial)return;
  const saved=initial;initial=null;
  for(const id in silkForms)silkForms[id]=saved.forms[id]??0;
  if(JSON.stringify(polish.kit)!==JSON.stringify(saved.kit)){Object.assign(polish.kit,saved.kit);polishChanged(polishKits)}
  applyRoutes(saved.routes,saved.lead);status('Previous instruments restored.')
 }
 function failure(e){
  now('Audio unavailable. '+e.message);
  if(!context||context.state==='closed')ready=null
 }
 async function prepare(){
  if(!context){
   const c=context=new AudioContext();
   scope=c.createAnalyser();scope.fftSize=1024;scope.connect(c.destination);
   ready=(async()=>{
    if(!c.audioWorklet)return false;
    const url=URL.createObjectURL(new Blob([$('engine').textContent],{type:'text/javascript'}));
    try{await c.audioWorklet.addModule(url);return true}
    catch(error){if(!c.createScriptProcessor)throw error;return false}
    finally{URL.revokeObjectURL(url)}
   })()
  }
  await context.resume();return ready
 }
 function make(options,worklet,ondata){
  const c=context,volume=c.createGain();
  let sound;
  if(worklet){
   sound=new AudioWorkletNode(c,'loom',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2],processorOptions:{...options,lite:slowDevice()}});
   sound.port.onmessage=e=>ondata?.(e.data);
   sound.onprocessorerror=()=>{stop();now('Audio processor stopped. Reopen the bank to retry.')}
  }else{
   // Local-file fallback for browsers that do not expose AudioWorklet.
   const Shim=createLoom(c.sampleRate,class{port={postMessage:value=>ondata?.(value)}},()=>{});
   const proc=new Shim({processorOptions:options});
   sound=c.createScriptProcessor(1024,0,2);
   sound.port={postMessage:data=>proc.port.onmessage({data})};
   sound.onaudioprocess=e=>{
    const l=e.outputBuffer.getChannelData(0),r=e.outputBuffer.getChannelData(1);
    for(let i=0;i<l.length;i+=128){
     if(!proc.process([],[[l.subarray(i,i+128),r.subarray(i,i+128)]]))break
    }
   }
  }
  volume.gain.value=.88;sound.connect(volume);volume.connect(scope);
  return {node:sound,volume,options,beat:0}
 }
 function dispose(handle){
  if(!handle)return;
  const t=context.currentTime;
  handle.volume.gain.setTargetAtTime(0,t,.006);
  setTimeout(()=>{
   sendTo(handle,{dispose:true});handle.node.disconnect();handle.volume.disconnect();
   if('onaudioprocess' in handle.node)handle.node.onaudioprocess=null;
   handle.node.port.onmessage=null
  },55)
 }
 function stop(finished=false){
  playId++;dispose(player);player=null;main.textContent='▶  Play';
  $('silkProgress').style.width=finished?'100%':'0%';
  if(!finished)$('silkTime').textContent='';
  now(finished?'End of performance':active.voice);mark()
 }
 async function play(){
  stop();allOff();const token=++playId,scene=mode(),id=active.id;
  main.textContent='■  Stop';now('Preparing audio…');
  try{
   const worklet=await prepare();
   if(token!==playId||!panel.open)return;
   const options=auditionOptions(id,scene);
   const session=make(options,worklet,([beat,p,l,r,end])=>{
    if(player!==session)return;
    session.beat=beat;mark();
    $('silkProgress').style.width=(100*beat/options.duration)+'%';
    $('silkTime').textContent=clock(silkSeconds(options,beat))+' / '+clock(silkSeconds(options,options.duration));
    if(scene==='song'||scene==='astral'){
     const list=scene==='astral'?astralScenes:silkScenes;
     const row=list.findLast(row=>beat>=row[0]*4);now(row[1]+'  ·  '+row[2])
    }else if(scene==='mix')now(beat>=32?'Release':'Current V4 mix  ·  Bar '+(17+Math.floor(beat/4)));
    else now(auditionNames[scene]+'  ·  '+byId(id).name);
    if(end)stop(true)
   });
   session.mode=scene;player=session
  }catch(e){if(token===playId){stop();failure(e)}}
 }
 let keySerial=0;
 async function keyDown(i,source){
  if(pressed.has(source)||i<0||i>24)return;
  const token=generation;
  const n={key:++keySerial,pitch:(oct+1)*12+i,velocity,id:active.id};
  pressed.set(source,n);mark();
  try{
   const worklet=await prepare();
   if(generation!==token||!panel.open||pressed.get(source)!==n&&!sustained.has(n))return;
   if(!live)live=make({...silkOptions([],100,32,silkState(),false),polish:{...polish}},worklet);
   sendTo(live,{on:n});if(!player)now(active.name+'  ·  '+nameOf(n.pitch))
  }catch(e){pressed.delete(source);mark();failure(e)}
 }
 function keyUp(source){
  const n=pressed.get(source);if(!n)return;
  pressed.delete(source);if(hold)sustained.add(n);else sendTo(live,{off:n.key});mark()
 }
 function allOff(){
  pressed.clear();sustained.clear();sendTo(live,{panic:true});mark()
 }
 let roving=0;
 function rove(j,move=true){
  if(keys[roving])keys[roving].tabIndex=-1;roving=j;keys[j].tabIndex=0;if(move)keys[j].focus()
 }
 function toggleHold(){
  hold=!hold;
  if(!hold){for(const n of sustained)sendTo(live,{off:n.key});sustained.clear();mark()}
  $('silkHold').setAttribute('aria-pressed',String(hold))
 }
 function setup(){
  if(tabs.length)return;
  order.forEach((id,i)=>{
   const p=byId(id),el=document.createElement('button');
   el.innerHTML='<i class="plate">'+artwork(id)+'</i><b>'+p.name+'</b><span>'+p.family+'</span>';
   el.style.setProperty('--tint',p.ink);el.onclick=()=>patch(id);$('silkBank').append(el);tabs.push(el)
  });
  // --x places a black key on the 15-key keyboard, --xr within its octave row on phones.
  let w=0;
  for(let i=0;i<25;i++){
   const el=document.createElement('button'),upper=i>11;
   if(!white.includes(i%12)){el.className='black';el.style.setProperty('--x',w);el.style.setProperty('--xr',w-(upper?7:0))}else w++;
   el.style.setProperty('--row',+upper);
   el.textContent=(letters[i]||'').toUpperCase();
   if(letters[i])el.setAttribute('aria-keyshortcuts',letters[i].toUpperCase());
   el.tabIndex=i===roving?0:-1;el.onfocus=()=>rove(i,false);
   el.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();el.setPointerCapture(e.pointerId);keyDown(i,'p'+e.pointerId)};
   el.onlostpointercapture=el.onpointercancel=el.onpointerup=e=>keyUp('p'+e.pointerId);
   el.onclick=e=>{if(e.detail===0){const q='a'+keySerial;keyDown(i,q);setTimeout(()=>keyUp(q),470)}};
   $('silkKeys').append(el);keys.push(el)
  }
  // One Tab stop for the keyboard. Arrows move between keys, Enter or Space plays.
  $('silkKeys').onkeydown=e=>{
   const j={ArrowLeft:roving-1,ArrowRight:roving+1,Home:0,End:24}[e.key];
   if(j===undefined||e.altKey||e.ctrlKey||e.metaKey)return;
   e.preventDefault();rove(Math.max(0,Math.min(24,j)))
  };
  for(let i=0;i<8;i++){
   const x=$('sf'+i);
   x.onpointerdown=remember;x.onkeydown=e=>{if(!e.repeat)remember()};
   x.oninput=()=>{silkControls[active.id][i]=+x.value;turn(+x.value,i);moved.add(active.id);frame||=requestAnimationFrame(flush)};
   x.onchange=flush;
   // Drag up or down to turn. Hold Shift for fine steps, double-click for the factory value.
   const dial=$('dsv'+i);dial.innerHTML=scale;
   const set=v=>{x.value=Math.max(0,Math.min(100,Math.round(v)));x.oninput()};
   dial.onpointerdown=e=>{
    if(e.button!==0||x.disabled)return;
    e.preventDefault();x.focus();remember();dial.setPointerCapture(e.pointerId);
    let y=e.clientY,v=+x.value;
    dial.onpointermove=m=>{v=Math.max(0,Math.min(100,v+(y-m.clientY)*(m.shiftKey?.15:.7)));y=m.clientY;set(v)};
    dial.onpointerup=dial.onpointercancel=()=>{dial.onpointermove=dial.onpointerup=dial.onpointercancel=null;flush()}
   };
   dial.ondblclick=()=>{if(x.disabled)return;remember();set(active.settings[i]);flush()}
  }
 }
 const keyIndex=e=>letters.indexOf(e.key.toLowerCase());
 panel.onkeydown=e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.target.tagName==='SELECT')return;
  const i=keyIndex(e);
  if(i>=0){e.preventDefault();if(!e.repeat)keyDown(i,'k'+i)}
  if(e.key==='Escape')allOff()
 };
 panel.onkeyup=e=>{const i=keyIndex(e);if(i>=0)keyUp('k'+i)};
 function onBlur(){if(panel.open)allOff()}
 $('silkPage').onchange=e=>patch(silkPages[Number(e.target.value)][0].id);
 $('silkOpen').onclick=async()=>{
  stopPreview();if(trial!==null)seat(false,false);if(playing)await toggle();
  setup();panel.showModal();octave(oct);refresh();
  if(!initial)status('Choose a sound or load all six parts.');
  window.addEventListener('blur',onBlur);animate()
 };
 $('silkDone').onclick=()=>panel.close();
 panel.onclose=()=>{
  flush();generation++;renderId++;exporting=false;$('silkExport').textContent='WAV ↓';
  stop();allOff();hold=false;dispose(live);live=null;
  cancelAnimationFrame(screen);window.removeEventListener('blur',onBlur);
  const c=context;context=ready=scope=null;
  if(c)setTimeout(()=>c.close().catch(()=>{}),100)
 };
 main.onclick=()=>{if(player||main.textContent.includes('Stop'))stop();else play()};
 $('silkAstral').onclick=()=>{select.value='astral';play()};
 $('silkSong').onclick=()=>{select.value='song';play()};
 select.onchange=()=>{if(player)play();else now(auditionNames[mode()])};
 $('silkDown').onclick=()=>{allOff();octave(oct-1)};
 $('silkUp').onclick=()=>{allOff();octave(oct+1)};
 $('silkHold').onclick=toggleHold;
 $('silkVelocity').oninput=e=>{velocity=+e.target.value;$('silkVelValue').textContent=velocity};
 $('silkUse').onclick=()=>install(false);$('silkLoad').onclick=()=>install(true);
 $('silkRevert').onclick=restore;
 $('silkLayer').onclick=()=>{
  remember();silkLayers[active.id]=!silkLayers[active.id];broadcast();refresh();
  if(player&&!['mix','song','astral'].includes(player.mode))play()
 };
 $('silkDry').onclick=()=>{remember();silkWet=!silkWet;broadcast();refresh()};
 $('silkReset').onclick=()=>{remember();silkControls[active.id]=active.settings.slice();silkLayers[active.id]=false;silkForms[active.id]=0;silkWet=true;broadcast();refresh()};
 $('silkUndo').onclick=()=>{
  const last=previous.pop();if(!last)return;
  if(last.bank){initial=last.original;recall(last.bank,false);return}
  silkControls[last.id]=last.values;silkWet=last.wet;silkLayers[last.id]=last.layer;silkForms[last.id]=last.form;broadcast();
  if(last.id!==active.id)patch(last.id);else refresh()
 };
 $('silkExport').onclick=async()=>{
  const btn=$('silkExport');
  if(exporting){renderId++;exporting=false;btn.textContent='WAV ↓';status('Render cancelled.');return}
  const token=++renderId,scene=mode(),id=active.id;
  const options=auditionOptions(id,scene);
  exporting=true;btn.textContent='Cancel';
  try{
   const wave=await silkWave(options,f=>{
    if(renderId!==token)return false;
    status('Rendering 24-bit WAV · '+Math.floor(100*f)+'%');return true
   });
   if(!wave||token!==renderId)return;
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([wave],{type:'audio/wav'}));
   a.download=(scene==='mix'?'V4-Mix':scene==='song'?'Glasshouse-Express':scene==='astral'?'The-Listening-Tree':'Silk-'+byId(id).name+'-'+scene)+'.wav';a.click();
   setTimeout(()=>URL.revokeObjectURL(a.href),5000);status('WAV ready · 48 kHz stereo')
  }catch(e){status('Render failed. '+e.message)}
  finally{if(token===renderId){exporting=false;btn.textContent='WAV ↓'}}
 };
 polishWatch.push(families=>{if(live||player)for(const h of [live,player])sendTo(h,polishMessage(context.sampleRate,families))});
 // Production desk
 // Preset handlers
 window.midimancy.silk={
  capture,recall:bank=>recall(bank),
  open:()=>$('silkOpen').onclick(),bank:()=>structuredClone(silkBank),
  read:()=>({...silkState(),lead:library[installed].id}),
  layer:(id,enabled)=>{
   if(!byId(id)||typeof enabled!=='boolean')throw Error('Expected a sound ID and boolean');
   if(active.id!==id)patch(id);remember();silkLayers[id]=enabled;broadcast();refresh()
  },
  set:(id,values)=>{
   if(!byId(id)||!Array.isArray(values)||![4,8].includes(values.length)||Array.from(values).some(x=>!Number.isFinite(x)||x<0||x>100))throw Error('Expected a sound ID and four or eight values between 0 and 100');
   if(active.id!==id)patch(id);remember();silkControls[id].splice(0,values.length,...values);broadcast();refresh()
  },
  version:(id,n)=>{
   if(!byId(id)?.forms||!Number.isInteger(n)||n<0||n>3)throw Error('Expected a Foundry sound ID and a version from 0 to 3');
   if(active.id!==id)patch(id);version(n)
  },
  ensemble:()=>install(true),skylight,restore,
  render:(id,scene='solo')=>silkWave(auditionOptions(id,scene),()=>true)
 };
 if(window.location?.hash==='#silk'||/MIDImancy-Silk(?:-02)?\.html$/i.test(window.location?.pathname||'')&&window.location.hash!=='#theme')$('silkOpen').onclick()
})();
