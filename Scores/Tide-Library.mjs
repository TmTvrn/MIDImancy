// The Tide Library • 105 BPM. Run node Scores/Tide-Library.mjs from the repo root.
// Positions are sixteenths. The original performances and MIDI are never overwritten.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const R=48000,BPM=105,N=R*40,step=R*15/BPM,T=x=>Math.round(x*step);
const src=['osc','bank','voicing','voice','tones-keys','tones-air','tones-low','pocket','orbit-space','rework','phonemes'].map(x=>fs.readFileSync('src/'+x+'.js','utf8')).join('\n');
const {SilkVoice,silkBank,PhonemeVoice,Pocket,Band,OrbitSpace,Rework,ramp,sine,clip}=new Function('sampleRate',src+';return {SilkVoice,silkBank,PhonemeVoice,Pocket,Band,OrbitSpace,Rework,ramp,sine,clip}')(R);
const {sin,cos,exp,PI,tanh,sqrt}=Math,tau=2*PI,hz=m=>440*2**((m-69)/12);
let seed=57119,serial=0;
function noise(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1}
const stereo=()=>[new Float32Array(N),new Float32Array(N)];
const kick=stereo(),bass=stereo(),kit=stereo(),hands=stereo(),keys=stereo(),solo=stereo(),air=stereo(),mouth=stereo(),print=stereo(),echo=stereo(),room=stereo();
const side=new Float32Array(N);
function put(bus,j,l,r,pan,send=0,space=0){
 if(j<0||j>=N)return;
 const a=l*sqrt(1-pan),b=r*sqrt(1+pan);
 bus[0][j]+=a;bus[1][j]+=b;
 if(send){echo[0][j]+=a*send;echo[1][j]+=b*send}
 if(space){room[0][j]+=a*space;room[1][j]+=b*space}
}
const dir='Samples/Glasshouse/WAV/',files=fs.readdirSync(dir),cache={};
function read(id){
 if(cache[id])return cache[id];
 const file=files.find(n=>parseInt(n)===id);
 const bytes=execFileSync('ffmpeg',['-v','error','-i',dir+file,'-ar','48000','-ac','2','-f','f32le','-'],{maxBuffer:12e6});
 return cache[id]=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4)
}
function sample(bus,id,t,note,amp,pan=0,len=120,send=0,space=.4,o={}){
 const y=read(id),end=y.length/2-2,speed=2**(note/12),dur=T(len),start=T(t);
 let at=o.reverse?end-(o.offset||0)*R:(o.offset||0)*R;
 const att=(o.attack??.0007)*R,rel=Math.min((o.release??.048)*R,dur*.45);
 for(let i=0;i<dur&&at>=0&&at<end+1;i++){
  const sec=i/R,bend=(o.bend||0)*exp(-26*sec)+(o.vib||0)*sin(31*sec)*clip((sec-.09)*4)+(o.fall||0)*(i/dur)**5;
  const f=at|0,u=at-f,k=f*2;
  const env=amp*clip(i/att)*clip((dur-i)/rel)*clip(Math.min(end-at+1,at+2)/26);
  const p=pan+(o.move||0)*i/dur;
  put(bus,start+i,env*(y[k]+(y[k+2]-y[k])*u),env*(y[k+1]+(y[k+3]-y[k+1])*u),p,send,space);
  at+=(o.reverse?-1:1)*speed*2**(bend/12)
 }
}
function synth(bus,name,t,pitch,len,v,g,pan,send,space,settings,shape={}){
 const patch=silkBank.find(p=>p.id===name),slot=patch.settings.map((x,i)=>(settings?.[i]??x)/100);
 const inst=new SilkVoice(),at=T(t);inst.bpm=BPM;
 inst.begin([0,0,pitch,v,0,shape],patch,slot,T(len),++serial,0,null);inst.blend=1;
 for(let i=0;i+at<N&&!inst.dead;i++){
  inst.next(null,i+at,true);
  put(bus,i+at,inst.left*g,inst.right*g,pan,send,space)
 }
}
function sing(t,pitch,len,words,g,pan,send,throat){
 const v=new PhonemeVoice(),dur=T(len);
 v.sing(words.split(' '),pitch,dur,93,{air:35,formant:throat,vibrato:50});
 for(let i=0;i<dur;i++){
  const x=g*tanh(v.next()*2.6);
  put(mouth,T(t)+i,x,x,pan,send,.8)
 }
}
// The old library. Water, paper and a small sound on the far right.
sample(air,1,0,0,.61,0,32,.07,.44);
sample(air,6,0,0,.15,.32,24,0,.56,{attack:.16,release:1.2});
sample(air,22,.1,-2,.18,-.53,12,.07,.32);
sample(hands,21,5.76,1,.18,.35,5,.28,.24);
sample(air,19,11.52,-5,.15,.6,33,.08,.84,{move:-1.12,release:1.6});
sample(air,2,23,0,.42,-.2,9,.16,.5);
sample(air,4,116,0,.28,.28,17,.19,.65,{offset:1.23,release:.55});
sample(air,6,126,-5,.13,-.38,34,.2,.51,{attack:.38,release:.48});
sample(air,22,135,-7,.2,.56,15,.21,.3);
sample(air,2,151,3,.49,.28,9,.14,.3);
sample(air,19,154,-3,.19,-.56,27,.05,.53,{move:1,release:.72});
sample(air,5,223.8,0,.46,0,50,.06,.57);
sample(air,6,242,-1,.18,.36,34,.14,.4,{attack:.8,release:1});
sample(air,20,250,-4,.19,-.35,24,.11,.23,{release:.7});
// Brush up through an electric piano voicing, with a high harmonic lagging behind.
function comp(t,notes,d,g,roll=.062){
 notes.forEach((n,i)=>{
  const j=t+roll*i;
  synth(keys,'opal',j,n,d-i*roll,73+i*2,g,-.32+i*.13,.07,.56,[62,51,38,0,44,52,14]);
  if(i===notes.length-1)sample(keys,7,j+.04,n-67,g*.17,.29,Math.min(5,d),.12,.48,{release:.19})
 })
}
const color=[[55,62,66,71],[52,59,64,69],[55,60,64,71],[57,63,67,72]];
comp(.33,[55,59,62,66],11,.84,.21);comp(12.82,[54,59,64,69],3.4,.78);
comp(16,[52,59,62,67],8.6,.69,.16);comp(25.78,[54,57,63,67],4.2,.81);
for(const b of [2,4,6,8,10,12,14]){
 const j=b*16,idx=b===14?2:b===8?2:b===6||b===12?2:0;
 for(let a=0;a<2;a++){
  const t=j+16*a,ix=(idx+a)%4,ns=color[ix],br=b===8;
  if(b===14&&a===1){comp(t+1.9,[55,59,62,64,69],15,.77,.18);continue}
  comp(t+(br?.09:-.24),ns,br?10.8:4.8,.71,br?.20:.057);
  if(b!==14&&!br){
   comp(t+(a?6.18:6.54),ns.slice(1),1.43,.65,.034);
   comp(t+(a?10:11.12),a?[57,62,66]:ns,2.4,.66,.049)
  }
  if(b>2&&b!==8&&b!==14)for(const n of ns.slice(0,3))
   synth(keys,'nacre',t-.77,n,13.6,68,.32,(n%4-1.5)*.28,0,.68,[41,72,34,0,45]);
 }
}
for(const [t,n,d] of [[.18,52,24],[5.82,71,18],[16.1,67,10],[130,60,17],[143,63,12],[222.4,60,35],[226,67,32],[236,71,23],[240,76,19]]){
 synth(air,'halo',t,n,d,69,.61,-.16,0,.8,[45,72,60,0,48])
}
// Duath V3's E–A–Bb–B pickup, split between an open and a fretted string.
function nylon(t,n,d,g,pan=-.16,send=.21,bend=0){
 const id=n<67?8:9;
 sample(solo,id,t,n-(id===8?64:69),g,pan,d,send,.51,{bend,vib:.05,release:.068})
}
function wood(t,n,d,g,pan=.28,send=.22){
 const id=n<69?10:11;
 sample(solo,id,t,n-(id===10?65:72),g,pan,d,send,.51,{release:.1})
}
function flute(t,n,d,g,bend=0,send=.33,pan=.08){
 const id=n>=75&&d<2.2?14:13;
 sample(solo,id,t-.075,n-(id===14?76:69),g,pan,d+.12,send,.83,{bend,fall:d>3?-.34:0,attack:.021,release:.072,vib:.13});
}
for(const [t,n,d,g] of [[2,64,5,.48],[7.12,69,2.2,.59],[9.06,70,1.16,.57],[10.22,71,5.45,.71],[17.86,74,3,.41],[21,71,3,.38],[23.94,67,2,.4]])nylon(t,n,d,g,-.18,.28,-.13);
for(const [t,n,d] of [[14.1,78,1.42],[16,76,5],[22,71,1.68],[24,69,3.5]])flute(t,n,d,.31,-.42);
for(const [i,n] of [51,52,54,55,57,59,60,62,63].entries()){
 const t=23.04+i+.024*sin(i*1.6);
 wood(t,n,1.43,.21+i*.027,-.58+.12*i,.08);
 if(i>2)nylon(t+.03,n,1.13,.37,-.2,.11)
}
// Hand the same chorus between nylon, tuned wood and a breathy lead.
for(const b of [64,160]){
 const last=b===160;
 const motif=[[0,71,5.64],[5.95,64,1.94],[8.14,69,3.68],[12.04,70,1.88],[13.95,71,2.73],
  [17.05,69,2.67],[20,67,1.81],[22,66,5.6],[28,76,3.26],[31.9,67,1.96],
  [34.07,69,1.7],[36.02,71,1.95],[38.17,72,3.65],[42.07,71,2.88],[45,69,1.95],[47,67,1],
  [48.1,66,4.52],[53,67,1.98],[55.05,64,1.94],[57.34,63,2.12],[60.02,66,2.78]];
 for(let [i,n,d] of motif){
  if(last&&i>=42)continue;
  const at=b+i;
  if(i<16||i>=32&&i<48){
   nylon(at,n,d+.12,last?.61:.75,-.14,.19,i===13.95?-.46:-.09);
   if(i!==5.95)wood(at+.065,n,d,last?.42:.3,.34,.13)
  }
  if(i>=16&&i<32||i>=48||last&&i!==5.95){
   const high=last&&i<16?12:0;
   flute(at+.055,n+high,d,high?.29:.45,d>3?-.76:-.18,i===28?.74:.23)
  }
  if(i===0||i===28||i===38.17)sample(keys,12,at+.09,n-76,.33,.4,d+2,.35,.6)
 }
}
for(const [t,n,d,b] of [[43,76,2,-.7],[46,78,1.42,-.5],[48,81,4,-1.3],[53.07,79,1,0],[54.22,78,2.1,0],[56,76,4,-.3],[136,76,2,-.6],[138,78,.8,0],[139,79,3,-.3],[202,71,9.6,.21],[212,67,1.53,0],[214,66,1.5,0],[216,69,3.1,-.55],[219,71,2.2,0],[221.1,74,2.9,-.78],[224,79,5.5,-.33],[230.22,74,10.9,-.88]])
 flute(t,n,d,.41,b,.36,-.02);
