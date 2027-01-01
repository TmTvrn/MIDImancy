// Sets two or more note lists side by side: different listeners' proposals, and the part already
// in the song. Each list is {name, notes:[{start, end, pitch, doubt?}]} with times in seconds of the
// same recording. Nothing is changed or merged. Every item points back to its notes by list and index,
// so an editor can show, solo, accept or reject them:
//  agreements     every list starts this key at this time. Ends are not compared
//  disagreements  the lists answer differently: 'octave', 'pitch', 'timing' (the same key, started
//                 apart) or 'repeat' (one holds a note that another strikes again)
//  gaps           some lists start a note here and the others start none, though they may hold another key
function compareNotes(lists,{onset=.08}={}){
 if(lists.length<2)throw Error('Compare at least two note lists.');
 if(new Set(lists.map(l=>l.name)).size<lists.length)throw Error('Give each note list its own name.');
 const all=lists.flatMap(({name,notes},list)=>notes.map((n,index)=>({list,from:name,index,start:n.start,end:n.end,pitch:n.pitch,doubt:n.doubt||null}))).filter(n=>n.end>n.start).sort((a,b)=>a.start-b.start||a.pitch-b.pitch||a.list-b.list),group=new Map(all.map(n=>[n,[n]]));
 // Joins the closest pairs first. A group holds one note of a list at most.
 const join=(test,cost,far)=>{
  const pairs=[];
  for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length&&all[j].start<=far(all[i]);j++)if(all[i].list!==all[j].list&&test(all[i],all[j]))pairs.push([cost(all[i],all[j]),all[i],all[j]]);
  for(const [,a,b] of pairs.sort((x,y)=>x[0]-y[0])){
   const g=group.get(a),h=group.get(b);if(g===h||g.some(x=>h.some(y=>x.list===y.list)))continue;
   g.push(...h);for(const n of h)group.set(n,g)
  }
 },near=a=>a.start+onset+1e-9,apart=(a,b)=>Math.abs(a.start-b.start);
 join((a,b)=>a.pitch===b.pitch,apart,near);
 const settled=new Set(all.filter(n=>group.get(n).length===lists.length));
 // An octave is the commonest slip, so it pairs before other keys.
 join((a,b)=>!settled.has(a)&&!settled.has(b),(a,b)=>apart(a,b)+((a.pitch-b.pitch)%12?1+Math.abs(a.pitch-b.pitch)/100:0),near);
 // The same key started further apart, while the earlier one still sounds.
 join((a,b)=>!settled.has(a)&&!settled.has(b)&&a.pitch===b.pitch,apart,a=>a.end-1e-9);
 const agreements=[],disagreements=[],gaps=[],names=lists.map(l=>l.name);
 for(const g of new Set(group.values())){
  const notes=g.map(({list,doubt,...n})=>doubt?{...n,doubt}:n).sort((a,b)=>names.indexOf(a.from)-names.indexOf(b.from)),item={start:Math.min(...g.map(n=>n.start)),end:Math.max(...g.map(n=>n.end)),notes},keys=[...new Set(g.map(n=>n.pitch))],late=Math.max(...g.map(n=>n.start))-item.start,missing=names.filter(n=>!g.some(x=>x.from===n));
  if(keys.length>1)disagreements.push({kind:keys.every(k=>(k-keys[0])%12===0)?'octave':'pitch',...item,keys,missing});
  else if(late>onset+1e-9)disagreements.push({kind:'timing',...item,keys,late,missing});
  else if(!missing.length)agreements.push({...item,pitch:keys[0],late});
  else{
   const holds=missing.filter(m=>all.some(n=>n.from===m&&n.pitch===keys[0]&&n.start<item.start&&n.end>item.start+.02));
   if(holds.length)disagreements.push({kind:'repeat',...item,keys,held:holds,missing});else gaps.push({...item,pitch:keys[0],missing})
  }
 }
 for(const l of [agreements,disagreements,gaps])l.sort((a,b)=>a.start-b.start||a.end-b.end);
 return {agreements,disagreements,gaps}
}
