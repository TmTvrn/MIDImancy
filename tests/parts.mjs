// Correcting notes in every part: choosing a part, adding, deleting, lengths, velocity,
// moving between parts, flags, approvals, undo, sessions, autosave and MIDI export.
import assert from 'node:assert/strict';
import {openPage} from './lib/page.mjs';
import {writeSmf} from './gauntlet/smf.mjs';
const keys=[],rows=new Map(),localStorage={get length(){return rows.size},key:i=>[...rows.keys()][i]??null,getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)};
const heard={},globals={localStorage,setTimeout,clearTimeout,Blob,URL,addEventListener(type,fn){(heard[type]??=[]).push(fn)}};
const {ids,ctx,run,studio}=openPage(globals,ids=>{
 ids.grid.addEventListener=(type,fn)=>type==='keydown'&&keys.push(fn);
 for(const id of ['up','down','left','right','approve'])ids[id].click=()=>{if(!ids[id].disabled)ids[id].onclick()};
 ids.step.value='30'
});
const plain=x=>JSON.parse(JSON.stringify(x)),press=(key,mods={})=>{for(const fn of keys)fn({key,preventDefault(){},...mods})};
const get=code=>plain(run(code)),chosen=()=>run('chosen'),row=()=>get('draft[chosen]'),hint=()=>ids.hint.textContent,info=()=>ids.noteInfo.textContent;
const pick=k=>{ids.partPick.value=String(k);ids.partPick.onchange()},choose=i=>run(`chosen=${i};renderReview()`),undo=()=>ids.undo.onclick();
const moveTo=k=>{ids.moveTo.value=String(k);ids.moveTo.onchange()};
const demo=plain(studio.session()),first=studio.revision(),source=JSON.stringify(demo.source);
const again=()=>{const s=plain(studio.session()),rev=studio.revision();studio.restoreSession(plain(s));assert.deepEqual(plain(studio.session()),s);assert.equal(studio.revision(),rev);return s};

// a. Every part can be shown, from the picker or its row. Looking around is not an edit.
for(let k=0;k<7;k++){
 if(k%2)run(`partButtons[${k}].onclick()`);else pick(k);
 assert.equal(studio.read().part,k);assert.equal(row()[4],k);
 const lanes=get('lanes');assert(get('shown').every(i=>lanes.includes(demo.source[i][2])),'part '+k+' fits its rows')
}
assert.deepEqual(get('[noteName([0,1,36,1,6]),noteName([0,1,42,1,6]),noteName([0,1,20,1,6]),noteName([0,1,36,1,2])]'),['Kick','Closed hat','Key 20','C2']);
assert([36,38,42,46,49,51].every(n=>get('lanes').includes(n)));assert(ids.octaveUp.disabled);
{
 const s=plain(studio.session());assert.equal(s.part,6);assert(!('noteEdits' in s));assert.equal(studio.revision(),first);
 for(const fn of heard.pagehide)fn();assert.equal(rows.size,0);again();
 pick(0);assert.deepEqual(Object.keys(plain(studio.session())),Object.keys(demo));assert.equal(studio.revision(),first)
}
// Lead edits in pitch and start keep the older session form.
studio.propose([{id:17,ticks:342,pitch:74}]);assert(!('noteEdits' in studio.session()));undo();assert.equal(studio.revision(),first);
// Any other change needs the new field. Without it the old rules still hold.
for(const breakFile of [s=>s.draft[17][1]++,s=>s.draft[17][3]--,s=>s.draft[1][2]++,s=>s.draft.push([0,9,99,9,3])]){const bad=plain(demo);breakFile(bad);assert.throws(()=>studio.restoreSession(bad))}

