const colors=['#77dbff','#b196ff','#ffc478','#77e1ca','#92a9fd','#e391d4','#ff8a98'];
// Imported clips rename the arrangement rows after their source tracks. The built-in names stay for V4 and the import slots.
const silkTitles=[];
const parts=[...partNames],partLabels=[];
function labelParts(){
 parts.forEach((_,k)=>{
  const from=clip.parts?.[k];parts[k]=from?.title||partNames[k];
  // Silk routes relabel rows 1–5 after this. The lead row shows the cartridge unless the source names it.
  if(k)partLabels[k].textContent=parts[k];
  partLabels[k].title=from?'Track '+from.track+' · Ch '+(from.channel+1)+(from.title?' · '+from.title:'')+(from.program===null?'':' · Program '+(from.program+1)):'';
 });
 for(const [button,set,k] of monitorButtons)button.title=(set===muted?'Mute ':'Solo ')+parts[k]
}
const partButtons=[],monitorButtons=[],muted=new Set(),solo=new Set();
const audible=k=>!muted.has(k)&&(!solo.size||solo.has(k));
// What each row is called on screen, for the two part pickers. Silk and imports rename rows.
const partName=k=>silkTitles[k]?.textContent||parts[k];
let pickerNames='';
function nameParts(){
 const all=parts.map((_,k)=>partName(k)),now=all.join('\n');if(now===pickerNames)return;
 pickerNames=now;
 for(const [id,rows] of [['partPick',all.map((name,k)=>[k,name])],['moveTo',[['','Move to…'],...all.map((name,k)=>[k,name])]]]){
  $(id).innerHTML='';
  for(const [value,text] of rows){const o=document.createElement('option');o.value=value;o.textContent=text;$(id).append(o)}
 }
 $('partPick').value=editing;$('moveTo').value=''
}
function arrangement(){
 nameParts();
 let [g,w,h]=draw('roll'),row=h/7;
 for(let k=0;k<7;k++){
  g.fillStyle=colors[k]+'12';g.fillRect(0,k*row,w,row-1)
 }
 for(let i=0;i<32;i++){g.fillStyle=i%4?'#ffffff0b':'#ffffff29';g.fillRect(w*i/32,0,1,h)}
 // Edited notes take the editor's violet and a thicker bar. notes shares its rows with the draft.
 const moved=new Set(original?[]:draft.filter((_,i)=>changes(i)));
 for(const note of notes){
  const [a,d,n,,k]=note,edited=moved.has(note);
  g.fillStyle=edited?'#cdb3ff':colors[k];g.globalAlpha=audible(k)?a<=480*beat&&a+d>=480*beat?1:.8:.18;
  let y=k===6?(n===36?.77:n===38?.49:.14):.76-.56*Math.min(1,Math.max(0,(n-[65,48,32,66,48,48][k])/17));
  g.fillRect(a*w/15360,k*row+y*(row-3)-(edited?1:0),Math.max(2,d*w/15360-1),edited?5:3)
 }
 g.globalAlpha=1;g.fillStyle='white';g.fillRect(w*beat/32,0,1.6,h)
}
parts.forEach((part,k)=>{
 const row=document.createElement('div');row.style.setProperty('--c',colors[k]);let title=document.createElement('b');title.id='part'+k;title.textContent=part;silkTitles.push(title);
 const open=document.createElement('button');open.className='open';open.title='Edit this part';open.onclick=()=>showPart(k);open.append(title);row.append(open);partButtons.push(open);
 for(let [label,set] of [['Mute',muted],['Solo',solo]]){
  let btn=document.createElement('button');btn.textContent=label[0];btn.title=label+' '+part;btn.id=label.toLowerCase()+k;btn.setAttribute('aria-label',label);btn.setAttribute('aria-labelledby',btn.id+' part'+k);btn.setAttribute('aria-pressed',false);
  monitorButtons.push([btn,set,k]);btn.onclick=()=>{if(set.has(k))set.delete(k);else set.add(k);btn.setAttribute('aria-pressed',set.has(k));send({mix:parts.map((_,i)=>+audible(i))});arrangement();if(trial!==null)previewControls()};row.append(btn)
 }
 partLabels.push(title);$('tracks').append(row)
});
$('bars').innerHTML=Array.from({length:8},(_,i)=>'<span>'+(17+i)+'</span>').join('');
function pitchRange(pitches){
 const min=Math.max(0,Math.min(103,Math.min(...pitches)-3));
 return [min,Math.min(127,Math.max(min+24,Math.max(...pitches)+3))]
}
// General MIDI drum keys 35 to 81, short enough for the key column. The common ones are always shown.
const drumNames='Kick 2,Kick,Rim,Snare,Clap,Snare 2,Floor tom,Closed hat,Floor tom 2,Pedal hat,Low tom,Open hat,Mid tom,Mid tom 2,Crash,High tom,Ride,China,Ride bell,Tambourine,Splash,Cowbell,Crash 2,Vibraslap,Ride 2,High bongo,Low bongo,Mute conga,High conga,Low conga,High timbale,Low timbale,High agogo,Low agogo,Cabasa,Maracas,Whistle,Long whistle,Guiro,Long guiro,Claves,High block,Low block,Mute cuica,Open cuica,Mute triangle,Triangle'.split(',');
const commonDrums=[36,37,38,39,42,44,45,46,48,49,50,51];
const drumName=n=>drumNames[n-35]??'Key '+n;
const noteName=n=>n[4]===6?drumName(n[2]):pname(n[2]);
const rowOf=n=>lanes.indexOf(n);
// The pitch some rows away. Past the last row, the drum part opens the next key.
function rowPitch(n,up){
 if(editing!==6)return n+up;
 return lanes[rowOf(n)-up]??(up>0?lanes[0]+1:lanes.at(-1)-1)
}
let drawnKeys='';
// Rows for the part in the editor: its drum keys, or a range that holds its notes in both takes.
function drawKeys(){
 const used=[source,draft].flatMap(take=>take.filter(n=>n[4]===editing).map(n=>n[2]));
 if(editing===6)lanes=[...new Set([...used,...commonDrums])].sort((a,b)=>b-a);
 else{
  let [min,max]=editing?used.length?pitchRange(used):[48,72]:leadSpan(source,clip.imported);
  if(!editing&&used.length){const [a,b]=pitchRange(used);if(Math.min(...used)<min)min=a;if(Math.max(...used)>max)max=b}
  lanes=Array.from({length:max-min+1},(_,i)=>max-i)
 }
 const now=editing+':'+lanes.join();if(now===drawnKeys)return;
 drawnKeys=now;rows=lanes.length;
 $('review').classList.toggle('kit',editing===6);
 $('keyboard').style.gridTemplateRows='repeat('+rows+',1fr)';
 for(const id of ['keyboard','grid'])$(id).querySelectorAll('.lane').forEach(el=>el.remove());
 $('grid').style.setProperty('--rowHeight',100/rows+'%');
 const every=Math.ceil(rows/16);
 lanes.forEach((n,i)=>{
  const drum=editing===6,black=!drum&&pname(n).includes('♯');
  for(const id of ['grid','keyboard']){
   const lane=document.createElement('i');lane.className='lane'+(black?' black':'');
   if(id==='keyboard'){if(drum){lane.title=drumName(n);if(i%every===0)lane.textContent=drumName(n)}else if(n%12===0)lane.textContent=pname(n)}
   $(id).append(lane)
  }
 })
}
drawKeys();
function decorate(){
 $('beats').innerHTML=Array.from({length:8},(_,i)=>'<span>'+(clip.bar+2*page+Math.floor(i/4))+'.'+(i%4+1)+'</span>').join('');
 $('window').style.left=page*25+'%';
 nameParts();$('partPick').value=editing;
 partButtons.forEach((b,k)=>b.setAttribute('aria-current',k===editing));
 $('grid').setAttribute('aria-label',partName(editing)+' notes. Arrow keys move the chosen note, with Shift they change its length and velocity. Alt+Left and Alt+Right, Home and End choose another note. N adds, Delete removes.');
 $('vel').innerHTML=velocityBars().map(i=>'<i'+(i===chosen?' class="chosen"':'')+' style="left:'+((draft[i][0]%3840)/38.4)+'%;height:'+draft[i][3]/1.27+'%;color:'+(locks.has(i)?'#82efbe':changes(i)?'#cdb3ff':'#88e3ff')+'"></i>').join('');
}
$('roll').onclick=e=>{page=Math.min(3,Math.floor(e.offsetX*4/$('roll').clientWidth));chosen=onPage();renderReview()};
const velocityBars=()=>shown.filter(i=>!gone.has(i)&&Math.floor(draft[i][0]/3840)===page);
// Drag up or down in the lane to set the velocity of the nearest note. A click only chooses it.
$('vel').onpointerdown=e=>{
 if(e.button!==0)return;
 const lane=$('vel'),box=lane.getBoundingClientRect(),at=(e.clientX-box.left)/box.width*3840+page*3840,far=i=>Math.abs(draft[i][0]-at);
 const i=velocityBars().sort((a,b)=>far(a)-far(b)||(b===chosen)-(a===chosen)||draft[b][2]-draft[a][2])[0];
 if(i===undefined||far(i)/3840*box.width>24)return;
 e.preventDefault();chosen=i;renderReview();if(locks.has(i))return;
 const was=draft[i][3],bar=lane.querySelector('.chosen');let v=was;
 lane.setPointerCapture(e.pointerId);
 lane.onpointermove=ev=>{v=Math.max(1,Math.min(127,Math.round(was+(e.clientY-ev.clientY)*127/box.height)));bar.style.height=v/1.27+'%';$('hint').textContent='Velocity '+v};
 lane.onpointerup=lane.onpointercancel=ev=>{
  lane.onpointermove=lane.onpointerup=lane.onpointercancel=null;
  if(ev.type==='pointerup'&&v!==was)setVelocity(v);else renderReview()
 }
};
function grab(x,i){
 // The last few pixels of a note change its length.
 const edge=document.createElement('i');edge.className='edge';x.append(edge);
 edge.onpointerdown=e=>{
  if(e.button!==0||locks.has(i))return;
  e.stopPropagation();
  const grid=$('grid'),step=+$('step').value,wide=x.clientWidth,startX=e.clientX,reach=parseFloat(getComputedStyle(x).paddingLeft)*2;let by=0;
  edge.setPointerCapture(e.pointerId);
  edge.onpointermove=ev=>{by=Math.round((ev.clientX-startX)*3840/grid.clientWidth/step)*step;x.style.width=Math.max(4,wide-reach+by*grid.clientWidth/3840)+'px'};
  edge.onpointerup=edge.onpointercancel=ev=>{
   edge.onpointermove=edge.onpointerup=edge.onpointercancel=null;
   if(ev.type==='pointerup'&&by){chosen=i;renderReview();stretch(by);gridFocus()}else if(by)renderReview()
  }
 };
 x.onpointerdown=e=>{
  if(e.button!==0||locks.has(i))return;
  const grid=$('grid'),step=+$('step').value,startX=e.clientX,startY=e.clientY;
  let dt=0,dp=0;
  x.setPointerCapture(e.pointerId);
  x.onpointermove=ev=>{
   dt=Math.round((ev.clientX-startX)*3840/grid.clientWidth/step)*step;
   dp=Math.round((startY-ev.clientY)*rows/grid.clientHeight);
   x.style.transform='translate('+dt*grid.clientWidth/3840+'px,'+(-dp*grid.clientHeight/rows)+'px)'
  };
  x.onpointerup=x.onpointercancel=ev=>{
   x.onpointermove=x.onpointerup=x.onpointercancel=null;x.style.transform='';
   if(ev.type==='pointerup'&&(dp||dt)){chosen=i;renderReview();move(dt,dp);gridFocus()}
  }
 }
}
knobs.forEach(([box,s],k)=>{
 const dial=box.querySelector('.dial');
 dial.onpointerdown=e=>{
  let y=e.clientY,v=p[k],gesture={};dial.setPointerCapture(e.pointerId);
  dial.onpointermove=m=>{s.value=Math.max(0,Math.min(100,Math.round(v+(y-m.clientY)*(m.shiftKey?.2:.8))));hold(k,+s.value,gesture)};
  dial.onpointerup=dial.onpointercancel=()=>dial.onpointermove=null
 };
 dial.ondblclick=()=>hold(k,null)
});
