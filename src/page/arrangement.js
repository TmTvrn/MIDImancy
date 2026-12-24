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
const monitorButtons=[],muted=new Set(),solo=new Set();
const audible=k=>!muted.has(k)&&(!solo.size||solo.has(k));
function arrangement(){
 let [g,w,h]=draw('roll'),row=h/7;
 for(let k=0;k<7;k++){
  g.fillStyle=colors[k]+'12';g.fillRect(0,k*row,w,row-1)
 }
 for(let i=0;i<32;i++){g.fillStyle=i%4?'#ffffff0b':'#ffffff29';g.fillRect(w*i/32,0,1,h)}
 // Moved lead notes take the editor's violet and a thicker bar. notes shares its rows with the draft.
 const moved=new Set(original?[]:lead.filter(changes).map(i=>draft[i]));
 for(const note of notes){
  const [a,d,n,,k]=note,edited=moved.has(note);
  g.fillStyle=edited?'#cdb3ff':colors[k];g.globalAlpha=audible(k)?a<=480*beat&&a+d>=480*beat?1:.8:.18;
  let y=k===6?(n===36?.77:n===38?.49:.14):.76-.56*Math.min(1,Math.max(0,(n-[65,48,32,66,48,48][k])/17));
  g.fillRect(a*w/15360,k*row+y*(row-3)-(edited?1:0),Math.max(2,d*w/15360-1),edited?5:3)
 }
 g.globalAlpha=1;g.fillStyle='white';g.fillRect(w*beat/32,0,1.6,h)
}
parts.forEach((part,k)=>{
 const row=document.createElement('div');row.style.setProperty('--c',colors[k]);let title=document.createElement('b');title.id='part'+k;title.textContent=part;silkTitles.push(title);row.append(title);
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
function drawKeys(){
 [low,high]=clip.imported?pitchRange(lead.map(i=>source[i][2])):[60,84];
 rows=high-low+1;
 $('keyboard').style.gridTemplateRows='repeat('+rows+',1fr)';
 for(const id of ['keyboard','grid'])$(id).querySelectorAll('.lane').forEach(el=>el.remove());
 $('grid').style.setProperty('--rowHeight',100/rows+'%');
 for(let n=high;n>=low;n--){
 const black=pname(n).includes('♯');
 for(let id of ['grid','keyboard']){
  let lane=document.createElement('i');lane.className='lane'+(black?' black':'');if(id==='keyboard'&&n%12===0)lane.textContent=pname(n);$(id).append(lane)
 }
}
}
drawKeys();
function decorate(){
 $('beats').innerHTML=Array.from({length:8},(_,i)=>'<span>'+(clip.bar+2*page+Math.floor(i/4))+'.'+(i%4+1)+'</span>').join('');
 $('window').style.left=page*25+'%';
 $('vel').innerHTML=lead.filter(i=>Math.floor(draft[i][0]/3840)===page).map(i=>'<i style="left:'+((draft[i][0]%3840)/38.4)+'%;height:'+draft[i][3]/1.27+'%;color:'+(locks.has(i)?'#82efbe':changes(i)?'#cdb3ff':'#88e3ff')+'"></i>').join('');
}
$('roll').onclick=e=>{page=Math.min(3,Math.floor(e.offsetX*4/$('roll').clientWidth));chosen=lead.find(i=>Math.floor(draft[i][0]/3840)===page)??chosen;renderReview()};
function grab(x,i){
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
