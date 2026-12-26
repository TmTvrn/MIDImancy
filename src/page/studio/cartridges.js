// The committed cartridge is independent of the one being tried.
const library=[
 {id:'prism',name:'Prism Lead',type:'Supersaw',label:'7-voice supersaw',kana:'プリズムリード',tint:'#cfafff',hue:0,control:'Detune',art:'<path d="M30 4L53 35 30 67 7 35Z" fill="currentColor" fill-opacity=".46"/><path d="M30 4L22 35 30 67 38 35Z" fill="white"/><path d="M7 35L30 29 53 35 30 41Z" fill="#a1ecff"/>'},
 {id:'glass',name:'Glass',type:'Wavetable',label:'Crystal wavetable',kana:'グラス',tint:'#85efff',hue:-65,control:'Shape',art:'<circle cx="30" cy="35" r="20" fill="currentColor" fill-opacity=".15"/><ellipse cx="30" cy="35" rx="30" ry="9" transform="rotate(-40 30 35)"/><ellipse cx="30" cy="35" rx="30" ry="9" transform="rotate(40 30 35)"/><circle cx="30" cy="35" r="6" fill="white"/>'},
 {id:'bell',name:'Starbell',type:'FM chime',label:'FM • chime',kana:'スターベル',tint:'#ffcc88',hue:142,control:'Index',art:'<path d="M30 3L35 29 57 35 35 41 30 67 25 41 3 35 25 29Z" fill="currentColor"/><path d="M10 15L30 29 50 15 36 35 50 55 30 41 10 55 24 35Z"/><circle cx="30" cy="35" r="5" fill="white"/>'},
 {id:'pulse',name:'Bitwave',type:'Pulse',label:'Arcade pulse',kana:'ビットウェーブ',tint:'#8affe0',hue:-96,control:'Width',art:'<path d="M8 20L30 8 52 20V50L30 62 8 50Z" fill="currentColor" fill-opacity=".15"/><path d="M8 20L30 32 52 20M30 32V62"/><path d="M3 40H15V26H25V43H39V26H49V40H57" stroke="white" stroke-width="3"/>'}
,
 ...['ember','opal','copper','cedar','mistral','tachyon','comet'].map(id=>silkBank.find(p=>p.id===id)).map((v,i)=>({
  id:v.id,name:v.name,type:v.family,label:v.voice,kana:['エンバー','オパール','カッパー','シダー','ミストラル','タキオン','コメット'][i],
  tint:v.ink,hue:[131,-28,103,-76,-90,152,120][i],control:'Tone',
  art:['<path d="M30 5Q37 23 45 28Q58 48 31 63Q6 60 9 38Q12 26 22 21L25 34Z"/><path d="M29 34Q17 55 31 59Q44 53 29 34Z"/>','<path d="M10 22L20 12H40L50 22L30 58Z M10 22H50M20 12L24 22L30 58L36 22L40 12"/>','<path d="M6 31H25Q36 31 53 14V55Q36 39 25 39H6Z M14 22V48M21 22V48M28 22V48"/>','<path d="M6 35Q15 10 30 35T54 35M6 46Q15 21 30 46T54 46M6 24Q15 -1 30 24T54 24"/>','<path d="M7 23H39a8 8 0 1 0-8-8M6 32H46a7 7 0 1 1-7 7M6 42H23a7 7 0 1 1-7 7"/>','<path d="M30 6L36 24L54 30L36 36L30 54L24 36L6 30L24 24Z"/><circle cx="30" cy="30" r="6"/>','<circle cx="43" cy="17" r="8"/><path d="M36 21L8 52M39 25L18 54M34 15L6 42"/>'][i]
 }))
];
let installed=0,trial=null,previewContext=null,previewReady=null;
const currentCart=()=>library[trial??installed];
window.midimancy.cartridges=()=>library.map(({id,name,label,control})=>({id,name,label,control}));
window.midimancy.insert=id=>{
 const i=library.findIndex(c=>c.id===id);
 if(i===-1)throw Error('Unknown cartridge');
 trial=i;seat(true,false)
};
/* @include page/studio/art.js */
function previewControls(){
 $('audition').disabled=playing;
 $('audition').textContent=playing?'● In mix':preview?'■ Stop':'▶ Preview';
 $('insert').textContent=trial===installed?'Reseat':'Insert';
 if(trial!==null)$('status').textContent=playing?(audible(0)?'Listen to upcoming lead notes. Insert keeps this sound.':'Lead is muted. Check track mute and solo.'):'Preview plays the first bar of this page. Back restores '+library[installed].name+'.'
}
// The tempo map from tick a onward, measured from a.
function tempoSlice(a){
 const out=[[0,clip.us]];
 for(const [t,us] of clip.tempos||[])if(t<=a)out[0][1]=us;else out.push([t-a,us]);
 return out
}
function stopPreview(){
 const old=preview;preview=null;
 if(old){
  clearTimeout(old.timer);
  if(old.gain&&old.node){
   const t=previewContext.currentTime;
   old.gain.gain.cancelScheduledValues(t);old.gain.gain.setTargetAtTime(0,t,.006);
   setTimeout(()=>{old.node.port.postMessage({dispose:true});old.node.disconnect();old.gain.disconnect();if(!preview&&previewContext)previewContext.suspend().catch(()=>{})},45)
  }
 }
 previewControls()
}
async function audition(){
 if(playing||trial===null)return;
 if(preview){stopPreview();return}
 const take=preview={};previewControls();
 try{
  if(!previewContext){
   previewContext=new AudioContext();
   previewReady=loadEngine(previewContext)
  }
  await Promise.all([previewContext.resume(),previewReady]);
  if(preview!==take)return;
  // The phrase as Play hears it: pedal, CC11, bends and tempo-crossing lengths included.
  const start=page*pageTicks,bar=1920,phrase=performed(notes).filter(n=>n[4]===0&&n[0]>=start&&n[0]<start+bar).map(n=>[n[0]-start,...n.slice(1)]);
  const gain=take.gain=previewContext.createGain();
  const params=(auto?targets(start/480):p).slice();
  take.base=params;take.node=engineNode(previewContext,{silk:silkState(),polish:{...polish},bpm:bpm(),notes:phrase,curves,held:params,auto:false,tone:currentCart().id,...clip.tempos&&{bpm:tempoAt(start/480),tempos:tempoSlice(start)}});
  const t=previewContext.currentTime,barTime=clipSeconds(start+bar,start);
  gain.gain.setValueAtTime(.88,t);gain.gain.setValueAtTime(.88,t+barTime);gain.gain.linearRampToValueAtTime(0,t+barTime+.33);
  take.node.connect(gain);gain.connect(previewContext.destination);
  take.timer=setTimeout(()=>{if(take===preview)stopPreview()},barTime*1000+380)
 }catch(e){
  if(preview===take){stopPreview();$('status').textContent='Preview unavailable. '+e.message}
  if(!preview&&previewContext){previewContext.close().catch(()=>{});previewContext=null}
 }
}
function displayCart(){
 const c=currentCart();
 nameRows();
 knobs[0][0].querySelector('small').textContent=c.control;
 knobs[0][1].setAttribute('aria-label',c.control+' (Morph)');
 send({tone:c.id});if(sampled[0])send({samples:{routes:sampledOption([]).routes}});paint(beat,p,0,0);
}
function chooseCart(index){
 const restart=!!preview;stopPreview();trial=index;
 cards.forEach((btn,i)=>{btn.setAttribute('aria-pressed',i===index);btn.setAttribute('data-current',i===installed);btn.tabIndex=i===index?0:-1});
 displayCart();previewControls();
 if(restart)audition()
}
const cards=library.map((c,i)=>{
 const button=document.createElement('button');
 button.innerHTML='<i class="plate"></i><span>TT–'+String(i+1).padStart(2,'0')+'</span><b>'+c.name+'</b><small>'+c.type+'</small>';
 button.style.setProperty('--tint',c.tint);
 button.onclick=()=>chooseCart(i);
 button.ondblclick=()=>seat(true);
 button.onkeydown=e=>{
  const jump={ArrowLeft:-1,ArrowRight:1,ArrowUp:-2,ArrowDown:2}[e.key];
  if(jump){e.preventDefault();const j=(i+jump+cards.length)%cards.length;chooseCart(j);cards[j].focus()}
 };
 $('bay').append(button);return button
});
// The shelf starts closed, so its pictures wait for a quiet moment or the first opening.
function paintCards(){cards.forEach((card,i)=>{const plate=card.querySelector('.plate');if(!plate.firstChild)plate.innerHTML=artwork(library[i].id)})}
window.requestIdleCallback?.(paintCards);
function shelf(open){
 if(open)paintCards();
 $('socket').classList.toggle('browsing',open);$('socket').classList.toggle('seated',!open);
 $('bay').hidden=$('shelfActions').hidden=!open;$('moves').hidden=open;
 $('latch').setAttribute('aria-expanded',open);$('latch').disabled=open;
 $('bayTitle').textContent=open?'Choose a lead':'Instrument bay'
}
function seat(commit,focus=true){
 if(trial===null)return;
 stopPreview();
 // A cartridge replaces a sampled lead.
 if(commit){installed=trial;clearSampled([0])}
 trial=null;
 const c=currentCart(),label=$('module').querySelector('.label');
 $('name').textContent=c.name;$('kind').textContent=c.label;$('kana').textContent=c.kana;
 $('serial').textContent='TT–'+String(installed+1).padStart(2,'0')+'  ✦';
 const cart=$('module').querySelector('.cart');
 // The shell takes the instrument's colour. The painting and gold pins keep theirs.
 cart.classList.toggle('painted',installed!==0);cart.style.setProperty('--tint',c.tint);
 label.classList.toggle('alt',installed!==0);
 $('emblem').innerHTML=installed?artwork(c.id):'';
 shelf(false);displayCart();
 $('status').textContent=c.name+' seated. Drag '+c.control+' to shape the lead.';
 if(focus)$('latch').focus({preventScroll:true})
}
$('latch').onclick=()=>{shelf(true);chooseCart(installed);cards[installed].focus({preventScroll:true});cards[installed].scrollIntoView?.({block:"nearest"})};
$('cancelCart').onclick=()=>seat(false);$('insert').onclick=()=>seat(true);
$('audition').onclick=audition;
$('module').onkeydown=e=>{if(e.key==='Escape'&&trial!==null){e.preventDefault();seat(false)}};
