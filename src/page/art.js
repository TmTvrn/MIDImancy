// Painted instrument labels. Every scene is original vector art drawn in code at
// 240 by 130 with its subject on the right, so a title can sit on the left.
let artSerial=0;
function artwork(id){
 // Prism keeps the dragon already painted on the page. Its gradients need their own
 // names, because a hidden cartridge would take the originals with it.
 if(id==='prism')return '<i class="paint">'+Array.from($('module').querySelector('.label')?.children??[]).filter(e=>/^svg$/i.test(e.tagName)).map(e=>e.outerHTML).join('').replace(/(id="|#)(sky|pearl|fin|coil|gem)\b/g,'$1shelf-$2')+'</i>';
 const key='a'+(++artSerial)+'-',P=Math.PI;
 let defs='',seed=[...id].reduce((a,c)=>Math.imul(a,31)+c.charCodeAt(0)>>>0,7);
 const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296),r=n=>+n.toFixed(1);
 const times=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
 // Gradients take colours in order, each optionally followed by its position.
 const stops=c=>c.map((x,i)=>{const [k,o=i/(c.length-1),a=1]=Array.isArray(x)?x:[x];return '<stop offset="'+o+'" stop-color="'+k+'" stop-opacity="'+a+'"/>'}).join('');
 let made=0;
 const line=(c,x=0,y=1)=>{const n=key+made++;defs+='<linearGradient id="'+n+'" x2="'+x+'" y2="'+y+'">'+stops(c)+'</linearGradient>';return 'url(#'+n+')'};
 const ball=(c,x=.36,y=.3,q=.75)=>{const n=key+made++;defs+='<radialGradient id="'+n+'" cx="'+x+'" cy="'+y+'" r="'+q+'">'+stops(c)+'</radialGradient>';return 'url(#'+n+')'};
 const path=(d,f='none',more='')=>'<path d="'+d+'" fill="'+f+'" '+more+'/>';
 const ink=(d,c,w=1,more='')=>path(d,'none','stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" '+more);
 const disc=(x,y,q,f,more='')=>'<circle cx="'+r(x)+'" cy="'+r(y)+'" r="'+r(q)+'" fill="'+f+'" '+more+'/>';
 const oval=(x,y,a,b,f,more='')=>'<ellipse cx="'+r(x)+'" cy="'+r(y)+'" rx="'+r(a)+'" ry="'+r(b)+'" fill="'+f+'" '+more+'/>';
 const at=(t,s)=>'<g transform="'+t+'">'+s+'</g>';
 const sky=(...c)=>'<rect width="240" height="130" fill="'+line(c)+'"/>';
 const glow=(x,y,q,c,a=.8)=>disc(x,y,q,ball([[c,0,a],[c,.35,a*.45],[c,1,0]],.5,.5,.5));
 const stars=(n,floor=90)=>times(n,()=>disc(rnd()*240,rnd()*floor,.3+rnd()*.7,'#fff','opacity="'+r(.35+rnd()*.6)+'"'));
 // A ridge line. Rough makes peaks, smooth makes dunes and cloud banks.
 const ridge=(y,h,f,rough=true)=>{
  const n=rough?17:7,pts=Array.from({length:n+1},(_,i)=>[r(i*240/n),r(y-h*rnd()*(rough&&i%2?1:.45))]);
  let d='M0 130V'+pts[0][1];
  for(let i=1;i<=n;i++)d+=rough?'L'+pts[i].join(' '):'Q'+pts[i-1].join(' ')+' '+r((pts[i-1][0]+pts[i][0])/2)+' '+r((pts[i-1][1]+pts[i][1])/2);
  return path(d+'L240 '+pts[n][1]+'V130Z',f)
 };
 const clouds=(y,f,n=9)=>'<g fill="'+f+'">'+times(n,i=>oval(i*240/(n-1)+rnd()*12-6,y+rnd()*7,20+rnd()*13,7+rnd()*7,f))+'<rect y="'+(y+3)+'" width="240" height="'+(130-y)+'"/></g>';
 const ripple=(x,y,q,c,n=4)=>times(n,i=>oval(x,y,q*(i+1)/n,q*.23*(i+1)/n,'none','stroke="'+c+'" stroke-width="'+r(1.2-.18*i)+'" opacity="'+r(.95-.18*i)+'"'));
 const ray=(x,y,a,b,t)=>'M'+r(x+a*Math.cos(t))+' '+r(y+a*Math.sin(t))+'L'+r(x+b*Math.cos(t))+' '+r(y+b*Math.sin(t));
 const scenes={
  glass:()=>{
   const m=ball(['#f4ffff',['#8df0ff',.28],['#2f86bd',.65],'#123661']);
   return sky('#071a33','#12507a','#79d8e4','#0c2c49')+stars(40,60)+glow(174,58,66,'#a5f4ff',.55)+ridge(100,16,'#0d3a5b')+
    times(9,i=>ink('M'+r(105+i*4)+' '+(103+i*3)+'H'+r(243-i*2),'#b8f8ff',.5,'opacity="'+r(.6-i*.05)+'"'))+
    ink('M116 88A62 17 -24 0 1 226 33','#d9fdff',1.3)+at('rotate(28 174 58)',oval(174,58,55,13,'none','stroke="#74dcff" stroke-width="1.4"'))+
    disc(174,58,29,m,'stroke="#dffcff" stroke-width=".9"')+path('M154 49Q160 34 177 33Q164 41 160 55Z','#fff','opacity=".72"')+
    path('M174 38L187 58 174 79 161 58Z',line(['#ffffff','#7ce8ff','#4766d0']),'opacity=".85" stroke="#fff" stroke-width=".6"')+ink('M174 38L170 60 174 79M161 58L170 60 187 58','#fff',.6)+
    ink('M116 88A62 17 -24 0 0 226 33','#eaffff',1.8)+disc(221,38,4.6,ball(['#fff','#ffc4f1','#8b57bd']))+disc(127,85,3.1,ball(['#fff','#ffe8a6','#c78b45']))
  },
  bell:()=>{
   const gold=line(['#8a4a16','#ffd77f',['#fff8d6',.4],'#d58e35','#70340f'],1,0),d='M160 44Q174 27 188 44Q192 65 203 86L207 91H141L145 86Q156 65 160 44Z';
   return sky('#160d32','#473270','#cf7d6b','#ffc987')+stars(55,80)+glow(174,62,70,'#ffdc91',.7)+
    ink(times(24,i=>ray(174,62,48+(i%2)*4,60+(i%3)*9,i*P/12)),'#ffe9b0',.8,'opacity=".5"')+
    clouds(110,'#6e4574')+disc(174,33,5.5,'none','stroke="'+gold+'" stroke-width="3"')+path(d,gold,'stroke="#fff2c2" stroke-width=".7"')+
    ink('M147 83H201M154 67H194','#6d3712',1.5)+ink('M147 84.4H201M154 68.4H194','#fff1b5',.6)+
    path('M174 46L177.4 56 188 57 180 63 183 74 174 67.6 165 74 168 63 160 57 170.6 56Z','#fffbe2','stroke="#a75d1e" stroke-width=".7"')+
    disc(174,96,6.5,ball(['#fffbd6','#e8a849','#6b330d']))+clouds(119,'#2d1c4a')
  },
  pulse:()=>sky('#05122b','#0c3d58',['#19a58e',.63],['#06182b',.64],'#030b18')+stars(35,55)+
    disc(174,57,37,line(['#eaff9c','#38f1bd','#0c7f97']))+times(6,i=>'<rect x="130" y="'+(60+i*6)+'" width="88" height="'+r(1.2+i*.6)+'" fill="#0b4156"/>')+
    times(17,i=>{const h=8+rnd()*34,x=i*14.4-2;return '<rect x="'+r(x)+'" y="'+r(82-h)+'" width="12.6" height="'+r(h)+'" fill="#071d33" stroke="#1a7480" stroke-width=".4"/>'+times(7,()=>rnd()>.45?'<rect x="'+r(x+2+rnd()*7)+'" y="'+r(80-rnd()*h*.85)+'" width="1.7" height="1.7" fill="#a2ffe0"/>':'')})+
    ink(times(19,i=>'M'+(120+(i-9)*8)+' 82L'+(120+(i-9)*34)+' 130')+times(7,i=>'M0 '+r(82+i*i*1.25)+'H240'),'#35e9c4',.6,'opacity=".75"')+
    ink('M112 104H128V88H146V104H164V88H186V104H202V88H222','#052a2c',6)+ink('M112 104H128V88H146V104H164V88H186V104H202V88H222','#e4fff6',2.4)+
    at('translate(162 26)',times(9,y=>times(5,x=>{const on=[4,14,31,21,31,31,14,21,17][y]>>x&1;return on?'<rect x="'+x*3+'" y="'+y*3+'" width="3" height="3" fill="'+(y>6?'#ffd76f':'#073344')+'"/>'+'<rect x="'+(24-x*3)+'" y="'+y*3+'" width="3" height="3" fill="'+(y>6?'#ffd76f':'#073344')+'"/>':''}))),
  ember:()=>{
   const f=line(['#fff6c4','#ffc14f',['#ff6a2e',.6],'#a3132d'],.2),w='M173 66C151 60 134 42 128 15C140 26 146 28 149 24C151 31 156 35 160 31C162 39 168 45 173 48Z';
   return sky('#1a0713','#58162a','#c8432b','#ffab55')+glow(174,66,78,'#ffb550',.75)+ridge(104,30,'#4b1224')+
    path('M66 130L108 79 118 83 128 78 170 130Z',line(['#6b1a29','#1c0a16']))+ink('M118 82Q114 96 121 104T116 130','#ffc35a',2.2)+
    path(w,f,'stroke="#ffe7a1" stroke-width=".6"')+at('translate(348 0) scale(-1 1)',path(w,f,'stroke="#ffe7a1" stroke-width=".6"'))+
    ink('M169 58Q148 53 137 32M169 53Q156 47 151 33','#a02b20',.8)+ink('M179 58Q200 53 211 32M179 53Q192 47 197 33','#a02b20',.8)+
    path('M174 32C182 37 181 48 180 57C182 71 178 80 189 98C181 95 177 90 175 84C176 99 171 109 160 116C167 103 166 92 169 82C166 88 160 92 153 93C166 80 166 67 168 55C167 46 167 39 174 32Z',f,'stroke="#fff0b6" stroke-width=".6"')+
    path('M174 33Q172 25 178 22Q176 27 180 27Q187 28 191 33L183 34Q179 39 174 38Z','#ffe9a8')+disc(181,30.5,1,'#3a0d18')+ink('M175 25Q169 19 171 12M177 23Q176 15 181 10','#ffd676',1)+
    times(26,()=>disc(120+rnd()*112,14+rnd()*104,.5+rnd()*1.2,'#ffe39a','opacity="'+r(.4+rnd()*.6)+'"'))+ridge(126,13,'#1c0913')
  },
  opal:()=>{
   const s=line(['#fdf5ff','#a9e8ff','#d3a4ff',['#ff9fbe',.8],'#fff1c0'],1,.6),fish=path('M0 0C10 -13 34 -15 50 -3C60 -12 70 -14 78 -10C72 -4 71 3 77 11C67 12 59 8 50 3C36 13 12 12 0 0Z',s,'stroke="#fff" stroke-width=".7"')+path('M20 -9Q30 -23 43 -19Q37 -13 40 -9Z',s,'opacity=".85"')+path('M19 8Q22 20 34 20Q30 13 32 8Z',s,'opacity=".85"')+path('M24 -10Q36 -8 40 -8 36 0 27 1 20 -4 24 -10Z','#ff7a83','opacity=".75"')+disc(8,-2,1.7,'#1b1d49')+ink('M15 -7Q19 0 15 7','#8b6fc5',.9)+times(9,i=>ink('M'+(21+i*3)+' '+(i%2?-3:2)+'q2 2 0 4','#8b79c9',.5));
   return sky('#0a1838','#24568a','#3f9dae','#123050')+glow(172,62,74,'#c9f6ff',.55)+times(9,i=>ink('M0 '+(18+i*13)+'Q40 '+(12+i*13)+' 80 '+(18+i*13)+'T160 '+(18+i*13)+'T240 '+(18+i*13),'#bdf5ff',.6,'opacity=".32"'))+
    disc(174,62,42,'none','stroke="#e9fbff" stroke-width="1" opacity=".7"')+disc(174,62,47,'none','stroke="#e9fbff" stroke-width=".5" opacity=".5"')+
    at('translate(130 30) rotate(12)',fish)+at('translate(220 96) rotate(192) scale(.95)',fish)+
    at('translate(116 108)',path('M0 0A18 6 0 1 1 9 5L2 0Z','#3da27e','stroke="#a7efc4" stroke-width=".6"'))+at('translate(214 20) rotate(12)',path('M0 0A16 5 0 1 1 9 5L2 0Z','#3da27e','stroke="#a7efc4" stroke-width=".6"'))+
    times(16,()=>disc(110+rnd()*125,rnd()*125,.7+rnd()*1.4,'#fff','opacity=".5"'))
  },
  copper:()=>{
   const c=line(['#fff0c9','#f3a765',['#a4532d',.55],'#4e1e18']),h=(x,y,s)=>at('translate('+x+' '+y+') scale('+s+')',path('M0 -3H18Q28 -4 36 -13V13Q28 4 18 3H0Z',c,'stroke="#ffe3b2" stroke-width=".7"')+oval(36,0,3,13,'#3a1515','stroke="#ffd29b" stroke-width="1.2"'));
   return sky('#2b1734','#8d3f4c','#f18b57','#ffd993')+disc(196,72,29,'#ffedb0','opacity=".9"')+glow(196,72,60,'#fff0b2',.6)+clouds(103,'#d56f58')+
    ink('M137 57L146 86M208 57L196 86M170 65V84','#4b2020',.9)+path('M112 41C124 14 209 12 228 41C209 71 126 70 112 41Z',c,'stroke="#ffe5b8" stroke-width=".7"')+
    ink('M112 41H228M121 29Q170 21 220 29M121 53Q170 63 220 53M145 21Q136 41 145 63M196 21Q205 41 196 63M170 19V66','#6b2c20',.9)+ink('M126 27Q170 17 211 25','#fff8dc',1.6,'opacity=".8"')+
    path('M112 41L98 27V37L104 41 98 46V56Z',c,'stroke="#ffd7a4" stroke-width=".6"')+path('M138 84H204L196 99H146Z',c,'stroke="#ffe3b2" stroke-width=".7"')+times(6,i=>disc(150+i*9,91,2.2,'#fff2bd','stroke="#5b2419" stroke-width=".8"'))+
    h(199,90,.62)+h(196,99,.5)+disc(134,91,8,'none','stroke="'+c+'" stroke-width="3" stroke-dasharray="3 2"')+clouds(116,'#7c3448')
  },
  cedar:()=>{
   const n=line(['#a6e59a','#3a8a5c','#124036']),tier=(y,w,h)=>path('M172 '+(y-h)+'Q'+(172+w*.3)+' '+(y-h*.25)+' '+(172+w)+' '+y+'Q'+(172+w*.6)+' '+(y+2)+' '+(172+w*.42)+' '+(y+6)+'Q172 '+(y+1)+' '+(172-w*.42)+' '+(y+6)+'Q'+(172-w*.6)+' '+(y+2)+' '+(172-w)+' '+y+'Q'+(172-w*.3)+' '+(y-h*.25)+' 172 '+(y-h)+'Z',n,'stroke="#d4f5ae" stroke-width=".5"');
   return sky('#0c2a33','#2b6b62','#b8ce8b','#f1e3a4')+disc(196,50,21,'#fff6cf','opacity=".9"')+glow(196,50,54,'#fff7c4',.6)+ridge(94,34,'#4f8b77')+ridge(106,30,'#2d6157')+
    times(13,i=>{const x=i*20-4+rnd()*8,h=18+rnd()*16;return path('M'+r(x)+' '+r(108-h)+'l7 '+r(h)+'h-14Z','#1d4a45')})+
    path('M167 122Q170 90 169 40H175Q174 90 178 122Q186 125 193 128H152Q160 126 167 122Z',line(['#5a2e1c','#c98952','#4a2417'],1,0))+
    tier(100,51,29)+tier(79,42,27)+tier(59,32,24)+tier(40,21,25)+
    ink(times(7,i=>'M'+(137+i*4)+' '+(97-i*7.6)+'L'+(160+i*2)+' 122'),'#fff3b8',.8)+ink('M134 101Q142 66 170 50','#ffe39a',2)+
    times(18,()=>disc(108+rnd()*126,42+rnd()*80,.6+rnd()*.9,'#fbffc3'))+ridge(130,12,'#0c2829')
  },
  mistral:()=>{
   const w=line(['#ffffff','#d6faff','#78bfd2']),f=line(['#fff','#93cfe0','#275a7e'],.4);
   return sky('#0c2747','#2b7391','#9cdcd6','#e9f6dd')+disc(184,52,31,'#fbfff0','opacity=".75"')+ridge(103,38,'#5fa4ab')+ridge(113,24,'#2f6f85')+
    times(6,i=>ink('M96 '+(28+i*15)+'Q132 '+(12+i*15)+' 158 '+(27+i*15)+'T214 '+(24+i*15)+'q14 -8 8 -15t-13 2','#fff',r(1.5-i*.12),'opacity="'+r(.75-i*.08)+'"'))+
    path('M166 63Q146 53 129 24Q153 31 180 57Z',f,'stroke="#fff" stroke-width=".7"')+path('M172 62Q179 34 206 12Q210 40 188 67Z',f,'stroke="#fff" stroke-width=".7"')+
    ink('M171 58Q151 45 136 29M174 57Q158 46 147 32M183 60Q193 38 203 20M186 61Q199 42 206 28','#34728d',.7)+
    path('M137 82Q152 63 176 57Q194 56 203 68Q188 77 168 78Q150 79 137 82Z',w,'stroke="#fff" stroke-width=".5"')+ink('M200 67Q213 68 216 57T225 46',w,4)+path('M222 43L237 46 224 49Z','#ffc66b')+disc(225,45,1,'#113350')+path('M221 42Q226 39 230 44L223 44Z','#e8564c')+
    ink('M147 78Q128 85 112 98M151 79Q134 89 121 104','#294b61',1.4)+ridge(130,10,'#123d56',false)
  },
  tachyon:()=>{
   const x=184,y=54;
   return sky('#0a0420','#2d0c5b','#7a1a83','#170730')+glow(x,y,95,'#ff70d9',.7)+
    times(70,i=>{const t=i*P*2/70+rnd()*.05,a=16+rnd()*42;return ink(ray(x,y,a,a+18+rnd()*95,t),['#ff9ae6','#8fe9ff','#fff','#b28bff'][i%4],r(.35+rnd()*1.3),'opacity="'+r(.35+rnd()*.6)+'"')})+
    times(3,i=>oval(x,y,17+i*11,11+i*7,'none','stroke="#ffd1f6" stroke-width="'+r(1.6-i*.4)+'" opacity="'+r(.9-i*.2)+'" transform="rotate(-20 '+x+' '+y+')"'))+
    path('M100 112L171 58 178 65Z',line([['#ff70d9',0,0],['#ffb9f0',.6],'#fff'],1,-.3))+path('M86 92L170 57 173 60Z',line([['#8fe9ff',0,0],'#e4fbff'],1,-.3))+
    path('M202 34L192 63 183 61 176 71 174 60 164 56 176 52Z',line(['#fff','#ffc3f4','#8a42e0'],-.6),'stroke="#fff" stroke-width=".8"')+path('M202 34L183 61 176 52Z','#fff','opacity=".85"')+disc(202,34,2.2,'#fff')+glow(202,34,17,'#fff',.9)+stars(30,130)
  },
  atlas:()=>{
   const b=line(['#d3dcff','#7282c8','#2a2f69'],.7),q=ball(['#fff4db','#ffbf87',['#a85d86',.55],'#2a1b52']);
   return sky('#0b0b26','#29275f','#7a5b97','#e09c8b')+stars(60,80)+glow(174,40,62,'#ffce9e',.5)+
    path('M140 130Q147 101 160 91Q150 82 143 65Q139 55 143 50L150 52Q152 64 163 74H185Q196 64 198 52L205 50Q209 55 205 65Q198 82 188 91Q201 101 208 130Z',b,'stroke="#e5ebff" stroke-width=".6"')+
    disc(174,77,8,b,'stroke="#e5ebff" stroke-width=".6"')+ink('M160 92Q174 102 188 92M174 97V122M160 106Q174 112 188 106','#282c61',1)+
    disc(174,39,28,q,'stroke="#fff0d0" stroke-width=".7"')+ink('M147 34Q174 44 201 34M150 24Q174 32 198 24M148 49Q174 59 200 49','#7a3f70',1.2,'opacity=".75"')+path('M152 27Q159 14 176 13Q163 20 157 33Z','#fff','opacity=".45"')+
    at('rotate(-14 174 39)',ink('M133 39A41 9 0 0 0 215 39','#ffe7bf',2.4)+ink('M129 40A45 11 0 0 0 219 40','#d6a0c0',1.2))+ridge(128,18,'#17163a')
  },
  halo:()=>{
   return sky('#0b1d38','#265a80','#92c7c6','#ffe9c8')+stars(40,45)+glow(174,54,78,'#fffbe0',.8)+ink(times(40,i=>ray(174,54,38,46+(i%4)*9,i*P/20)),'#fffbe0',.9,'opacity=".55"')+
    disc(174,54,31,'none','stroke="'+line(['#fff','#ffe4a1','#c99355'])+'" stroke-width="6"')+disc(174,54,34.5,'none','stroke="#fff" stroke-width=".8"')+disc(174,54,27,ball(['#0f3052','#1c4b70','#8fd8dc'],.5,.5,.6))+
    at('translate(174 60)',times(2,s=>at('scale('+(s?-1:1)+' 1)',path('M3 8Q22 6 50 -21Q47 -9 40 -4Q47 -5 49 -7Q43 5 33 8Q40 8 42 7Q31 19 3 17Z',line(['#fff','#d9f4f3','#7ab9c5']),'stroke="#fff" stroke-width=".6"')+ink('M8 11Q27 9 40 -4M8 14Q24 14 33 8','#6ba7b8',.7)))+path('M0 -9Q6 -4 4 4L8 30Q0 34 -8 30L-4 4Q-6 -4 0 -9Z','#fff')+disc(0,-10,4.4,'#fff'))+
    clouds(103,'#dff1ec')+clouds(115,'#7fb1bd')
  },
  vesper:()=>{
   const hue=['#ff6f91','#ffc75f','#7ae0d4','#8b7bff','#ff9671','#5fb3ff'];
   return sky('#130d29','#33204f','#5a2e63','#1d1233')+glow(174,56,86,'#ff9fc0',.55)+path('M112 130V58Q112 4 174 -10Q236 4 236 58V130Z','#241634','stroke="#8f6ca3" stroke-width="2"')+
    disc(174,57,43,'#170d24','stroke="#c8a3cc" stroke-width="2.4"')+
    times(12,i=>at('rotate('+i*30+' 174 57)',path('M174 45Q164 32 165 19Q174 12 183 19Q184 32 174 45Z',hue[i%6],'stroke="#1a1026" stroke-width="1.8" opacity=".95"')+disc(174,23,3.3,hue[(i+2)%6],'stroke="#1a1026" stroke-width="1"')))+
    times(12,i=>at('rotate('+(i*30+15)+' 174 57)',disc(174,17.5,2.5,hue[(i+3)%6])))+disc(174,57,11,ball(['#fff','#ffe39b','#e0668f'],.5,.5,.6),'stroke="#1a1026" stroke-width="2"')+path('M174 48L176.4 54.6 183 57 176.4 59.4 174 66 171.6 59.4 165 57 171.6 54.6Z','#fff')+
    path('M150 100L110 130H238L198 100Z',line([['#ffb7cf',0,.5],['#ffb7cf',1,0]]))+times(7,i=>{const x=122+i*17.4;return '<rect x="'+r(x-2)+'" y="112" width="4" height="18" fill="#f8e8d0"/>'+oval(x,107,1.8,4.4,'#fff2a6')+glow(x,107,11,'#ffc769',.8)})
  },
  jet:()=>{
   const k=line(['#7a88a8','#1a2030',['#05070d',.5],'#3a2f6a'],1,.4);
   return sky('#04060c','#101b34','#2b3a6e','#0a0e1c')+glow(174,50,80,'#6c8dff',.5)+clouds(16,'#0b1020',8).replace(/<rect[^>]*>/,'')+
    ink('M121 12L133 36 126 39 142 66 135 69 149 96','#eef3ff',1.8)+ink('M121 12L133 36 126 39 142 66 135 69 149 96','#8da6ff',5,'opacity=".35"')+ink('M226 10L217 30 223 34 211 57','#dfe8ff',1.2)+
    ridge(112,20,'#0c1224')+path('M174 8L198 40 193 112H153L149 44Z',k,'stroke="#b5c4ff" stroke-width=".8"')+path('M174 8L170 48 149 44Z','#a9b9ea','opacity=".55"')+path('M170 48L174 8 198 40Z','#070a14')+path('M170 48L176 112H153L149 44Z','#141a2c')+ink('M170 48L176 112M149 44L170 48 198 40','#ccd7ff',.8)+
    path('M143 72L150 90 145 113H132L136 86Z',k,'stroke="#8ea3e0" stroke-width=".6"')+path('M203 66L214 84 213 113H197Z',k,'stroke="#8ea3e0" stroke-width=".6"')+times(5,i=>ink('M'+(110+i*6)+' '+(114+i*3.4)+'H'+(240-i*5),'#8fa9ff',.7,'opacity="'+r(.7-i*.1)+'"'))
  },
  nacre:()=>{
   const s=ball(['#fffdf6','#ffdff0',['#a9e7ee',.45],['#a38fdc',.72],'#33406f'],.42,.4,.72);
   let spiral='',ribs='';
   for(let i=0;i<=96;i++){const t=i/96*P*5,q=3*Math.exp(t*.165);spiral+=(i?'L':'M')+r(172+q*Math.cos(t+.5))+' '+r(59+q*Math.sin(t+.5));if(i>30&&i%4===0){const u=t-P*2,z=3*Math.exp(u*.165);ribs+='M'+r(172+z*Math.cos(u+.5))+' '+r(59+z*Math.sin(u+.5))+'Q'+r(172+(z+q)*.52*Math.cos(t+.72))+' '+r(59+(z+q)*.52*Math.sin(t+.72))+' '+r(172+q*Math.cos(t+.5))+' '+r(59+q*Math.sin(t+.5))}}
   return sky('#04202f','#11617a','#58b9bd','#0a2c40')+glow(172,58,80,'#d3fff6',.5)+times(7,i=>path('M'+(94+i*24)+' 0L'+(74+i*28)+' 130H'+(86+i*28)+'L'+(101+i*24)+' 0Z','#dffff8','opacity=".07"'))+
    at('translate(-60.2 -20.6) scale(1.35)',path(spiral+'L172 59Z',s)+ink(spiral,'#fff8f4',1.5)+ink(ribs,'#6b63ac',.7,'opacity=".8"')+disc(173,60,4,ball(['#fff','#ffe9f2','#a78fc0'])))+
    disc(121,101,8,ball(['#fff','#ffeaf3','#93b8d3','#41618a']),'stroke="#fff" stroke-width=".4"')+disc(135,109,5,ball(['#fff','#fbe2ee','#8fa3cf']))+times(15,()=>disc(100+rnd()*135,rnd()*110,.8+rnd()*2,'none','stroke="#eaffff" stroke-width=".6" opacity=".7"'))+ridge(129,14,'#0a3040',false)
  },
  moire:()=>{
   const w=line(['#f7ffd9','#b8eba8','#67b7a8','#4d5f9d'],.4),half=path('M0 -14C9 -42 40 -52 54 -34C48 -24 36 -14 6 -3Z',w,'stroke="#fbffe6" stroke-width=".8"')+path('M5 -3C27 -7 38 3 34 16C31 30 21 33 24 55C13 42 5 22 3 6Z',w,'stroke="#fbffe6" stroke-width=".8"')+ink('M4 -9Q28 -26 51 -34M5 -5Q28 -14 42 -23M5 1Q23 8 23 49','#4d8c88',.7)+disc(31,-27,4.2,'#ffe794','stroke="#7b3c7a" stroke-width="1.7"')+disc(21,9,3.6,'#ffe794','stroke="#7b3c7a" stroke-width="1.5"')+ink('M1 -17Q6 -30 16 -33','#fff4c7',1.1)+times(4,i=>ink('M'+(4+i*3)+' '+(-24-i*2.6)+'l4 1','#fff4c7',.7));
   return sky('#0f1330','#3a2a66','#8a5a93','#23224e')+times(13,i=>disc(150,62,8+i*7.5,'none','stroke="#eac6ff" stroke-width=".8" opacity=".4"')+disc(198,62,8+i*7.5,'none','stroke="#a9e4ff" stroke-width=".8" opacity=".4"'))+glow(174,60,55,'#f4ffd1',.6)+
    at('translate(174 60)',half+at('scale(-1 1)',half)+path('M0 -19Q5 -15 4 -5Q5 10 0 24Q-5 10 -4 -5Q-5 -15 0 -19Z','#fffbe6','stroke="#8b7a9c" stroke-width=".5"'))+stars(24,120)
  },
  velour:()=>{
   const v=line(['#4a0d1d','#c03147','#64122a','#d8475a','#5a0f24'],1,0);let petals='';
   for(let i=21;i>=0;i--){const t=i*2.4,q=2+i*1.35;petals+=at('translate('+r(174+q*.62*Math.cos(t))+' '+r(52+q*.5*Math.sin(t))+') rotate('+r(t*180/P+90)+')',path('M-'+r(5+i*.75)+' 2Q-'+r(6+i*.8)+' -'+r(5+i*.55)+' 0 -'+r(6+i*.6)+'Q'+r(6+i*.8)+' -'+r(5+i*.55)+' '+r(5+i*.75)+' 2Q0 '+r(7+i*.4)+' -'+r(5+i*.75)+' 2Z','url(#'+key+'p)','stroke="#ffc4c0" stroke-width=".5"'))}
   defs+='<linearGradient id="'+key+'p" x2=".2" y2="1">'+stops(['#ffd0c4','#ef5b6c','#8e1535'])+'</linearGradient>';
   return sky('#200812','#5a1428','#97303f','#2d0a18')+glow(174,54,80,'#ffb08a',.6)+times(5,i=>path('M'+(i*13-6)+' 0H'+(i*13+8)+'Q'+(i*11+4)+' 70 '+(i*7+2)+' 130H'+(i*7-10)+'Q'+(i*11-8)+' 70 '+(i*13-6)+' 0Z',v,'opacity=".9"'))+
    ink('M175 78Q178 98 166 118','#2f5a3a',3)+path('M174 97Q192 87 205 96Q192 107 174 97Z','#4b8b57','stroke="#b5dda0" stroke-width=".5"')+path('M171 104Q156 93 143 102Q154 113 171 104Z','#3f7a4c','stroke="#b5dda0" stroke-width=".5"')+petals+
    times(15,i=>'<rect x="'+(92+i*10)+'" y="112" width="9.4" height="20" rx="1" fill="'+'#f7eee2'+'" stroke="#5a2f36" stroke-width=".5"/>'+([2,6,9,13].includes(i)?'':'<rect x="'+(98.6+i*10)+'" y="110" width="5.6" height="12" rx="1" fill="#1d1016"/>'))+times(12,()=>disc(110+rnd()*125,rnd()*100,.5+rnd(),'#ffe0b0','opacity=".7"'))
  },
  lumen:()=>{
   const b=line([['#fffbe2',0,.95],['#ffe794',.4,.8],['#d49bff',1,.45]]);
   const jelly=(x,y,s)=>at('translate('+x+' '+y+') scale('+s+')',glow(0,4,46,'#fff0a8',.6)+times(7,i=>ink('M'+(-18+i*6)+' 9q'+(i%2?7:-7)+' 13 0 26t'+(i%2?-3:3)+' 24','#ffe9b0',i%3?.8:1.7,'opacity=".8"'))+path('M-26 8C-27 -31 27 -31 26 8Q21 13 17 8Q12 13 8.5 8Q4 13 0 8Q-4 13 -8.5 8Q-12 13 -17 8Q-21 13 -26 8Z',b,'stroke="#fffce8" stroke-width=".9"')+ink('M-17 3Q-15 -14 0 -20M17 3Q15 -14 0 -20M0 5V-20','#fff',.7,'opacity=".7"')+oval(-8,-11,7,3.6,'#fff','opacity=".6" transform="rotate(-35 -8 -11)"'));
   return sky('#050c2a','#14295e','#3a4b94','#0a1130')+times(8,i=>path('M'+(100+i*20)+' 0L'+(80+i*24)+' 130H'+(90+i*24)+'L'+(106+i*20)+' 0Z','#cfe0ff','opacity=".05"'))+jelly(213,86,.5)+jelly(122,40,.45)+jelly(174,46,1.12)+times(26,()=>disc(95+rnd()*140,rnd()*128,.5+rnd()*1.1,'#fff4b8','opacity=".75"'))+ridge(130,16,'#080f29',false)
  },
  orbit:()=>{
   const o=[[22,7],[37,12],[53,17]];
   return sky('#060a1f','#152a5c','#2f4d92','#0a1230')+stars(75,130)+glow(174,62,74,'#ffd58d',.6)+at('rotate(-17 174 62)',o.map(([a,b])=>oval(174,62,a,b,'none','stroke="#bcd0ff" stroke-width=".9"')).join('')+disc(174,62,13,ball(['#fffce2','#ffd56e','#f0813d','#8d2d30']))+
    disc(194,65,3.4,ball(['#fff','#ff9f87','#712b46']))+disc(140,57,6,ball(['#eaffff','#6fd1e2','#1d4a86']))+disc(214,74,8.4,ball(['#fff8e6','#e9b8ff','#5b3aa0']))+oval(214,74,14,3.4,'none','stroke="#ffe9c5" stroke-width="1.5" transform="rotate(12 214 74)"')+disc(125,68,3.8,ball(['#fff','#9ff0ba','#1b5a55'])))+
    disc(174,62,62,'none','stroke="#d6b06b" stroke-width="2.2" opacity=".9"')+ink(times(60,i=>ray(174,62,i%5?63:61,67,i*P/30)),'#ffe0a0',.8)
  },
  caldera:()=>{
   const l=line(['#fffbd0','#ffc247','#ff5a26','#a51824']);
   return sky('#12060f','#3d0f1f','#8b2526','#e1662e')+glow(176,36,75,'#ff9a45',.8)+times(6,i=>oval(160+i*8+rnd()*12,8+i*2+rnd()*9,24+rnd()*14,8+rnd()*5,'#2a0f1c','opacity=".55"'))+
    path('M88 130L148 47Q176 58 203 46L240 104V130Z',line(['#5d1f26','#2c0f1b','#0f0710']),'stroke="#d8573a" stroke-width=".7"')+oval(176,48,28,6.4,l,'stroke="#ffd986" stroke-width=".8"')+
    ink('M162 52Q156 71 164 82T152 106T158 130',l,4)+ink('M186 53Q194 66 187 80T199 104T196 130',l,3)+ink('M176 54Q178 68 172 77','#ffb03f',2)+
    times(11,i=>{const t=-P*(.15+.7*i/10),q=22+rnd()*20;return ink('M176 45Q'+r(176+q*.7*Math.cos(t))+' '+r(45+q*1.3*Math.sin(t))+' '+r(176+q*1.35*Math.cos(t))+' '+r(45+q*.7*Math.sin(t)),'#ffd573',r(.8+rnd()*1.3))+disc(176+q*1.35*Math.cos(t),45+q*.7*Math.sin(t),1.5+rnd(),'#fff0b0')})+ridge(130,20,'#0d060d')+times(20,()=>disc(100+rnd()*135,rnd()*100,.4+rnd(),'#ffcf77'))
  },
  mycelium:()=>{
   const cap=(x,y,s,a,b)=>at('translate('+x+' '+y+') scale('+s+')',glow(0,-6,50,a,.55)+path('M-6 0Q-3 28 -9 58H10Q3 28 6 0Z',line(['#fdfff0','#b7dcc0','#3a6e66']))+path('M-34 2C-32 -34 32 -34 34 2Q0 13 -34 2Z',line(['#fff',a,b]),'stroke="#fbffe5" stroke-width=".8"')+path('M-34 2Q0 13 34 2Q0 22 -34 2Z','#f0ffd8','opacity=".85"')+times(9,i=>ink('M'+(-26+i*6.5)+' 6L'+r((-26+i*6.5)*.35)+' 13','#5d9a80',.6))+oval(-13,-14,6,3.7,'#fff','opacity=".75"')+oval(7,-19,4.4,2.7,'#fff','opacity=".75"')+oval(18,-8,4.6,3,'#fff','opacity=".75"')+oval(-2,-6,3,2,'#fff','opacity=".6"'));
   return sky('#05161c','#0e3b42','#1f6a5e','#07191d')+times(9,i=>path('M'+(i*29-6)+' 0q'+r(4+rnd()*6)+' 60 -3 130h'+r(9+rnd()*9)+'q-4 -70 2 -130Z','#0a2a30','opacity=".85"'))+cap(216,76,.5,'#8fe8ff','#3b5bc0')+cap(131,83,.56,'#ffd98a','#c4623f')+cap(174,56,1.02,'#c9f77d','#2f9a72')+
    ink(times(13,i=>{const x=96+i*11;return 'M'+x+' 130q'+r(rnd()*12-6)+' -9 '+r(rnd()*22-11)+' -14'}),'#c5ff9c',.9,'opacity=".8"')+times(34,()=>disc(92+rnd()*146,rnd()*122,.5+rnd()*1.2,'#dcff9e','opacity=".8"'))+ridge(131,9,'#04141a',false)
  },
  helix:()=>{
   let a='',b='',rungs='';
   for(let i=0;i<=80;i++){const t=i/80*P*3.4,y=6+i*1.48,x=Math.sin(t)*27;a+=(i?'L':'M')+r(174+x)+' '+r(y);b+=(i?'L':'M')+r(174-x)+' '+r(y);if(i%4===2&&Math.abs(x)>5)rungs+=ink('M'+r(174+x)+' '+r(y)+'H'+r(174-x),['#ffd37e','#7ef0e0','#ff9ccd','#b2a4ff'][i/4&3],1.7,'opacity=".85"')+disc(174,y,1.4,'#fff')}
   return sky('#0b0a26','#2a2468','#5a3f9c','#120f34')+stars(45,130)+glow(174,64,78,'#9fd4ff',.55)+times(5,i=>oval(174,64,34+i*11,58+i*5,'none','stroke="#c9d6ff" stroke-width=".5" opacity="'+r(.5-i*.08)+'"'))+rungs+ink(b,'#241a55',7)+ink(b,line(['#ffe3a5','#ff83b9','#8f5fe6'],0,1).replace('url','url'),4.6)+ink(a,'#1a2255',7)+ink(a,line(['#d7fff4','#58d8e8','#4f7bea']),4.6)+ink(a,'#fff',1,'opacity=".8" transform="translate(-1 0)"')
  },
  sitara:()=>{
   const f=line(['#f8ff9e','#38c993','#0b6b7b']);
   const feather=(q,t)=>at('translate(174 98) rotate('+r(t)+')',ink('M0 0V'+-q,'#e2c35f',.8)+oval(0,-q,6.6,9.5,f,'stroke="#ffe99a" stroke-width=".5"')+oval(0,-q-.5,4.3,5.6,'#e79332')+oval(0,-q,3,4,'#155fae')+disc(0,-q+.7,1.4,'#0b1a45'));
   return sky('#130a2e','#43206a','#b2476f','#ffb464')+disc(174,62,54,'#ffd98a','opacity=".28"')+glow(174,66,76,'#ffd68e',.6)+times(17,i=>feather(82,-80+i*10))+times(14,i=>feather(62,-78+i*12))+times(10,i=>feather(43,-72+i*16))+
    path('M165 111Q162 88 171 74Q167 66 170 60Q175 53 181 60L189 64 181 67Q179 73 182 82Q188 98 183 111Z',line(['#4ab8ff','#1b5bc4','#152a78']),'stroke="#b8ecff" stroke-width=".6"')+disc(177,61.5,1.2,'#fff')+ink('M173 56L169 47M175 55V45M177 56L181 47','#a8e4ff',.8)+disc(169,46,1.4,'#ffe48c')+disc(175,44,1.4,'#ffe48c')+disc(181,46,1.4,'#ffe48c')+
    path('M108 130Q112 116 126 121Q134 109 148 118Q160 107 174 114Q188 107 200 118Q214 109 222 121Q236 116 240 130Z','#3b1748','stroke="#ffc98b" stroke-width=".7"')
  },
  terrarium:()=>{
   const fern=(x,y,h,a,c)=>at('translate('+x+' '+y+') rotate('+a+')',ink('M0 0Q3 '+r(-h*.5)+' 0 '+-h,c,1.2)+times(9,i=>{const v=-h*(.15+i*.09),w=(1-i*.09)*h*.3;return path('M0 '+r(v)+'q'+r(w*.6)+' -5 '+r(w)+' 1q'+r(-w*.5)+' 3 '+r(-w)+' -1ZM0 '+r(v)+'q'+r(-w*.6)+' -5 '+r(-w)+' 1q'+r(w*.5)+' 3 '+r(w)+' -1Z',c)}));
   return sky('#0d2228','#28574f','#90b67d','#3a4a35')+glow(174,54,80,'#f2ffc0',.6)+path('M133 102V55C133 -3 215 -3 215 55V102Z',line([['#eaffef',0,.35],['#6bb596',1,.35]]))+
    path('M135 102Q142 86 160 91Q176 80 192 90Q208 86 213 102Z','#2e2a22')+fern(164,93,49,-13,'#7fd07a')+fern(182,91,60,7,'#4cab74')+fern(199,94,34,20,'#a7e27f')+fern(149,95,30,-24,'#58b981')+
    path('M150 91q4 -9 9 0Z','#e8604f')+disc(153,88,.8,'#fff')+disc(156,89,.8,'#fff')+path('M187 91l5 -10 5 10Z','#b7a5ff','opacity=".9"')+
    path('M133 102V55C133 -3 215 -3 215 55V102','none','stroke="#efffff" stroke-width="2"')+ink('M141 91V54Q142 27 160 18','#fff',3,'opacity=".6"')+disc(174,9,4.4,ball(['#fff6d2','#d6a357','#5d3417']))+'<rect x="125" y="101" width="98" height="11" rx="3" fill="'+line(['#e9b978','#8f5530','#3e2015'])+'"/><rect x="131" y="112" width="86" height="6" fill="#33190f"/>'+
    times(11,()=>disc(140+rnd()*70,24+rnd()*60,.7+rnd()*.7,'#fdffb2'))+ridge(131,8,'#101d1b',false)
  },
  spring:()=>{
   const d=line(['#f5ffff','#9df0f3','#2f97c4','#0f4280'],.3);
   return sky('#06263a','#1d7088','#8fd6bd','#d7f0c4')+disc(200,32,16,'#fcffe2','opacity=".85"')+ridge(80,30,'#4d9c8f')+ridge(88,18,'#2c7a7c')+'<rect y="84" width="240" height="46" fill="'+line(['#5bbdc0','#0c4260'])+'"/>'+ripple(172,101,70,'#eaffff',6)+
    path('M172 12C178 34 195 46 195 65A23 23 0 0 1 149 65C149 46 166 34 172 12Z',d,'stroke="#fff" stroke-width=".9"')+path('M157 64Q157 50 167 40Q163 55 166 74Q159 73 157 64Z','#fff','opacity=".65"')+oval(180,76,8,3.6,'#d8ffff','opacity=".6" transform="rotate(-24 180 76)"')+
    path('M163 101Q165 89 159 82M181 101Q179 89 186 80','none','stroke="#eaffff" stroke-width="2" stroke-linecap="round"')+disc(157,78,2,'#eaffff')+disc(189,76,2.4,'#eaffff')+disc(146,86,1.4,'#eaffff')+
    at('translate(121 109)',path('M0 0A19 6 0 1 1 10 5L3 0Z','#2f8e63','stroke="#b9eeb0" stroke-width=".6"')+times(7,i=>at('translate(12 -3) rotate('+(-66+i*22)+')',path('M0 0Q-5 -8 0 -15Q5 -8 0 0Z',line(['#fff','#ff9cc4']),'stroke="#fff" stroke-width=".4"'))))
  },
  sirocco:()=>{
   const camel=(x,y,s)=>at('translate('+x+' '+y+') scale('+s+')',path('M0 0L1 -13Q-2 -20 4 -22Q8 -31 12 -22Q16 -31 21 -22Q26 -20 28 -25L30 -34 36 -34 37 -31 33 -30 31 -19Q29 -14 25 -13L26 0H24L22 -12H6L3 0Z','#3b1622')+path('M9 -23l3 -10 4 10Z','#e5c56e'));
   return sky('#3a1430','#a3403f','#f08b4c','#ffd890')+disc(180,45,25,line(['#fffbe0','#ffcf72']))+glow(180,45,74,'#ffeab0',.7)+
    times(8,i=>ink('M80 '+(20+i*11)+'Q120 '+(8+i*11)+' 160 '+(19+i*11)+'T244 '+(12+i*11),'#fff0c8',r(.5+rnd()*1.2),'opacity="'+r(.2+rnd()*.35)+'"'))+
    path('M0 96Q60 70 118 86T240 74V130H0Z','#d86f42')+path('M118 86Q180 90 240 74V130H150Q150 100 118 86Z','#8f3a35')+camel(132,87,.52)+camel(158,87,.56)+camel(187,84,.6)+
    path('M0 118Q70 86 140 108T240 100V130H0Z','#f3a35c')+path('M92 100Q130 100 150 130H52Q86 118 92 100Z','#7a2b30','opacity=".85"')+times(9,i=>ink('M'+(158+i*3)+' '+(114+i*1.8)+'q30 -8 80 -4','#ffdb9b',.6))
  },
  pewter:()=>{
   const m=ball(['#ffffff','#cfd6e2',['#838da2',.5],'#343b52'],.35,.28,.85);
   return sky('#10141f','#36405a','#8790a8','#2a3146')+glow(174,60,76,'#e7ecff',.5)+ridge(100,34,'#4d5872')+ridge(114,24,'#2e374f')+
    path('M118 130V20H126V130ZM222 130V20H230V130Z',line(['#3a1f1a','#a05f45','#381b17'],1,0))+path('M106 16Q174 2 242 16L238 25Q174 13 110 25Z',line(['#d18362','#6e3427']),'stroke="#f7c3a0" stroke-width=".6"')+ink('M156 18L151 34M192 18L197 34','#e7c17c',1.6)+
    disc(174,68,41,m,'stroke="#f7faff" stroke-width="1"')+times(6,i=>disc(174,68,37-i*4.6,'none','stroke="'+(i%2?'#f5f8ff':'#535d74')+'" stroke-width=".7" opacity=".8"'))+disc(174,68,10,ball(['#fff','#dfe5ef','#6d768c','#2d344a']),'stroke="#fff" stroke-width=".5"')+
    path('M141 57A35 35 0 0 1 180 33Q153 41 147 66Z','#fff','opacity=".4"')+times(3,i=>ink('M'+(128-i*5)+' '+(48-i*4)+'Q'+(121-i*6)+' 68 '+(128-i*5)+' '+(88+i*4)+'M'+(220+i*5)+' '+(48-i*4)+'Q'+(227+i*6)+' 68 '+(220+i*5)+' '+(88+i*4),'#fff',1,'opacity="'+r(.65-i*.17)+'"'))+ink('M210 112L188 82','#8d5238',3)+disc(187,80,6,ball(['#fff0d6','#c8895c','#57271d']))
  },
  monolith:()=>{
   const m=line(['#0b0c12','#2c2f3f',['#565b74',.55],'#14151d'],1,.15);
   return sky('#1c0f14','#5c2a22','#d9793a','#ffc56f')+glow(172,84,80,'#ffce7d',.8)+disc(172,80,30,line(['#fff3cf','#ffb252']))+ridge(98,26,'#6b2b25')+ridge(108,14,'#3f1a1c')+
    path('M150 118L156 14 190 10 196 118Z',m,'stroke="#ffd59b" stroke-width=".7"')+path('M190 10L204 20 211 118 196 118Z','#07080c','stroke="#c9793f" stroke-width=".5"')+
    times(5,i=>ink('M'+r(161-i*.4)+' '+(34+i*15)+'H'+r(186+i*.7),'#ffb35c',1.3,'opacity="'+r(.95-i*.13)+'"'))+ink('M156 14L150 118','#ffe9c4',1.1)+
    path('M0 118Q80 106 150 114T240 112V130H0Z','#1d0c10')+times(12,()=>disc(100+rnd()*130,20+rnd()*80,.5+rnd()*.8,'#ffe1a4','opacity=".7"'))
  },
  comet:()=>sky('#0a0a24','#2b1748','#7c2a55','#ff9a62')+stars(70,95)+
    times(9,i=>ink('M'+(198-i*1.5)+' '+(34+i*2.2)+'Q'+(140-i*5)+' '+(52+i*5)+' '+(44+i*9)+' '+(92+i*5),i%2?'#ffd9a0':'#ff7f8e',r(3.4-i*.3),'opacity="'+r(.75-i*.06)+'"'))+
    glow(201,34,46,'#ffd2a0',.9)+disc(201,34,13,ball(['#ffffff','#ffe3a6',['#ff8d6b',.6],'#8f2246']),'stroke="#fff4d6" stroke-width=".7"')+path('M192 31Q196 23 205 23Q199 28 197 36Z','#fff','opacity=".8"')+
    ridge(116,22,'#2a1138')+ridge(124,14,'#150a24')+times(14,()=>disc(70+rnd()*120,40+rnd()*60,.5+rnd()*1.1,'#ffe9c0','opacity=".85"')),
  aurora:()=>{
   const veil=(x,h,c)=>path('M'+x+' '+(20+rnd()*10)+'Q'+(x+22)+' '+(8+rnd()*12)+' '+(x+40)+' '+(26+rnd()*8)+'T'+(x+84)+' '+(20+rnd()*10)+'V'+(20+h)+'Q'+(x+60)+' '+(h+2)+' '+(x+40)+' '+(h+18)+'T'+x+' '+(h+10)+'Z',line([[c,0,.95],[c,.45,.5],[c,1,0]]));
   return sky('#070a22','#1b1d4f','#4b3a80','#b06aa6')+stars(80,80)+veil(96,70,'#ff9fdc')+veil(122,82,'#9d8bff')+veil(142,66,'#7df0d2')+veil(110,52,'#ffd0ef')+
    ridge(98,30,'#241f4d')+ridge(106,18,'#15143a')+'<rect y="104" width="240" height="26" fill="'+line(['#50407f','#0f1033'])+'"/>'+times(11,i=>ink('M'+r(110+rnd()*100)+' '+(107+i*2)+'h'+r(8+rnd()*24),i%2?'#ffb8e6':'#a5f5df',.8,'opacity=".6"'))+
    path('M186 104l5 -16 5 16ZM196 104l4 -12 4 12ZM176 104l4 -11 4 11Z','#090a20')
  },
  talon:()=>{
   const c=line(['#f4ecff','#b79bff','#6a45d8','#1d0f52'],.35);
   const claw=(x,y,q,t)=>at('translate('+x+' '+y+') rotate('+t+') scale('+q+')',path('M0 0C16 6 26 24 22 58C16 38 6 26 -10 18Z',c,'stroke="#fff" stroke-width=".6"')+ink('M2 5C14 14 20 28 21 46','#fff',.9,'opacity=".8"'));
   return sky('#0b0620','#2a1466','#5b35b8','#130a33')+glow(178,62,74,'#a07dff',.6)+
    times(9,i=>ink('M96 '+(24+i*11)+times(18,j=>'L'+(96+j*8.4)+' '+r(24+i*11-(j>4&&j<14?Math.sin(j*1.3+i*.8)*(9-Math.abs(j-9)):0))),i%2?'#7f63e6':'#c5b2ff',.8,'opacity=".55"'))+
    claw(150,20,1.05,8)+claw(174,14,1.25,2)+claw(200,22,1.05,-6)+times(16,()=>disc(130+rnd()*95,20+rnd()*90,.5+rnd()*.9,'#efe6ff'))+ridge(126,10,'#0a0519')
  },
  reverie:()=>sky('#0d2430','#1f5a5c','#7fc2ab','#f3e2b8')+disc(176,52,24,'#fff9df','opacity=".9"')+glow(176,52,62,'#fff3c6',.6)+clouds(98,'#5ea394')+
    times(150,()=>{const t=rnd()*2*P,q=18+44*rnd()**.6;return disc(174+q*Math.cos(t)*1.25,58+q*Math.sin(t)*.78,.5+rnd()*2,['#eafff8','#8fe8d6','#ffd9a8','#5fb8c4'][rnd()*4|0],'opacity="'+r(.35+rnd()*.6)+'"')})+
    ink('M108 78Q140 40 176 58T236 40','#f4fffa',1,'opacity=".7"')+ink('M112 88Q146 56 180 70T238 58','#b9fff0',.7,'opacity=".6"')+clouds(116,'#1c4a4d')
 };
 const scene=(scenes[id]||scenes.glass)();
 return '<svg class="orbit paint" viewBox="0 0 240 130" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><defs>'+defs+'</defs>'+scene+'</svg>'
}
