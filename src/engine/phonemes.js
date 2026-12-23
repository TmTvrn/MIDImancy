// Phonetic singing voice. English spelling is a convenience, slash-separated
// phones are the editable score. Every triggered syllable gets its own note.
const tract={
 aa:[770,1170,2600],ae:[700,1730,2520],ah:[600,1240,2500],eh:[545,1870,2540],
 er:[490,1370,1690],ih:[395,1990,2650],iy:[285,2290,3010],oh:[470,880,2430],
 oo:[320,750,2220],uh:[445,1060,2400],ax:[485,1440,2450],
 m:[265,1040,2070],n:[302,1640,2550],ng:[265,1900,2380],r:[370,1260,1610],
 l:[345,1010,2650],y:[270,2390,3180],w:[270,625,2190]
};
const consonants={s:6500,z:5800,sh:3200,zh:3100,f:4650,v:4070,th:5400,dh:4510,
 h:1500,p:980,b:900,t:4400,d:3600,k:2140,g:1820,ch:3320,j:2970};
// Per-phone constants, fixed at load so the sample loop never tests a regex.
const phoneInfo=Object.create(null);
for(const x of [...Object.keys(tract),...Object.keys(consonants)]){
 const vowel=!!tract[x],voiced=vowel||/^(z|zh|v|dh|b|g|d|j)$/.test(x),stop=/^(p|t|k|b|d|g|ch|j)$/.test(x);
 phoneInfo[x]={stop,amp:voiced?(x==='m'||x==='n'||x==='ng'?.55:vowel?1:.28):0,
  weight:consonants[x]?.067:x.length===1||x==='ng'?.08:0,
  air:x==='h'?.8:0,hiss:consonants[x]?(stop?.86:.44):0}
}
function syllables(line){
 const words={the:'dh ax',a:'ax',one:'w ah n',two:'t oo',you:'y oo',your:'y oh r',i:'aa iy',
  are:'aa r',we:'w iy',to:'t oo',of:'ah v',and:'ae n d',through:'th r oo',into:'ih n/t oo',
  open:'oh/p ax n',air:'eh r',here:'h iy r',now:'n aa oo',light:'l aa iy t',water:'w oh/t er',
  fire:'f aa iy r',listen:'l ih/s ax n',breathe:'b r iy dh',breath:'b r eh th',slow:'s l oh',
  under:'ah n/d er',over:'oh/v er',river:'r ih/v er',glass:'g l ae s',in:'ih n',moon:'m oo n',
  silence:'s aa iy/l ax n s',echo:'eh/k oh',inside:'ih n/s aa iy d',me:'m iy',is:'ih z',
  hello:'h ax/l oh',world:'w er l d',out:'aa oo t',dream:'d r iy m',wake:'w eh iy k',sun:'s ah n',
  time:'t aa iy m',sky:'s k aa iy',sound:'s aa oo n d',night:'n aa iy t',
  this:'dh ih s',love:'l ah v',blue:'b l oo',again:'ax/g eh n',away:'ax/w eh iy',see:'s iy'};
 const spell={sh:'sh',ch:'ch',th:'th',ng:'ng',ph:'f',ck:'k',ee:'iy',ea:'iy',oa:'oh',oo:'oo',ow:'aa oo',ou:'aa oo',ai:'eh iy',ay:'eh iy',igh:'aa iy',er:'er',a:'ae',e:'eh',i:'ih',o:'oh',u:'ah',c:'k',q:'k',x:'k s'};
 const raw=line.trim().toLowerCase();
 const spelled=raw.startsWith('/')?raw.slice(1):(raw.match(/[a-z]+/g)||[]).map(w=>{
  if(Object.hasOwn(words,w))return words[w];
  return (w.replace(/([^aeiou])e$/,'$1').match(/igh|sh|ch|th|ng|ph|ck|ee|ea|oa|oo|ow|ou|ai|ay|er|./g)||[]).map(x=>spell[x]||x).join(' ')
 }).join('/');
 return spelled.split('/').map(s=>s.trim().split(/\s+/).filter(x=>Object.hasOwn(tract,x)||Object.hasOwn(consonants,x))).filter(s=>s.length)
}
class PhonemeVoice{
 constructor(){
  this.formants=[new Band(),new Band(),new Band()];this.hiss=new Band();
  this.age=this.length=this.phase=this.out=this.fade=0;this.seed=7741;
  this.ends=new Float64Array(16);this.info=phoneInfo.ax
 }
 sing(phones,midi,frames,vel,settings){
  if(!phones?.length)return;
  this.age=0;this.length=Math.max(1,Math.round(frames));this.index=0;this.phones=phones;
  this.hz=440*2**((midi-69)/12);this.vel=vel/100;this.prev=this.out;
  this.tone=2**((settings.formant-50)/145);this.breath=settings.air/100;
  this.vib=settings.vibrato/100;
  // Keep consonants short when the vowel sustains over multiple steps.
  // Two passes over the phones, no temporary arrays on the audio thread.
  let fixed=0,vowels=0,sum=0;
  for(const x of phones){const w=(phoneInfo[x]||phoneInfo.ax).weight;fixed+=w;if(!w)vowels++}
  const scale=vowels?Math.min(.54*this.length/Math.max(.001,fixed),sampleRate):this.length/fixed;
  if(phones.length>this.ends.length)this.ends=new Float64Array(2*phones.length);
  for(let i=0;i<phones.length;i++){
   const w=(phoneInfo[phones[i]]||phoneInfo.ax).weight;
   this.ends[i]=sum+=w?scale*w:(this.length-fixed*scale)/vowels
  }
 }
 next(){
  if(this.age>=this.length)return 0;
  const i=this.age++;
  while(i>=this.ends[this.index]&&this.index+1<this.phones.length)this.index++;
  const k=this.index,x=this.phones[k],start=k?this.ends[k-1]:0;
  const age=(i-start)/sampleRate,t=i/sampleRate;
  if(!(i&15)||this.phone!==x){
   this.phone=x;this.info=phoneInfo[x]||phoneInfo.ax;
   const vowel=tract[x]||tract[this.phones[k+1]]||tract[this.phones[k-1]]||tract.ax;
   const next=tract[this.phones[k+1]]||vowel;
   const u=.5-.5*Math.cos(Math.PI*clip(1-(this.ends[k]-i)/(.048*sampleRate)));
   for(let j=0;j<3;j++){
    const f=this.tone*(vowel[j]+u*(next[j]-vowel[j]));
    this.formants[j].tune(f,f/(82+44*j))
   }
   this.hiss.tune((consonants[x]||2000)*this.tone,x==='h'?.7:2);
   this.inc=this.hz/sampleRate*(1-.037*Math.exp(-36*t)+.011*this.vib*clip(t*4)*sine(5.37*t));
  }
  this.seed=(Math.imul(1664525,this.seed)+1013904223)>>>0;
  const noise=this.seed/2147483648-1;
  this.phase=wrap(this.phase+this.inc);
  const glottal=.76*ramp(this.phase,this.inc)+.24*sine(this.phase);
  const {stop,amp}=this.info;
  const src=amp*glottal+noise*(.15*this.breath+this.info.air);
  const sound=this.formants[0].sample(src)*1.9+this.formants[1].sample(src)*1.32+this.formants[2].sample(src)*.69;
  const env=stop?Math.exp(-age*76):Math.min(1,age*220,(this.ends[k]-i)*180/sampleRate);
  const hiss=this.hiss.sample(noise)*(env*this.info.hiss);
  const value=.34*this.vel*Math.min(1,(this.length-i)/(.018*sampleRate))*(sound+hiss+.15*amp*glottal);
  this.out=value+(this.prev-value)*Math.max(0,1-t*260);
  return this.out
 }
}
