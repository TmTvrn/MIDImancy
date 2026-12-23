// The shared space for every Silk voice. Five stereo sends:
//   hall     a large diffuse room whose delay lines drift, so tails shimmer
//            instead of ringing on fixed tones
//   shimmer  an octave above, regenerating into further octaves, fed to the hall
//   chorus   four moving taps, two per side in opposite phase
//   echo     ping-pong dotted eighths and eighths through a soft tape stage
//   dub      long resonant repeats that darken as they return
// Fixed cost whatever the number of notes. No memory allocation while running.
class SilkSpace{
 constructor(bpm,lite=false){
  this.bpm=bpm;this.lite=lite;
  const buf=s=>new Float32Array(Math.max(8,Math.round(sampleRate*s)));
  // Sends arrive in this array: a call with ten numbers would box each one.
  this.input=new Float64Array(10);
  this.echoL=buf(45/bpm);this.echoR=buf(30/bpm);this.dubL=buf(45/bpm);this.dubR=buf(60/bpm);
  this.dubFL=new Band();this.dubFR=new Band();
  this.preL=buf(.0113);this.preR=buf(.0137);
  // Input diffusion: four all-pass stages per side.
  this.ap=[.00313,.00731,.01493,.02617,.00353,.00811,.01677,.02971].map(buf);
  this.apGain=Float64Array.from([.72,.7,.64,.6,.72,.7,.64,.6]);
  // Eight unequal lines joined by an energy-preserving transform. Four of them
  // are read at a moving point, which needs spare room before the write head.
  this.room=[.0371,.0443,.0541,.0647,.0763,.0859,.0997,.1129].map(buf);
  this.at=new Int32Array(8);this.apAt=new Int32Array(8);this.heads=new Int32Array(6);
  this.z=new Float64Array(8);this.lp=new Float64Array(8);this.hp=new Float64Array(8);
  this.wob=new Float64Array(4);this.wobStep=new Float64Array(4);
  this.decay=Float64Array.from(this.room,d=>Math.pow(.001,d.length/(sampleRate*4.3)));
  this.lengths=Int32Array.from([this.echoL,this.echoR,this.dubL,this.dubR,this.preL,this.preR],d=>d.length);
  // Pitch shifter: two read heads cross-fade while they catch up on the writer.
  this.span=Math.round(sampleRate*.163);
  this.up=[new Float32Array(this.span+4),new Float32Array(this.span+4)];
  // Chorus delay.
  this.pool=Math.ceil(.036*sampleRate);this.choL=new Float32Array(this.pool);this.choR=new Float32Array(this.pool);
  this.air=1-Math.exp(-TAU*8200/sampleRate);this.loopCut=1-Math.exp(-TAU*105/sampleRate);
  this.roll=1-Math.exp(-TAU*170/sampleRate);this.tape=1-Math.exp(-TAU*4300/sampleRate);
  this.sheen=1-Math.exp(-TAU*5200/sampleRate);
  this.reset()
 }
 reset(){
  this.tick=this.left=this.right=this.eL=this.eR=this.hpL=this.hpR=this.dL=this.dR=0;
  this.upAt=this.choAt=0;this.upL=this.upR=this.sL=this.sR=this.cutL=this.cutR=0;
  this.dubFL.x=this.dubFL.y=this.dubFR.x=this.dubFR.y=0;
  this.dubFL.tune(1150,1.7);this.dubFR.tune(1480,1.7);
  for(const d of [this.echoL,this.echoR,this.dubL,this.dubR,this.preL,this.preR,this.choL,this.choR,
   ...this.ap,...this.room,...this.up,this.at,this.apAt,this.heads,this.z,this.lp,this.hp,this.wob,this.wobStep,this.input])d.fill(0)
 }
 flush(){
  this.eL=tiny(this.eL);this.eR=tiny(this.eR);this.hpL=tiny(this.hpL);this.hpR=tiny(this.hpR);
  this.dL=tiny(this.dL);this.dR=tiny(this.dR);this.sL=tiny(this.sL);this.sR=tiny(this.sR);
  this.upL=tiny(this.upL);this.upR=tiny(this.upR);this.cutL=tiny(this.cutL);this.cutR=tiny(this.cutR);
  const a=this.dubFL,b=this.dubFR;a.x=tiny(a.x);a.y=tiny(a.y);b.x=tiny(b.x);b.y=tiny(b.y);
  const lp=this.lp,hp=this.hp,z=this.z;for(let n=0;n<8;n++){lp[n]=tiny(lp[n]);hp[n]=tiny(hp[n]);z[n]=tiny(z[n])}
 }
 // Slow movement, updated every 64 samples: hall lines and dub filters.
 drift(i){
  const t=i/sampleRate,w=this.wob,d=this.wobStep,deep=sampleRate*.00021;
  for(let k=0;k<4;k++){
   const to=deep*(1.15+sine(t*(.43+.117*k)+.27*k));
   if(i===0)w[k]=to;d[k]=(to-w[k])/64
  }
  this.dubFL.tune(920+680*(.5+.5*sine(t*.17)),1.7);
  this.dubFR.tune(1120+760*(.5+.5*sine(t*.11+.31)),1.7)
 }
 next(){
  const s=this.input,at=this.heads,i=this.tick++;
  if((i&63)===0)this.drift(i);
  // Echo. Each side repeats into the other through a gentle tape stage.
  const ea=at[0],eb=at[1];
  this.eL+=this.tape*(this.echoL[ea]-this.eL);this.eR+=this.tape*(this.echoR[eb]-this.eR);
  const el=this.eL,er=this.eR,fl=s[7]+.44*er,fr=s[6]+.40*el;
  this.echoL[ea]=fl/Math.sqrt(1+.5*fl*fl);this.echoR[eb]=fr/Math.sqrt(1+.5*fr*fr);
  // Dub.
  const da=at[2],db=at[3],dl=this.dubL[da],dr=this.dubR[db];
  this.dL=this.dubFL.sample(dl)*.7+dl*.2;this.dR=this.dubFR.sample(dr)*.7+dr*.2;
  this.dubL[da]=drive(s[9]+.52*this.dR);this.dubR[db]=drive(s[8]+.49*this.dL);
  // Chorus. The taps of the two sides move in opposite directions, so the
  // image opens without the mono sum combing.
  const n=this.pool,cl=this.choL,cr=this.choR,h=this.choAt,t=i/sampleRate;
  cl[h]=s[4];cr[h]=s[5];
  const u=sine(t*.513),q=sine(t*.831+.19),ms=sampleRate*.001;
  let a1=h-ms*(7.1+2.3*u),a2=h-ms*(15.7-1.9*q),b1=h-ms*(8.3-2.3*u),b2=h-ms*(14.3+1.9*q);
  if(a1<0)a1+=n;if(a2<0)a2+=n;if(b1<0)b1+=n;if(b2<0)b2+=n;
  let j=a1|0,k=j+1===n?0:j+1;const c1=cl[j]+(a1-j)*(cl[k]-cl[j]);
  j=a2|0;k=j+1===n?0:j+1;const c2=cr[j]+(a2-j)*(cr[k]-cr[j]);
  j=b1|0;k=j+1===n?0:j+1;const c3=cr[j]+(b1-j)*(cr[k]-cr[j]);
  j=b2|0;k=j+1===n?0:j+1;const c4=cl[j]+(b2-j)*(cl[k]-cl[j]);
  this.choAt=h+1===n?0:h+1;
  const wl=.8*c1+.55*c2,wr=.8*c3+.55*c4;
  // Shimmer: read the last 163 ms at double speed through two raised-cosine
  // windows, half a window apart, and regenerate through a soft top.
  let pl=0,pr=0;
  if(!this.lite){
   const m=this.span,ul=this.up[0],ur=this.up[1],w=this.upAt;
   const x=2*w>=m?2*w-m:2*w,y=x+(m>>1)>=m?x+(m>>1)-m:x+(m>>1);
   // Distance from the write head gives the window phase of each reader.
   let g=x-w;if(g<=0)g+=m;const e=.5-.5*sine(g/m+.25);
   pl=e*ul[x]+(1-e)*ul[y];pr=e*ur[x]+(1-e)*ur[y];
   this.upL+=this.sheen*(pl-this.upL);this.upR+=this.sheen*(pr-this.upR);
   pl=this.upL;pr=this.upR;
   this.cutL+=.035*(s[2]+.46*pr-this.cutL);this.cutR+=.035*(s[3]+.46*pl-this.cutR);
   ul[w]=s[2]+.46*pr-this.cutL;ur[w]=s[3]+.46*pl-this.cutR;
   this.upAt=w+1===m?0:w+1
  }
  // Hall input: low cut, short pre-delay, then diffusion.
  this.hpL+=this.roll*(s[0]-this.hpL);this.hpR+=this.roll*(s[1]-this.hpR);
  const pa=at[4],pb=at[5];let p=this.preL[pa],r=this.preR[pb];
  this.preL[pa]=s[0]-this.hpL+.22*el+.2*this.dL+.16*wl+1.7*pl;
  this.preR[pb]=s[1]-this.hpR+.22*er+.2*this.dR+.16*wr+1.7*pr;
  const early=p,earlyR=r,ap=this.ap,ai=this.apAt,ag=this.apGain;
  for(let c=0;c<4;c++){
   const d=ap[c],o=ai[c],g=ag[c],x=d[o],y=p-g*x;d[o]=y;p=x+g*y;ai[c]=o+1===d.length?0:o+1
  }
  for(let c=4;c<8;c++){
   const d=ap[c],o=ai[c],g=ag[c],x=d[o],y=r-g*x;d[o]=y;r=x+g*y;ai[c]=o+1===d.length?0:o+1
  }
  const z=this.z,ix=this.at,lp=this.lp,hp=this.hp,room=this.room,wob=this.wob,ws=this.wobStep;
  for(let c=0;c<8;c++){
   const d=room[c],len=d.length;let o=ix[c],x;
   if(c&1){
    // Read a little after the oldest sample, at a point that moves.
    const f=wob[c>>1]+=ws[c>>1],v=f|0;o+=v;if(o>=len)o-=len;
    const o2=o+1===len?0:o+1;x=d[o]+(f-v)*(d[o2]-d[o])
   }else x=d[o];
   lp[c]+=this.air*(x-lp[c]);hp[c]+=this.loopCut*(lp[c]-hp[c]);
   z[c]=(lp[c]-hp[c])*this.decay[c]
  }
  const h0=z[0]+z[1],h1=z[0]-z[1],h2=z[2]+z[3],h3=z[2]-z[3],h4=z[4]+z[5],h5=z[4]-z[5],h6=z[6]+z[7],h7=z[6]-z[7],g=.35355339059;
  room[0][ix[0]]=g*(h0+h2+h4+h6)+p;room[1][ix[1]]=g*(h1+h3+h5+h7)-r;
  room[2][ix[2]]=g*(h0-h2+h4-h6)-p;room[3][ix[3]]=g*(h1-h3+h5-h7)+r;
  room[4][ix[4]]=g*(h0+h2-h4-h6)+r;room[5][ix[5]]=g*(h1+h3-h5-h7)+p;
  room[6][ix[6]]=g*(h0-h2-h4+h6)-r;room[7][ix[7]]=g*(h1-h3-h5+h7)-p;
  for(let c=0;c<8;c++){const o=ix[c]+1;ix[c]=o===room[c].length?0:o}
  const lengths=this.lengths;
  for(let c=0;c<6;c++){const o=at[c]+1;at[c]=o===lengths[c]?0:o}
  this.left=.35*(z[0]+z[2]-z[5]+z[6])+.07*early+.25*p+.62*el+.5*this.dL+wl;
  this.right=.35*(z[1]-z[3]+z[4]+z[7])+.07*earlyR+.25*r+.62*er+.5*this.dR+wr
 }
}
