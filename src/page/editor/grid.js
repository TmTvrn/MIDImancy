// Drawing the note editor and dragging what is in it.
// The rows of the editor, top to bottom, as MIDI pitches.
let lanes=[],rows=25;
// Whether the keyboard part shows behind the notes.
let harmony=false;
const rowOf=n=>lanes.indexOf(n);
// The pitch some rows away. Past the last row, the drum part opens the next key.
function rowPitch(n,up){
 if(editing!==6)return n+up;
 return lanes[rowOf(n)-up]??(up>0?lanes[0]+1:lanes.at(-1)-1)
}
let drawnKeys='',extraKeys=()=>[];
// Rows for the part in the editor: its drum keys, or a range that holds its notes in both takes.
function drawKeys(){
 const used=[...[source,draft].flatMap(take=>take.filter(n=>n[4]===editing).map(n=>n[2])),...extraKeys()];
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
function decorate(){
 $('beats').innerHTML=Array.from({length:8},(_,i)=>'<span>'+(clip.bar+2*page+Math.floor(i/4))+'.'+(i%4+1)+'</span>').join('');
 $('window').style.left=page*25+'%';
 nameParts();$('partPick').value=editing;
 partButtons.forEach((b,k)=>b.setAttribute('aria-current',k===editing));
 $('grid').setAttribute('aria-label',partName(editing)+' notes. Arrow keys move the chosen note, with Shift they change its length and velocity. Alt+Left and Alt+Right, Home and End choose another note. N adds, Delete removes.');
 $('vel').innerHTML=velocityBars().map(i=>'<i'+(i===chosen?' class="chosen"':'')+' style="left:'+((draft[i][0]%pageTicks)/(pageTicks/100))+'%;height:'+draft[i][3]/1.27+'%;color:'+(locks.has(i)?'#82efbe':changes(i)?'#cdb3ff':'#88e3ff')+'"></i>').join('');
}
const velocityBars=()=>shown.filter(i=>!gone.has(i)&&pageAt(draft[i][0])===page);
// Drag up or down in the lane to set the velocity of the nearest note. A click only chooses it.
$('vel').onpointerdown=e=>{
 if(e.button!==0)return;
 const lane=$('vel'),box=lane.getBoundingClientRect(),at=(e.clientX-box.left)/box.width*pageTicks+page*pageTicks,far=i=>Math.abs(draft[i][0]-at);
 const i=velocityBars().sort((a,b)=>far(a)-far(b)||(b===chosen)-(a===chosen)||draft[b][2]-draft[a][2])[0];
 if(i===undefined||far(i)/pageTicks*box.width>24)return;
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
  edge.onpointermove=ev=>{by=Math.round((ev.clientX-startX)*pageTicks/grid.clientWidth/step)*step;x.style.width=Math.max(4,wide-reach+by*grid.clientWidth/pageTicks)+'px'};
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
   dt=Math.round((ev.clientX-startX)*pageTicks/grid.clientWidth/step)*step;
   dp=Math.round((startY-ev.clientY)*rows/grid.clientHeight);
   x.style.transform='translate('+dt*grid.clientWidth/pageTicks+'px,'+(-dp*grid.clientHeight/rows)+'px)'
  };
  x.onpointerup=x.onpointercancel=ev=>{
   x.onpointermove=x.onpointerup=x.onpointercancel=null;x.style.transform='';
   if(ev.type==='pointerup'&&(dp||dt)){chosen=i;renderReview();move(dt,dp);gridFocus()}
  }
 }
}
function renderReview(){
 const grid=$('grid'),had=!!document.activeElement?.closest?.('#grid');
 drawKeys();drawRecording();drawNotes(grid);describeChosen();
 // Roving tabindex: the grid is one Tab stop. The chosen note holds it; the grid itself only when that note is on another page.
 grid.tabIndex=grid.querySelector('.chosen')?-1:0;if(had)gridFocus();
 decorate();drawNoteHow();for(const f of reviewWatch)f();cursorAt(beat)
}
// Called after the notes are drawn, by whatever draws beside them.
var reviewWatch=[];
function drawNotes(grid){
 grid.querySelectorAll('.event').forEach(e=>e.remove());
 const start=page*pageTicks,percent=pageTicks/100;
 const place=(x,[a,d,n])=>{
  x.style.left=Math.max(0,(a-start)/percent)+'%';x.style.width=(Math.min(a+d,start+pageTicks)-Math.max(a,start))/percent+'%';x.style.top=rowOf(n)*100/rows+'%';grid.append(x)
 };
 const here=([a,d])=>a+d>start&&a<start+pageTicks;
 if(harmony&&editing!==1&&editing!==6)(original?source:draft).forEach((n,i)=>{
  if(n[4]!==1||rowOf(n[2])<0||!here(n)||!original&&gone.has(i))return;
  const x=document.createElement('span');x.className='event context';place(x,n)
 });
 source.forEach((n,i)=>{
  if(n[4]!==editing||!here(n)||!changes(i)||gone.has(i)&&draft[i][4]===editing)return;
  const x=document.createElement('span');x.className='event ghost';place(x,n)
 });
 for(const i of shown){
  const n=draft[i],off=gone.has(i),flag=flagOf(i);if(!here(n))continue;
  const x=document.createElement('button');x.className='event '+(off?'deleted':locks.has(i)?'locked':changes(i)?'moved':'')+(i===chosen?' chosen':'')+(flag?' flagged':'');
  // A dashed amber edge, the review colour of the Spectrum pitch map. The chosen outline stays white.
  if(flag)x.style.border='2px dashed #ffb152';
  if(!off)grab(x,i);
  x.title=noteName(n)+' · tick '+n[0]+(off?' · Deleted':'')+(flag?' · Flag: '+flag:'');x.setAttribute('aria-label',x.title);x.tabIndex=i===chosen?0:-1;x.onclick=()=>{chosen=i;renderReview();gridFocus()};
  place(x,n)
 }
}
// What the lines and buttons under the grid say about the chosen note.
function describeChosen(){
 const n=draft[chosen],o=source[chosen],off=gone.has(chosen),locked=locks.has(chosen);
 if(n){
  const mark=off?null:flags?.[chosen],signed=x=>(x>=0?'+':'')+x,from=o??n;
  $('noteInfo').textContent=[noteName(from)+(o?' → '+noteName(n):''),o?signed(n[0]-o[0])+' ticks':'',n[1]!==from[1]?'length '+signed(n[1]-from[1]):'','vel '+n[3],
   off?'Deleted':locked?'Approved':!o?'Added':changes(chosen)?'Edited':'Unchanged',mark?.reason?'Flag: '+mark.reason:'',mark&&mark.sourceSeconds!==null?mark.sourceSeconds.toFixed(2)+' s in source':''].filter(Boolean).join('   ·   ')
 }else $('noteInfo').textContent='No notes in this part';
 $('page').textContent='Bars '+(clip.bar+page*2)+' – '+(clip.bar+1+page*2);
 const flagged=flagCount();
 $('count').textContent=draft.filter((_,i)=>changes(i)).length+' changed  /  '+locks.size+' approved'+(flagged?'  /  '+flagged+' flagged':'');
 $('approve').textContent=locked?'Unlock':'Approve';
 for(let id of ['up','down','left','right','remove','moveTo'])$(id).disabled=!n||off||locked;
 for(let id of ['octaveUp','octaveDown'])$(id).disabled=!n||off||locked||editing===6;
 $('approve').disabled=!n||off;$('revert').disabled=!n||locked;$('nextFlag').disabled=!flagged;$('harmony').disabled=editing===1||editing===6;
 $('undo').disabled=!history.length;
 $('original').setAttribute('aria-pressed',original);$('draft').setAttribute('aria-pressed',!original);
 $('hint').textContent=original?'Hearing original. Editing switches to draft.':!n?'Choose Add, or double-click the grid.':off?'Revert brings this note back.':locked?'Unlock to edit this note.':'Drag a note or its right edge. Double-click to add one.'
}
function gridFocus(){($('grid').querySelector('.chosen')||$('grid')).focus({preventScroll:true})}
function cursorAt(t){let x=t/8-page;$('cursor').style.left=(x*100)+'%';$('cursor').hidden=x<0||x>=1}
