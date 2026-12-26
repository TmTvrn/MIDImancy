const pname=p=>'C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' ')[p%12]+(Math.floor(p/12)-1);
// Whether a row can stand as note i: inside the clip and clear of its own pitch in that part.
function fits(i,[t,d,n,v,k],take=draft){
 return [t,d,n,v,k].every(Number.isInteger)&&t>=0&&d>0&&t+d<=15360&&n>=0&&n<=127&&v>0&&v<=127&&k>=0&&k<=6&&
  !take.some((o,j)=>j!==i&&o[2]===n&&o[4]===k&&Math.max(t,o[0])<Math.min(t+d,o[0]+o[1])&&!gone.has(j))
}
function amend(i,row,take=draft){
 if(!take[i]||locks.has(i)||gone.has(i)||String(row)===String(take[i])||!fits(i,row,take))return false;
 take[i]=row;return true
}
// The stricter rule for suggestions and pasted replies: lead only, in range, no crossing the next attack.
function revise(i,dt,dp,take=draft,[min,max]=leadRange()){
 if(!lead.includes(i)||!Number.isInteger(dt)||!Number.isInteger(dp))return false;
 const [t,d,n,v,k]=take[i],a=t+dt,p=n+dp,gap=clip.imported?0:24;
 if(p<min||p>max)return false;
 if(dt)for(const j of lead){
  if(j===i)continue;
  const at=take[j][0];if(at<t||at===t&&j<i?a<at+gap:a>at-gap)return false
 }
 return amend(i,[a,d,p,v,k],take)
}
function proposal(){
 if(clip.imported)return [];
 const edits=variant%2===0?[[1,-30,0],[3,60,2],[8,30,0],[14,-60,4],[19,0,-2],[24,60,0],[29,-30,3],[38,30,0],[41,0,3]]:[[1,0,2],[3,-30,0],[8,0,3],[14,30,0],[19,0,-4],[24,-30,4],[29,0,6],[38,-30,2],[41,30,0]];
 const ids=source.flatMap((n,i)=>n[4]===0?[i]:[]);
 return edits.map(([j,t,p])=>({id:ids[j],ticks:source[ids[j]][0]+t,pitch:source[ids[j]][2]+p})).filter(e=>lead.includes(e.id))
}
function snapshot(){return {notes:draft.slice(),gone:[...gone],editing,locks:[...locks],chosen,variant,lineage:descents,...flags&&{flags:structuredClone(flags)}}}
function checkpoint(entry=snapshot()){
 history.push(entry);if(history.length>64)history.shift()
}
function controlCheckpoint(gesture){
 if(gesture&&history.at(-1)?.gesture===gesture)return;
 checkpoint({gesture,curves,held:held.slice(),auto,frozen,lineage:descents});$('undo').disabled=false
}
// What the engine hears from an imported clip. A held pedal lengthens notes
// to its release, bends and modulation become the voice's per-note expression
// (slot 5), CC11 scales velocity, and a note that crosses a tempo change is
// measured at the tempo where it starts. Stored notes never change.
function performed(seq){
 const map=clip.tempos,controls=clip.controls;
 if(!map&&!controls)return seq;
 const last=(list,t)=>{let lo=0,hi=list.length;while(lo<hi){const m=lo+hi>>1;if(list[m][0]<=t)lo=m+1;else hi=m}return lo-1};
 const at=(list,t,rest)=>{const i=list?last(list,t):-1;return i<0?rest:list[i][1]};
 const starts=new Map();
 for(const [t,,n,,k] of seq){const key=k*128+n;if(!starts.has(key))starts.set(key,[]);starts.get(key).push(t)}
 return seq.map(n=>{
  const [t,d,pitch,v,k]=n,c=controls?.[k];let end=t+d,vel=v,expr=null;
  if(c){
   const pedal=c.sustain;let i=pedal?last(pedal,end-1):-1;
   if(i>=0&&pedal[i][1]>=64){
    while(++i<pedal.length&&pedal[i][1]>=64);
    end=Math.max(end,Math.min(pedal[i]?.[0]??15360,starts.get(k*128+pitch).find(s=>s>t)??15360,15360))
   }
   vel=Math.max(1,Math.round(v*at(c.expression,t,127)/127));
   const bend=at(c.bend,t,0),mod=at(c.modulation,t,0);
   if(bend||mod)expr={bend:bend/8192*200,vib:1+2*mod/127}
  }
  let len=end-t;
  if(map?.some(([m])=>m>t&&m<end))len=clipSeconds(end,t)*1e6/at(map,t,clip.us)*480;
  if(len===d&&vel===v&&!expr)return n;
  const out=[t,len,pitch,vel,k];if(expr)out[5]=expr;return out
 })
}
function update(){
 regroup();
 const seq=(original?source.slice():draft.filter((_,i)=>!gone.has(i))).sort(order);
 notes.splice(0,notes.length,...seq);send({notes:performed(seq)});renderReview();if(typeof handoff==='function'&&$('task').selectedIndex===1)handoff();
 if(!playing)paint(beat,p,0,0)
}
const notesUpdated=n=>n+(n===1?' note':' notes')+' updated.';
function propose(edits){
 if(!Array.isArray(edits)||edits.length>lead.length)throw Error('Invalid edits');
 checkpoint();let applied=[];const range=leadRange();
 for(const e of edits){
  if(!e||!lead.includes(e.id)||!Number.isInteger(e.ticks)||!Number.isInteger(e.pitch))continue;
  let n=draft[e.id];if(revise(e.id,e.ticks-n[0],e.pitch-n[2],draft,range))applied.push(e.id)
 }
 if(applied.length){chosen=applied[0];editing=0;page=Math.floor(draft[chosen][0]/3840);original=false;update()}else history.pop();
 $('hint').textContent=notesUpdated(applied.length)+' Approved notes stay locked. Undo restores the previous take.';
 return applied
}
function renderReview(){
 drawKeys();drawRecording();
 const grid=$('grid'),had=!!document.activeElement?.closest?.('#grid');grid.querySelectorAll('.event').forEach(e=>e.remove());
 const start=page*3840;
 const place=(x,[a,d,n])=>{
  x.style.left=Math.max(0,(a-start)/38.4)+'%';x.style.width=(Math.min(a+d,start+3840)-Math.max(a,start))/38.4+'%';x.style.top=rowOf(n)*100/rows+'%';grid.append(x)
 };
 const here=([a,d])=>a+d>start&&a<start+3840;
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
 $('hint').textContent=original?'Hearing original. Editing switches to draft.':!n?'Choose Add, or double-click the grid.':off?'Revert brings this note back.':locked?'Unlock to edit this note.':'Drag a note or its right edge. Double-click to add one.';
 // Roving tabindex: the grid is one Tab stop. The chosen note holds it; the grid itself only when that note is on another page.
 grid.tabIndex=grid.querySelector('.chosen')?-1:0;if(had)gridFocus();
 decorate();cursorAt(beat)
}
function gridFocus(){($('grid').querySelector('.chosen')||$('grid')).focus({preventScroll:true})}
// Plain arrows already move the note, so Alt+Left/Right step to the previous/next note in time and Home/End to the first/last on this page.
function choose(d,edge){
 const order=shown.slice().sort((a,b)=>draft[a][0]-draft[b][0]||draft[a][2]-draft[b][2]||a-b),here=order.filter(i=>Math.floor(draft[i][0]/3840)===page);
 const i=edge?here.at(d<0?0:-1):order[order.indexOf(chosen)+d];
 if(i===undefined)return;
 chosen=i;page=Math.floor(draft[i][0]/3840);renderReview();gridFocus()
}
$('grid').addEventListener('keydown',e=>{
 const d=e.altKey&&!e.ctrlKey&&!e.metaKey?{ArrowLeft:-1,ArrowRight:1}[e.key]:0,edge=!e.altKey&&!e.ctrlKey&&!e.metaKey?{Home:-1,End:1}[e.key]:0;
 if(d||edge){e.preventDefault();choose(d||edge,!d)}
});
function cursorAt(t){let x=t/8-page;$('cursor').style.left=(x*100)+'%';$('cursor').hidden=x<0||x>=1}
// Every edit of the chosen note ends here. It takes one undo step, or none when it is refused.
function change(row,why='Blocked by a lock, the edge of the clip or a note of the same pitch.'){
 checkpoint();if(!row||!amend(chosen,row)){history.pop();$('hint').textContent=why;return false}
 page=Math.floor(row[0]/3840);original=false;update();return true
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
 const near=shown.filter(i=>i!==chosen&&!gone.has(i)).sort((a,b)=>draft[a][0]-draft[b][0]),here=near.filter(i=>Math.floor(draft[i][0]/3840)===page);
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
  t=near?gone.has(chosen)?near[0]:near[0]+near[1]:page*3840;
  for(const o of same)if(t>=o[0]&&t<o[0]+o[1])t=o[0]+o[1]
 }
 const until=same.find(o=>o[0]>=t)?.[0]??15360,row=[t,Math.min(240,until-t),n,near?.[3]??90,k];
 if(draft.length-gone.size>=maxNotes||draft.length>=maxRows||!fits(-1,row)){$('hint').textContent=draft.length-gone.size>=maxNotes||draft.length>=maxRows?'This excerpt is full.':'No room for a note here.';return}
 checkpoint();chosen=draft.push(row)-1;page=Math.floor(t/3840);original=false;update()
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
 chosen=live.find(i=>Math.floor(draft[i][0]/3840)===page)??live[0]??shown[0]??-1;
 renderReview()
}
// Flags are visited part by part, so one voice is finished before the next.
function nextFlag(){
 const key=i=>draft[i][4]*2e8+draft[i][0]*1e4+i,all=draft.flatMap((_,i)=>flagOf(i)?[i]:[]).sort((a,b)=>key(a)-key(b));
 if(!all.length)return;
 const now=draft[chosen]?key(chosen):editing*2e8;
 chosen=all.find(i=>key(i)>now)??all[0];editing=draft[chosen][4];page=Math.floor(draft[chosen][0]/3840);regroup();renderReview()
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
 const box=$('grid').getBoundingClientRect(),step=Number($('step').value),t=page*3840+Math.floor((e.clientX-box.left)/box.width*3840/step)*step;
 addNote(Math.max(0,Math.min(15359,t)),lanes[Math.max(0,Math.min(rows-1,Math.floor((e.clientY-box.top)/box.height*rows)))]);gridFocus()
});
$('add').onclick=()=>addNote();$('remove').onclick=remove;$('nextFlag').onclick=nextFlag;
$('octaveUp').onclick=()=>octave(12);$('octaveDown').onclick=()=>octave(-12);
$('partPick').onchange=()=>showPart(+$('partPick').value);
$('moveTo').onchange=()=>{const k=$('moveTo').value;$('moveTo').value='';if(k!=='')moveToPart(+k)};
const onPage=()=>shown.find(i=>!gone.has(i)&&Math.floor(draft[i][0]/3840)===page)??chosen;
for(const [id,d] of [['prev',-1],['next',1]])$(id).onclick=()=>{page=(page+d+4)%4;chosen=onPage();renderReview()};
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
 checkpoint();gone.delete(chosen);draft[chosen]=o.slice();editing=o[4];page=Math.floor(o[0]/3840);original=false;update()
};
$('undo').onclick=()=>{
 const h=history.pop();if(!h)return;
 if(h.lineage<descents){lineage.length=Math.max(0,lineage.length-(descents-h.lineage));descents=h.lineage}
 if(h.curves){
  curves=h.curves;held=h.held;auto=h.auto;frozen=h.frozen;send({curves,held,auto,frozen});edit();
  $('auto').textContent=auto?'Pause moves':'Resume moves';$('undo').disabled=!history.length;
  if(!playing)paint(beat,targets(beat),0,0);
  handoff();$('status').textContent='Restored previous controls.';return
 }
 draft=h.notes;gone=new Set(h.gone);editing=h.editing;locks=new Set(h.locks);chosen=h.chosen;variant=h.variant;if(h.flags)flags=h.flags;
 if(draft[chosen])page=Math.floor(draft[chosen][0]/3840);original=false;update()
};
$('original').onclick=()=>{original=true;update()};$('draft').onclick=()=>{original=false;update()};
$('suggest').onclick=()=>{const parent=revision();if(propose(proposal()).length)descend(parent,'suggest',variant);variant++};
