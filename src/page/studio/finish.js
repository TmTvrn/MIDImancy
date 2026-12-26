// A texture as a short link in a custom property. The picture itself in the property would be
// copied and parsed again for each element that uses it, at every change of style.
const textures={};
function texture(name,data,type){
 if(textures[name])URL.revokeObjectURL(textures[name]);
 textures[name]=URL.createObjectURL(new Blob([data],{type}));document.documentElement.style.setProperty(name,'url("'+textures[name]+'")')
}
// Decorative vector board. Rebuild only on a seed change, never on the audio clock.
function circuit(seed){
 let state=seed,rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
 let svg='<svg xmlns="http://www.w3.org/2000/svg" width="760" height="130"><defs><linearGradient id="metal" x2="0" y2="1"><stop stop-color="#e8dbb5"/><stop offset=".5" stop-color="#746b5d"/><stop offset="1" stop-color="#d1dbe1"/></linearGradient></defs><rect width="760" height="130" fill="#102f30"/>';
 const rect=(x,y,w,h,c,r=0)=>svg+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'" rx="'+r+'"/>';
 for(let j=0;j<18;j++){
  let x=Math.floor(rand()*750)-50,y=Math.floor(rand()*116),len=20+Math.floor(rand()*82);
  for(let i=0;i<6;i++){
   let a=x+i*3,b=y+i*3;
   svg+='<path d="M'+a+' '+b+'h'+len+'l22 -22h44" fill="none" stroke="#528378" stroke-width=".9"/><circle cx="'+a+'" cy="'+b+'" r="1.3" fill="#ac955c"/>';
  }
 }
 for(let i=0;i<14;i++){
  let x=i*55+Math.floor(rand()*9),y=Math.floor(rand()*88);
  if(i%3===1){
   for(let j=0;j<9;j++){rect(x+j*4,y,2,40,'url(#metal)')}
   rect(x-3,y+5,41,30,'#050a10',2);rect(x-2,y+6,38,26,'#172023',1);
   rect(x+2,y+9,3,3,'#646b67',1.5);rect(x+9,y+15,17,2,'#4a5655');rect(x+9,y+20,12,1,'#4a5655')
  }else{
   for(let j=0;j<4;j++){
    rect(x+j*10,y,6,13,'url(#metal)',1);rect(x+j*10,y+3,6,7,j===1?'#b58c56':'#19222c');
    rect(x+j*10,y+23,6,15,'#0c1318',1);rect(x+j*10,y+25,6,3,'#828e91')
   }
  }
  let c=Math.floor(rand()*125);
  if(i%4===0)svg+='<circle cx="'+(x+16)+'" cy="'+c+'" r="9" fill="#080d10"/><circle cx="'+(x+16)+'" cy="'+c+'" r="7" fill="url(#metal)"/>';
  for(let j=0;j<6;j++)rect(x+j*6,108,3,20,'#c79c5d',1);
 }
 texture('--board',svg+'</svg>','image/svg+xml');
 $('boardId').textContent='PCB '+seed
}
function finishes(){
 const presets=[[25,42,56,'#171e27'],[78,9,82,'#31445a'],[46,57,48,'#263442'],[62,17,98,'#42285a']];
 const controls=['opacity','frost','shine'].map($),style=document.documentElement.style;
 let seed=17;
 function refresh(){
  let [a,b,c]=controls.map(x=>+x.value);
  style.setProperty('--board-alpha',a/100);style.setProperty('--frost',b/25+'px');style.setProperty('--shine',c/100);
  style.setProperty('--smoke',presets[$('material').selectedIndex][3])
 }
 function preset(){controls.forEach((x,i)=>x.value=presets[$('material').selectedIndex][i]);refresh()}
 controls.forEach(x=>x.oninput=refresh);$('material').onchange=preset;
 $('newBoard').onclick=()=>circuit(++seed);
 $('factory').onclick=()=>{$('material').selectedIndex=0;preset();circuit(seed=17)};
 const brand=$('brand'),panel=$('finish');
 brand.onclick=()=>{if(panel.open)return panel.close();panel.showModal();brand.setAttribute('aria-expanded','true')};
 panel.addEventListener('close',()=>brand.setAttribute('aria-expanded','false'));
 brand.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();brand.click()}};
 panel.onkeydown=e=>{if(e.key==='Escape')panel.close()};
 circuit(seed);
 const bytes=()=>Uint8Array.from(atob(tile.toDataURL().split(',')[1]),c=>c.charCodeAt(0));
 const tile=document.createElement('canvas');tile.width=tile.height=128;
 const g=tile.getContext('2d'),noise=g.createImageData(128,128);
 for(let i=0;i<noise.data.length;i+=4){
  let gray=Math.random()>.5?255:0;
  noise.data[i]=noise.data[i+1]=noise.data[i+2]=gray;noise.data[i+3]=Math.random()*13
 }
 g.putImageData(noise,0,0);texture('--grain',bytes(),'image/png');
 // Fine horizontal brushing for the machined alloy plate.
 g.clearRect(0,0,128,128);
 for(let i=0;i<950;i++){
  g.fillStyle=i%2?'#ffffff08':'#05091012';
  g.fillRect(Math.random()*154-26,Math.random()*128,Math.random()*29+2,.45)
 }
 texture('--filing',bytes(),'image/png')
}
if(document.documentElement)finishes();
