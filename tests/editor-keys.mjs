// Note editor keyboard: #grid is one Tab stop (roving tabindex), focus follows the chosen note,
// plain arrows still move the note, Alt+Left/Right and Home/End choose another note.
// Runs the real renderReview/choose/key handlers from src/page/editor against a small fake DOM.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const base=['grid','edit'].map(f=>fs.readFileSync(new URL(`../src/page/editor/${f}.js`,import.meta.url),'utf8')).join('');
const a=base.indexOf('function renderReview(){'),b=base.indexOf("for(const [id,d] of [['prev'",a);
assert(a>0&&b>a);
const doc={activeElement:null};
class El{
 constructor(tag){this.tag=tag;this.kids=[];this.style={setProperty(){}};this.className='';this.tabIndex=tag==='button'?0:-1;this.on={};this.attrs={}}
 append(x){x.parent=this;this.kids.push(x)}
 remove(){this.parent.kids=this.parent.kids.filter(k=>k!==this);if(doc.activeElement===this)doc.activeElement=null}
 has(c){return this.className.split(' ').includes(c)}
 querySelectorAll(q){return this.kids.filter(k=>k.has(q.slice(1)))}
 querySelector(q){return this.querySelectorAll(q)[0]||null}
 closest(q){return q==='#grid'&&(this===els.grid||this.parent===els.grid)?els.grid:null}
 focus(){doc.activeElement=this}
 setAttribute(k,v){this.attrs[k]=v}
 addEventListener(t,f){(this.on[t]??=[]).push(f)}
 click(){this.disabled||this.onclick?.()}
 key(key,mods={}){let stopped=false;for(const f of this.on.keydown||[])f({key,altKey:false,ctrlKey:false,metaKey:false,...mods,preventDefault(){stopped=true}});return stopped}
}
const els={},$=id=>els[id]??=new El('div');
// Six lead notes over two pages; index order differs from time order on purpose.
const source=[[0,100,60,90,6],[3900,100,62,90,6],[480,100,64,90,6],[960,100,65,90,6],[5000,100,67,90,6],[1440,100,60,90,6]];
const ctx=vm.createContext({$,pageTicks:3840,clipTicks:15360,pageAt:t=>Math.floor(t/3840),document:{createElement:t=>new El(t),get activeElement(){return doc.activeElement}},source,draft:source.map(n=>n.slice()),shown:[0,1,2,3,4,5],editing:6,gone:new Set(),
 locks:new Set(),chosen:0,page:0,original:false,history:[],harmony:false,lanes:Array.from({length:25},(_,i)=>72-i),rows:25,rowOf:n=>72-n,rowPitch:(n,up)=>n+up,noteName:n=>'n'+n[2],drawKeys(){},drawRecording(){},drawNoteHow(){},regroup(){},beat:0,clip:{bar:1},moves:[],
 order:(a,b)=>a[0]-b[0],changes:()=>false,flagOf:()=>null,flagCount:()=>0,flags:null,lineage:[],grab(){},decorate(){},checkpoint(){},update(){ctx.renderReview()},
 amend(i,row){const n=ctx.draft[i];ctx.moves.push([i,...row.map((v,j)=>v-n[j]).slice(0,4)]);ctx.draft[i]=row;return true}});
$('step').value='120';
vm.runInContext(base.slice(a,b).replace('function move','var chosenNow=()=>chosen,pageNow=()=>page;function move'),ctx);
const grid=$('grid'),stops=()=>[grid,...grid.kids].filter(e=>e.tabIndex===0),state=()=>[ctx.chosenNow(),ctx.pageNow()];
const synced=()=>{const c=grid.querySelector('.chosen');assert.deepEqual(stops(),[c],'one Tab stop: the chosen note');assert.equal(doc.activeElement,c,'focus on the chosen note')};
ctx.renderReview();
assert.equal(stops().length,1);assert.equal(doc.activeElement,null,'rendering does not steal focus from elsewhere');
stops()[0].focus();synced();
// Alt+Right/Left walk notes in time order, not index order, and never move a note.
for(const want of [2,3,5])assert(grid.key('ArrowRight',{altKey:true})),assert.equal(state()[0],want),synced();
assert(grid.key('ArrowRight',{altKey:true}));assert.deepEqual(state(),[1,1],'crossing the page boundary follows the note');synced();
assert(grid.key('ArrowLeft',{altKey:true}));assert.deepEqual(state(),[5,0]);synced();
assert(grid.key('Home'));assert.deepEqual(state(),[0,0]);synced();
grid.key('ArrowLeft',{altKey:true});assert.deepEqual(state(),[0,0],'stops at the first note');synced();
assert(grid.key('End'));assert.deepEqual(state(),[5,0],'End is the last note on this page');synced();
assert.equal(ctx.moves.length,0);
// Existing shortcuts: plain arrows move the chosen note by the time grid or a semitone, and focus survives the re-render.
for(const [k,...by] of [['ArrowLeft',-120,0,0,0],['ArrowRight',120,0,0,0],['ArrowUp',0,0,1,0],['ArrowDown',0,0,-1,0]]){
 assert(grid.key(k));assert.deepEqual(ctx.moves.pop(),[5,...by]);synced()
}
// Shift changes the length and velocity instead, and never moves the note as well.
for(const [k,...by] of [['ArrowRight',0,120,0,0],['ArrowLeft',0,-120,0,0],['ArrowUp',0,0,0,5],['ArrowDown',0,0,0,-5]]){
 assert(grid.key(k,{shiftKey:true}));assert.deepEqual(ctx.moves.splice(0),[[5,...by]]);synced()
}
assert(!grid.key('x')&&!grid.key('a',{ctrlKey:true})&&!grid.key('Home',{ctrlKey:true})&&!grid.key('Tab'),'other keys pass through');
// A page with no chosen note: the grid itself is the single stop.
vm.runInContext('page=1;renderReview()',ctx);
assert.deepEqual(stops(),[grid]);assert.equal(doc.activeElement,grid);
assert(grid.key('Home'));assert.deepEqual(state(),[1,1]);synced();
// Click chooses and focuses.
grid.kids.find(k=>k.tag==='button'&&!k.has('chosen')).onclick();assert.deepEqual(state(),[4,1]);synced();
console.log('editor keys ok');
