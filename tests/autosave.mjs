// Unsaved work survives a reload, is offered back, and is never replaced silently.
import assert from 'node:assert/strict';
import {openPage} from './lib/page.mjs';
class Store{
 rows=new Map();full=false;
 get length(){return this.rows.size}
 key(i){return [...this.rows.keys()][i]??null}
 getItem(k){return this.rows.get(k)??null}
 setItem(k,v){if(this.full)throw Error('QuotaExceededError');this.rows.set(k,v)}
 removeItem(k){this.rows.delete(k)}
}
function visit(localStorage){
 const heard={},asked=[],page=openPage({localStorage,setTimeout,clearTimeout,Blob,URL,
  addEventListener(type,fn){(heard[type]??=[]).push(fn)},confirm(text){asked.push(text);return page.answer}});
 page.answer=false;page.asked=asked;
 page.fire=type=>{const e={stopped:false,preventDefault(){this.stopped=true}};for(const fn of heard[type]??[])fn(e);return e.stopped};
 return page
}
const edit=page=>page.studio.propose([{id:17,ticks:342,pitch:74}]);
const store=new Store();
// A fresh page keeps nothing and asks nothing.
let page=visit(store);const demo=page.studio.session();
assert(!page.ids.recover.open);assert.equal(page.fire('beforeunload'),false);page.fire('pagehide');assert.equal(store.length,0);
// Looking around is not an edit.
page.ids.next.onclick();page.ids.original.onclick();page.fire('pagehide');assert.equal(store.length,0);
// An edit is copied shortly after the action, without waiting for the page to close.
edit(page);page.ids.approve.onclick();page.fire('click');
await new Promise(r=>setTimeout(r,450));assert.equal(store.length,1);
const edited=page.studio.session();assert.equal(page.fire('beforeunload'),false);page.fire('pagehide');
// The next visit offers it, and restoring brings everything back, still unsaved.
page=visit(store);assert(page.ids.recover.open);assert.match(page.ids.recoverInfo.textContent,/Duath Maethor V4 · 1 note changed · 1 approved/);
assert.deepEqual(page.studio.session(),demo);
page.ids.recoverOpen.onclick();assert(!page.ids.recover.open);assert.deepEqual(page.studio.session(),edited);assert.equal(store.length,1);
// Replacing it asks first. A refusal changes nothing.
page.ids.loadDemo.onclick();page.ids.loadClip.onclick();
assert.equal(page.asked.length,1);assert.deepEqual(page.studio.session(),edited);
page.answer=true;page.ids.loadClip.onclick();assert.equal(page.asked.length,2);assert.equal(page.studio.session().locks.length,0);assert.equal(store.length,0);
// With nothing to lose it does not ask.
page.ids.loadDemo.onclick();page.ids.loadClip.onclick();assert.equal(page.asked.length,2);
// Undoing back to the opened session leaves nothing to keep.
edit(page);page.fire('pagehide');assert.equal(store.length,1);page.ids.undo.onclick();page.fire('pagehide');assert.equal(store.length,0);
// Saving removes the copy.
edit(page);page.fire('pagehide');assert.equal(store.length,1);
page.run('download=()=>{}');page.ids.saveProject.onclick();assert.equal(store.length,0);
// Two pages keep separate copies. They are offered newest first, and Not now keeps them.
const a=visit(store),b=visit(store);
edit(a);a.fire('pagehide');await new Promise(r=>setTimeout(r,5));b.studio.set('Bass',12);b.fire('pagehide');assert.equal(store.length,2);
page=visit(store);assert.match(page.ids.recoverInfo.textContent,/Sound or control changes/);page.fire('pagehide');assert.equal(store.length,2);
page.ids.recoverDrop.onclick();assert.equal(store.length,1);assert(page.ids.recover.open);assert.match(page.ids.recoverInfo.textContent,/1 note changed/);
// A damaged copy is refused and kept.
const key=store.key(0),bad=JSON.parse(store.getItem(key));bad.session.locks=[9999];store.setItem(key,JSON.stringify(bad));
page=visit(store);page.ids.recoverOpen.onclick();assert.match(page.ids.recoverStatus.textContent,/cannot be opened/);
assert.deepEqual(page.studio.session(),demo);assert.equal(store.length,1);
page.ids.recoverDrop.onclick();assert.equal(store.length,0);assert(!page.ids.recover.open);
// With full or missing storage, leaving with unsaved work asks first.
for(const none of [Object.assign(new Store(),{full:true}),undefined]){
 page=visit(none);assert.equal(page.fire('beforeunload'),false);
 edit(page);assert.equal(page.fire('beforeunload'),true);assert.match(page.ids.status.textContent,/cannot keep a recovery copy/)
}
console.log('Autosave, recovery, replacement warning and storage failure passed.');
