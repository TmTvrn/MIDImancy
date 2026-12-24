const pname=p=>'C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' ')[p%12]+(Math.floor(p/12)-1);
function revise(i,dt,dp,take=draft){
 if(!lead.includes(i)||locks.has(i)||!Number.isInteger(dt)||!Number.isInteger(dp))return false;
 const n=take[i],a=n[0]+dt,p=n[2]+dp;
 if(a<0||a+n[1]>15360||p<low||p>high||(!dt&&!dp))return false;
 const j=lead.indexOf(i),before=take[lead[j-1]],after=take[lead[j+1]];
 if(dt&&((before&&a<before[0]+(clip.imported?0:24))||(after&&a>after[0]-(clip.imported?0:24))))return false;
 if(lead.some(k=>k!==i&&take[k][2]===p&&Math.max(a,take[k][0])<Math.min(a+n[1],take[k][0]+take[k][1])))return false;
 n[0]=a;n[2]=p;return true
}
function proposal(){
 if(clip.imported)return [];
 const edits=variant%2===0?[[1,-30,0],[3,60,2],[8,30,0],[14,-60,4],[19,0,-2],[24,60,0],[29,-30,3],[38,30,0],[41,0,3]]:[[1,0,2],[3,-30,0],[8,0,3],[14,30,0],[19,0,-4],[24,-30,4],[29,0,6],[38,-30,2],[41,30,0]];
 return edits.map(([j,t,p])=>({id:lead[j],ticks:source[lead[j]][0]+t,pitch:source[lead[j]][2]+p}))
}
function snapshot(){return {notes:lead.map(i=>draft[i].slice()),locks:[...locks],chosen,variant,lineage:descents,...flags&&{flags:structuredClone(flags)}}}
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
 const seq=(original?source:draft).slice().sort(order);
 notes.splice(0,notes.length,...seq);send({notes:performed(seq)});renderReview();if(typeof handoff==='function'&&$('task').selectedIndex===1)handoff();
 if(!playing)paint(beat,p,0,0)
}
const notesUpdated=n=>n+(n===1?' note':' notes')+' updated.';
function propose(edits){
 if(!Array.isArray(edits)||edits.length>lead.length)throw Error('Invalid edits');
 checkpoint();let applied=[];
 for(const e of edits){
  if(!e||!lead.includes(e.id)||!Number.isInteger(e.ticks)||!Number.isInteger(e.pitch))continue;
  let n=draft[e.id];if(revise(e.id,e.ticks-n[0],e.pitch-n[2]))applied.push(e.id)
 }
 if(applied.length){chosen=applied[0];page=Math.floor(draft[chosen][0]/3840);original=false;update()}else history.pop();
 $('hint').textContent=notesUpdated(applied.length)+' Approved notes stay locked. Undo restores the previous take.';
 return applied
}
function renderReview(){
 const grid=$('grid'),had=!!document.activeElement?.closest?.('#grid');grid.querySelectorAll('.event').forEach(e=>e.remove());
 const start=page*3840;
 if(harmony)for(const [a,d,n,,k] of source){
  if(k!==1||n<low||n>high||a+d<=start||a>=start+3840)continue;
  const x=document.createElement('span');x.className='event context';
  x.style.left=Math.max(0,(a-start)/38.4)+'%';x.style.width=(Math.min(a+d,start+3840)-Math.max(a,start))/38.4+'%';x.style.top=(high-n)*100/rows+'%';grid.append(x)
 }
 for(let ghost of [true,false])for(let i of lead){
  const [a,d,n]=ghost?source[i]:draft[i];if(a+d<=start||a>=start+3840)continue;
  const x=document.createElement(ghost?'span':'button');x.className='event '+(ghost?'ghost':locks.has(i)?'locked':changes(i)?'moved':'')+(i===chosen&&!ghost?' chosen':'')+(!ghost&&flagOf(i)?' flagged':'');
  // A dashed amber edge, the review colour of the Spectrum pitch map. The chosen outline stays white.
  if(!ghost&&flagOf(i))x.style.border='2px dashed #ffb152';
  x.style.left=Math.max(0,(a-start)/38.4)+'%';x.style.width=(Math.min(a+d,start+3840)-Math.max(a,start))/38.4+'%';x.style.top=(high-n)*100/rows+'%';
  if(!ghost){grab(x,i);x.title=pname(n)+' · tick '+a+(flagOf(i)?' · Flag: '+flagOf(i):'');x.setAttribute('aria-label',x.title);x.tabIndex=i===chosen?0:-1;x.onclick=()=>{chosen=i;renderReview();gridFocus()}}
  grid.append(x)
 }
 const n=draft[chosen],o=source[chosen],delta=n[0]-o[0],locked=locks.has(chosen);
 const mark=flags?.[chosen];
 $('noteInfo').textContent=pname(o[2])+' → '+pname(n[2])+'   ·   '+(delta>=0?'+':'')+delta+' ticks   ·   '+(locked?'Approved':changes(chosen)?'Edited':'Unchanged')+
  (mark?.reason?'   ·   Flag: '+mark.reason:'')+(mark&&mark.sourceSeconds!==null?'   ·   '+mark.sourceSeconds.toFixed(2)+' s in source':'');
 $('page').textContent='Bars '+(clip.bar+page*2)+' – '+(clip.bar+1+page*2);
 $('count').textContent=lead.filter(changes).length+' changed  /  '+locks.size+' approved'+(flagCount()?'  /  '+flagCount()+' flagged':'');
 $('approve').textContent=locked?'Unlock':'Approve';
 for(let id of ['up','down','left','right','revert'])$(id).disabled=locked;
 $('undo').disabled=!history.length;
 $('original').setAttribute('aria-pressed',original);$('draft').setAttribute('aria-pressed',!original);
 $('hint').textContent=original?'Hearing original. Editing switches to draft.':locked?'Unlock to edit this note.':'Select a note and use arrows to move it. Approve to protect it. '+(clip.imported?'Imported MIDI.':'Suggestions are prewritten.');
 // Roving tabindex: the grid is one Tab stop. The chosen note holds it; the grid itself only when that note is on another page.
 grid.tabIndex=grid.querySelector('.chosen')?-1:0;if(had)gridFocus();
 decorate();cursorAt(beat)
}
function gridFocus(){($('grid').querySelector('.chosen')||$('grid')).focus({preventScroll:true})}
// Plain arrows already move the note, so Alt+Left/Right step to the previous/next note in time and Home/End to the first/last on this page.
function choose(d,edge){
 const order=lead.slice().sort((a,b)=>draft[a][0]-draft[b][0]||draft[a][2]-draft[b][2]||a-b),here=order.filter(i=>Math.floor(draft[i][0]/3840)===page);
 const i=edge?here.at(d<0?0:-1):order[order.indexOf(chosen)+d];
 if(i===undefined)return;
 chosen=i;page=Math.floor(draft[i][0]/3840);renderReview();gridFocus()
}
$('grid').addEventListener('keydown',e=>{
 const d=e.altKey&&!e.ctrlKey&&!e.metaKey?{ArrowLeft:-1,ArrowRight:1}[e.key]:0,edge=!e.altKey&&!e.ctrlKey&&!e.metaKey?{Home:-1,End:1}[e.key]:0;
 if(d||edge){e.preventDefault();choose(d||edge,!d)}
});
function cursorAt(t){let x=t/8-page;$('cursor').style.left=(x*100)+'%';$('cursor').hidden=x<0||x>=1}
function move(dt,dp){
 checkpoint();if(!revise(chosen,dt,dp)){history.pop();$('hint').textContent='Move blocked by a lock, pitch limit, or neighbouring note.';return}
 page=Math.floor(draft[chosen][0]/3840);original=false;update()
}
for(const [key,id,t,n] of [['ArrowLeft','left',-1,0],['ArrowRight','right',1,0],['ArrowUp','up',0,1],['ArrowDown','down',0,-1]]){
 $(id).onclick=()=>move(t*Number($('step').value),n);
 $('grid').addEventListener('keydown',e=>{if(e.key===key&&!e.altKey){e.preventDefault();$(id).click()}})
}
for(const [id,d] of [['prev',-1],['next',1]])$(id).onclick=()=>{page=(page+d+4)%4;chosen=lead.find(i=>Math.floor(draft[i][0]/3840)===page)??chosen;renderReview()};
$('approve').onclick=()=>{
 checkpoint();
 // Approving a note answers its review flag. Undo brings the flag back.
 if(locks.has(chosen))locks.delete(chosen);else{locks.add(chosen);if(flagOf(chosen))flags={...flags,[chosen]:{...flags[chosen],reason:null}}}
 renderReview();handoff()
};
$('revert').onclick=()=>move(source[chosen][0]-draft[chosen][0],source[chosen][2]-draft[chosen][2]);
$('undo').onclick=()=>{
 const h=history.pop();if(!h)return;
 if(h.lineage<descents){lineage.length=Math.max(0,lineage.length-(descents-h.lineage));descents=h.lineage}
 if(h.curves){
  curves=h.curves;held=h.held;auto=h.auto;frozen=h.frozen;send({curves,held,auto,frozen});edit();
  $('auto').textContent=auto?'Pause moves':'Resume moves';$('undo').disabled=!history.length;
  if(!playing)paint(beat,targets(beat),0,0);
  handoff();$('status').textContent='Restored previous controls.';return
 }
 lead.forEach((i,j)=>draft[i]=h.notes[j]);locks=new Set(h.locks);chosen=h.chosen;variant=h.variant;if(h.flags)flags=h.flags;
 page=Math.floor(draft[chosen][0]/3840);original=false;update()
};
$('original').onclick=()=>{original=true;update()};$('draft').onclick=()=>{original=false;update()};
$('suggest').onclick=()=>{const parent=revision();if(propose(proposal()).length)descend(parent,'suggest',variant);variant++};
