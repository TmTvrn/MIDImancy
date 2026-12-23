from pathlib import Path
s=Path('flight.base').read_text()
def src(n):return Path('src/'+n).read_text()
def sub(a,b):
 global s
 assert a in s,a
 s=s.replace(a,b,1)
sub('class Loom extends', '\n'.join(src(n+'.js') for n in ['bank','osc','voicing','voice','tones-keys','tones-air','tones-low','tones-foundry','space','splice','mirage','sampler','rack','pocket','timeline','orbit-space','polish','rework','phonemes','production'])+'\nclass Loom extends')
sub('  this.concert=','''  const options=o.processorOptions;
  if(options.production){this.production=new Production(options,this.port);return}
  this.silk=options.concert?null:new SilkRack(options,options.bpm||105);
  if(this.silk)this.silk.changeTone(options.tone);
  this.duration=options.duration??32;
  this.once=!!options.once;
  this.concert=''')
sub(' process(_,outputs){',' process(_,outputs){\n  if(this.production)return this.production.process(outputs[0]);')
sub('if(this.concert&&m.seek','if(this.silk)this.silk.message(m);\n   if(this.concert&&m.seek')
sub('reset(){if(this.concert)', 'reset(){if(this.silk)this.silk.reset();if(this.concert)')
sub(' start(n){',''' start(n){
  if(this.silk&&n[4]!==6&&this.silk.note(n,n[1]/480/this.step))return;''')
sub('   L[j]=.92*Math.tanh(this.lo+kit+u*p[5]*.006);R[j]=.92*Math.tanh(this.ro+kit+w*p[5]*.006);','''   let mainL=this.lo+kit+u*p[5]*.006,mainR=this.ro+kit+w*p[5]*.006;
   if(this.silk&&this.silk.serial){
    this.silk.render(p,this.mix);
    mainL+=this.silk.left;mainR+=this.silk.right
   }
   L[j]=.92*Math.tanh(mainL);R[j]=.92*Math.tanh(mainR);''')
sub('if(!this.concert&&this.beat>=32){this.beat-=32;this.idx=0}', '''if(!this.concert&&this.beat>=this.duration){
    if(this.once){
     L.fill(0,j+1);R.fill(0,j+1);this.port.postMessage([this.duration,p,this.l,this.r,'end']);return false
    }
    this.beat-=this.duration;this.idx=0
   }''')
