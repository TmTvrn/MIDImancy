// Gallery player. Own context so an audition never overwrites the V4 draft.
;(()=>{
 const song=museumScore(),panel=$('gallery'),button=$('songPlay'),slider=$('songSeek');
 let ac,voice,position=0,dragging=false;
 const tabs=song.scenes.map(([b,title])=>{
  const tab=document.createElement('button');
  tab.innerHTML='<span>'+clock(b*2.5)+'</span>'+title;
  tab.onclick=()=>seek(b*4);
  $('chapters').append(tab);return tab
 });
 function display(t){
  position=t;slider.value=t;
  const bar=Math.min(47,Math.floor(t/4)),chords=song.labels[bar];
  $('songPosition').textContent=clock(t*.625)+' / 2:00 · BAR '+(bar+1);
  $('songChord').textContent=chords[t%4>=2&&chords.length>1?1:0];
  tabs.forEach((tab,i)=>tab.classList.toggle('active',bar>=song.scenes[i][0]&&bar<(song.scenes[i+1]?.[0]??48)))
 }
 function seek(t){
  display(t);
  voice?.port.postMessage({seek:t})
 }
 function mix(){
  voice?.port.postMessage({mix:[1,1,1,1,1,1,1,+$('wildlife').checked,1]})
 }
 function stop(){
  if(voice){voice.port.onmessage=null;voice.port.postMessage({dispose:true});voice.disconnect();voice=null}
  if(ac){ac.close();ac=null}
  button.textContent='▶ Play'
 }
 $('museum').onclick=async()=>{
  stopPreview();if(playing)await toggle();
  panel.showModal()
 };
 panel.onclose=stop;
 slider.oninput=()=>{dragging=true;display(+slider.value)};
 slider.onchange=()=>{dragging=false;seek(+slider.value)};
 $('songReset').onclick=()=>seek(0);
 $('wildlife').onchange=mix;
 $('silkFlight').onchange=()=>voice?.port.postMessage({silk:{enabled:$('silkFlight').checked}});
 button.onclick=async()=>{
  button.disabled=true;
  try{
   if(ac&&ac.state==='running'){await ac.suspend();button.textContent='▶ Play';return}
   if(!ac){
    if(position>=192)display(0);
    const context=ac=new AudioContext();
    context.onstatechange=()=>{if(ac===context&&!button.disabled)button.textContent=context.state==='running'?'Ⅱ Pause':'▶ Play'};
    await loadEngine(context);
    if(context!==ac)return;
    voice=engineNode(ac,museumOptions(song,!!$("silkFlight").checked));
    voice.port.onmessage=({data:[t]})=>{
     if(!dragging)display(t);
     if(t>=192)stop()
    };
    mix();seek(position);voice.connect(ac.destination)
   }
   await ac.resume();if(ac)button.textContent='Ⅱ Pause'
  }catch(e){stop();$('songInfo').textContent='Audio unavailable. Try localhost. '+e.message}
  finally{button.disabled=false}
 };
 $('songExport').onclick=()=>download(midiBytes(song),'audio/midi','Flight.mid');
 display(0);
 if(window.location?.hash==='#theme')panel.showModal()
})();
