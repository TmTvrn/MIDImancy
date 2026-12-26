// One loop of sixteenths. Rows hold 0 (rest) or MIDI velocities. The caller
// can edit plain or typed arrays and recompile at a render boundary.
class StepTimeline{
 constructor(config={},rate=48000){
  this.rate=rate;
  this.configure(config)
 }
 configure(config){
  const c=this.config={...this.config,...config};
  const limit=(v,lo=0,hi=1)=>Number.isFinite(v)?Math.min(hi,Math.max(lo,v)):lo;
  const bars=Math.round(limit(c.bars??1,1,8)),steps=this.steps=bars*16;
  this.bpm=limit(c.bpm??96,30,300);
  this.frames=Math.round(steps*15*this.rate/this.bpm);
  const width=this.stepFrames=this.frames/steps;
  const swing=limit(c.swing),human=limit(c.human),transition=limit(c.transition);
  const locked=new Set(c.locked??[0,1]);
  // Hash the position, not the event index. Muting a lane or adding a
  // note elsewhere leaves each player's timing and accents intact.
  function jitter(index){
   let n=Math.imul(index^(c.seed??1979),0x45d9f3b);
   n=Math.imul(n^(n>>>16),0x45d9f3b);
   return (n^(n>>>16))/2147483648
  }
  const events=this.events=[];
  for(let row=0;row<(c.rows?.length??0);row++){
   const free=!locked.has(row);
   for(let step=0;step<steps;step++){
    let velocity=limit(c.rows[row]?.[step],0,127);
    if(!velocity)continue;
    let offset=Number.isFinite(c.timing?.[step])?c.timing[step]*this.rate/1000:0;
    if(free){
     const key=2*(row*128+step);
     // Build into the next downbeat with a small accelerando and crescendo.
     // Do not move the pulse or invent any hits.
     const push=transition*limit((step+16-steps)/15)**2;
     offset+=width*((step&1)*swing/3-.08*push)+.011*this.rate*human*jitter(key);
     velocity*=1+.085*human*jitter(key+1)+.19*push
    }
    const frame=Math.max(0,Math.round(step*width+limit(offset,-.45*width,.45*width)));
    events.push({frame,step,row,velocity:Math.round(limit(velocity,1,127))})
   }
  }
  events.sort((a,b)=>a.frame-b.frame||a.row-b.row);
  // Interpolate sparse automation across the loop seam as well. Endpoints
  // have zero slope, so a jump in direction cannot create a zipper click.
  this.lanes=Object.create(null);
  for(const [name,values] of Object.entries(c.automation??{})){
   const knots=[];
   for(let i=0;i<steps;i++)if(Number.isFinite(values?.[i]))knots.push(i);
   if(!knots.length)continue;
   const lane=this.lanes[name]=new Float64Array(steps*4);
   for(let j=0;j<knots.length;j++){
    const a=knots[j],b=knots[j+1]??knots[0]+steps;
    const start=limit(values[a]),delta=limit(values[b%steps])-start;
    for(let i=a;i<b;i++){
     const k=(i%steps)*4;
     lane[k]=start;lane[k+1]=delta;lane[k+2]=i-a;lane[k+3]=1/(b-a)
    }
   }
  }
  return this
 }
 value(name,frame,fallback=0){
  const lane=this.lanes[name];
  if(!lane)return fallback;
  if(frame>=this.frames||frame<0)frame=((frame%this.frames)+this.frames)%this.frames;
  const pos=frame/this.stepFrames,step=pos|0,i=step*4;
  const x=(pos-step+lane[i+2])*lane[i+3];
  return lane[i]+lane[i+1]*x*x*(3-2*x)
 }
}
