// Interaction smoke test without external modules. Each simulated worklet loads
// the exact JavaScript from the shipping HTML and produces real samples.
import assert from 'node:assert/strict';
import {read,split} from './engine.mjs';
import vm from 'node:vm';
const [dsp,ui]=split('MIDImancy.html');
const noop=()=>{};
function elem(tagName='DIV'){
 const classes=new Set(),attrs=new Map(),children=[];
 const ctx=new Proxy({createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]??noop});
 const find=(root,pred)=>{
  for(const c of root.children){if(pred(c))return c;const hit=find(c,pred);if(hit)return hit}
  return null
 };
 const node={tagName:tagName.toUpperCase(),className:'',children,selectedIndex:0,value:'',style:{setProperty:noop},clientWidth:700,clientHeight:200,
   selectedOptions:[{text:'Prism'}],classList:{toggle:(name,v)=>{if(v)classes.add(name);else classes.delete(name)},contains:s=>classes.has(s)},
   querySelector:sel=>(sel.startsWith('.')
    ?find(node,c=>c.className.split(/\s+/).includes(sel.slice(1)))
    :find(node,c=>c.tagName===sel.toUpperCase()))||elem(),
   querySelectorAll:()=>[],append:(...n)=>children.push(...n),replaceChildren:(...n)=>{children.length=0;children.push(...n)},
   getContext:()=>ctx,setAttribute:(k,v)=>attrs.set(k,String(v)),getAttribute:k=>attrs.get(k),
   addEventListener:noop,removeEventListener:noop,focus:noop,setPointerCapture:noop,click(e={}){this.onclick?.({detail:0,...e})},
   showModal(){this.open=true},close(){this.open=false;this.onclose?.()}
 };
 return node
}
const ids=Object.fromEntries([...read('MIDImancy.html').matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],elem()]));
ids.silkPlay.textContent='▶  Play';ids.engine.textContent=dsp;ids.silkMode.value='solo';
const created=[];
const connected=()=>({connect:noop,disconnect:noop});
const rate=48000;
class AudioContext{
 sampleRate=rate;
 state='running';
 currentTime=0;
 audioWorklet={addModule:async()=>{}};
 async resume(){this.state='running'}
 async close(){this.state='closed'}
 async suspend(){this.state='suspended'}
 createGain(){return {...connected(),gain:{setTargetAtTime:noop}}}
 createAnalyser(){return {...connected(),getFloatTimeDomainData:noop}}
 createScriptProcessor(){const shim=connected();created.push(shim);return shim}
}
class AudioWorkletNode{
 constructor(c,name,options){
  const Proc=new Function('sampleRate','AudioWorkletProcessor','registerProcessor',dsp+';return Loom')(rate,class{port={}},noop);
  this.p=new Proc(options);
  this.port={postMessage:m=>this.p.port.onmessage({data:structuredClone(m)})};
  this.p.port.postMessage=data=>this.port.onmessage?.({data:structuredClone(data)});
  created.push(this)
 }
 connect(){}
 disconnect(){}
}
const env={structuredClone,document:{getElementById:n=>ids[n],querySelectorAll:()=>[],createElement:tag=>elem(tag)},devicePixelRatio:1,
 URL,Blob,AudioContext,AudioWorkletNode,requestAnimationFrame:()=>1,cancelAnimationFrame:noop,addEventListener:noop,removeEventListener:noop,
 setTimeout,clearTimeout,confirm:()=>true,console,location:{hash:''}};
env.window=env;
vm.runInNewContext(dsp,env);
vm.runInNewContext(ui,env);
const api=env.midimancy.silk,bank=api.bank(),wait=()=>new Promise(r=>setTimeout(r,10));
assert.equal(bank.length,23);
assert.deepEqual(Array.from(env.midimancy.cartridges(),p=>p.id),
 ['prism','glass','bell','pulse','ember','opal','copper','cedar','mistral','tachyon']);
