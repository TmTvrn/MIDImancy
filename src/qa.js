// Gauntlet QA bridge. It is inert unless the page URL contains ?qa=1.
// Scenarios drive the real controls into named states. Audio renders run
// offline in fixed 128-frame blocks, because a headless browser has no audio
// device and throttles timers. 'worklet' runs the shipping AudioWorklet in an
// OfflineAudioContext. 'export' runs the same processor in the chunked
// renderer that the WAV export uses, and times every block.
if(typeof location!=='undefined'&&/[?&]qa=1\b/.test(location.search))(()=>{
 const errors=[];
 addEventListener('error',e=>errors.push(String(e.message||e)));
 addEventListener('unhandledrejection',e=>errors.push(String(e.reason?.message||e.reason)));
 const settle=(ms=80)=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(r,ms))));
 const encode=f32=>{
  const u=new Uint8Array(f32.buffer,f32.byteOffset,f32.byteLength);let s='';
  for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));
  return btoa(s)
 };
 const interleave=(l,r)=>{const out=new Float32Array(2*l.length);for(let i=0;i<l.length;i++){out[2*i]=l[i];out[2*i+1]=r[i]}return out};
 const loopSeconds=()=>clipSeconds();
 const silk=()=>window.midimancy.silk;
 async function worklet(opts,frames,rate){
  const context=new OfflineAudioContext(2,frames,rate);
  const url=URL.createObjectURL(new Blob([$('engine').textContent],{type:'text/javascript'}));
  try{await context.audioWorklet.addModule(url)}finally{URL.revokeObjectURL(url)}
  const voice=new AudioWorkletNode(context,'loom',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2],processorOptions:opts});
  voice.connect(context.destination);
  const buffer=await context.startRendering();
  return [buffer.getChannelData(0),buffer.getChannelData(1)]
 }
 function chunked(opts,frames,rate){
  const Offline=createLoom(rate,class{port={postMessage(){}}},()=>{});
  const engine=new Offline({processorOptions:opts});
  const out=[[new Float32Array(128),new Float32Array(128)]];
  const L=new Float32Array(frames),R=new Float32Array(frames),blocks=new Float64Array(Math.ceil(frames/128));
  let voices=0;
  for(let i=0,b=0;i<frames;i+=128,b++){
   const t=performance.now();engine.process([],out);blocks[b]=performance.now()-t;
   voices=Math.max(voices,engine.silk?.count??0);
   const n=Math.min(128,frames-i);L.set(out[0][0].subarray(0,n),i);R.set(out[0][1].subarray(0,n),i)
  }
  return {channels:[L,R],blocks,voices,steals:engine.silk?.steals??0}
 }
 function blockStats(blocks,rate){
  const sorted=Float64Array.from(blocks).sort(),budget=128/rate*1000;
  const at=q=>sorted[Math.min(sorted.length-1,Math.floor(q*sorted.length))];
  return {count:sorted.length,budgetMs:+budget.toFixed(3),p50:+at(.5).toFixed(3),p99:+at(.99).toFixed(3),max:+sorted.at(-1).toFixed(3),overBudget:sorted.filter(x=>x>budget).length}
 }
 const db=x=>x>0?+(20*Math.log10(x)).toFixed(1):-Infinity;
 const qa={
  version:1,
  errors:()=>errors.slice(),
  // Place the playhead without playing.
  seek(b){if(playing)throw Error('Pause first');paint(b,targets(b),0,0)},
  async scenario(name,arg={}){
   document.querySelectorAll('dialog[open]').forEach(d=>d.close());
   const run=scenes[name];if(!run)throw Error('Unknown scenario '+name);
   await run(arg);await settle();return qa.telemetry()
  },
  // Render the current project. Returns base64 interleaved float32 PCM.
  async render({seconds=loopSeconds(),rate=48000,path='export'}={}){
   const opts=structuredClone(mainOptions()),frames=Math.round(seconds*rate);
   if(path==='worklet'){const [l,r]=await worklet(opts,frames,rate);return {rate,frames,path,pcm:encode(interleave(l,r))}}
   const {channels:[l,r],blocks,voices,steals}=chunked(opts,frames,rate);
   return {rate,frames,path,pcm:encode(interleave(l,r)),blocks:blockStats(blocks,rate),voices,steals}
  },
  // Time every block without returning audio. The first warm seconds are
  // reported separately: each renderer compiles a fresh engine, and the JIT
  // needs a moment before timings reflect steady playback.
  profile({seconds=loopSeconds(),rate=48000,warm=2}={}){
   // Measure what this device would run: slow ones play the lighter engine.
   const lite=slowDevice(true),{blocks,voices,steals}=chunked({...structuredClone(mainOptions()),lite},Math.round((seconds+warm)*rate),rate);
   const cut=Math.round(warm*rate/128);
   return {...blockStats(blocks.subarray(cut),rate),coldStart:blockStats(blocks.subarray(0,cut),rate),voices,steals,lite}
  },
  // Null test: the AudioWorklet in an OfflineAudioContext against the chunked export renderer.
  async compare({seconds=loopSeconds(),rate=48000}={}){
   const opts=structuredClone(mainOptions()),frames=Math.round(seconds*rate);
   const live=await worklet(structuredClone(opts),frames,rate),{channels:exported}=chunked(opts,frames,rate);
   let peak=0,energy=0,first=-1,signal=0;
   for(let c=0;c<2;c++)for(let i=0;i<frames;i++){
    const d=live[c][i]-exported[c][i];energy+=d*d;signal=Math.max(signal,Math.abs(exported[c][i]));
    if(Math.abs(d)>peak)peak=Math.abs(d);if(first<0&&d!==0)first=i
   }
   return {frames,identical:peak===0,residualPeakDbfs:db(peak),residualRmsDbfs:db(Math.sqrt(energy/(2*frames))),firstDifferentFrame:first,signalPeakDbfs:db(signal)}
  },
  async loadBank(bank){silk().recall(bank);await settle(20);return silk().read()},
  telemetry(){
   const state=window.midimancy.read();
   return {
    revision:window.midimancy.revision(),
    clip:{...clip},bpm:+bpm().toFixed(3),
    notes:notes.length,leadNotes:state.lead.length,locked:state.lead.filter(n=>n.locked).length,
    changed:lead.filter(i=>changes(i)).length,
    tone:state.tone,silk:silk().read().routes,playing,beat:+beat.toFixed(3),
    openDialogs:[...document.querySelectorAll('dialog[open]')].map(d=>d.id),
    errors:errors.slice()
   }
  },
  // Layout checks for the top-most open dialog, or the page when none is open.
  layout(){
   const dialogs=[...document.querySelectorAll('dialog[open]')],scope=dialogs.at(-1)||document.body;
   const visible=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'&&el.checkVisibility?.({contentVisibilityAuto:true,opacityProperty:false,visibilityProperty:true})!==false};
   // The part of an element's box left visible by scrolling and clipping ancestors.
   const shown=el=>{
    let r=el.getBoundingClientRect(),box={left:r.left,top:r.top,right:r.right,bottom:r.bottom};
    for(let a=el.parentElement;a&&a!==document.documentElement;a=a.parentElement){
     const s=getComputedStyle(a);if(!/(auto|scroll|hidden|clip)/.test(s.overflow+s.overflowX+s.overflowY))continue;
     const c=a.getBoundingClientRect();box={left:Math.max(box.left,c.left),top:Math.max(box.top,c.top),right:Math.min(box.right,c.right),bottom:Math.min(box.bottom,c.bottom)}
    }
    return {...box,width:Math.max(0,box.right-box.left),height:Math.max(0,box.bottom-box.top)}
   };
   const name=el=>(el.id?'#'+el.id:el.tagName.toLowerCase()+(el.className&&typeof el.className==='string'?'.'+el.className.trim().split(/\s+/)[0]:''))+(el.textContent?.trim()?' "'+el.textContent.trim().slice(0,24)+'"':el.getAttribute('aria-label')?' ['+el.getAttribute('aria-label')+']':'');
   // WCAG 2.5.8: a target under 24×24 CSS px passes when a 24 px circle
   // centred on it touches no other target. Visually hidden inputs behind
   // a larger control are not pointer targets and are skipped.
   const small=[],clipped=[],unnamed=[],targets=[];
   for(const el of scope.querySelectorAll('button,input:not([type=hidden]),select,textarea,a[href],summary,[role=button],[role=slider],#grid button.event')){
    if(!visible(el)||el.disabled)continue;
    const r=shown(el),s=getComputedStyle(el);if(!r.width||!r.height)continue;
    const label=el.getAttribute('aria-label')||el.labels?.[0]?.textContent?.trim()||el.textContent?.trim()||el.title||el.getAttribute('aria-labelledby');
    if(!label)unnamed.push(name(el));
    if(r.width<=2||r.height<=2||+s.opacity===0)continue;
    targets.push([el,r])
   }
   const touches=(cx,cy,r)=>{const x=Math.max(r.left,Math.min(cx,r.right)),y=Math.max(r.top,Math.min(cy,r.bottom));return (x-cx)**2+(y-cy)**2<144};
   // Undersized targets also fail when their 24 px circles overlap each other.
   let spaced=0;
   const under=targets.filter(([,r])=>r.width<24||r.height<24).map(([el,r])=>[el,r,(r.left+r.right)/2,(r.top+r.bottom)/2]);
   for(const [el,r,cx,cy] of under){
    const hit=targets.some(([o,q])=>o!==el&&!o.contains(el)&&!el.contains(o)&&touches(cx,cy,q))||
     under.some(([o,,ox,oy])=>o!==el&&(ox-cx)**2+(oy-cy)**2<576);
    if(hit)small.push(name(el)+' '+Math.round(r.width)+'×'+Math.round(r.height));else spaced++
   }
   for(const el of scope.querySelectorAll('*')){
    if(!visible(el)||![...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))continue;
    const s=getComputedStyle(el);
    if(/hidden|clip/.test(s.overflowX+s.overflow)&&el.scrollWidth>el.clientWidth+1)clipped.push(name(el))
   }
   // A select clips its chosen label without reporting overflow. Measure the text.
   const ruler=document.createElement('canvas').getContext('2d');
   for(const el of scope.querySelectorAll('select')){
    if(!visible(el)||el.selectedIndex<0)continue;
    const s=getComputedStyle(el);ruler.font=s.font;
    const room=el.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight)-14;
    if(ruler.measureText(el.options[el.selectedIndex].text).width>room+1)clipped.push(name(el)+' "'+el.options[el.selectedIndex].text.slice(0,32)+'"')
   }
   // Controls that cover each other by more than 4 px², excluding nesting.
   const overlaps=[];
   for(let i=0;i<targets.length;i++)for(let j=i+1;j<targets.length;j++){
    const [a,r]=targets[i],[o,q]=targets[j];
    if(a.contains(o)||o.contains(a))continue;
    // Layering by design, such as black keys over white keys, sits in one container.
    const layered=e=>/absolute|fixed/.test(getComputedStyle(e).position);
    if(a.parentElement===o.parentElement&&(layered(a)||layered(o)))continue;
    const w=Math.min(r.right,q.right)-Math.max(r.left,q.left),h=Math.min(r.bottom,q.bottom)-Math.max(r.top,q.top);
    if(w>2&&h>2&&w*h>4)overlaps.push(name(a)+' × '+name(o)+' '+Math.round(w)+'×'+Math.round(h))
   }
   const r=scope.getBoundingClientRect();
   return {scope:dialogs.at(-1)?.id||'page',viewport:[innerWidth,innerHeight],
    overflowX:Math.max(0,document.documentElement.scrollWidth-innerWidth),
    dialogOverflowX:dialogs.length?Math.max(0,Math.round(r.right-innerWidth),Math.round(-r.left)):0,
    targets:targets.length,smallTargets:small.length,smallTargetExamples:small.slice(0,12),undersizedButSpaced:spaced,
    clippedText:clipped.length,clippedExamples:clipped.slice(0,12),
    overlaps:overlaps.length,overlapExamples:overlaps.slice(0,12),
    unnamedControls:unnamed.length,unnamedExamples:unnamed.slice(0,12)}
  },
  // Exercise the review rules through the real controls: an approval lock,
  // a stale reply, a locked-note reply, a valid reply and undo.
  async probe(){
   const api=window.midimancy,r={},lead=api.read().lead.filter(n=>!n.locked);
   const reply=(revision,edits)=>{$('ai').click();$('assist').querySelector('details').open=true;$('reply').value=JSON.stringify({revision,edits});$('reply').oninput();$('inspect').click();return $('receipt').textContent};
   const [a,b]=lead;
   chosen=a.id;renderReview();$('approve').click();
   r.lockApplied=api.read().lead.find(n=>n.id===a.id).locked;
   r.lockedProposeChanged=api.propose([{id:a.id,ticks:a.ticks,pitch:a.pitch+1}]).length;
   r.lockedReplyMessage=reply(api.revision(),[{id:a.id,ticks:a.ticks,pitch:a.pitch+1}]);
   r.lockedReplyAcceptEnabled=!$('accept').disabled;
   r.staleReplyMessage=reply('0000000000000000',[{id:b.id,ticks:b.ticks,pitch:b.pitch+1}]);
   r.staleReplyAcceptEnabled=!$('accept').disabled;
   const before=api.revision();
   r.validReplyMessage=reply(before,[{id:b.id,ticks:b.ticks,pitch:b.pitch+1}]);
   $('accept').click();
   const applied=api.revision();r.validReplyApplied=applied!==before;r.acceptReceipt=$('receipt').textContent;
   document.querySelectorAll('dialog[open]').forEach(d=>d.close());
   $('undo').click();
   r.undoRestoresRevision=api.revision()===before;
   const saved=JSON.parse(JSON.stringify(api.session()));api.restoreSession(saved);
   r.sessionReloadKeepsRevision=api.revision()===before;
   r.lockSurvivesReload=api.read().lead.find(n=>n.id===a.id).locked;
   await settle();return r
  },
  restoreState(){location.reload()}
 };
 const scenes={
  async workstation({beat=14}={}){qa.seek(beat)},
  async cartridges(){$('latch').click()},
  async synths({bank}={}){if(bank)silk().recall(bank);silk().open()},
  async files(){$('files').click()},
  // Import a MIDI or session file through the real file input. Pass base64 bytes.
  async import({name,base64,lead,replace=false}){
   $('files').click();
   const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0)),input=$('songFile'),transfer=new DataTransfer();
   transfer.items.add(new File([bytes],name));input.files=transfer.files;
   await input.onchange({target:input});
   if(lead!==undefined){$('melody').value=lead;$('melody').onchange?.()}
   if(replace&&!$('loadClip').disabled)$('loadClip').click()
  },
  // Open the AI handoff and preview a reply. edits use stable note IDs.
  // Without edits, raise the first two unlocked notes of the visible take a step each.
  async review({edits}={}){
   if(!edits){
    const notes=window.midimancy.read().lead.filter(n=>!n.locked).slice(0,2);
    edits=notes.map((n,i)=>({id:n.id,ticks:n.ticks+(i?0:120),pitch:n.pitch+(i?1:2)}))
   }
   $('ai').click();$('assist').querySelector('details').open=true;
   $('reply').value=JSON.stringify({revision:window.midimancy.revision(),edits});
   $('reply').oninput();$('inspect').click();
   await settle();$('differences').scrollIntoView({block:'center'})
  },
  async theme(){$('museum').click()},
  async produce(){$('pdOpen').click()},
  // Opens the library with a generated test tone (no sample pack) and plays one note.
  async sampler({pitch=60,velocity=100}={}){const s=window.midimancy.sampler;await s.open();await s.demo();await s.audition(undefined,pitch,velocity)}
 };
 qa.scenes=Object.keys(scenes);
 window.midimancy.qa=qa
})();