for(const [t,n,d] of [[201.8,71,8],[211.72,67,2],[214.02,66,1.85],[220.91,63,2.6],[224,67,5],[230.25,62,8],[240.18,64,6],[246,69,1.5],[247.56,70,.83],[248.45,71,8]])
 nylon(t,n,d,.66,-.2,.27);
for(const [t,n,g] of [[223.92,60,.28],[224.27,67,.26],[224.61,71,.27],[225.1,76,.4],[230.1,74,.32],[238,76,.28],[249,83,.17]])sample(air,12,t,n-76,g,.36,19,.31,.71);
// Syncopated rhythm section. The ringing note and the sub release separately.
const drum=new Pocket(BPM,{punch:48,tail:58,duck:85});
function thump(t,g=1){
 const at=T(t);drum.reset();drum.kick(31,102);
 let lp=0;
 for(let i=0;i<R*.44;i++){
  const s=i/R;lp+=.46*(noise()-lp);
  const x=g*(1.14*drum.next()+.18*lp*exp(-370*s)+.11*sin(tau*(103*s+.34*(1-exp(-230*s))))*exp(-48*s));
  put(kick,at+i,x,x,0);side[at+i]=Math.max(side[at+i],g*clip(s*580)*exp(-15*Math.max(0,s-.032)))
 }
}
function skin(t,g,pan=0,pitch=1,send=.035){
 const at=T(t),ring=new Band(),hiss=new Band();ring.tune(1300,1.6);hiss.tune(5900,1.08);
 let z=0;
 for(let i=0;i<R*.38;i++){
  const s=i/R*pitch,w=noise(),r=ring.sample(w),h=hiss.sample(w);
  const body=.48*sin(tau*(182*s+.68*(1-exp(-134*s))))*exp(-22*s)+.17*sin(tau*347*s)*exp(-29*s);
  const snap=exp(-19*s)+.27*exp(-270*Math.abs(s-.011))+.19*exp(-380*Math.abs(s-.019));
  const x=g*.56*tanh(1.5*(body+snap*(.45*r+.76*h+.14*(w-z))))*Math.min(1,i/14);
  put(kit,at+i,x,x,pan,send,.52);z=w
 }
 sample(kit,21,t+.024,5,g*.18,-.25,.8,0,.2)
}
function hat(t,g,long,pan){
 const at=T(t);let lp=0;
 for(let i=0;i<(long?.35:.09)*R;i++){
  const s=i/R,w=noise();lp+=.62*(w-lp);
  const x=g*((w-lp)*.62+.117*sin(tau*7604*s+1.59*sin(tau*5349*s)))*exp(-(long?23:93)*s)*Math.min(1,i/26);
  put(kit,at+i,x,x,pan,0,.26);
 }
}
function pluck(t,n,d,g,slide=0){
 let ph=0;const f=hz(n),size=T(d),at=T(t),filter=new Band();
 for(let i=0;i<size;i++){
  const sec=i/R,u=i/size,env=clip(i/134)*clip((size-i)/940)*(.72+.28*exp(-22*sec));
  const w=f*2**((slide*exp(-36*sec)+.43*exp(-115*sec))/12)/R;
  if(!(i&15))filter.tune(f*(3.2+13.6*exp(-24*sec)),1.72);
  const a=sin(tau*ph),b=sin(2*tau*ph);
  const raw=.46*ramp(ph,w)+.28*b+.12*sin(3*tau*ph);
  const color=filter.sample(raw);
  const x=g*.29*env*tanh(1.53*(a+.29*b+.49*color+.56*filter.lp));
  put(bass,at+i,x,x,0);
  ph=(ph+w)%1
 }
 sample(bass,15,t+.008,n-40,.17*g,0,d+.12,0,.17,{release:.064})
}
const roots=[40,35,40,37,40,37,33,35,33,35,40,37,33,35,36];
for(let b=0;b<15;b++){
 const j=b*16,r=roots[b],light=b<2||b===8||b===9||b===14;
 const beat=b===10?[0,4,8,12]:b===11?[0,4,6.92,8,12]:b===12?[0,4,7.38,8,12]:b===0?[]:b===1?[0,6.11]:b===8?[0,10]:b===9?[0,6.1,8]:b===14?[0]:b===7||b===13?[0,3,6.12,8]:b%2?[0,3.12,6,8,11.05,14]:[0,3.08,6.03,8,10.56,14.1];
 for(const j1 of beat)thump(j+j1,j1%4===0?(j1===0?1:.87): j1===3.12||j1===3.08?.59:.78);
 if(!light){
  skin(j+4.088,.86,-.02,.98);
  if(b!==7&&b!==13)skin(j+12.086,.94,.04,1.02,b%2?.18:.07);
  if(!(b%2))skin(j+9.17,.21,-.26,1.13);
  if(b%2&&b!==13)skin(j+2.91,.22,.22,1.08);
  if(b===3||b===11)skin(j+15.64,.29,.16,1.13)
 }else if(b===8||b===9)skin(j+8.12,.67,.04,.8,.44);
 if(b<14)for(const [i,vel] of [[.12,.13],[2.02,.38],[3.23,.11],[5.14,.13],[6.04,.43],[7.21,.16],[8,.15],[10.07,.4],[11.18,.13],[13.17,.16],[14.04,.39],[15.2,.13]]){
  if((b===7||b===9||b===13)&&i>10||b===0&&i<8)continue;
  const g=vel*(light?.42:1)*(1+.12*noise());
  hat(j+i+.025*noise(),g,i===6.04||i===14.04&&b%2===0,-.26+.13*noise());
  if(i%2<.5)sample(hands,18,j+i+.092,noise()*2-3,g*.51,.46,1.4,.05,.37)
 }
 if(b===14)continue;
 for(const [i,k,g] of [[1.08,17,.24],[3.91,16,.17],[5.23,16,.27],[7.14,17,.19],[9.16,16,.24],[10.01,17,.31],[11.59,16,.18],[14.09,16,.29],[15.23,17,.21]]){
  if(i>9&&(b===7||b===9||b===13)||b===0&&i<7||b%2===0&&i===3.91)continue;
  sample(hands,k,j+i+noise()*.044,(k===16?.13:2.8)+noise()*.27,g*(light?1.14:.84),k===16?-.38:.31,3.1,i>14?.42:.06,.45)
 }
 if(b===0)continue;
 const notes=light?b===1?[[0,0,5],[6,7,1],[9,0,2]]:[[0,0,6],[7.22,12,1],[10,7,2.8]]:b%2?
  [[0,0,2],[2.16,12,.78],[3,0,1.4],[5.8,0,1.04],[7.04,7,.84],[8,0,2],[10.21,12,1.5],[13,7,.8],[14,0,1.53]]:
  [[0,0,2.55],[3.15,0,.74],[5.09,7,.83],[6,0,1.6],[8,0,1.6],[10.04,12,.8],[11.1,7,1.1],[13.1,0,.82],[14,roots[b+1]-r+2,.86],[15.06,roots[b+1]-r+1,.79]];
 for(let [i,n,d] of notes){
  if((b===7||b===13||b===9)&&i>10)continue;
  pluck(j+i,r+n,d,i%4===0?1:n===12?.58:.78,i===0&&b%2?1.22:0)
 }
}
pluck(224,36,9.8,.95);pluck(235.12,43,2.3,.51);pluck(238.03,35,1.77,.6);pluck(240,36,14,.74);
for(const [t,g,pit] of [[29,.36,1.2],[30.03,.52,1.05],[31.44,.32,1.18],[123.08,.65,1.1],[124,.81,.94],[124.72,.38,1.1],[125.48,.5,1.11],[126.72,.28,.77],[154.12,.42,1.08],[155,.44,1.05],[156.1,.58,.96],[157.1,.61,1.03],[157.65,.34,1.21],[158.08,.74,1.16],[219.06,.51,1.06],[220.06,.82,1],[220.75,.38,.92],[221.33,.51,.82],[222.06,.68,.75]])
 skin(t,g,.31*sin(4*t),pit,t>218?.22:.09);