assert.equal(new Set(bank.map(p=>p.id)).size,23);
assert(ids.bay.children[9].innerHTML.includes('TT–10'));
env.midimancy.insert('tachyon');
assert.equal(ids.serial.textContent,'TT–10  ✦');
env.midimancy.insert('prism');
await api.open();
assert(ids.silkPanel.open);
assert.equal(ids.silkKeys.children.length,25);
assert.equal(ids.silkBank.children.length,23);
assert.equal(ids.silkName.textContent,'Nacre');
ids.silkLoad.click();
assert.equal(api.read().lead,'mistral');
assert.deepEqual(Array.from(api.read().routes),[null,'velour','caldera','lumen','nacre','cedar']);
ids.silkRevert.click();
for(const file of ['Golden Hour','Night Ferry','First Snow','Silk Standard','Resonance','Moon Pool','Canopy','Below the Archive','Dub Temple','Goa Dawn','Forest Grid','Orbital Drift']){
 const patch=JSON.parse(read('Banks/'+file+'.json'));
 const before=JSON.stringify(api.capture());
 api.recall(patch);
 assert.equal(api.capture().version,2);
 for(const sound of bank){
  const row=api.read().settings[sound.id];
  assert.equal(row.length,8);
  const ref=patch.settings[sound.id]??sound.settings;
  assert.deepEqual(Array.from(row.slice(0,ref.length)),Array.from(ref))
 }
 ids.silkUndo.click();assert.equal(JSON.stringify(api.capture()),before)
}
const original=api.capture();
const choices={spring:'mist',sirocco:'stopped',mistral:'open',velour:'hard',lumen:'ceramic'};
for(const [id,model] of Object.entries(choices)){
 ids.silkBank.children[api.bank().findIndex(p=>p.id===id)].click();
 assert(!ids.silkModel.hidden);
 assert(ids.silkModel.children.some(c=>c.value===model));
 ids.silkModel.value=model;ids.silkModel.onchange()
}
const customized=api.capture();
assert.deepEqual({...customized.models},choices);
ids.silkReset.click();assert.equal(ids.silkModel.value,'original');
ids.silkUndo.click();assert.equal(ids.silkModel.value,'ceramic');
api.recall(original);assert(!api.capture().models);
api.recall(customized);assert.deepEqual({...api.capture().models},choices);
for(const models of [null,[],{spring:'metal'},{lumen:['metal']},{unknown:'mist'}])
 assert.throws(()=>api.recall({...customized,models}));
