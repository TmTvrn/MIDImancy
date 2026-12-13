"""Small MIDI player for the explicit-status format 1 files produced by score.py."""
import io,struct,wave,array,random,sys
from math import pi,sin,exp,tanh,sqrt
from functools import lru_cache
def read(path):
 f=open(path,'rb')
 def chunk():
  tag,size=struct.unpack('>4sI',f.read(8));return f.read(size)
 fmt,num,ppq=struct.unpack('>HHH',chunk())
 tempo=500000;notes=[]
 for i in range(num):
  r=io.BytesIO(chunk()); tick=0;active={}
  def byte():return r.read(1)[0]
  def vlq():
   n=0
   while True:
    c=byte();n=n*128+(c&127)
    if c<128:return n
  while True:
   tick+=vlq();status=byte()
   if status==255:
    code=byte();data=r.read(vlq())
    if code==81:tempo=int.from_bytes(data,'big')
    if code==47:break
   elif status>>4==12:byte()
   else:
    p=byte();v=byte();ch=status&15
    if status>>4==9 and v:active[p]=(tick,v)
    else:
     start,vel=active.pop(p)
     notes.append((start,tick,p,vel,ch))
  assert not active
 f.close()
 return sorted(notes),tempo/1e6/ppq
R=32000;N=round(31.65*R)
def buf(n=N):return array.array('f',[0])*n
@lru_cache(None)
def key(p):
 # Slightly stretched partials, a detuned second string and hammer noise.
 f=440*2**((p-69)/12);length=int(3.8*R)
 a=buf(length);rng=random.Random(p)
 for h,vol in enumerate([1,.59,.35,.22,.14,.105,.075,.058,.04,.031,.02,.017],1):
  g=f*h*sqrt(1+.000105*(h*h-1))
  length=min(len(a),int(R*6/(.86+.35*(h-1)+.001*f)))
  if h>1:vol*=min(1,310/f)**.45
  phase=rng.random()*6.28
  for cents,gain in [(0,.69),(2.7 if p>42 else 1.6,.31)]:
   step=2*pi*g*2**(cents/1200)/R
   decay=exp(-(.78+.001*f+.33*(h-1))/R)
   x=vol*gain
   for j in range(length):
    a[j]+=x*sin(phase);phase+=step;x*=decay
 for j in range(2000):
  a[j]=(a[j]+.11*rng.uniform(-1,1)*exp(-j/275))*min(1,j/85)
 return a
@lru_cache(None)
def drum(p):
 rng=random.Random(p);a=buf(R);old=0
 for i in range(R):
  t=i/R;n=rng.uniform(-1,1);hi=n-old;old=n
  if p==36:v=1.3*sin(2*pi*(54*t+2.7*(1-exp(-48*t))))*exp(-10*t)+.2*hi*exp(-260*t)
  elif p==38:v=.73*sin(2*pi*(178*t+.6*(1-exp(-60*t))))*exp(-20*t)+n*exp(-17*t)+.35*hi*exp(-12*t)
  else:v=(hi*.64+.15*sin(2*pi*3703*t)+.14*sin(2*pi*5631*t))*exp(-{42:52,46:9,49:5}[p]*t)
  a[i]=v*min(1,i/14)
 return a
notes,scale=read('Duath-v3.mid')
assert read('Piano.mid')[0]==[n for n in notes if n[-1]!=9]
layers={ch:buf() for ch in (0,1,2,3,9)}
for start,end,p,v,ch in notes:
 a=layers[ch];x=drum(p) if ch==9 else key(p)
 pos=round(start*scale*R);d=round((end-start)*scale*R)
 gain=(v/100)**1.55*{0:1,1:.8,2:1.07,3:.77,9:.88}[ch]
 decay=exp(-1/(R*(.053 if p<50 else .039)))
 for j in range(min(N-pos,len(x),len(x) if ch==9 else d+int(.34*R))):
  if j>=d and ch!=9:gain*=decay
  a[pos+j]+=gain*x[j]
def save(name,channels,gain):
 out=array.array('h')
 for side in (-1,1):
  a=buf()
  for ch in channels:
   pan={0:.13,1:-.23,2:-.06,3:.26,9:0}[ch]
   for i,x in enumerate(layers[ch]):a[i]+=x*(1+side*pan)
  for delay,amp in [(755+side*89,.086),(1241-side*127,.079),(1879+side*193,.064),(2767-side*317,.056),(3643+side*43,.041)]:
   for i in range(delay,N):a[i]+=amp*a[i-delay]
  if side==-1:left=a
 for i in range(N):
  fade=min(1,(N-i)/12500)
  out.extend((round(32300*fade*tanh(gain*left[i])),round(32300*fade*tanh(gain*a[i]))))
 if sys.byteorder=='big':out.byteswap()
 with wave.open(name+'.wav','wb') as w:
  w.setparams((2,2,R,N,'NONE','NONE'));w.writeframes(out.tobytes())
 print(name,len(notes),max(out),flush=True)
save('Piano',[0,1,2,3],.445)
save('Duath-v3',[0,1,2,3,9],.423)
save('Melody',[0],.63)