// An answering line. Leave breaths in the chatter, then print back the last syllables.
for(const [t,n,d,syll,g,p,amt,f] of [
 [26.2,57,2,'h aa',.19,-.34,.47,57],[28.15,59,2.6,'l iy',.23,.13,.48,48],
 [39.03,52,1.38,'d ah',.2,-.35,.25,26],[40.62,55,1.09,'y ae',.23,.26,.19,44],[42,59,1.14,'w oo',.28,.16,.31,51],
 [128.14,52,3.73,'m aa',.34,-.13,.27,35],[132.03,55,1.8,'d ih',.3,.13,.13,57],
 [134.2,59,2.1,'y aa',.36,-.04,.45,51],[142.55,54,1.14,'d eh',.27,-.1,.26,43],
 [144,51,2.66,'w ah',.35,.22,.12,24],[147.04,54,1.33,'d ih',.27,.17,.08,49],
 [149,57,2.43,'l iy',.34,-.26,.44,59],[152.01,59,2.1,'y aa',.28,.12,.45,61],
 [209.32,59,2,'h aa',.18,-.35,.31,50],[213,57,2,'l iy',.2,.21,.34,36]])sing(t,n,d,syll,g*1.39,p,amt,f);
for(const [b,prefix] of [[32,0],[48,-3],[80,-3],[112,-5],[160,0],[176,-3],[208,-5]]){
 for(const [i,n,d,v] of [[.09,52,1.1,78],[1.16,64,.66,94],[2.1,59,.74,78],[5.12,52,1.36,98],[7.2,64,.65,73],[9.13,59,1.8,91],[12.8,52,.8,74],[14.12,55,1.4,86]]){
  if((b>48&&i<5)||(b>=208||b===112)&&i>10||b===48&&i>=5&&i<12)continue;
  synth(mouth,'mycelium',b+i,n+prefix,d,v,b<64?.71:.40,.35*sin(i),.22,.28,[67,78,12,0,43,58,34],{bend:i===9.13?-260:0})
 }
}
for(const [t,n,d] of [[31.4,71,.62],[34.66,76,.8],[36.11,79,1.8],[46.16,66,1.21],[59.2,59,.88],[60.1,62,.83],[61.13,64,1.31],[92.07,71,1.17],[126.2,75,1.8],[151.82,75,.58],[152.47,76,.59],[153.12,78,.9],[154.04,81,2.04],[187.08,71,.91],[193.07,76,1.41]])
 synth(mouth,'tachyon',t,n,d,78,.73,-.38*cos(t),.48,.41,[57,65,19,0,50,48,23],{bend:-115});
