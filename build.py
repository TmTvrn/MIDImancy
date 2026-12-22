from pathlib import Path
s=Path('flight.base').read_text()
def src(n):return Path('src/'+n).read_text()
def sub(a,b):
 global s
 assert a in s,a
 s=s.replace(a,b,1)
sub('class Loom extends', '\n'.join(src(n+'.js') for n in ['bank','osc','voicing','voice','tones-keys','tones-air','tones-low','space','splice','mirage','sampler','rack','pocket','timeline','orbit-space','rework','phonemes','production'])+'\nclass Loom extends')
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
sub('</main>',src('desk.html')+src('panel.html')+src('library.html')+'</main>')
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
sub('return {bpm:bpm(),frozen,mix:parts.map','return {silk:silkState(),bpm:bpm(),frozen,mix:parts.map')
sub('processorOptions:{bpm:bpm(),notes:phrase','processorOptions:{silk:silkState(),bpm:bpm(),notes:phrase')
sub('];\nlet installed=0,trial=',""",
 ...['ember','opal','copper','cedar','mistral','tachyon'].map(id=>silkBank.find(p=>p.id===id)).map((v,i)=>({
  id:v.id,name:v.name,type:v.family,label:v.voice,kana:['エンバー','オパール','カッパー','シダー','ミストラル','タキオン'][i],
  tint:v.ink,hue:[131,-28,103,-76,-90,152][i],control:'Tone',
  art:['<path d="M30 5Q37 23 45 28Q58 48 31 63Q6 60 9 38Q12 26 22 21L25 34Z"/><path d="M29 34Q17 55 31 59Q44 53 29 34Z"/>','<path d="M10 22L20 12H40L50 22L30 58Z M10 22H50M20 12L24 22L30 58L36 22L40 12"/>','<path d="M6 31H25Q36 31 53 14V55Q36 39 25 39H6Z M14 22V48M21 22V48M28 22V48"/>','<path d="M6 35Q15 10 30 35T54 35M6 46Q15 21 30 46T54 46M6 24Q15 -1 30 24T54 24"/>','<path d="M7 23H39a8 8 0 1 0-8-8M6 32H46a7 7 0 1 1-7 7M6 42H23a7 7 0 1 1-7 7"/>','<path d="M30 6L36 24L54 30L36 36L30 54L24 36L6 30L24 24Z"/><circle cx="30" cy="30" r="6"/>'][i]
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
function silkState(){return {routes:silkRoutes.slice(),settings:structuredClone(silkControls),layers:{...silkLayers},effect:silkWet}}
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
Path('MIDImancy.html').write_text(s)
