// Commands on the chosen note, from the buttons, the keys and the pickers.
// Plain arrows already move the note, so Alt+Left/Right step to the previous/next note in time and Home/End to the first/last on this page.
function choose(d,edge){
 const order=shown.slice().sort((a,b)=>draft[a][0]-draft[b][0]||draft[a][2]-draft[b][2]||a-b),here=order.filter(i=>pageAt(draft[i][0])===page);
 const i=edge?here.at(d<0?0:-1):order[order.indexOf(chosen)+d];
 if(i===undefined)return;
 chosen=i;page=pageAt(draft[i][0]);renderReview();gridFocus()
}
$('grid').addEventListener('keydown',e=>{
 const d=e.altKey&&!e.ctrlKey&&!e.metaKey?{ArrowLeft:-1,ArrowRight:1}[e.key]:0,edge=!e.altKey&&!e.ctrlKey&&!e.metaKey?{Home:-1,End:1}[e.key]:0;
 if(d||edge){e.preventDefault();choose(d||edge,!d)}
});
// Every edit of the chosen note ends here. It takes one undo step, or none when it is refused.
function change(row,why='Blocked by a lock, the edge of the clip or a note of the same pitch.'){
 checkpoint();if(!row||!amend(chosen,row)){history.pop();$('hint').textContent=why;return false}
 page=pageAt(row[0]);original=false;update();return true
}
const alter=(...at)=>{const n=draft[chosen]?.slice();if(n)for(const [i,v] of at)n[i]=v;return n};
// Up and down follow the rows, which skip unused keys in the drum part.
function move(dt,up){const n=draft[chosen];if(n)change(alter([0,n[0]+dt],[2,up?rowPitch(n[2],up):n[2]]))}
function stretch(by){const n=draft[chosen];if(n)change(alter([1,n[1]+by]),by<0&&n[1]+by<1?'Too short for this step. Choose a finer one.':undefined)}
function setVelocity(v){if(draft[chosen]&&draft[chosen][3]!==v)change(alter([3,v]))}
const louder=by=>{const v=draft[chosen]?.[3];if(v)setVelocity(Math.max(1,Math.min(127,v+by)))};
const octave=by=>{const n=draft[chosen];if(n&&editing!==6)change(alter([2,n[2]+by]))};
// The note to choose once the chosen one leaves: the next live one on this page, or the one before.
function moveOn(t){
 const near=shown.filter(i=>i!==chosen&&!gone.has(i)).sort((a,b)=>draft[a][0]-draft[b][0]),here=near.filter(i=>pageAt(draft[i][0])===page);
 return here.find(i=>draft[i][0]>=t)??here.at(-1)??near[0]
}
function remove(){
 const n=draft[chosen];
 if(!n||locks.has(chosen)||gone.has(chosen))return;
 checkpoint();const next=moveOn(n[0]);gone.add(chosen);
 // Added notes at the end of the list leave no trace, so adding and deleting one restores the take.
 while(draft.length>source.length&&gone.has(draft.length-1)){gone.delete(draft.length-1);draft.pop()}
 chosen=next??(draft[chosen]?chosen:shown.find(i=>i<draft.length)??-1);original=false;update();
 $('hint').textContent='Deleted. Undo brings it back.'
}
// Add at a tick and pitch, or after the chosen note at its pitch.
function addNote(t,pitch){
 const k=editing,near=draft[chosen],at=Number.isInteger(t),n=at?pitch:near?.[2]??lanes[lanes.length>>1];
 const same=draft.filter((o,i)=>o[2]===n&&o[4]===k&&!gone.has(i)).sort(order);
 if(!at){
  t=near?gone.has(chosen)?near[0]:near[0]+near[1]:page*pageTicks;
  for(const o of same)if(t>=o[0]&&t<o[0]+o[1])t=o[0]+o[1]
 }
 const until=same.find(o=>o[0]>=t)?.[0]??clipTicks,row=[t,Math.min(240,until-t),n,near?.[3]??90,k];
 if(draft.length-gone.size>=maxNotes||draft.length>=maxRows||!fits(-1,row)){$('hint').textContent=draft.length-gone.size>=maxNotes||draft.length>=maxRows?'This excerpt is full.':'No room for a note here.';return}
 checkpoint();chosen=draft.push(row)-1;page=pageAt(t);original=false;update()
}
function moveToPart(k){
 const n=draft[chosen];if(!n||k===editing)return;
 const next=moveOn(n[0]),name=partName(k);
 if(!change(alter([4,k]),'Blocked. '+name+' already has this pitch here.'))return;
 chosen=next??shown[0]??-1;renderReview();$('hint').textContent='Moved to '+name+'. Undo brings it back.'
}
function showPart(k){
 editing=k;regroup();
 const live=shown.filter(i=>!gone.has(i));
 chosen=live.find(i=>pageAt(draft[i][0])===page)??live[0]??shown[0]??-1;
 renderReview()
}
// Flags are visited part by part, so one voice is finished before the next.
function nextFlag(){
 const key=i=>draft[i][4]*2e8+draft[i][0]*1e4+i,all=draft.flatMap((_,i)=>flagOf(i)?[i]:[]).sort((a,b)=>key(a)-key(b));
 if(!all.length)return;
 const now=draft[chosen]?key(chosen):editing*2e8;
 chosen=all.find(i=>key(i)>now)??all[0];editing=draft[chosen][4];page=pageAt(draft[chosen][0]);regroup();renderReview()
}
for(const [key,id,t,n] of [['ArrowLeft','left',-1,0],['ArrowRight','right',1,0],['ArrowUp','up',0,1],['ArrowDown','down',0,-1]]){
 $(id).onclick=()=>move(t*Number($('step').value),n);
 $('grid').addEventListener('keydown',e=>{if(e.key===key&&!e.altKey&&!e.shiftKey){e.preventDefault();$(id).click()}})
}
// The rest of the keys work while a note has focus. See the table in README.md.
$('grid').addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey)return;
 const step=Number($('step').value),many=e.shiftKey?{ArrowLeft:()=>stretch(-step),ArrowRight:()=>stretch(step),ArrowUp:()=>louder(5),ArrowDown:()=>louder(-5)}:{o:()=>octave(12),l:()=>octave(-12)};
 const once=e.shiftKey?{}:{Delete:remove,Backspace:remove,n:()=>addNote(),f:nextFlag,a:()=>$('approve').click()};
 const key=e.key.length===1?e.key.toLowerCase():e.key,act=Object.hasOwn(many,key)?many[key]:Object.hasOwn(once,key)?once[key]:null;
 if(act){e.preventDefault();if(!e.repeat||Object.hasOwn(many,key))act()}
});
$('grid').addEventListener('dblclick',e=>{
 if(e.target.closest('button'))return;
 const box=$('grid').getBoundingClientRect(),step=Number($('step').value),t=page*pageTicks+Math.floor((e.clientX-box.left)/box.width*pageTicks/step)*step;
 addNote(Math.max(0,Math.min(clipTicks-1,t)),lanes[Math.max(0,Math.min(rows-1,Math.floor((e.clientY-box.top)/box.height*rows)))]);gridFocus()
});
$('add').onclick=()=>addNote();$('remove').onclick=remove;$('nextFlag').onclick=nextFlag;
$('octaveUp').onclick=()=>octave(12);$('octaveDown').onclick=()=>octave(-12);
$('partPick').onchange=()=>showPart(+$('partPick').value);
$('moveTo').onchange=()=>{const k=$('moveTo').value;$('moveTo').value='';if(k!=='')moveToPart(+k)};
const onPage=()=>shown.find(i=>!gone.has(i)&&pageAt(draft[i][0])===page)??chosen;
for(const [id,d] of [['prev',-1],['next',1]])$(id).onclick=()=>{page=(page+d+4)%4;chosen=onPage();renderReview()};
$('harmony').onclick=()=>{harmony=!harmony;$('harmony').setAttribute('aria-pressed',harmony);renderReview()};
$('approve').onclick=()=>{
 checkpoint();
 // Approving a note answers its review flag. Undo brings the flag back.
 if(locks.has(chosen))locks.delete(chosen);else{locks.add(chosen);if(flagOf(chosen))flags={...flags,[chosen]:{...flags[chosen],reason:null}}}
 renderReview();handoff()
};
// Back to the source row, in its own part. An added note has none, so it goes.
$('revert').onclick=()=>{
 const o=source[chosen];if(!o){remove();return}
 if(locks.has(chosen))return;
 const why=!changes(chosen)?'This note is unchanged.':fits(chosen,o)?'':'Another note now has this place. Move it first.';
 if(why){$('hint').textContent=why;return}
 checkpoint();gone.delete(chosen);draft[chosen]=o.slice();editing=o[4];page=pageAt(o[0]);original=false;update()
};