sub('if(this.silk&&n[4]!==6','if(this.silk?.stage&&n[6]==="drum"){this.silk.stage.hit(n);return}if(this.silk&&n[4]!==6')
sub('if(this.silk&&this.silk.serial)', 'if(this.silk&&(this.silk.serial||this.silk.stage||this.silk.sampler?.count))')
sub('function send(m){',src('bank.js')+src('phrases.js')+'\nfunction send(m){')
sub('</main>',src('desk.html')+src('polish.html')+src('panel.html')+src('library.html')+'</main>')
sub('<style>/* src/studio.css */','<style>'+src('studio.css'))
sub('</style><main>',src('desk.css')+src('panel.css')+src('library.css')+'</style><main>')
sub('/* src/art.js */',src('art.js'))
sub('</script></html>',src('sequence.js')+src('panel.js').replace('// Production desk',src('desk.js')).replace('// Preset handlers',src('presets.js'))+'\n</script></html>')
# The local sample library. Instruments are imported by the user and stored in IndexedDB.
sub('</script></html>',src('sfz.js')+src('sf2.js')+src('library.js')+'\n</script></html>')
sub('<small>Sample shelf · Empty · 0 MB</small>','<small id="shelfSize">Sample shelf · Empty · 0 MB</small>')
# Chassis, dials, faders and pads for every panel. Last, so it wins over each panel's own sheet.
sub('<dialog id="gallery"','<style>'+src('hardware.css')+'</style><dialog id="gallery"')
# The Gauntlet QA bridge stays inert unless the page URL contains ?qa=1.
sub('</script></html>',src('polish-ui.js')+'\n</script></html>')
sub('</script></html>',src('qa.js')+'\n</script></html>')
# One implementation for the real-time AudioWorklet and the WAV renderer.
sub('<script id="engine" type="text/plain">','''<script id="engine">
function createLoom(sampleRate,AudioWorkletProcessor,registerProcessor){
''')
sub("registerProcessor('loom',Loom)","""Object.assign(Loom,{Rework,Pocket,syllables,StepTimeline,Sampler,SampleInstrument,SampleZone});
registerProcessor('loom',Loom);
return Loom
}
const Loom=typeof AudioWorkletProcessor==='undefined'?null:createLoom(sampleRate,AudioWorkletProcessor,registerProcessor);""")
sub('this.silk.note(n,n[1]/480/this.step)',"this.silk.note(n,n[1]/480/this.step,null,typeof n[6]==='string'?this.silk.index[n[6]]:-1)")
sub('return {bpm:bpm(),frozen,mix:parts.map','return {silk:silkState(),polish:{...polish},bpm:bpm(),frozen,mix:parts.map')
sub('processorOptions:{bpm:bpm(),notes:phrase','processorOptions:{silk:silkState(),polish:{...polish},bpm:bpm(),notes:phrase')
sub('];\nlet installed=0,trial=',""",
 ...['ember','opal','copper','cedar','mistral','tachyon','comet'].map(id=>silkBank.find(p=>p.id===id)).map((v,i)=>({
  id:v.id,name:v.name,type:v.family,label:v.voice,kana:['エンバー','オパール','カッパー','シダー','ミストラル','タキオン','コメット'][i],
  tint:v.ink,hue:[131,-28,103,-76,-90,152,120][i],control:'Tone',
  art:['<path d="M30 5Q37 23 45 28Q58 48 31 63Q6 60 9 38Q12 26 22 21L25 34Z"/><path d="M29 34Q17 55 31 59Q44 53 29 34Z"/>','<path d="M10 22L20 12H40L50 22L30 58Z M10 22H50M20 12L24 22L30 58L36 22L40 12"/>','<path d="M6 31H25Q36 31 53 14V55Q36 39 25 39H6Z M14 22V48M21 22V48M28 22V48"/>','<path d="M6 35Q15 10 30 35T54 35M6 46Q15 21 30 46T54 46M6 24Q15 -1 30 24T54 24"/>','<path d="M7 23H39a8 8 0 1 0-8-8M6 32H46a7 7 0 1 1-7 7M6 42H23a7 7 0 1 1-7 7"/>','<path d="M30 6L36 24L54 30L36 36L30 54L24 36L6 30L24 24Z"/><circle cx="30" cy="30" r="6"/>','<circle cx="43" cy="17" r="8"/><path d="M36 21L8 52M39 25L18 54M34 15L6 42"/>'][i]
 }))
];
let installed=0,trial=""")
sub('ArrowUp:2,ArrowDown:2','ArrowUp:-2,ArrowDown:2')
sub('cards[installed].focus({preventScroll:true})','cards[installed].focus({preventScroll:true});cards[installed].scrollIntoView?.({block:"nearest"})')
sub('const parts=[','const silkTitles=[];\nconst parts=[')
sub('title.textContent=part;row.append(title);','title.textContent=part;silkTitles.push(title);row.append(title);')
sub('structuredClone({lead:lead.map','structuredClone({silk:silkState(),lead:lead.map')
sub('<button id="museum">','<button id="pdOpen" aria-haspopup="dialog">Produce</button><button id="silkOpen" title="Open the Silk sound bank">✦ Synths</button><button id="libOpen" aria-haspopup="dialog">Samples</button><button id="museum">')
sub('function send(m){',"""const silkControls=Object.fromEntries(silkBank.map(p=>[p.id,p.settings.slice()]));
const silkRoutes=Array(6).fill(null);
const silkLayers=Object.fromEntries(silkBank.map(v=>[v.id,false]));
let silkWet=true;
// Boost switches. A session stores them only when one is off.
// The drum designer and the character box live beside them, saved when they are used.
const polishKits=['kick','snare','clap','hats'],polishLaneNames=['lead','keys','bass','reply','pad','pluck','drums','mix'];
const polish={power:true,carve:true,pump:true,punch:true,wide:true,master:true,
 kit:Object.fromEntries(polishKits.map(k=>[k,[0,50,50,50,50]])),character:Object.fromEntries(polishLaneNames.map(k=>[k,[0,0,0,0]]))},polishWatch=[];
const knobRow=(r,n)=>Array.isArray(r)&&r.length===n&&Array.from(r).every(x=>Number.isFinite(x)&&x>=0&&x<=100);
const knobSet=(o,names,ok)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).every(k=>names.includes(k)&&ok(o[k]));
const validPolish=o=>!!o&&typeof o==='object'&&Object.keys(o).every(k=>Object.hasOwn(polish,k)&&(
 k==='kit'?knobSet(o.kit,polishKits,r=>knobRow(r,5)&&Number.isInteger(r[0])&&r[0]<4):k==='character'?knobSet(o.character,polishLaneNames,r=>knobRow(r,4)):typeof o[k]==='boolean'));
// Drum families changed by hand are synthesized here, so the audio thread never waits.
const bakers=new Map();
function kitHits(rate,families){
 if(!families?.length)return {};
 if(!bakers.has(rate))bakers.set(rate,createLoom(rate,class{port={postMessage(){}}},()=>{}).bakeFamily);
 return {kitHits:Object.assign({},...families.map(f=>bakers.get(rate)(f,polish.kit[f])))}
}
const polishMessage=(rate,families)=>({polish:{...polish},...kitHits(rate,families)});
// families lists the drum families whose sound changed.
function polishChanged(families=[]){for(const f of polishWatch)f(families)}
// Only what differs from a fresh page.
function polishSaved(){
 const o={},flips=Object.keys(polish).filter(k=>typeof polish[k]==='boolean');
 if(flips.some(k=>!polish[k]))for(const k of flips)o[k]=polish[k];
 const kit=Object.entries(polish.kit).filter(([,r])=>r.join()!=='0,50,50,50,50'),wear=Object.entries(polish.character).filter(([,r])=>r.some(x=>x));
 if(kit.length)o.kit=Object.fromEntries(kit);if(wear.length)o.character=Object.fromEntries(wear);
 return Object.keys(o).length?structuredClone(o):null
}
function polishRestore(o){
 for(const k in polish)if(typeof polish[k]==='boolean')polish[k]=o?.[k]??true;
 for(const k of polishKits)polish.kit[k]=o?.kit?.[k]?.slice()??[0,50,50,50,50];
 for(const k of polishLaneNames)polish.character[k]=o?.character?.[k]?.slice()??[0,0,0,0];
 polishChanged(polishKits)
}
// Versions of the Foundry instruments, listed only when one is not the first.
const silkForms={};
function silkState(){return {routes:silkRoutes.slice(),settings:structuredClone(silkControls),layers:{...silkLayers},effect:silkWet,...Object.values(silkForms).some(x=>x)&&{forms:Object.fromEntries(Object.entries(silkForms).filter(e=>e[1]))}}}
// A document made before Foundry keeps its revision ID: untouched Foundry rows stay out of the hash.
function silkPrint(){
 const s=silkState();
 for(const p of silkBank)if(p.foundry&&!s.forms?.[p.id]&&!s.layers[p.id]&&!s.routes.includes(p.id)&&s.settings[p.id].join()===p.settings.join()){delete s.settings[p.id];delete s.layers[p.id]}
 return s
}
function send(m){""")
# Route a selection of the title arrangement through Silk. Route changes
# apply to new attacks; notes already in progress keep their own releases.
sub('this.silk=options.concert?null:new SilkRack(options,options.bpm||105);',
    'this.silk=new SilkRack(options,options.bpm||(options.concert?96:105));')