api.recall(original);
const initialTouch=api.capture();
for(const [id,touch] of [['cedar','center'],['sitara','mute']]){
 ids.silkBank.children[api.bank().findIndex(p=>p.id===id)].click();
 assert.equal(ids.stringTouch.hidden,false);
 ids.stringTouch.value=touch;ids.stringTouch.onchange();
}
const touched=api.capture();
assert.equal(touched.stringTouch.cedar,'center');
assert.equal(touched.stringTouch.sitara,'mute');
ids.silkReset.click();assert.equal(ids.stringTouch.value,'natural');
ids.silkUndo.click();assert.equal(ids.stringTouch.value,'mute');
assert.throws(()=>api.recall({...touched,stringTouch:{cedar:'invalid'}}));
api.recall(initialTouch);assert(!api.capture().stringTouch);
api.recall(touched);assert.equal(ids.stringTouch.value,'mute');
api.recall(initialTouch);assert(ids.stringTouch.hidden);
// Pre-Acoustics v2 banks omit spring, sirocco and pewter and keep factory defaults.
const preAcoustics=JSON.parse(read('Banks/Moon Pool.json'));
for(const id of ['spring','sirocco','pewter']){
 delete preAcoustics.settings[id];delete preAcoustics.layers[id]
}
const beforePre=JSON.stringify(api.capture());
api.recall(preAcoustics);
for(const id of ['spring','sirocco','pewter']){
 assert.deepEqual(Array.from(api.read().settings[id]),bank.find(p=>p.id===id).settings);
 assert.equal(api.read().layers[id],false)
}
ids.silkUndo.click();assert.equal(JSON.stringify(api.capture()),beforePre);
// Pre-consolidation v1 carried Brook and no Resonance rows.
const first=JSON.parse(read('Banks/First Snow.json'));
first.selected=first.lead=first.routes[5]='brook';
for(const rows of [first.settings,first.layers]){
 rows.brook=rows.cedar;delete rows.cedar
}
api.recall(first);
assert.equal(api.capture().selected,'cedar');
assert.equal(api.read().lead,'cedar');
assert.equal(api.read().routes[5],'cedar');
assert.deepEqual(Array.from(api.read().settings.cedar),[...first.settings.brook,50,50,0,50]);
ids.silkUndo.click();
api.set('nacre',[21,33,45,56,62,37,31,43]);
api.set('nacre',[54,45,48,39]);
assert.equal(+ids.sf6.value,31);
assert(ids.sf7.disabled);
ids.silkLayer.click();assert(!ids.sf7.disabled);
ids.silkReset.click();
ids.silkPage.onchange({target:{value:'3'}});
assert.equal(ids.silkBank.children.filter(el=>!el.hidden).length,3);
ids.silkLoad.click();
assert.deepEqual(Array.from(api.read().routes),[null,'velour','atlas','pewter','sirocco','spring']);
ids.silkRevert.click();
ids.silkBank.children.at(-1).click();
assert.equal(ids.pewterBody.hidden,false);
ids.pewterBody.value='glass';ids.pewterBody.onchange();
const glass=api.capture();
assert.equal(glass.pewterBody,'glass');
ids.silkReset.click();assert.equal(ids.pewterBody.value,'shell');
ids.silkUndo.click();assert.equal(ids.pewterBody.value,'glass');
assert.throws(()=>api.recall({...glass,pewterBody:'ice'}));
assert.equal(api.capture().pewterBody,'glass');
const legacyShell={...glass};delete legacyShell.pewterBody;
api.recall(legacyShell);assert.equal(ids.pewterBody.value,'shell');
api.recall(glass);assert.equal(ids.pewterBody.value,'glass');
ids.silkReset.click();
ids.silkPage.onchange({target:{value:'2'}});
assert(ids.pewterBody.hidden);
assert.equal(ids.silkName.textContent,'Mycelium');
ids.silkLoad.click();
assert.equal(api.read().lead,'tachyon');
assert.deepEqual(Array.from(api.read().routes),[null,'terrarium','caldera','mycelium','nacre','sitara']);
ids.silkRevert.click();
assert.equal(ids.silkBank.children.filter(el=>!el.hidden).length,5);
for(let i=15;i<20;i++){
 ids.silkBank.children[i].click();ids.silkUse.click();
 const p=bank[i],state=api.read();
 assert.equal(p.home?state.routes[p.home]:state.lead,p.id)
}
ids.silkRevert.click();
ids.silkPage.onchange({target:{value:'1'}});
assert.equal(ids.silkBank.children.filter(el=>!el.hidden).length,8);
for(let i=7;i<15;i++){
 ids.silkBank.children[i].click();ids.silkUse.click();
 const p=bank[i],state=api.read();
 assert.equal(p.home?state.routes[p.home]:state.lead,p.id)
}
ids.silkRevert.click();
ids.silkPage.onchange({target:{value:'0'}});
assert.equal(ids.silkBank.children.filter(el=>!el.hidden).length,7);
for(let i=0;i<7;i++){
 ids.silkBank.children[i].click();assert.equal(ids.silkName.textContent,bank[i].name);
 ids.silkUse.click();
 const p=bank[i],state=api.read();
 assert.equal(p.home?state.routes[p.home]:state.lead,p.id)
}
ids.silkRevert.click();
assert.equal(api.read().lead,'prism');assert(api.read().routes.every(x=>x===null));
ids.silkLoad.click();
assert.deepEqual(Array.from(api.read().routes),[null,'opal','atlas','copper','halo','cedar']);
assert.equal(api.read().lead,'ember');
const s=ids.sf1;const was=+s.value;
s.onpointerdown();s.value='86';s.oninput();
assert.equal(api.read().settings.jet[1],86);
ids.silkUndo.click();assert.equal(api.read().settings.jet[1],was);
ids.silkDry.click();assert(!api.read().effect);
ids.silkReset.click();assert(api.read().effect);
assert.throws(()=>api.set('fake',[0,0,0,0]));
assert.throws(()=>api.set('jet',[0,0,1000,0]));
api.set('ember',[75,25,60,0]);assert.equal(+ids.sf0.value,75);
const saved=api.capture(),notesBefore=env.midimancy.read().lead;
ids.silkLayer.click();assert.equal(api.read().layers.ember,true);
api.layer('halo',true);api.set('halo',[44,42,40,62]);
const edit=api.capture();
const bad=structuredClone(edit);bad.settings.jet[2]=102;
assert.throws(()=>api.recall(bad));
assert.deepEqual(api.capture(),edit);
api.recall(JSON.parse(JSON.stringify(saved)));
assert.equal(JSON.stringify(api.capture()),JSON.stringify(saved));
assert.deepEqual(notesBefore,env.midimancy.read().lead);
ids.silkUndo.click();
assert.equal(JSON.stringify(api.capture()),JSON.stringify(edit));
api.recall(saved);
const block=[[new Float32Array(128),new Float32Array(128)]];
const pump=(node,count=50)=>{
 let high=0;
 for(let i=0;i<count;i++){
  const alive=node.p.process([],block);
  high=Math.max(high,...block[0][0].map(Math.abs));
  if(!alive)break
 }
 return high
};
ids.silkMode.value='compare';ids.silkPlay.click();await wait();
assert.equal(created.length,1);assert(pump(created[0])>.01);
ids.silkBank.children[1].click();await wait();
assert.equal(created.length,2);
assert(pump(created[1],3300)>.01);assert(ids.silkPlay.textContent.includes('Play'));
ids.silkSong.click();await wait();assert.equal(created.length,3);
assert(pump(created[2],250)>.005);assert.match(ids.silkNow.textContent,/atrium/);
ids.silkAstral.click();await wait();assert.equal(created.length,4);
assert(pump(created[3],250)>.005);assert.match(ids.silkNow.textContent,/listening tree/i);
ids.silkPlay.click();
const key=ids.silkKeys.children[2],e={button:0,pointerId:3,preventDefault:noop};
key.onpointerdown(e);await wait();const live=created.at(-1);assert(pump(live)>.02);
ids.silkHold.click();key.onpointerup(e);pump(live,100);
assert(live.p.silk.count>0);ids.silkHold.click();pump(live,200);assert.equal(live.p.silk.count,0);
ids.silkPanel.onkeydown({key:'a',target:key,preventDefault:noop});await wait();pump(live);assert.equal(live.p.silk.count,1);
ids.silkPanel.onkeyup({key:'a'});pump(live,200);assert.equal(live.p.silk.count,0);
ids.silkDown.click();ids.silkUp.click();
ids.silkDone.click();assert(!ids.silkPanel.open);
await ids.play.onclick();
assert(pump(created.at(-1),250)>.05);
assert(created.at(-1).p.silk.serial>=5);
await api.open();assert.equal(ids.play.textContent,'▶ Play');
ids.silkMode.value='mix';ids.silkPlay.click();await wait();
assert.equal(created.at(-1).p.duration,38);
assert(pump(created.at(-1),120)>.01);
ids.silkPlay.click();
ids.silkRevert.click();ids.silkDone.click();
// Produce dialog UI smoke check: grid, regions, copy/paste, Voice solo state and playback.
await ids.pdOpen.onclick();
assert(ids.pd.open);
assert.equal(ids.pdGrid.children.length,17*8);
const muteKick=ids.pdGrid.children[17];
assert.equal(muteKick.getAttribute('aria-pressed'),'false');
muteKick.click();
assert.equal(ids.pdGrid.children[17].getAttribute('aria-pressed'),'true');
ids.pdGrid.children[17].click();
assert.equal(ids.pdGrid.children[17].getAttribute('aria-pressed'),'false');
ids.pdGrid.children[17*7+1].click();
const regionSelect=ids.pdEdit.querySelector('select');
regionSelect.value='3';regionSelect.onchange();
assert.equal(ids.pdGrid.children[17*7+1].textContent,'#3');
ids.pdCopy.click();
ids.pdPages.children[1].click();
ids.pdPaste.click();
assert.equal(ids.pdGrid.children[17*7+1].textContent,'#3');
ids.pdTabs.children[2].click();
const voiceSolo=ids.pdTools.querySelector('.pdsolo');
assert.equal(voiceSolo.getAttribute('aria-pressed'),'false');
voiceSolo.click();await wait();
assert.equal(voiceSolo.getAttribute('aria-pressed'),'true');
assert(pump(created.at(-1),160)>.005);
ids.pdPlay.click();
assert.equal(voiceSolo.getAttribute('aria-pressed'),'false');
ids.pdDone.click();assert(!ids.pd.open);
const wave=Buffer.from(await api.render('halo','compare'));
assert.equal(wave.toString('utf8',0,4),'RIFF');
assert.equal(wave.length,44+8*48000*6);
assert.equal(wave.readUInt16LE(34),24);
assert.equal(wave.readUInt16LE(22),2);
assert.equal(wave.readUInt32LE(24),48000);
assert(wave.subarray(44).some(x=>x!==0));
console.log('Silk panel, Produce UI, sustain, worklet playback, V4 routing and WAV header passed.');