// Reverse pre-echo, time-compressed replies and pitched repeats, in stereo.
function cut(bus,from,to,len,ratio,g,pan,send=.17){
 const at=T(from),size=T(len),dest=T(to);
 for(let i=0;i<size;i++){
  const ptr=at+Math.round(i*ratio);
  if(ptr<0||ptr>=N)continue;
  const a=g*clip(i/198)*clip((size-i)/435);
  put(print,dest+i,a*bus[0][ptr],a*bus[1][ptr],pan,send,.49)
 }
}
cut(solo,10.34,29.13,2.83,-.69,.46,.46);
cut(solo,66.5,60.3,3.74,-.72,.42,-.32);
cut(solo,93.35,94.71,1.8,.79,.29,-.63);
cut(solo,121.3,123.65,3.48,-1.31,.51,.39);
cut(mouth,128.18,127.05,.94,1.65,.51,.31);
for(let i=0;i<5;i++)cut(mouth,134.36,139.7+.55*i,.49,1.1-.11*i,.59-i*.047,.52*cos(i*2),.29);
cut(mouth,149.1,151.37,.56,1.6,.74,-.63);
cut(mouth,154.08,155.56,2.9,-.86,.6,-.4);
cut(solo,162.2,157.76,2.25,-1.03,.65,.27);
cut(solo,222.66,222.59,1.33,.49,.4,.46);
cut(solo,230.6,233.34,3.13,1.5,.27,-.41,.33);
// Offbeat broken chords, breath pickups and an opening hi-hat on the return.
for(const [j,n] of [[167,76],[174.5,78],[178.21,79],[181.08,78],[186.08,76],[193.87,74],[197.19,76],[199.74,79],[203.1,78],[209.03,75]]){
 sample(keys,12,j,n-76,.25,-.41,2.5,.28,.63,{release:.13});
}
for(const [j,n,d,v,bend] of [[72,76,2.6,.17,-.36],[76.16,78,1.47,.2,-.4],[78.1,79,3.14,.21,-.2],[84,74,1.45,.22,0],[86,71,4,.22,-.22],[142.2,81,2,.21,-1.4],[155.28,83,2.48,.16,-2.1],[202.04,79,4.05,.31,-1.35],[206.19,78,1.74,.33,-.4],[208.16,76,2,.31,-.35],[210.09,75,2.33,.25,-.4]])
 flute(j,n,d,v,bend,.52,-.37);