sub('const curves=[0,75,70,80,84,22]', 'const curves=[0,75,70,80,84,22]')
sub('function museumOptions(song){','function museumOptions(song,rich=false){')
sub('return {concert:true,notes:song.notes','return {concert:true,silk:{enabled:rich,routes:[null,"opal","atlas","cedar","halo",null]},notes:song.notes')
sub('<div id="chapters"></div>',"""<div id="chapters"></div>
<label class="silk-flight"><input type="checkbox" id="silkFlight"> Silk backing &nbsp; · &nbsp; New notes follow this setting</label>""")
sub('#gallery input{accent-color:#ffda98}', '#gallery input{accent-color:#ffda98}.silk-flight{display:block;margin:12px auto;padding:8px 0;border-block:1px solid #b9e4e334}')
sub("$('wildlife').onchange=mix;", """$('wildlife').onchange=mix;
 $('silkFlight').onchange=()=>voice?.port.postMessage({silk:{enabled:$('silkFlight').checked}});""")
sub('processorOptions:museumOptions(song)','processorOptions:museumOptions(song,!!$("silkFlight").checked)')
sub('mainL+=this.silk.left;mainR+=this.silk.right','''const tail=this.concert?Math.min(1,Math.max(0,(192-this.beat)/5)):1;
    mainL+=this.silk.left*tail;mainR+=this.silk.right*tail''')
# Keep the original V4 program list when all the original patches are loaded.
sub(' (song?[75,4,35,10,89,12,0,60]:[81,4,38,10,89,7]).forEach((p,c)=>body.push(0,192+c,p));',""" const programs=song?[75,4,35,10,89,12,0,60]:[81,4,38,10,89,7];
 if(!song&&typeof installed!=='undefined'){
  programs.forEach((p,k)=>{
   const patch=silkBank.find(v=>v.id===(k===0?library[installed].id:silkRoutes[k]));
   if(patch)programs[k]=patch.gm
  })
 }
 programs.forEach((p,c)=>body.push(0,192+c,p));""")