// b. Length, velocity, pitch, octave and part, each with keys and one undo step.
pick(2);choose(get('shown')[3]);
const bass=chosen(),was=row();
press('ArrowRight',{shiftKey:true});assert.equal(row()[1],was[1]+30);assert.equal(row()[0],was[0]);
press('ArrowUp',{shiftKey:true});assert.equal(row()[3],Math.min(127,was[3]+5));
press('o');assert.equal(row()[2],was[2]+12);press('l');assert.equal(row()[2],was[2]);
press('ArrowUp');press('ArrowRight');assert.deepEqual(row().slice(0,3),[was[0]+30,was[1]+30,was[2]+1]);
assert.match(info(),/\+30 ticks   ·   length \+30   ·   vel \d+   ·   Edited/);assert.match(ids.count.textContent,/^1 changed/);
// The changed note is violet in the arrangement and heard at once.
assert.equal(run(`(()=>{let n=0;const keep=draw;draw=()=>[{set fillStyle(c){this.c=c},fillRect(x,y,w,h){if(this.c==='#cdb3ff')n++}},1536,350];arrangement();draw=keep;return n})()`),1);
assert(get('notes').some(n=>String(n)===String(row())));
let s=again();assert.deepEqual(s.noteEdits,{deleted:[]});assert.equal(s.part,2);assert.equal(JSON.stringify(s.source),source);
choose(bass);ids.revert.onclick();assert.deepEqual(row(),was);assert.equal(studio.revision(),first);undo();assert.notDeepEqual(row(),was);
studio.restoreSession(plain(demo));pick(2);choose(bass);
for(let i=0;i<70;i++)press('ArrowUp',{shiftKey:true});assert.equal(row()[3],127);
for(let i=0;i<70;i++)press('ArrowDown',{shiftKey:true});assert.equal(row()[3],1);assert.equal(run('history.length'),Math.min(64,Math.ceil((127-was[3])/5)+26));
while(!ids.undo.disabled)undo();assert.equal(studio.revision(),first);
// A length below one step, and a clash with the same pitch, are refused without an undo step.
for(let i=0;i<40&&!/Too short/.test(hint());i++)press('ArrowLeft',{shiftKey:true});assert.match(hint(),/Too short/);assert(row()[1]>0);
while(!ids.undo.disabled)undo();

// Delete, then find the note again and bring it back.
const depth=()=>run('history.length'),before=depth();
press('Delete',{repeat:true});assert.equal(depth(),before);press('Delete');
assert.notEqual(chosen(),bass);assert.match(hint(),/Deleted/);assert(!get('notes').some(n=>String(n)===String(was)));
s=again();assert.deepEqual(s.noteEdits,{deleted:[bass]});assert.equal(s.draft.length,518);
choose(bass);assert.match(info(),/Deleted/);assert(ids.left.disabled&&ids.approve.disabled&&!ids.revert.disabled);
press('ArrowUp');press('a');assert.deepEqual(row(),was);assert.equal(run('locks.size'),0);
ids.revert.onclick();assert.equal(studio.revision(),first);assert(!('noteEdits' in studio.session()));
// The API for the lead leaves deleted notes out.
pick(0);choose(17);ids.remove.onclick();assert(!studio.read().lead.some(n=>n.id===17));assert.equal(studio.propose([{id:17,ticks:342,pitch:74}]).length,0);
ids.suggest.onclick();assert(run('gone.has(17)'));assert.equal(run('gone.size'),1);undo();undo();assert.equal(studio.revision(),first);

// Add. IDs follow the source, and adding then deleting leaves no trace.
pick(6);run('addNote(961,51)');const added=chosen();assert.equal(added,518);assert.deepEqual(row().slice(0,3),[961,240,51]);assert.match(info(),/^Ride   ·   vel \d+   ·   Added/);
run('addNote(1000,51)');assert.match(hint(),/No room/);assert.equal(chosen(),added);
press('n');assert.equal(chosen(),519);assert.deepEqual(row().slice(0,3),[1201,240,51]);
s=again();assert.equal(s.draft.length,520);choose(added);press('Backspace');s=again();assert.deepEqual(s.noteEdits,{deleted:[added]});
choose(519);ids.revert.onclick();assert.equal(run('draft.length'),518);assert.equal(studio.revision(),first);
studio.restoreSession(plain(demo));

// Move to another part. Overlaps of one pitch in one part stay forbidden.
pick(3);const reply=chosen(),r=row();moveTo(5);
assert.equal(run('editing'),3);assert.notEqual(chosen(),reply);assert.match(hint(),/Moved to Pulse clav/);assert.deepEqual(get(`draft[${reply}]`),[...r.slice(0,4),5]);
s=again();pick(5);choose(reply);run('addNote(draft[chosen][0],draft[chosen][2])');assert.match(hint(),/No room/);
ids.revert.onclick();assert.equal(run('editing'),3);assert.deepEqual(row(),r);
pick(5);choose(get('shown')[0]);const clav=row();pick(3);run(`addNote(${clav[0]},${clav[2]})`);const rev=studio.revision();moveTo(5);
assert.match(hint(),/already has this pitch/);assert.equal(studio.revision(),rev);

// Approval locks every kind of edit in every part.
press('a');assert.match(info(),/Approved/);s=again();assert.deepEqual(s.locks,[chosen()]);
for(const [key,mods] of [['Delete'],['Backspace'],['o'],['l'],['ArrowUp'],['ArrowUp',{shiftKey:true}],['ArrowRight',{shiftKey:true}]])press(key,mods);moveTo(1);ids.revert.onclick();
assert.deepEqual(plain(studio.session()),s);press('a');assert.equal(run('locks.size'),0);

