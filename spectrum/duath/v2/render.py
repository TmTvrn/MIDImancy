"""Run from this folder with Python 3. No samples or external packages."""
from score import parts
import math, random, wave, array, sys, json
from math import sin,pi,exp,tanh
random.seed(105)
R=32000
N=round(30.63*R)
tracks={name:array.array('f',[0])*N for name in ('Kick','Backbeat','Metal',*parts)}
frames=json.load(open('dynamics.json'))
# Rebuild each note from sine oscillators with smoothed harmonic envelopes.
for key in sorted(set().union(*frames)):
 k,p,h=key.split(':')
 f=440*2**((int(p)-69)/12)*int(h)
 a=tracks[k];phase=random.random()*2*pi
 vals=[frame.get(key,(0,f)) for frame in frames]
 v0=0;f0=f
 for j,(v,g) in enumerate(vals[:-1]):
  before=vals[max(0,j-1)];after=vals[j+1]
  v1=.56*v+.22*(before[0]+after[0])
  f1=.28*f+.72*(g if v else f)
  if v1 or v0:
   start=round((j-1)*R/28);stop=round(j*R/28)
   dv=(v1-v0)/(stop-start);df=(f1-f0)*2*pi/R/(stop-start)
   step=2*pi*f0/R
   for n in range(max(0,start),min(N,stop)):
    a[n]+=v0*sin(phase)
    v0+=dv;phase+=step;step+=df
   phase%=2*pi
  v0=v1;f0=f1
def drum(k,i,v,long=False):
 a=tracks[k]; pos=round((.016+i/7)*R); prev=0
 for j in range(min(N-pos,int(R*.58))):
  t=j/R; n=random.uniform(-1,1); h=n-prev;prev=n
  if k=='Kick':x=sin(2*pi*(51*t+2.7*(1-exp(-49*t))))*exp(-8*t)+.32*h*exp(-220*t)
  elif k=='Backbeat':x=(.72*sin(2*pi*(173*t+.65*(1-exp(-44*t))))+.31*sin(2*pi*202*t))*exp(-14*t)+.74*n*exp(-19*t)+.22*h*exp(-8*t)
  else:x=(.64*h+.32*sin(2*pi*3460*t)+.24*sin(2*pi*3970*t)+.14*sin(2*pi*705*t))*exp(-(8 if long else 38)*t)
  a[pos+j]+=v*x*min(1,j/12)
for i in [0,7,8,14,18,24,26,28,32,39,40,46,50,62,63]+list(range(64,193,8))+[79,110,143,174]:
 drum('Kick',i,.245 if i not in [62,63] else .17)
for i in list(range(4,53,8))+list(range(68,189,8))+[190,191]:drum('Backbeat',i,.198 if i<190 else .16)
for i in [0,6,8,14,18,22,24,28,32,38,40,46,50,64,70,76,84,128,134,140,148,177,184,192]:drum('Metal',i,.139 if i<54 else .073,True)
for i in list(range(2,53,4))+list(range(64,192,2)):drum('Metal',i,.077 if i%4 else .036)
def save(name,a):
 with wave.open(name+'.wav','wb') as out:
  out.setparams((1,2,R,N,'NONE','NONE'))
  b=array.array('h',(round(32767*x) for x in a))
  if sys.byteorder=='big':b.byteswap()
  out.writeframes(b.tobytes())
mix=array.array('f',[0])*N
for k,a in tracks.items():
 for i in range(N):
  if k in parts and k!='Bass':
   if i>=8571:a[i]+=.075*a[i-8571]
   if i>=2077:a[i]+=.06*a[i-2077]
  a[i]*=min(1,(N-i)/1500)
  mix[i]+=a[i]
 save(k,a)
save('Duath-v2',[.99*tanh(1.94*x) for x in mix])
