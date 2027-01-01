// Parts that were rendered ahead of time. A stem starts on the first bar at the song's
// tempo and runs past the end, so its tail still rings when the song goes round. Each
// part has a few cursors: the first follows the song, the others let an earlier pass die
// away or fade out a stem that was replaced.
class Stems{
 constructor(){
  this.rows=Array(7).fill(null);this.on=false;this.fade=settle(.006);
  this.cursors=this.rows.map(()=>Array.from({length:4},()=>({row:null,at:0,g:0,aim:0})))
 }
 // {part:{left,right,rate,gain}|{gain}|null}, and where the song is.
 configure(rows,seconds){
  for(const k in rows){
   const row=rows[k];if(row&&!row.left){if(this.rows[k])this.rows[k].gain=row.gain;continue}
   this.leave(k,0);this.rows[k]=row;if(row)this.enter(k,seconds,seconds?0:1)
  }
  this.on=this.rows.some(Boolean)||this.cursors.some(list=>list.some(c=>c.row))
 }
 // The first cursor moves to a free place, or to the quietest, and goes on alone.
 leave(k,aim){
  const list=this.cursors[k],c=list[0];if(!c.row)return;
  let i=1;for(let j=1;j<4;j++)if(!list[j].row||list[i].row&&list[j].g<list[i].g)i=j;
  list[0]=list[i];list[i]=c;c.aim=aim;list[0].row=null
 }
 enter(k,seconds,g){const c=this.cursors[k][0],row=this.rows[k];c.row=row;c.at=Math.max(0,seconds*row.rate);c.g=g;c.aim=1}
 // The song jumped to another place, or came round and lets the last pass ring out.
 seek(seconds,ring=false){for(let k=0;k<7;k++){if(ring)this.leave(k,1);else for(const c of this.cursors[k])c.row=null;if(this.rows[k])this.enter(k,seconds,ring||!seconds?1:0)}}
 // Adds frames from to to of part k. False when it is silent.
 read(k,L,R,from,to){
  let on=false;const fade=this.fade;
  for(const c of this.cursors[k]){
   const row=c.row;if(!row)continue;
   const {left,right}=row,step=row.rate/sampleRate,level=db(row.gain??0),size=left.length-1,aim=c.aim;let p=c.at,g=c.g;on=true;
   for(let j=from;j<to&&p<size;j++,p+=step){const i=p|0,f=p-i,v=level*(g+=(aim-g)*fade);L[j]+=v*(left[i]+(left[i+1]-left[i])*f);R[j]+=v*(right[i]+(right[i+1]-right[i])*f)}
   c.at=p;c.g=g;if(p>=size||!aim&&g<1e-4)c.row=null
  }
  return on
 }
}