// An emptied part stays usable, and the lead may be emptied too.
studio.restoreSession(plain(demo));pick(0);run('for(const i of shown.slice())gone.add(i);update()');s=again();assert.equal(studio.read().lead.length,0);
run('midiBytes()');studio.restoreSession({...plain(demo),part:5,chosen:-1,noteEdits:{deleted:[]},draft:demo.draft.map(n=>n[4]===5?[n[0],n[1],n[2]+40,n[3],4]:n)});
assert.match(info(),/No notes in this part/);for(const k of ['Delete','o','a','ArrowUp'])press(k);undo();again();press('n');assert.equal(row()[4],5);again();

// Malformed fields are refused and leave the open session alone.
studio.restoreSession(plain(demo));pick(1);press('Delete');run('addNote(15000,90)');const good=again();
for(const change of [s=>s.part=7,s=>s.part='1',s=>s.part=0,s=>s.part=null,s=>s.chosen=-1,s=>s.chosen=9999,s=>s.noteEdits=null,s=>s.noteEdits=[],s=>s.noteEdits={},s=>s.noteEdits.deleted=[-1],s=>s.noteEdits.deleted=[519],s=>s.noteEdits.deleted=[3,3],
 s=>s.noteEdits.deleted=['3'],s=>s.locks=[s.noteEdits.deleted[0]],s=>delete s.noteEdits,s=>s.draft.pop(),s=>s.draft[518][1]=9999,s=>s.draft[518][4]=7,s=>s.draft.push(s.draft[518]),s=>s.draft.length=500,
 s=>s.source[3][2]++,s=>s.source[3]=null,s=>{while(s.draft.length<8193)s.draft.push([0,1,0,1,0])}]){
 const bad=plain(good);change(bad);assert.throws(()=>studio.restoreSession(bad),undefined,String(change));assert.deepEqual(plain(studio.session()),good)
}

// e. Original and Draft, export and autosave carry all of it.
ids.original.onclick();assert.equal(JSON.stringify(run('notes')),source);ids.draft.onclick();assert.equal(run('notes.length'),518);
const sorted=list=>plain(list).map(String).sort();
{
 const back=ctx.excerpt(ctx.parseMidi(run('midiBytes()')),0,1,'Again');
 assert.deepEqual(sorted(back.source),sorted(run('draft.filter((_,i)=>!gone.has(i))')))
}
choose(518);press('ArrowUp',{shiftKey:true});const unsaved=plain(studio.session());for(const fn of heard.pagehide)fn();assert.equal(rows.size,1);
{
 const next=openPage(globals);assert.match(next.ids.recoverInfo.textContent,/2 notes changed/);next.ids.recoverOpen.onclick();
 assert.deepEqual(plain(next.studio.session()),unsaved);rows.clear()
}

// c, d. Flags arrive on every part, and one key visits them all.
const text=(tick,words)=>({tick,order:-1,data:[0xff,1,words.length,...Buffer.from(words)]});
const tone=(tick,len,pitch,ch)=>[{tick,order:1,data:[0x90+ch,pitch,80]},{tick:tick+len,order:0,data:[0x80+ch,pitch,0]}];
const bytes=writeSmf({format:1,tracks:[[{tick:0,order:-2,data:[0xff,0x51,3,7,0xa1,0x20]}],
 [text(0,'source @1.0000'),...tone(0,240,64,0),text(9600,'flag: octave @9.0000'),...tone(9600,240,67,0)],
 [text(480,'flag: check @1.5000'),...tone(480,240,36,1),...tone(960,240,38,1)],
 [text(0,'flag: no peak @1.0000'),...tone(0,60,42,9),text(480,'flag: low @1.5000'),...tone(480,60,36,9)]]});
studio.restoreSession(ctx.excerpt(ctx.parseMidi(bytes),0,1,'Parts'));
const imported=again();assert.match(ids.count.textContent,/4 flagged/);assert(!ids.nextFlag.disabled);
const seen=[];for(let i=0;i<5;i++){press('f');seen.push(get('[editing,page,flagOf(chosen)]'));assert(info().includes('Flag: '+seen.at(-1)[2]))}
assert.deepEqual(seen,[[0,2,'octave'],[1,0,'check'],[6,0,'no peak'],[6,0,'low'],[0,2,'octave']]);
{
 const back=ctx.excerpt(ctx.parseMidi(run('midiBytes()')),0,1,'Parts');assert.deepEqual(plain(back.flags),imported.flags)
}
// Approving or deleting a note settles its flag. Undo brings it back.
press('a');assert.match(ids.count.textContent,/1 approved  \/  3 flagged/);press('f');press('Delete');assert.match(ids.count.textContent,/2 flagged/);
undo();undo();assert.match(ids.count.textContent,/4 flagged/);
// Edits outside the first view widen it.
pick(1);const lowest=get('lanes').at(-1);press('l');assert(get('lanes').at(-1)<lowest&&get('lanes').includes(row()[2]));
console.log('Part views, note edits, moves, flags, locks, undo, sessions, autosave and export passed.');
