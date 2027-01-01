 // Share Silk's worklet, offline renderer and local-file audio fallback.
 ;(()=>{
 const desk=$('pd'),q=id=>$('pd'+id),info=msg=>q('Info').textContent=msg;
 let solo=false,p,kept,api,handle,ref,source,sample,prior,clipboard,bar=0,row=5,pos=0,tab=0,serial=0,rendering=0,at=0;
 // The engine's own parts, for the pages that draw or print with them.
 const engine=()=>api??=offlineEngine(48000);
 const ids=['Kick','Bass','Perc','Melody','Harmony','Voice','Slice'];
 const inks=['#ffbb85','#f3d180','#dbb0ec','#a4cef9','#94b5fe','#83e5ca','#f6a6ba'];
 const tabs=['Arrange','Kick & bass','Voice','Resample','Inserts','Space'];
 const note=n=>['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][n%12]+(Math.floor(n/12)-1);
 const el=(root,tag,text,cls)=>{
  const node=document.createElement(tag);node.textContent=text??'';
  if(cls)node.className=cls;root.append(node);return node
 };
 const btn=(root,text,fn,pressed)=>{
  const b=el(root,'button',text);b.onclick=fn;
  if(pressed!==undefined)b.setAttribute('aria-pressed',String(pressed));return b
 };
 function number(root,label,value,min,max,set,step=1){
  const input=el(el(root,'label',label+' '),'input');
  Object.assign(input,{type:'number',min,max,step,value});
  input.onchange=()=>{
   const v=Math.max(min,Math.min(max,Number(input.value)||0));
   input.value=step===1?Math.round(v):+v.toFixed(3);set(+input.value)
  };
  return input
 }
 function choose(root,label,options,value,fn){
  const input=el(el(root,'label',label+' '),'select');
  for(const [key,name] of options)el(input,'option',name).value=key;
  input.value=value;input.onchange=()=>fn(input.value)
 }
 const syncSolo=()=>q('Tools').querySelector('.pdsolo')?.setAttribute('aria-pressed',String(solo));
 function halt(){
  serial++;solo=false;dispose(handle);handle=null;
  if(source){source.stop();source=null}
  q('Play').textContent='▶ Play';tick(-1);syncSolo()
 }
 function tick(step){
  q('Clock').textContent=step<0?'— · —':String(1+(step>>4)).padStart(2,'0')+' · '+String(1+step%16).padStart(2,'0');
  q('Grid').querySelectorAll('.pdtick').forEach((e,i)=>e.classList.toggle('lit',step===bar*16+i))
 }
 // Decoded instruments the project uses, and those the library offers.
 const stock=new Map();let offers=[],supplied=new Set();
 const wanted=()=>[...new Set((p.samples??[]).filter(Boolean).map(r=>r.id))];
 const supply=ids=>({load:Object.fromEntries(ids.map(id=>[id,stock.get(id)]))});
 async function fetchSamples(){
  const project=p,missing=[];
  for(const id of wanted())if(!stock.has(id))try{stock.set(id,await sampleLibrary.zones(id))}catch{missing.push(p.samples.find(r=>r?.id===id)?.name??'An instrument')}
  if(project!==p)return [];
  for(const id of [...stock.keys()])if(!wanted().includes(id))stock.delete(id);
  if(missing.length)info(missing.join(', ')+' is not installed here, so the synth plays. Install it from Samples.');
  return missing
 }
 async function useSample(lane,id){
  const row=p.samples?.slice()??[null,null,null],from=offers.find(o=>o.id===id);row[lane]=from?{id,name:from.name}:null;
  if(row.some(Boolean))p.samples=row;else delete p.samples;
  await fetchSamples();sync()
 }
 // Rendered instruments. Each lane keeps the stems of its last few scores, so an undo or a
 // loop that changes back is heard at once. The synth plays while one is missing. laneGain is
 // in decibels and brings a lane level with its synth, measured on the starting sketch.
 // laneFailed holds the score each lane could not render, which waits for an edit or for Play.
 const laneGain=[-4,6,1],laneLimit=9;let lanesMade=[],laneWork=null,laneTimer=0,lanesSent={},laneFailed=[];
 const hasRender=k=>!!p?.rendered?.[k],laneName=k=>catalogOf(p.rendered[k]).name,laneRate=()=>context?.sampleRate??48000;
 const laneKey=(k,rate)=>JSON.stringify([laneRender(p,k,engine().StepTimeline,rate),bloodList.modules.catalog.sha256]);
 const laneStem=(k,rate)=>{if(!hasRender(k))return null;const key=laneKey(k,rate);return lanesMade.find(s=>s.key===key)??null};
 function laneStems(rate){
  const rows={};for(let k=0;k<3;k++){const s=laneStem(k,rate);if(s)rows[k+2]={left:s.left,right:s.right,rate,gain:laneGain[k]+(catalogTrim[p.rendered[k]]??0)}}
  return rows
 }
 async function renderLane(k,rate){
  const key=laneKey(k,rate),job=laneRender(p,k,engine().StepTimeline,rate),cancel=new AbortController(),name=laneName(k),mine=laneWork={k,key,rate,cancel};
  const say=text=>{if(laneWork===mine)info(name+' · '+text+' The synth plays until it is ready.')};
  try{
   say(bloodReady.has('catalog')?'rendering.':'downloading the instruments, '+(bloodList.modules.catalog.packed/1e6).toFixed(1)+' MB.');await bloodModule('catalog');
   const out=await renderCatalog(job,{signal:cancel.signal,progress:x=>say('rendering '+Math.round(100*x)+'%.')});
   lanesMade=[{key,...out,notes:job.notes,name},...lanesMade].slice(0,laneLimit)
  }finally{if(laneWork===mine)laneWork=null}
 }
 // Only a stem that is new to the engine goes, because each is large.
 function giveLanes(){
  if(!handle)return;
  const now=laneStems(laneRate()),change={};
  for(const k of [2,3,4])if(now[k]?.left!==lanesSent[k]?.left){change[k]=now[k]??null;lanesSent[k]=now[k]}
  if(Object.keys(change).length)sendTo(handle,{stems:change})
 }
 function lanesMoved(wait=500){
  clearTimeout(laneTimer);giveLanes();
  if(laneWork&&(!hasRender(laneWork.k)||laneKey(laneWork.k,laneWork.rate)!==laneWork.key))laneWork.cancel.abort(Error('Stopped.'));
  if(p?.rendered)laneTimer=setTimeout(fillLanes,wait)
 }
 async function fillLanes(){
  if(laneWork||rendering&&q('Wave').disabled)return lanesMoved();
  const rate=laneRate(),k=[0,1,2].find(k=>hasRender(k)&&!laneStem(k,rate)&&laneKey(k,rate)!==laneFailed[k]);if(k===undefined)return;
  const key=laneKey(k,rate),name=laneName(k);
  try{
   await renderLane(k,rate);const made=laneStem(k,rate);giveLanes();
   if(made){const gaps=renderGaps(made.unsupported,made.notes,!k);info(name+' is ready.'+(gaps.length?' '+gaps.join(' '):''))}
  }catch(e){if(e.message!=='Stopped.'){laneFailed[k]=key;info(name+' could not be rendered. '+e.message+' The synth plays instead.')}}
  if(desk.open)lanesMoved(0)
 }
 function useRender(lane,id){
  const row=p.rendered?.slice()??[null,null,null];row[lane]=id;laneFailed=[];
  if(row.some(Boolean))p.rendered=row;else delete p.rendered;
  if(id&&p.samples?.[lane])useSample(lane,null);lanesMoved(0);sync()
 }
 const current=()=>solo?{...p,mute:ids.map((_,i)=>i!==5)}:p;
 let due=0;
 const sync=()=>{if(due){cancelAnimationFrame(due);due=0}
  const fresh=handle?wanted().filter(id=>stock.has(id)&&!supplied.has(id)):[];for(const id of fresh)supplied.add(id);
  sendTo(handle,{production:current(),...fresh.length&&{samples:supply(fresh)}});if(p?.rendered||lanesSent[2]||lanesSent[3]||lanesSent[4])lanesMoved()};
 // A slider drag fires many inputs per frame; each send makes the audio thread reparse the whole config.
 const soon=()=>{due||=requestAnimationFrame(()=>{due=0;sync()})};
 const flush=()=>{if(due)sync()};
 async function play(voiceOnly=false){
  halt();solo=voiceOnly;syncSolo();const token=serial;
  try{
   const worklet=await prepare();await fetchSamples();
   if(token!==serial||!desk.open)return;
   const ids=wanted().filter(id=>stock.has(id));supplied=new Set(ids);
   lanesSent=p.rendered?laneStems(laneRate()):{};
   handle=make({production:current(),sample,...p.rendered&&{stems:{...lanesSent}},...ids.length&&{samples:supply(ids)}},worklet,step=>{if(serial===token)tick(step)});
   handle.node.onprocessorerror=()=>{halt();info('Audio processor stopped.')};
   q('Play').textContent='■ Stop';if(p.rendered){laneFailed=[];lanesMoved(0)}
  }catch(e){halt();info(e.message)}
 }
 function changeClock(){
  const resume=!!handle,voiceOnly=solo;halt();
  p.bpm=Math.round(Math.max(45,Math.min(200,+q('Tempo').value||96)));
  p.bars=+q('Bars').value;bar=Math.min(bar,p.bars-1);pos=bar*16+pos%16;
  refresh();if(resume)play(voiceOnly);else if(p.rendered)lanesMoved()
 }
 function pages(){
  q('Pages').replaceChildren();
  for(let i=0;i<p.bars;i++)btn(q('Pages'),i+1,()=>{pos=i*16+pos%16;bar=i;pages();grid();edit()},bar===i)
 }
 function grid(){
  const g=q('Grid');g.replaceChildren();el(g,'span','Mute / lane');
  for(let i=0;i<16;i++)el(g,'div',i%4?['','e','&','a'][i%4]:i/4+1,'pdtick');
  ids.forEach((name,r)=>{
   const m=btn(g,(p.mute[r]?'× ':'● ')+name,()=>{p.mute[r]=!p.mute[r];sync();grid()},p.mute[r]);
   m.className='pdname'+(p.mute[r]?' mute':'');m.style.setProperty('--ink',inks[r]);m.title='Mute '+name;
   for(let i=bar*16;i<bar*16+16;i++){
    const v=p.rows[r][i],n=p.pitch[r][i];
    const text=v?(r===0?'◆':r===2?n:r===6&&p.region[i]?'#'+p.region[i]:note(n)):'';
    const b=btn(g,text,e=>{
     row=r;pos=i;
     if(!e.shiftKey)p.rows[r][i]=v?0:85;
     sync();grid();edit();
     if(tab===1||r===5&&tab===2)tools();
     g.children[17*(r+1)+1+i%16].focus({preventScroll:true})
    },!!v);
    // The name carries the visible text so speech input can target what is on screen.
    b.setAttribute('aria-label',name+' step '+(i+1)+(v&&r?' '+text:'')+' velocity '+v);
    b.className=(v?'on':'')+(pos===i&&row===r?' selected':'');
    b.tabIndex=pos===i&&row===r?0:-1;// one Tab stop; arrows rove
    b.style.setProperty('--ink',inks[r]);b.style.setProperty('--vel',(44+.44*v)+'%')
   }
  })
 }
 function edit(){
  const box=q('Edit');box.replaceChildren();el(box,'b',ids[row]+' · '+(1+pos%16));
  const field=(name,a,min,max,step=1)=>number(box,name,a[pos],min,max,n=>{a[pos]=n;sync();grid();if(tab===2||tab===1)tools()},step);
  field('Vel',p.rows[row],0,127);field(row===2?'Kit':'MIDI',p.pitch[row],12,row<2?84:108);
  if([1,3,4,5].includes(row))field('Length × ¹⁄₁₆',p.length[row],.1,32,.1);
  if(row===6)choose(box,'Region',[[0,'Whole'],...Array.from({length:8},(_,i)=>[i+1,(i+1)+' / 8'])],p.region[pos],v=>{
   p.region[pos]=+v;sync();grid()
  });
  if(row===4)field('Top +',p.color,0,24);
  field('Step ms',p.timing,-60,60);
  field('Send',p.automation.send,0,1,.05);field('Throw',p.automation.throw,0,1,.05)
 }
 function copyBar(to){
  const lanes=[...p.rows,...p.pitch,...p.length,p.timing,p.color,p.region,p.automation.send,p.automation.throw];
  if(!to){clipboard=lanes.map(a=>a.slice(bar*16,bar*16+16));q('Paste').disabled=false;info('Bar copied. Select a destination and paste.')}
  else if(clipboard){lanes.forEach((a,i)=>a.splice(bar*16,16,...clipboard[i]));sync();refresh();info('Pasted to bar '+(bar+1)+'.')}
 }
 function refresh(){
  q('Bars').value=p.bars;q('Tempo').value=p.bpm;pages();grid();edit();tools()
 }
 function tools(){
  const b=q('Tools'),nav=q('Tabs');b.replaceChildren();nav.replaceChildren();
  tabs.forEach((s,i)=>btn(nav,s,()=>{tab=i;tools()},i===tab));
  const line=()=>el(b,'div','','pdbar');
  function sliders(obj,fields,after){
   const group=el(b,'div','','pdsliders');
   for(const field of fields){
    const [key,title,min=0,max=1,step=.01]=field;
    const label=el(group,'label',title),value=el(label,'output',obj[key]),input=el(label,'input');
    Object.assign(input,{type:'range',min,max,step,value:obj[key]});
    input.oninput=()=>{obj[key]=+input.value;value.textContent=input.value;after?.(key,input,value);soon()};
    input.onchange=flush
   }
  }
  const percent=(key,name)=>[key,name,0,100,1];
  const controls=line();
  if(tab===0){
   const patches=silkBank.map(v=>[v.id,v.name]);
   // A sampled instrument stays listed even where it is not installed.
   const sampledFor=k=>[...offers.filter(o=>o.ready&&(o.drums||k>0)&&!(o.drums&&k>0)),...p.samples?.[k]&&!offers.some(o=>o.id===p.samples[k].id)?[p.samples[k]]:[]].map(o=>['sample:'+o.id,o.name]);
   const renders=k=>(k?catalogList.instruments.filter(x=>catalogOf(x.id)):catalogList.kits).map(x=>['render:'+x.id,x.name+' · rendered']);
   const pick=(k,own,set)=>choose(controls,ids[2+k],[...own,...sampledFor(k),...renders(k)],hasRender(k)?'render:'+p.rendered[k]:p.samples?.[k]?'sample:'+p.samples[k].id:k?p.instruments[k-1]:'',id=>{
    if(id.startsWith('render:')){useRender(k,id.slice(7));return}
    if(hasRender(k))useRender(k,null);
    if(id.startsWith('sample:'))useSample(k,id.slice(7));else{set(id);if(p.samples?.[k])useSample(k,null);else sync()}
   });
   pick(0,[['','Synth kit']],()=>{});
   for(const i of [0,1])pick(1+i,patches,id=>{p.instruments[i]=id});
   btn(controls,'Use current Silk settings',()=>{const {settings,forms={}}=silkState();Object.assign(p,{settings,forms});sync();info('Copied current Silk patch settings.')});
   sliders(p,[['swing','Swing'],['human','Timing variation'],['transition','Final-bar push']]);
   el(b,'p','Timing variation leaves kick and bass locked. Step ms, Send and Throw affect the whole column. Harmony adds a fifth and the Top interval. Kit 38 snare · 42 hat · 46 open · 70 shaker · other notes play tuned drums. A rendered instrument is made ahead of time, without its room, and again after each edit. The synth plays until it is ready.')
  }else if(tab===1){
   btn(controls,'Fill bar · rolling bass',()=>{
    for(let i=bar*16;i<bar*16+16;i++){
     p.rows[0][i]=i%4?0:100;p.rows[1][i]=[0,76,95,83][i%4];p.length[1][i]=.88;
     p.pitch[1][i]=p.pitch[0][i-i%4]
    }
    sync();grid();edit();tools()
   });
   el(controls,'span','Phase 50 follows the kick tail. Orange kick · mint bass · one beat at the selected kick pitch.');
   const canvas=el(b,'canvas');canvas.width=960;canvas.height=100;
   const draw=()=>{
    const ctx=canvas.getContext('2d'),k=new (engine().Pocket)(p.bpm,p.low),n=Math.round(k.beat),pitch=p.pitch[0][pos-pos%4];
    const curves=[[],[]];k.kick(pitch);
    for(let i=0;i<n;i++){
     if(i===Math.round(n/4))k.bass(pitch,90,.75);
     k.next();curves[0].push(k.kickOut);curves[1].push(k.bassOut)
    }
    ctx.clearRect(0,0,960,100);
    curves.forEach((a,i)=>{ctx.beginPath();ctx.strokeStyle=i?'#83e5ca':'#ffbb85';ctx.lineWidth=1.6;
     for(let j=0;j<960;j++)ctx.lineTo(j,50-91*a[Math.floor(j*n/960)]);ctx.stroke()})
   };
   draw();sliders(p.low,[percent('punch','Pitch sweep'),percent('tail','Kick tail'),percent('phase','Phase'),percent('duck','Duck'),percent('bite','Bass bite')],draw)
  }else if(tab===2){
   const input=el(controls,'input');input.className='pdtext';input.maxLength=256;input.value=p.words;
   input.setAttribute('aria-label','Words or phonemes');
   btn(controls,'Fit notes',()=>{
    const count=engine().syllables(p.words).length;
    if(!count||count>16*p.bars){info('Use one to '+(16*p.bars)+' syllables for this loop.');return}
    if(p.rows[5].slice(0,p.bars*16).some(Boolean)&&!window.confirm('Replace Voice notes in the active bars?'))return;
    const width=Math.min(3,Math.floor(p.bars*16/count));
    p.rows[5].fill(0,0,p.bars*16);
    for(let i=0;i<count;i++){
     p.rows[5][i*width]=85;p.length[5][i*width]=width*.95
    }
    p.mute[5]=false;bar=pos=0;row=5;sync();refresh()
   });
   btn(controls,'Voice solo',()=>{if(solo)halt();else play(true)},solo).className='pdsolo';
   const parsed=el(b,'p');
   const parse=()=>{
    const list=engine().syllables(p.words),hits=p.rows[5].slice(0,p.bars*16).filter(Boolean).length;
    parsed.textContent=(list.map(s=>s.join(' ')).join(' / ')||'No recognized phonemes')+'  ·  '+list.length+' syllables / '+hits+' notes. One syllable per Voice hit, repeating from the first.'
   };
   input.oninput=()=>{p.words=input.value;parse();sync()};parse();
   sliders(p.voice,[percent('air','Breath'),percent('formant','Vocal tract'),percent('vibrato','Vibrato')]);
   el(b,'p','Type simple English or enter phones directly, e.g. /m oo n / r aa iy z. Use the Voice row to set pitch and length. Select WAV to export the unmuted lanes.')
  }else if(tab===3){
   sampleTools(b,controls,line,sliders)
  }else if(tab===4){
   el(controls,'b','Signal order');
   p.fx.order.forEach((name,i)=>btn(controls,(i?'← ':'↻ ')+name,()=>{
    const order=p.fx.order;order.splice(i,1);order.splice(i?i-1:3,0,name);sync();tools()
   }));
   sliders(p.fx,[['crunch','Multiband drive'],['phaser','Stereo phaser'],['comb','Comb'],['shift','Shift · Hz',-400,400,1]]);
   el(b,'p','Click a module to move it left. The first wraps to the end. The kick and bass bypass all inserts.')
  }else{
   choose(controls,'Echo time',[[.25,'1/16'],[.5,'1/8'],[.75,'Dotted 1/8'],[1,'1/4'],[1.5,'Dotted 1/4'],[2,'1/2']],p.space.beats,n=>{p.space.beats=+n;sync()});
   el(controls,'span','Use Throw above to feed a single beat into the delay. Tails carry across loop boundaries.');
   sliders(p.space,[['room','Short room'],['hall','Long hall'],['delay','Echo'],['feedback','Feedback'],['motion','Stereo motion'],['tone','Tone']])
  }
 }
 function sampleTools(box,controls,line,sliders){
  btn(controls,'Load local audio',()=>q('Audio').click());
  if(ref){
   const maxAt=Math.max(0,ref.duration-.01);at=Math.min(at,maxAt);
   number(controls,'From · s',at,0,maxAt,n=>{at=n;draw()},.001);
   const end=()=>Math.min(ref.duration,at+p.bars*240/p.bpm);
   btn(controls,'Loop reference',()=>audition(ref,at,end()));
   btn(controls,'Take slice',()=>{
    const i=Math.floor(at*ref.sampleRate),j=Math.min(i+30*ref.sampleRate,Math.round(end()*ref.sampleRate));
    if(j-i<2)return;
    const channel=k=>ref.getChannelData(Math.min(k,ref.numberOfChannels-1)).slice(i,j);
    installSample({rate:ref.sampleRate,left:channel(0),right:channel(1)});
   });
   el(controls,'span',ref.duration.toFixed(2)+' s · loop follows bars and BPM');
   const graph=el(box,'canvas');graph.width=1024;graph.height=88;
   function draw(){
    const ctx=graph.getContext('2d'),wave=ref.getChannelData(0);
    const a=Math.round(at*ref.sampleRate),span=end()-at;
    ctx.clearRect(0,0,1024,88);
    if(span<=0)return;
    const w=span*ref.sampleRate/1024;
    for(let i=0;i<1024;i++){
     let peak=0;
     for(let j=a+Math.floor(i*w);j<Math.min(wave.length,a+(i+1)*w);j++)peak=Math.max(peak,Math.abs(wave[j]));
     ctx.fillStyle='#78c7be';ctx.fillRect(i,44-42*peak,1,1+84*peak)
    }
    for(let i=0;i<p.bars*16;i++){
     ctx.fillStyle=i%16===0?'#ffc08f':i%4===0?'#ffdbbb9c':'#bbdbfb38';
     ctx.fillRect(Math.round(i*1024*15/p.bpm/span),0,1,88)
    }
   }
   draw()
  }
  if(!sample){
   el(box,'p','Load a local recording, choose a start time and take up to 30 seconds. Activate a Slice step to play it. The full reference stays outside the saved project.');
   if(prior)btn(box,'Undo sample removal',undoSample);
   return
  }
  const row=line();
  btn(row,p.slice.reverse?'Reverse':'Forward',()=>{p.slice.reverse=!p.slice.reverse;sync();tools()},p.slice.reverse);
  const print=()=>{const deck=new (engine().Rework)(p.fx,48000);deck.load(sample);return deck.print(p.slice)};
  btn(row,'Hear slice',()=>{
   const clip=print();if(!clip.left.length){info('Choose a longer slice.');return}
   audition(clip,0,clip.left.length/clip.rate)
  });
  btn(row,'Print with inserts',()=>{
   const clip=print();if(clip.left.length<2){info('Choose a longer slice.');return}
   installSample(clip)
  });
  if(prior)btn(row,'Undo sample edit',undoSample);
  btn(row,'Remove',()=>installSample(null));
  el(row,'span',(sample.left.length/sample.rate).toFixed(2)+' s · prints up to 30 s · C4 plays at original pitch · choose a region on each Slice step');
  sliders(p.slice,[['start','In',0,.999,.001],['end','Out',.001,1,.001],['pitch','Pitch · st',-24,24,1],['stretch','Stretch ×',.25,4,.01],['grain','Grain · ms',10,200,1]],(key,input,v)=>{
   const s=p.slice;
   if(s.start>=s.end){s[key]=+(key==='start'?s.end-.001:s.start+.001).toFixed(3);input.value=v.textContent=s[key]}
  })
 }
 function installSample(next){
  halt();prior={sample,slice:p.slice};sample=next;p.slice=productionScore({},true).slice;
  tools();info(next?'Sample loaded. Turn on a Slice step. Inserts remain active for further processing.':'Sample removed.')
 }
 function undoSample(){
  halt();sample=prior.sample;p.slice=prior.slice;prior=null;tools();info('Restored previous slice.')
 }
 async function audition(buffer,start,end){
  if(!(end>start))return;
  halt();const token=serial;
  try{
   await prepare();if(token!==serial)return;
   let audio=buffer;
   if(buffer.left){
    audio=context.createBuffer(2,buffer.left.length,buffer.rate);
    audio.copyToChannel(buffer.left,0);audio.copyToChannel(buffer.right,1)
   }
   const s=context.createBufferSource();source=s;
   s.buffer=audio;s.loop=true;s.loopStart=start;s.loopEnd=end;
   const gain=context.createGain();gain.gain.value=.48;
   s.connect(gain);gain.connect(scope);s.start(0,start);q('Play').textContent='■ Stop'
  }catch(e){halt();info(e.message)}
 }
 function keep(){kept=[JSON.stringify(p),sample]}
 produceChanged=()=>!!p&&(JSON.stringify(p)!==kept[0]||sample!==kept[1]);
 function load(project,clip){
  halt();p=project;sample=clip;keep();prior=clipboard=null;bar=pos=0;row=5;
  q('Paste').disabled=true;refresh()
 }
 const currentScore=blank=>{const {settings,forms}=silkState();return productionScore(settings,blank,forms)};
 q('Open').onclick=async()=>{
  stopPreview();if(trial!==null)seat(false,false);if(playing)await toggle();
  if(!p){
   p=currentScore();keep();
   for(let i=1;i<=8;i++)el(q('Bars'),'option',i).value=i
  }
  refresh();desk.showModal();
  // The library is declared further down, so a #produce link waits for the script to finish.
  Promise.resolve().then(()=>sampleLibrary.installed()).then(list=>{const none=!list.length&&!offers.length;offers=list;if(!none&&tab===0&&desk.open)tools()},()=>{})
 };
 // Roving focus over the step grid: arrows move, Enter/Space toggle natively, Shift+Enter inspects.
 q('Grid').onkeydown=e=>{
  const g=q('Grid'),k=[...g.children].indexOf(e.target),r=Math.floor(k/17)-1,c=k%17-1;
  if(r<0||c<0)return;
  let y=r,x=c;
  if(e.key==='ArrowLeft')x--;else if(e.key==='ArrowRight')x++;
  else if(e.key==='ArrowUp')y--;else if(e.key==='ArrowDown')y++;
  else if(e.key==='Home')x=0;else if(e.key==='End')x=15;
  else if(e.key==='Enter'&&e.shiftKey){e.preventDefault();e.target.dispatchEvent(new MouseEvent('click',{shiftKey:true}));return}
  else return;
  e.preventDefault();
  const next=g.children[17*(Math.max(0,Math.min(ids.length-1,y))+1)+1+Math.max(0,Math.min(15,x))];
  if(next===e.target)return;
  e.target.tabIndex=-1;next.tabIndex=0;next.focus()
 };
 q('Done').onclick=()=>desk.close();
 desk.onclose=()=>{
  halt();rendering++;q('Wave').disabled=false;
  clearTimeout(laneTimer);laneWork?.cancel.abort(Error('Stopped.'));
  const c=context;context=ready=scope=null;
  if(c)setTimeout(()=>c.close().catch(()=>{}),100)
 };
 q('Play').onclick=()=>handle||source?halt():play();
 q('Bars').onchange=q('Tempo').onchange=changeClock;
 q('Copy').onclick=()=>copyBar(false);q('Paste').onclick=()=>copyBar(true);
 q('New').onclick=()=>{
  if(!window.confirm('Clear the Produce sequence and slice? Save first if you want to keep them.'))return;
  load(currentScore(true),null);info('Blank sequence. Click a step to add a note.')
 };
 q('Save').onclick=()=>{
  download(JSON.stringify({...p,sample:packSlice(sample)}),'application/json','Produce.json');keep();
  info('Saved the sequence, sound settings and current slice. The full reference is excluded.')
 };
 q('Load').onclick=()=>q('File').click();
 q('File').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  try{
   if(file.size>32000000)throw Error('Project exceeds 32 MB.');
   const raw=JSON.parse(await file.text()),project=readProduction(raw,silkBank);
   const clip=unpackSlice(raw.sample);
   if(project.rendered?.some((id,k)=>id&&(!catalogOf(id)||!kitOf(id)===!k)))throw Error('It names an instrument this version does not have.');
   if(!desk.open||produceChanged()&&!window.confirm('Replace the Produce project? Its unsaved changes will be lost.'))return;
   load(project,clip);info('Produce project loaded.');if(p.rendered)lanesMoved(0)
  }catch(e){info('Cannot open project. '+e.message)}
 };
 q('Audio').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  halt();const token=serial;info('Decoding local audio…');
  try{
   if(file.size>250000000)throw Error('Choose a file under 250 MB.');
   await prepare();if(token!==serial)return;
   const audio=await context.decodeAudioData(await file.arrayBuffer());
   if(token!==serial)return;
   ref=audio;at=0;tools();info(file.name+' · Choose a start time to compare or take a slice.')
  }catch(e){info('Cannot decode audio. '+e.message)}
 };
 q('Wave').onclick=async()=>{
  halt();const id=++rendering;q('Wave').disabled=true;
  try{
   const missing=await fetchSamples(),have=wanted().filter(i=>stock.has(i));if(id!==rendering)return;
   // An export never swaps a rendered instrument for the synth in silence. An edit while one
   // lane renders can undo another, so this goes on until every lane is there.
   const due=()=>[0,1,2].find(k=>hasRender(k)&&!p.mute[k+2]&&!laneStem(k,48000));
   for(let k=due();k!==undefined;k=due()){
    const name=laneName(k);
    if(laneWork){laneWork.cancel.abort(Error('Stopped.'));await new Promise(r=>setTimeout(r,20))}
    else try{await renderLane(k,48000)}catch(e){if(id!==rendering)return;if(e.message!=='Stopped.')throw Error(name+' could not be rendered. '+e.message+' Nothing was exported.')}
    if(id!==rendering)return
   }
   const duration=p.bars*4+p.bpm*3/60;
   const buffer=await silkWave({production:structuredClone(p),sample,...p.rendered&&{stems:laneStems(48000)},...have.length&&{samples:supply(have)},once:true,bpm:p.bpm,duration},x=>{
    if(id!==rendering)return false;
    info('Rendering '+Math.round(x*100)+'%')
   });
   if(buffer&&id===rendering){download(buffer,'audio/wav','Produce.wav');info('48 kHz stereo · one pass with a three-second tail.'+(missing.length?' The synth plays for '+missing.join(', ')+', not installed here.':''))}
  }catch(e){info(e.message)}
  finally{q('Wave').disabled=false}
 };
 if(window.location?.hash==='#produce')q('Open').onclick()
 })();
