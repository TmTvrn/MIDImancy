const colors=['#77dbff','#b196ff','#ffc478','#77e1ca','#92a9fd','#e391d4','#ff8a98'];
// Imported clips rename the arrangement rows after their source tracks. The built-in names stay for V4 and the import slots.
const parts=[...partNames],partLabels=[];
function labelParts(){
 parts.forEach((_,k)=>{
  const from=clip.parts?.[k];parts[k]=from?.title||partNames[k];
  partLabels[k].title=from?'Track '+from.track+' · Ch '+(from.channel+1)+(from.title?' · '+from.title:'')+(from.program===null?'':' · Program '+(from.program+1)):'';
 });
 for(const [button,set,k] of monitorButtons)button.title=(set===muted?'Mute ':'Solo ')+parts[k]
}
const partButtons=[],monitorButtons=[],muted=new Set(),solo=new Set();
const audible=k=>!muted.has(k)&&(!solo.size||solo.has(k));
const mixLevels=()=>parts.map((_,k)=>+audible(k));
// What each row is called on screen, for the two part pickers. Silk and imports rename rows.
const partName=k=>partLabels[k]?.textContent||parts[k];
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
// The pitch at the foot of each row but the drums.
const lowest=[65,48,32,66,48,48];
function arrangement(){
 const [g,w,h]=draw('roll'),row=h/7;if(!g)return;
 for(let k=0;k<7;k++){
  g.fillStyle=colors[k]+'12';g.fillRect(0,k*row,w,row-1)
 }
 for(let i=0;i<32;i++){g.fillStyle=i%4?'#ffffff0b':'#ffffff29';g.fillRect(w*i/32,0,1,h)}
 // Edited notes take the editor's violet and a thicker bar.
 const heard=parts.map((_,k)=>audible(k)),now=480*beat,scale=w/clipTicks;
 for(const note of notes){
  const [a,d,n,,k]=note,mark=edited.has(note);
  g.fillStyle=mark?'#cdb3ff':colors[k];g.globalAlpha=heard[k]?a<=now&&a+d>=now?1:.8:.18;
  const y=k===6?(n===36?.77:n===38?.49:.14):.76-.56*Math.min(1,Math.max(0,(n-lowest[k])/17));
  g.fillRect(a*scale,k*row+y*(row-3)-(mark?1:0),Math.max(2,d*scale-1),mark?5:3)
 }
 g.globalAlpha=1;g.fillStyle='white';g.fillRect(w*beat/32,0,1.6,h)
}
parts.forEach((part,k)=>{
 const row=document.createElement('div');row.style.setProperty('--c',colors[k]);let title=document.createElement('b');title.id='part'+k;title.textContent=part;
 const open=document.createElement('button');open.className='open';open.title='Edit this part';open.onclick=()=>showPart(k);open.append(title);row.append(open);partButtons.push(open);
 for(let [label,set] of [['Mute',muted],['Solo',solo]]){
  let btn=document.createElement('button');btn.textContent=label[0];btn.title=label+' '+part;btn.id=label.toLowerCase()+k;btn.setAttribute('aria-label',label);btn.setAttribute('aria-labelledby',btn.id+' part'+k);btn.setAttribute('aria-pressed',false);
  monitorButtons.push([btn,set,k]);btn.onclick=()=>{if(set.has(k))set.delete(k);else set.add(k);btn.setAttribute('aria-pressed',set.has(k));send({mix:mixLevels()});arrangement();if(trial!==null)previewControls()};row.append(btn)
 }
 partLabels.push(title);$('tracks').append(row)
});
// Each bar number is a key that moves the playhead there.
function seek(b){send({seek:b});paint(b,targets(b),0,0)}
const barKeys=Array.from({length:8},(_,i)=>{const b=document.createElement('button');b.onclick=()=>seek(4*i);$('bars').append(b);return b});
function labelBars(){barKeys.forEach((b,i)=>{b.textContent=clip.bar+i;b.title='Go to bar '+(clip.bar+i);b.setAttribute('aria-label',b.title)})}
labelBars();
$('roll').onclick=e=>{page=Math.min(3,Math.floor(e.offsetX*4/$('roll').clientWidth));chosen=onPage();renderReview()};
