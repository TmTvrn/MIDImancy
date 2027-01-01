// The Render panel: the room and its sends, which files to make, and what each one measures.
(()=>{
 const panel=$('render'),words=['Lead','Keys','Bass','Reply','Pad','Pluck','Drums'],wants={mix:true,stems:false,room:false},sends=[];
 let job=null,made=null,shown=0,sheets=[],wishes=Array(7).fill(0);
 const pressed=(box,name,is)=>{for(const b of box.children)b.setAttribute('aria-pressed',String(is(b.dataset[name])))};
 const place=()=>catalogList.rooms.find(r=>r.id===roomSend.id);
 function build(){
  if(sends.length)return;
  $('rnRoom').append(new Option('No room',''),...catalogList.rooms.map(r=>new Option(r.name,r.id)));
  words.forEach((word,k)=>{
   const label=document.createElement('label'),input=document.createElement('input'),out=document.createElement('output');label.append(word,input,out);
   Object.assign(input,{type:'range',min:0,max:100,step:1});input.oninput=()=>{const now=roomSend.sends.slice();now[k]=input.value/100;setRoom({id:roomSend.id,sends:now})};$('rnSends').append(label);sends.push([input,out])
  })
 }
 function draw(){
  if(!panel.open)return;
  const room=place(),heard=roomSend.sends.some(x=>x>0);
  $('rnRoom').value=roomSend.id??'';$('rnCredit').textContent=room?room.credit?'Measured in the real room. '+room.credit:'A modeled room.':'';
  sends.forEach(([input,out],k)=>{input.value=Math.round(100*roomSend.sends[k]);input.disabled=!room||!!job;out.value=room?input.value+'%':'—'});$('rnRoom').disabled=!!job;
  pressed($('rnHear'),'hear',x=>x===roomHear);for(const b of $('rnHear').children)b.disabled=!roomUsed();
  $('rnRoomNote').textContent=!room?'Choose a room, then send parts to it.':!heard?'Raise a part to send it to the room.':roomTrouble?'The song plays dry. '+roomTrouble:roomJob?'Rendering the room · '+words[roomJob.part]+' · '+Math.round(100*roomJob.share)+'%':'Ready. The room is made again after each edit. Renders always have the dry parts and the room, whatever you listen to here.';
  if(!roomUsed())wants.room=false;
  pressed($('rnWants'),'want',x=>wants[x]);for(const b of $('rnWants').children)b.disabled=!!job||b.dataset.want==='room'&&!roomUsed();
  const loop=$('rnForm').value==='loop';for(const id of ['rnRate','rnForm','rnLead','rnTail'])$(id).disabled=!!job||loop&&(id==='rnLead'||id==='rnTail');
  $('rnMake').textContent=job?'Cancel':'Render';$('rnMake').classList.toggle('busy',!!job);$('rnMake').disabled=!job&&!Object.values(wants).some(Boolean)
 }
 const level=(x,unit)=>x===null?'Silent':x.toFixed(1).replace('-','−')+' '+unit;
 function show(i){
  shown=i;const file=made.files[i],m=made.measured[i],notes=renderNotes(m,file,made.frame),stats=$('rnStats');
  [...$('rnFiles').children].forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));$('rnName').textContent=file.name;
  $('rnSheet').src=sheets[i];$('rnSheet').alt='Waveform and loudness of '+file.name;stats.replaceChildren();
  for(const [name,value] of [['Loudness',level(m.lufs,'LUFS')],['Range',m.range.toFixed(1)+' LU'],['True peak',level(m.truePeak,'dBTP')],['Over full scale',m.clipped?m.clipped+' sample'+(m.clipped>1?'s':''):'None'],['Loop seam',made.frame.form!=='loop'?'Not a loop':!m.seam?'Not measured':m.seam.ok?'Smooth':'Clicks'],['Clicks',m.clicks.length?m.clicks.length+' possible':'None']]){
   const box=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=name;dd.textContent=value;box.append(dt,dd);stats.append(box)
  }
  $('rnNotes').className=notes.length?'':'good';$('rnNotes').replaceChildren(...(notes.length?notes:['Nothing to fix in this file.']).map(t=>{const li=document.createElement('li');li.textContent=t;return li}))
 }
 function clear(){for(const s of sheets)URL.revokeObjectURL(s);sheets=[];made=null;$('rnMade').hidden=true}
 // Renders and measures. The panel and scripts share it.
 async function run(o,{progress=()=>{},signal}={}){
  const r=await renderArrangement(o,{signal,progress}),measured=[];
  for(const [i,f] of r.files.entries())measured.push(await measureFile(f,r.frame,r.title,{signal,progress:x=>progress(.85+.15*(i+x)/r.files.length,'Measuring '+f.name)}));
  return {...r,measured,report:renderReport(r,measured)}
 }
 async function make(){
  if(job){job.abort();return}
  const stop=job=new AbortController(),started=performance.now();$('rnTrouble').hidden=true;clear();draw();
  try{
   made=await run({...wants,rate:+$('rnRate').value,form:$('rnForm').value,lead:+$('rnLead').value,tail:+$('rnTail').value},{signal:stop.signal,progress:(x,text)=>{$('rnStatus').textContent=text+' · '+Math.round(100*x)+'%'}});
   if(stop.signal.aborted)throw Error('Stopped.');
   sheets=made.measured.map(m=>URL.createObjectURL(new Blob([m.sheet],{type:'image/png'})));
   $('rnFiles').replaceChildren(...made.files.map((f,i)=>{
    const b=document.createElement('button'),name=document.createElement('b'),info=document.createElement('span'),bad=renderNotes(made.measured[i],f,made.frame).length;
    name.textContent=f.name;info.textContent=(f.kind==='mix'?'24-bit':(f.kind==='room'?'Return':'Stem')+' · 32-bit')+(bad?' · Look at this':'');b.classList.toggle('warn',!!bad);b.append(name,info);b.onclick=()=>show(i);return b
   }));
   $('rnMade').hidden=!made.files.length;if(made.files.length)show(0);$('rnZip').hidden=made.files.length<2;
   const muted=wants.stems?made.skipped.filter(s=>s.why==='muted').map(s=>words[mixLanes.indexOf(s.part)]):[],{frames,rate}=made.frame;
   $('rnStatus').textContent=made.files.length?'Done in '+((performance.now()-started)/1000).toFixed(0)+' s. Each file is '+(frames/rate).toFixed(2)+' s at '+rate/1000+' kHz.'+(muted.length?' Muted, so left out: '+muted.join(', ')+'.':''):made.missing.length?'No files were made.':wants.room&&!wants.mix&&!wants.stems?'There is nothing to render. No part you hear goes to the room.':'There is nothing to render. Every part is silent.';
   if(made.missing.length){const out=made.missing.filter(m=>m.kind==='room'),synth=made.missing.filter(m=>m.kind!=='room').map(m=>m.name);$('rnTrouble').hidden=false;
    $('rnTrouble').textContent=[...out.map(m=>m.name+' is not in these files. '+m.why),...synth.length?[synth.join(', ')+(synth.length>1?' are':' is')+' not available here, so the synth plays instead.']:[]].join(' ')}
  }catch(e){if(stop.signal.aborted)$('rnStatus').textContent='Cancelled.';else{$('rnStatus').textContent='';$('rnTrouble').hidden=false;$('rnTrouble').textContent='The render failed. '+e.message}}
  finally{job=null;draw()}
 }
 const name=f=>fileStem()+'-'+f.id+'.wav';
 $('renderOpen').onclick=()=>{stopPreview();if(trial!==null)seat(false,false);build();panel.showModal();draw()};
 $('rnClose').onclick=()=>panel.close();panel.onclose=()=>{job?.abort();clear();$('rnStatus').textContent='';$('rnTrouble').hidden=true;if(roomHear!=='both')hearRoom('both')};
 // The sends of a room stay while another is tried.
 $('rnRoom').onchange=e=>{if(roomSend.sends.some(x=>x>0))wishes=roomSend.sends.slice();setRoom(e.target.value?{id:e.target.value,sends:wishes}:null)};
 $('rnHear').onclick=e=>{const how=e.target.dataset?.hear;if(how)hearRoom(how)};
 $('rnWants').onclick=e=>{const w=e.target.dataset?.want;if(w&&!job){wants[w]=!wants[w];draw()}};
 $('rnForm').onchange=draw;$('rnMake').onclick=make;
 $('rnSave').onclick=()=>{const f=made.files[shown];download(waveFile(f,made.frame.rate),'audio/wav',name(f))};
 $('rnZip').onclick=()=>{
  const files=made.files.flatMap((f,i)=>[{name:renderPath(f),bytes:waveFile(f,made.frame.rate)},{name:renderPath(f).replace('.wav','.png'),bytes:made.measured[i].sheet}]);
  download(zipFiles([...files,{name:'report.json',bytes:new TextEncoder().encode(JSON.stringify(made.report,null,1)+'\n')}]),'application/zip',fileStem()+'-render.zip')
 };
 roomWatch.push(draw);
 window.midimancy.render={open:()=>$('renderOpen').click(),run,room:{read:()=>roomSaved(),set:setRoom,hear:hearRoom,ready:roomSettled}}
})();
