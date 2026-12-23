 // A sound bank contains performance settings only. Loading it is transactional:
 // validate every lane first, then keep the entire previous bank as one undo.
 function capture(){
  return {format:'MIDImancy Silk',version:2,selected:active.id,lead:library[installed].id,...silkState()}
 }
 // Resolve retired patches before validation, without editing the caller's file.
 // If both IDs are present, an assigned voice takes priority over a selection.
 const retired=new Map([['brook','cedar'],['kinetik','caldera'],['aether','nacre'],['zephyr','mistral']]);
 const resolve=id=>retired.get(id)??id;
 function migrate(raw){
  if(!Array.isArray(raw?.routes)||!raw.settings||!raw.layers)return raw;
  const settings={...raw.settings},layers={...raw.layers};
  const assigned=[raw.lead,...raw.routes];
  for(const [old,id] of retired){
   if(assigned.includes(old)||(!assigned.includes(id)&&raw.selected===old)||settings[id]===undefined){
    if(settings[old]!==undefined||layers[old]!==undefined){
     settings[id]=settings[old];layers[id]=layers[old]
    }
   }
  }
  return {...raw,selected:resolve(raw.selected),lead:resolve(raw.lead),routes:raw.routes.map(resolve),settings,layers}
 }
 function checkBank(raw){
  raw=migrate(raw);
  if(!raw||raw.format!=='MIDImancy Silk'||![1,2].includes(raw.version)||!byId(raw.selected)||
    !library.some(p=>p.id===raw.lead)||typeof raw.effect!=='boolean'||
    !Array.isArray(raw.routes)||raw.routes.length!==6||raw.routes[0]!==null)
   throw Error('Choose a Silk sound bank.');
  for(let k=1;k<6;k++){
   const id=raw.routes[k];
   if(id!==null&&(!byId(id)||byId(id).home!==k&&!(k===3&&id==='copper')))throw Error('Unrecognized instrument assignment.')
  }
  if(raw.forms!==undefined&&(!raw.forms||typeof raw.forms!=='object'||Array.isArray(raw.forms)||!Object.entries(raw.forms).every(([id,n])=>byId(id)?.forms&&Number.isInteger(n)&&n>=0&&n<4)))throw Error('Invalid instrument versions.');
  for(const id of order){
   if(raw.version===1&&byId(id).phrase&&id!=='cedar')continue;
   if((byId(id).astral||byId(id).acoustic||byId(id).foundry)&&raw.settings?.[id]===undefined&&raw.layers?.[id]===undefined)continue;
   const row=raw.settings?.[id];
   if(!Array.isArray(row)||row.length!==(raw.version===1?4:8)||!Array.from(row).every(n=>Number.isFinite(n)&&n>=0&&n<=100)||
     typeof raw.layers?.[id]!=='boolean')throw Error('Invalid '+byId(id).name+' settings.')
  }
  return raw
 }
 function recall(raw,record=true){
  raw=checkBank(raw);
  if(record){
   previous.push({bank:capture(),original:initial&&structuredClone(initial)});
   if(previous.length>64)previous.shift();
   if(!initial)initial={lead:library[installed].id,routes:silkRoutes.slice()}
  }
  stop();allOff();
  restoreSounds(raw);
  applyRoutes(raw.routes.slice(),raw.lead);status(record?'Bank loaded. Notes unchanged.':'Bank restored.')
 }
 function restoreSounds(raw){
  for(const id of order){
   const legacy=(raw.version===1&&byId(id).phrase&&id!=='cedar')||((byId(id).astral||byId(id).acoustic||byId(id).foundry)&&raw.settings?.[id]===undefined);
   silkControls[id]=byId(id).settings.slice();
   if(!legacy)silkControls[id].splice(0,raw.settings[id].length,...raw.settings[id]);
   silkLayers[id]=legacy?false:raw.layers[id]
  }
  for(const id of order)if(byId(id).forms)silkForms[id]=raw.forms?.[id]??0;
  silkWet=raw.effect;active=byId(raw.selected);octave(active.oct);
 }
 const factory=capture();
 silkSession={capture,resolve,validate:checkBank,restore(raw=factory){
  raw=migrate(raw);
  // A file predating Silk or a fresh MIDI excerpt starts on stock backing.
  // A previous document's undo entries must not leak into this one.
  previous.length=0;initial=null;generation++;
  if(panel.open){stop();allOff()}
  restoreSounds(raw);
  raw.routes.forEach((id,k)=>{
   silkRoutes[k]=id;
   if(k>0)silkTitles[k].textContent=byId(id)?.name??parts[k]
  });
  if(panel.open){broadcast();refresh()}
 }};
 $('silkStore').onclick=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(capture(),null,2)],{type:'application/json'}));
  a.download='Silk-bank.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 };
 $('silkRead').onclick=()=>$('silkFile').click();
 $('silkFile').onchange=async e=>{
  const input=e.currentTarget,file=input.files[0],token=generation;
  input.value='';if(!file)return;
  try{
   if(file.size>65536)throw Error('Bank exceeds 64 KB.');
   const raw=JSON.parse(await file.text());
   if(token===generation)recall(raw)
  }catch(error){status(error instanceof SyntaxError?'Choose a valid Silk JSON file.':error.message)}
 };