for(let j=162;j<217;j+=4)hat(j+.05,.28,true,.46);
for(let j=0;j<6;j++){
 const pos=118.56+j*.73;
 cut(solo,116.94,pos,.65,.6+j*.19,.17+j*.034,-.73+.25*j,.42);
}
cut(solo,175.2,179.52,1.17,-.72,.48,.57,.42);
cut(mouth,152.1,158.6,1.2,.52,.63,-.51,.36);
cut(mouth,132.17,203.12,.86,.75,.48,.48);
cut(mouth,132.17,203.99,.52,1.27,.48,-.41);
cut(mouth,134.24,204.51,1.31,1.52,.44,.2);
cut(kit,220.58,218.02,1.97,-.37,.54,-.3,.12);
// Parallel processing, filtered stereo throws and a short room into a longer hall.
const echoFx=new OrbitSpace(R,BPM,{room:.21,hall:.44,beats:.75,delay:.92,feedback:.59,tone:.52,motion:.2});
const hall=new OrbitSpace(R,BPM,{room:.39,hall:.64,delay:0,feedback:0,motion:0,tone:.57});
const grain=new Rework({crunch:.43,phaser:.47,comb:.28,shift:0});
const drumSat=new Rework({crunch:.25});
const chan={kick,bass,kit,hands,keys,solo,air,mouth,print,echo,room};
function filter(bus,f,kind){
 for(const lane of bus){
  const filter=new Band();filter.tune(f,.707);
  for(let i=0;i<N;i++){const x=lane[i],bp=filter.sample(x);lane[i]=kind==='hp'?x-bp-filter.lp:filter.lp}
 }
}
for(const [bus,f] of [[air,112],[keys,126],[solo,144],[mouth,149],[hands,112],[kit,93],[print,159],[echo,211],[room,230],[bass,28]])filter(bus,f,'hp');
filter(echo,7000,'lp');filter(room,8200,'lp');
const out=new Float32Array(N*2);
const smooth=(x,a,b)=>{const k=clip((x-a)/(b-a));return k*k*(3-2*k)};
let follow=.01;
for(let i=0;i<N;i++){
 const u=i/step,duck=side[i];
 if(!(i%128))grain.configure({shift: u>=125&&u<159?18*sin(.42*u):0,comb:.22+.45*smooth(u,128,155)*(1-smooth(u,155,160))});
 const dip=smooth(u,113,127)*(1-smooth(u,152,161));
 grain.next(mouth[0][i]+print[0][i],mouth[1][i]+print[1][i]);
 drumSat.next(kit[0][i]+hands[0][i],kit[1][i]+hands[1][i]);
 echoFx.process(echo[0][i],echo[1][i]);hall.process(room[0][i],room[1][i]);
 for(let c=0;c<2;c++){
  const late=(c?echoFx.right:echoFx.left)-echo[c][i],early=(c?hall.right:hall.left)-room[c][i];
  const drums=.74*(kit[c][i]+hands[c][i])+.37*(c?drumSat.right:drumSat.left);
  const fx=.65*(c?grain.right:grain.left)+.55*(mouth[c][i]+print[c][i]);
  const field=.72*keys[c][i]+.80*air[c][i]+.91*solo[c][i]+fx*(1+.33*dip)+.96*late+.92*early;
  out[2*i+c]=.71*kick[c][i]+bass[c][i]*(1-.47*duck)+drums+.85*field*(1-.17*duck)
 }
 const peak=Math.max(Math.abs(out[i*2]),Math.abs(out[i*2+1]));
 follow+=(peak-follow)*(peak>follow?.005:.00021);
 const gain=1.35*(1-smooth(u,257,280))*Math.min(1,(.42/follow)**.42);
 for(let c=0;c<2;c++)out[2*i+c]=.94*tanh(gain*out[2*i+c])
}
for(const [id,b] of Object.entries(chan)){
 let sq=0,max=0;for(const x of b[0]){sq+=x*x;max=Math.max(max,Math.abs(x))}
 console.log(id,'rms',sqrt(sq/N).toFixed(3),'pk',max.toFixed(3))
}
if(!out.every(Number.isFinite))throw Error('Invalid master');
fs.mkdirSync('renders',{recursive:true});
const path='renders/The-Tide-Library';
execFileSync('ffmpeg',['-v','error','-y','-f','f32le','-ar',String(R),'-ac','2','-i','pipe:0','-af','highpass=f=23,alimiter=limit=0.86:attack=4:release=75:level=0:latency=1','-metadata','title=The Tide Library','-c:a','pcm_s24le',path+'.wav'],{input:Buffer.from(out.buffer)});
execFileSync('ffmpeg',['-v','error','-y','-i',path+'.wav','-c:a','libmp3lame','-b:a','320k',path+'.mp3']);
