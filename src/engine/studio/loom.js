// The processor behind every sound on the page. It keeps time, starts notes, smooths
// the six controls and joins the instruments: the V4 or concert voices here, the Silk
// rack, and Boost when it is on. A production score has a processor of its own.
// How much of each sampled part reaches the hall and the echo.
const playerSend=[.2,.14,0,.26,.24,.22,.05];
// Before a block, clear values that are fading out of hearing, because a level that
// settles on a subnormal slows every filter after it. Returns whether any value would
// still move toward its aim, so that a block with settled controls can skip the glide.
function gliding(x,aim,rate){
 let moving=false;
 for(let i=0;i<x.length;i++){const v=x[i]=tiny(x[i]);if(v+(aim[i]-v)*rate!==v)moving=true}
 return moving
}
const loomEnd=192; // Flight's last beat. It fades over the five before.
class Loom extends AudioWorkletProcessor{
 constructor({processorOptions:o}){
  super();
  if(o.production){this.production=new Production(o,this.port);return}
  this.concert=!!o.concert;
  const bpm=o.bpm||(this.concert?96:105);
  this.notes=o.notes;this.curves=o.curves;this.held=o.held;this.auto=o.auto;
  this.duration=this.concert?loomEnd:o.duration??32;this.once=this.concert||!!o.once;
  this.step=bpm/(60*sampleRate);
  // An imported tempo map: [tick at 480 PPQ, µs per quarter] pairs from the first bar.
  this.tempos=o.tempos?.length>1?o.tempos:null;
  this.tone=o.tone||(o.prism===false?'glass':'prism');
  this.mix=this.concert?Array(9).fill(1):(o.mix||Array(7).fill(1)).slice();this.target=this.mix.slice();
  this.p=o.frozen?.slice()??this.curves.map(c=>c[0][1]);this.val=this.p.slice();this.aim=this.p.slice();
  const noise=()=>{this.seed=scramble(this.seed)>>>0;return this.seed/2147483648-1};
  this.kit=new ClassicKit(noise);
  this.band=this.concert?new ConcertVoices(noise):new ClassicVoices();
  this.hall=this.concert?new ConcertHall():null;
  this.voices=Array.from({length:32},()=>({saws:new Float64Array(7),hp:0,phase:0,left:0,gain:0,age:0,inc:0,part:0,pitch:0,noise:0,pan:0,release:0,band:0,expr:0,tone:''}));
  // The voices that sound, in the order of the pool, and how many there are.
  this.live=this.voices.slice();this.lively=0;
  this.pair=new Float64Array(2);
  // The block before Silk joins it, and how far Flight's fade lets Silk through.
  this.mainL=new Float64Array(128);this.mainR=new Float64Array(128);this.tail=new Float64Array(128).fill(1);
  this.echo=[45,30].map(s=>new Float32Array(Math.round(sampleRate*s/bpm)));
  const kernels=findKernels(o,bpm);this.silk=new SilkRack(o,bpm,kernels);this.silk.changeTone(o.tone);
  this.polish=o.polish&&!this.concert&&!o.mirage?new Polish(o.bpm||105,{kitSound:o.polish.kit,kernels}):null;
  this.boost(o.polish);
  this.players=o.samples&&!this.concert&&!o.mirage?new Players(o.samples):null;
  this.pianos=null;this.stems=null;this.room=null;this.sends=new Float64Array(7);this.wet=new Float64Array(7);this.hear='both';this.faders=this.target;this.partL=new Float32Array(128);this.partR=new Float32Array(128);this.partGain=new Float64Array(7);
  // raw gives the parts as they enter the mixer, added up, for a stem. timed measures what share of
  // real time the last half second took, for an engine that plays live.
  this.raw=!!o.raw;this.timed=!!o.live;this.busy=0;this.spent=0;this.load=0;
  this.port.onmessage=e=>this.receive(e.data);this.reset();this.furnish(o);
  for(let k=0;k<7;k++){this.partGain[k]=this.level(k);this.wet[k]=this.sent(k)}
 }
 // A Silk sound on its own has nothing to make room for.
 boost(settings){if(settings)this.polish?.configure(this.silk.solo?{...settings,carve:false}:settings)}
 // Modeled pianos and rendered stems: {pianos, stems}.
 furnish(o){
  if(this.concert||o.mirage)return;
  if(o.pianos)(this.pianos??=new Pianos(this.port)).configure(o.pianos);
  if(o.stems)(this.stems??=new Stems()).configure(o.stems,this.seconds());
  if(o.room)this.place(o.room)
 }
 // The return of the room: {rows:{part:{left,right,rate}|null}, sends:[0..1 × 7], hear:'both'|'dry'|'room'}.
 // Each part has a row of its own, so Mute, Solo and a send act at once and need no new render.
 place({rows,sends,hear}){
  this.room??=new Stems();
  if(rows)this.room.configure(rows,this.seconds());
  if(sends)this.sends.set(sends);
  if(hear){this.hear=hear;this.balance()}
 }
 balance(){this.target=this.hear==='room'?this.faders.map(()=>0):this.faders}
 // How much of the room part k has now. It follows the part's fader.
 sent(k){return this.hear==='dry'?0:this.sends[k]*this.faders[k]}
 // Seconds from the first bar to the playhead.
 seconds(){
  const t=this.tempos;if(!t)return this.beat/(this.step*sampleRate);
  let s=0;for(let i=0;i<t.length;i++)s+=Math.max(0,Math.min(this.beat*480,t[i+1]?.[0]??Infinity)-t[i][0])/480*t[i][1]/1e6;return s
 }
 // Start at another beat, with the pedals and the held notes that belong there.
 seek(beat){
  this.reset();this.beat=Math.max(0,Math.min(this.duration-1e-6,beat));if(this.tempos)this.pace();this.cue();this.stems?.seek(this.seconds());this.room?.seek(this.seconds());
  const tick=this.beat*480;this.at=0;this.pianos?.pedal(tick,0);
  for(let i=0;i<this.idx;i++){const n=this.notes[i],rest=n[0]+n[1]-tick;if(n[4]!==6&&rest>1)this.start([tick,rest,...n.slice(2)])}
 }
 receive(m){
  this.furnish(m);
  if(m.seek!=null&&!this.concert)this.seek(m.seek);
  if(m.panic){this.pianos?.reset();this.stems?.seek(1e9);this.room?.seek(1e9)}
  // A hand on the keys and a foot on the pedals, for a part that has a piano.
  if(m.press)this.pianos?.parts[m.press.part]?.on(m.press.pitch,m.press.velocity,0,Infinity);
  if(m.lift)this.pianos?.parts[m.lift.part]?.off(m.lift.pitch,0);
  if(m.foot)this.pianos?.foot(m.foot.part,m.foot.pedal,m.foot.value);
  this.silk.message(m);
  if(this.concert&&m.seek!=null){this.reset();this.beat=m.seek;this.cue(-8)}
  if(m.kitHits&&this.polish)Object.assign(this.polish.kit.hits,m.kitHits);
  this.boost(m.polish);
  if(m.samples&&!this.concert)(this.players??=new Players()).configure(m.samples);
  if(m.mix){this.faders=m.mix;this.balance()}
  if(m.reset)this.reset();
  if(m.tone)this.tone=m.tone;
  if(m.dispose)this.done=true;
  if(m.notes){this.notes=m.notes;this.idx=0;this.cue()}
  if(m.curves)this.curves=m.curves;
  if(m.held)this.held=m.held;
  if('auto'in m)this.auto=m.auto;
  if(m.frozen)this.val=m.frozen.slice()
 }
 // Pass over the notes before the playhead.
 cue(slack=0){while(this.idx<this.notes.length&&this.notes[this.idx][0]<this.beat*480+slack)this.idx++}
 reset(){
  this.polish?.reset();this.silk.reset();this.players?.reset();this.hall?.reset();this.pianos?.reset();this.stems?.seek(0);this.room?.seek(0);
  this.seed=417;this.beat=0;this.idx=0;this.count=0;this.l=0;this.r=0;this.head=0;this.lo=0;this.ro=0;
  for(const v of this.voices)v.left=0;
  for(const d of this.echo)d.fill(0);
  if(this.tempos)this.pace()
 }
 // Advance at the tempo of the segment that holds the playhead.
 pace(){
  const t=this.tempos,tick=this.beat*480;let i=0;while(i+1<t.length&&t[i+1][0]<=tick)i++;
  this.step=1e6/(t[i][1]*sampleRate);this.from=t[i][0]/480;this.until=i+1<t.length?t[i+1][0]/480:Infinity
 }
 muster(){let n=0;for(const v of this.voices)if(v.left>0)this.live[n++]=v;this.lively=n}
 // A note is [tick, length, pitch, velocity, part, expression, instrument].
 start(n){
  const [,length,pitch,velocity,part,,own]=n,frames=length/480/this.step;
  if(this.silk.stage&&own==='drum'){this.silk.stage.hit(n);return}
  if(this.players?.on&&typeof own!=='string'&&this.players.note(n,frames)){
   if(part===6&&this.polish?.power)this.polish.kick(pitch,(velocity/110)**1.4,this.at);return
  }
  if(typeof own!=='string'&&(this.stems?.rows[part]||this.pianos?.on&&this.pianos.note(n,frames,this.at))){
   if(part===6&&this.polish?.power)this.polish.kick(pitch,(velocity/110)**1.4,this.at);return
  }
  if(part!==6&&this.silk.note(n,frames,null,typeof own==='string'?this.silk.index[own]:-1))return;
  if(part===6&&this.polish?.power){this.polish.drum(pitch,(velocity/110)**1.4,this.at);return}
  let v=this.voices[0];for(const z of this.voices)if(z.left<v.left)v=z;
  v.part=part;v.pitch=pitch;v.phase=v.noise=v.age=0;
  v.inc=noteHz(pitch)/sampleRate;v.gain=(velocity/100)**1.5;
  v.pan=this.band.pan(v);v.release=sampleRate*this.band.release(v);
  v.left=part===6?this.kit.frames(v):frames+v.release;
  this.band.begin(v,n,this.tone);this.muster()
 }
 // Where the score puts each control at the playhead.
 follow(){
  if(!this.auto)return;
  for(let k=0;k<6;k++){
   const c=this.curves[k];let i=1;while(i<c.length-1&&this.beat>c[i][0])i++;
   const [a,x]=c[i-1],[b,y]=c[i];this.val[k]=x+(y-x)*(this.beat-a)/(b-a)
  }
 }
 // What a part's level is now: its fader, and the dial that Lead, Bass and Bells have.
 level(k){const p=this.p;return this.mix[k]*(k===0?p[1]/75:k===2?p[2]/70:k===3?p[3]/80:1)}
 // A finished part joins its mixer lane. Its level glides from where the last block left it.
 lane(k,L,R,from,to,desk){
  const a=desk?desk.strips[k].L:this.mainL,b=desk?desk.strips[k].R:this.mainR,aim=this.level(k),move=(aim-this.partGain[k])/128;let g=this.partGain[k];
  for(let j=from;j<to;j++){g+=move;a[j]+=L[j]*g;b[j]+=R[j]*g}
  this.partGain[k]=g
 }
 stem(from,to,desk){
  const L=this.partL,R=this.partR,{stems,room,wet}=this;
  if(stems?.on)for(let k=0;k<7;k++){L.fill(0,from,to);R.fill(0,from,to);if(stems.read(k,L,R,from,to))this.lane(k,L,R,from,to,desk);else this.partGain[k]=this.level(k)}
  // The room joins behind the lanes, where Boost takes the other returns.
  if(room?.on)for(let k=0;k<7;k++){
   L.fill(0,from,to);R.fill(0,from,to);const aim=this.sent(k);if(!room.read(k,L,R,from,to)){wet[k]=aim;continue}
   const a=desk?.backL??this.mainL,b=desk?.backR??this.mainR,move=(aim-wet[k])/128;let g=wet[k];
   for(let j=from;j<to;j++){g+=move;a[j]+=L[j]*g;b[j]+=R[j]*g}
   wet[k]=Math.abs(aim-g)<1e-9?aim:g
  }
 }
 // The lanes of Boost added up before any of its stages, with the drums it plays itself.
 flat(desk,L,R,n){
  const {strips,backL,backR,low}=desk,d=strips[6];for(let k=0;k<12;k++)low[k]=tiny(low[k]);
  desk.kit.run(d.L,d.R,n,desk.kitLevel);
  for(let j=0;j<n;j++){let l=backL[j],r=backR[j];for(let k=0;k<7;k++){l+=strips[k].L[j];r+=strips[k].R[j]}L[j]=l;R[j]=r}
  for(const s of strips){s.L.fill(0);s.R.fill(0)}backL.fill(0);backR.fill(0)
 }
 grand(n,mainL,mainR,desk){
  const s=this.pianos,[l,r]=s.bye;
  for(let k=0;k<7;k++){const p=s.run(k,n);if(p)this.lane(k,p.L,p.R,0,n,desk);else if(!this.stems?.rows[k])this.partGain[k]=this.level(k)}
  if(s.left){for(let j=0;j<n;j++){mainL[j]+=l[j];mainR[j]+=r[j]}l.fill(0);r.fill(0);s.left=false}
 }
 meter(a,b){this.l=Math.max(this.l,Math.abs(a));this.r=Math.max(this.r,Math.abs(b))}
 process(_,outputs){
  if(this.production)return this.production.process(outputs[0]);
  if(this.done)return false;
  const [L,R]=outputs[0],[e0,e1]=this.echo,{p,aim,tail,pair,mix,target,silk,live,band,kit,hall}=this;
  this.follow();this.muster();this.lo=tiny(this.lo);this.ro=tiny(this.ro);
  for(let k=0;k<6;k++){const h=this.held[k];aim[k]=h==null?this.val[k]:+h}
  const turning=gliding(p,aim,.0016),fading=gliding(mix,target,.005);let cut=0;
  const desk=this.polish?.power?this.polish:null,sum=desk?.sum;
  silk.desk=desk?.strips??null;
  const players=this.players?.on||this.players?.sampler.count?this.players:null,played=players?.live;
  silk.fed=!!players;
  const pianos=this.pianos?.on?this.pianos:null,stems=this.stems?.on||this.room?.on,began=this.timed?Date.now():0;let read=0;
  // Silk renders in stretches: up to each note, then to the end of the block.
  const awake=()=>silk.serial>0||silk.stage!=null||this.players!=null,mainL=desk?.backL??this.mainL,mainR=desk?.backR??this.mainR;let from=0,n=L.length,over=false;
  const catchUp=j=>{if(awake())silk.run(from,j);else{silk.outL.fill(0,from,j);silk.outR.fill(0,from,j)}from=j};
  if(desk){desk.kitLevel=mix[6];desk.beat=this.beat;desk.step=this.step}
  for(let j=0;j<L.length;j++){
   this.at=j;
   if(players&&players.at===0)players.fill();
   if(turning)for(let k=0;k<6;k++)p[k]+=(aim[k]-p[k])*.0016;
   if(pianos&&this.beat*480>=pianos.next)pianos.pedal(this.beat*480,j);
   while(this.idx<this.notes.length&&this.notes[this.idx][0]<=this.beat*480){if(from<j)catchUp(j);this.start(this.notes[this.idx++])}
   if(fading)for(let i=0;i<mix.length;i++)mix[i]+=(target[i]-mix[i])*.005;
   if(awake())silk.cue(j,p,mix);
   let sampleL=0,sampleR=0,sentL=0,sentR=0;
   if(players){
    const q=players.at;players.at=q+1===playerSpan?0:q+1;
    for(let k=0;k<7;k++)if(played[k]){
     // Lead, Bass and Bells still set the level of their parts.
     const g=mix[k]*(k===0?p[1]/75:k===2?p[2]/70:k===3?p[3]/80:1),a=players.L[k][q]*g,b=players.R[k][q]*g,s=playerSend[k];
     sentL+=a*s;sentR+=b*s;
     if(desk){desk.strips[k].L[j]+=a;desk.strips[k].R[j]+=b}else{sampleL+=a;sampleR+=b}
    }
    silk.sentL[j]=sentL;silk.sentR[j]=sentR
   }
   let l=0,r=0,drums=0;
   for(let i=0;i<this.lively;i++){
    const v=live[i];if(v.left<=0)continue;
    if(v.part===6)drums+=kit.play(v)*mix[6]*v.gain*Math.min(1,v.age/sampleRate*1700,v.left/v.release);
    else{
     band.play(v,pair,p,mix);
     if(desk){const k=2*v.part;sum[k]+=pair[0];sum[k+1]+=pair[1]}else{l+=pair[0];r+=pair[1]}
    }
    v.left--;v.age++
   }
   if(hall){
    pair[0]=l;pair[1]=r;hall.run(pair,drums);l=pair[0];r=pair[1];
    if(this.beat>loomEnd-5){const g=tail[j]=Math.max(0,(loomEnd-this.beat)/5);l*=g;r*=g;drums*=g}else tail[j]=1
   }
   // The Air control closes a gentle low-pass. Boost needs it on every lane.
   if(turning||!j)cut=.026+.86*(p[4]*.01)**2;
   if(desk){desk.gather(j,cut);this.lo=desk.lo;this.ro=desk.ro}
   else{this.lo+=cut*(l-this.lo);this.ro+=cut*(r-this.ro)}
   const a=this.head%e0.length,b=this.head%e1.length,u=e0[a],w=e1[b];this.head++;
   e0[a]=this.ro+.33*w+sentR;e1[b]=this.lo+.33*u+sentL;
   mainL[j]=(desk?0:this.lo)+sampleL+drums+u*p[5]*.006;mainR[j]=(desk?0:this.ro)+sampleR+drums+w*p[5]*.006;
   this.beat+=this.step;
   // End of the material: go round again, or stop here.
   if(this.beat>=this.duration){if(this.once){n=j+1;over=true;break}this.beat-=this.duration;this.idx=0;pianos?.jump();if(stems){this.stem(read,j+1,desk);read=j+1;const s=this.seconds();this.stems?.seek(s,true);this.room?.seek(s,true)}}
   if(this.tempos&&(this.beat<this.from||this.beat>=this.until))this.pace()
  }
  catchUp(n);
  if(stems)this.stem(read,n,desk);
  if(this.pianos?.on||this.pianos?.left)this.grand(n,mainL,mainR,desk);
  for(let j=0;j<n;j++){mainL[j]+=silk.outL[j]*tail[j];mainR[j]+=silk.outR[j]*tail[j]}
  if(desk&&this.raw)this.flat(desk,L,R,n);else if(desk)desk.run(L,R,n);else if(this.raw)for(let j=0;j<n;j++){L[j]=mainL[j];R[j]=mainR[j]}else for(let j=0;j<n;j++){L[j]=.92*Math.tanh(mainL[j]);R[j]=.92*Math.tanh(mainR[j])}
  for(let j=0;j<n;j++)this.meter(L[j],R[j]);
  if(over){L.fill(0,n);R.fill(0,n);this.port.postMessage(this.concert?[this.duration]:[this.duration,this.p,this.l,this.r,'end']);return false}
  this.count+=L.length;
  // Clocks here tick in whole milliseconds, but over a second the average is true.
  if(this.timed){this.busy+=Date.now()-began;this.spent+=L.length;if(this.spent>=sampleRate/2){this.load=this.busy*sampleRate/(1000*this.spent);this.busy=this.spent=0;this.pianos?.ease(this.load)}}
  if(this.count>=sampleRate/30){// The audio clock at this beat, for whoever plays along and reads the message late.
   this.port.postMessage([this.beat,p,this.l,this.r,null,(globalThis.currentTime??NaN)+L.length/sampleRate,this.load]);this.count=0;this.l=this.r=0}
  return true
 }
}