# Polish. With it on, every lane keeps its own signal until the mix engine.
sub('  this.concert=!!o.processorOptions.concert;\n','''  this.concert=!!o.processorOptions.concert;
  this.polish=options.polish&&!this.concert&&!options.mirage?new Polish(options.bpm||105,{kitSound:options.polish.kit}):null;
  if(this.polish){this.polish.configure(options.polish);if(options.silkSolo)this.polish.configure({carve:false})}
''')
sub('   if(m.mix)this.target=m.mix;','   if(m.kitHits&&this.polish)Object.assign(this.polish.kit.hits,m.kitHits);\n   if(m.polish)this.polish?.configure(this.silk?.solo?{...m.polish,carve:false}:m.polish);\n   if(m.mix)this.target=m.mix;')
sub('  let v=this.voices[0];for(let z of this.voices)if(z.left<v.left)v=z;','  if(n[4]===6&&this.polish?.power&&this.duration){this.polish.drum(n[2],(n[3]/110)**1.4,this.at);return}\n  let v=this.voices[0];for(let z of this.voices)if(z.left<v.left)v=z;')
sub('  for(let j=0;j<L.length;j++){','''  const desk=this.polish?.power?this.polish:null,sum=desk?.sum;
  if(this.silk)this.silk.desk=desk?.strips??null;
  if(desk){desk.kitLevel=this.mix[6];desk.beat=this.beat;desk.step=this.step}
  for(let j=0;j<L.length;j++){
   if(desk)this.at=this.silk.at=j;''')
sub('l+=gain*(mono-v.hp+side);r+=gain*(mono-v.hp-side);','const pl=gain*(mono-v.hp+side),pr=gain*(mono-v.hp-side);if(desk){sum[0]+=pl;sum[1]+=pr}else{l+=pl;r+=pr}')
sub('l+=z*(1-v.pan);r+=z*(1+v.pan);','if(desk){const k=2*v.part;sum[k]+=z*(1-v.pan);sum[k+1]+=z*(1+v.pan)}else{l+=z*(1-v.pan);r+=z*(1+v.pan)}')
sub('   this.lo+=cut*(l-this.lo);this.ro+=cut*(r-this.ro);','''   if(desk){
    const low=desk.low;let a=0,b=0;
    for(let k=0;k<6;k++){
     const x=low[2*k]+=cut*(sum[2*k]-low[2*k]),y=low[2*k+1]+=cut*(sum[2*k+1]-low[2*k+1]),s=desk.strips[k],g=polishTrim[0][k];
     s.L[j]+=g*x;s.R[j]+=g*y;a+=x;b+=y;sum[2*k]=sum[2*k+1]=0
    }
    this.lo=a;this.ro=b
   }else{this.lo+=cut*(l-this.lo);this.ro+=cut*(r-this.ro)}''')
sub('let mainL=this.lo+kit+u*p[5]*.006,mainR=this.ro+kit+w*p[5]*.006;','let mainL=(desk?0:this.lo)+kit+u*p[5]*.006,mainR=(desk?0:this.ro)+kit+w*p[5]*.006;')
sub('L[j]=.92*Math.tanh(mainL);R[j]=.92*Math.tanh(mainR);','if(desk){desk.backL[j]=mainL;desk.backR[j]=mainR}else{L[j]=.92*Math.tanh(mainL);R[j]=.92*Math.tanh(mainR)}')
sub('this.l=Math.max(this.l,Math.abs(L[j]));this.r=Math.max(this.r,Math.abs(R[j]));','if(!desk){this.l=Math.max(this.l,Math.abs(L[j]));this.r=Math.max(this.r,Math.abs(R[j]))}')
sub('     L.fill(0,j+1);R.fill(0,j+1);this.port.postMessage([this.duration','     desk?.run(L,R,j+1);L.fill(0,j+1);R.fill(0,j+1);this.port.postMessage([this.duration')
sub('  this.count+=L.length;if(this.count>=sampleRate/30)','  if(desk){desk.run(L,R,L.length);for(let j=0;j<L.length;j++){this.l=Math.max(this.l,Math.abs(L[j]));this.r=Math.max(this.r,Math.abs(R[j]))}}\n  this.count+=L.length;if(this.count>=sampleRate/30)')
sub('reset(){if(this.silk)','reset(){this.polish?.reset();if(this.silk)')
sub('Object.assign(Loom,{Rework,','Object.assign(Loom,{Polish,bakeFamily,kitForms,Rework,')
Path('MIDImancy.html').write_text(s)
