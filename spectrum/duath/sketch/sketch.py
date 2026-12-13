"""Duath Maethor waveform study. Run with Python 3, no dependencies."""
import math, random, wave, array, sys, os
from math import sin, pi, exp, tanh
os.chdir(os.path.dirname(os.path.abspath(__file__)))
random.seed(105)
R=32000
N=round(30.63*R)
tracks={name:array.array('f',[0])*N for name in ('Kick','Backbeat','Metal','Bass','Chords','Run','Lead','Answer')}
# One tick is a sixteenth at 105 BPM.
colors={'Bass':[.54,1,.83,.69,.42,.19,.08],'Chords':[.82,.78,.66,.41,.31,.16,.08],
'Run':[.18,.84,1,.61,.36,.21,.1],'Lead':[.58,.84,1,.64,.57,.41,.22,.16,.12],'Answer':[1,.55,.48,.14,.11]}
tables={k:[sum(a*sin(2*pi*i*j/4096+.37*j*j) for j,a in enumerate(h,1))/sum(a*a for a in h)**.5 for i in range(4096)] for k,h in colors.items()}
def note(k,start,dur,p,v,slide=0):
 a=tracks[k]; tab=tables[k]; pos=round((.018+start/7)*R)
 f=440*2**((p-69)/12); phase=0
 attack,release,decay={'Bass':(.006,.045,.72),'Chords':(.004,.095,1.85),'Run':(.005,.042,2),'Lead':(.012,.08,.56),'Answer':(.022,.14,.76)}[k]
 for j in range(min(N-pos,int((dur/7+release*5)*R))):
  t=j/R
  phase+=4096*f/R*(1+slide*exp(-t*22)+(.013 if k=='Lead' else .003)*sin(32*t)*min(1,t*4))
  env=min(1,t/attack)*exp(-decay*t-max(0,t-dur/7)/release)
  a[pos+j]+=v*env*tab[int(phase)%4096]
def chord(i,d,ps,v):
 for j,p in enumerate(ps):note('Chords',i+j*.029,d,p,v,.004)
def drum(k,i,v,long=False):
 a=tracks[k]; pos=round((.016+i/7)*R); prev=0
 for j in range(min(N-pos,int(R*.58))):
  t=j/R; n=random.uniform(-1,1); h=n-prev;prev=n
  if k=='Kick':x=sin(2*pi*(51*t+2.7*(1-exp(-49*t))))*exp(-8*t)+.32*h*exp(-220*t)
  elif k=='Backbeat':x=(.72*sin(2*pi*(173*t+.65*(1-exp(-44*t))))+.31*sin(2*pi*202*t))*exp(-14*t)+.74*n*exp(-19*t)+.22*h*exp(-8*t)
  else:x=(.64*h+.32*sin(2*pi*3460*t)+.24*sin(2*pi*3970*t)+.14*sin(2*pi*705*t))*exp(-(8 if long else 38)*t)
  a[pos+j]+=v*x*min(1,j/12)
for i in [0,7,8,14,18,24,26,28,32,39,40,46,50,62,63]+list(range(64,193,8))+[79,110,143,174]:
 drum('Kick',i,.31 if i not in [62,63] else .17)
for i in list(range(4,53,8))+list(range(68,189,8))+[190,191]:drum('Backbeat',i,.235 if i<190 else .16)
for i in [0,6,8,14,18,22,24,28,32,38,40,46,50,64,70,76,84,128,134,140,148,177,184,192]:drum('Metal',i,.125 if i<54 else .078,True)
for i in list(range(2,53,4))+list(range(64,192,2)):drum('Metal',i,.077 if i%4 else .036)
for i,d,p in [(4,2,35),(8,2,40),(10,2,28),(13,1,35),(14,2,39),(20,2,35),(24,2,33),(26,2,35),(30,2,39),(36,2,36),(40,2,40),(42,2,28),(44,2,35),(52,2,35),(192,23,36)]:
 note('Bass',i,d,p,.155 if i<192 else .19,.022)
for i,d,ps in [(0,3,[60,64,67,71]),(6,2,[62,66,69]),(8,4,[52,59,62,68]),(14,2,[60,63,67,76]),(16,1,[64,71]),(18,2,[59,64,67,71]),(22,2,[62,67,71]),(24,2,[57,61,64]),(26,2,[59,66]),(28,3,[60,63,67,76]),(32,3,[60,64,71]),(38,2,[62,66,69]),(40,4,[52,59,62,68]),(46,2,[62,69,76]),(48,1,[64,71]),(50,3,[59,64,67,71]),(53,2,[47,60,67])]:
 chord(i,d,ps,.086)
for j,p in enumerate([51,52,54,55,57,59,60,62,63]):note('Run',55+j,.96,p,.113+j*.013)
for base in [64,128]:
 for offset,p,ps in [(0,40,[59,64,67]),(16,37,[57,64,71]),(32,33,[60,64,67,71]),(48,35,[54,63,66])]:
  i=base+offset
  for j,d in [(0,5.8),(6,1.8),(8,5.7),(14,1.85)]:
   if i+j<190:note('Bass',i+j,d,p,.149,.019)
  chord(i,6,ps,.063);chord(i+6,4,ps,.054);chord(i+10,5,ps,.061)
 for j,d,p in [(0,5,71),(6,6,64),(12,2,70),(14,2,69),(16,4,71),(20,2,69),(22,5,74),(28,4,69),(32,5,67),(38,6,67),(44,4,72),(48,6,66),(54,5,63),(60,3,66)]:
  note('Answer',base+j,d,p,.073)
mel=[(64,4,71),(68,2,64),(70,3,64),(73,3,69),(76,2,70),(78,2,71),(80,3,69),(83,3,67),(86,5,66),(91,1,69),(92,2,76),(94,2,71),(96,2,67),(98,2,69),(100,2,71),(102,2,72),(104,4,71),(108,4,69),(112,2,67),(114,2,66),(116,2,67),(118,2,64),(120,2,66),(122,1,67),(123,4,66),(127,1,64),(128,2,62),(130,4,64)]
mel+=[(i+64,d,p) for i,d,p in mel if 70<=i<83]
mel+=[(145,5,67),(150,6,66),(156,4,76),(160,2,72),(162,2,62),(164,2,64),(166,2,66),(168,4,67),(172,4,69),(176,9,71),(185,1,69),(186,2,67),(188,2,66),(192,7,67),(199,6,74),(205,2,69),(207,5,74),(212,3,76)]
for i,d,p in mel:note('Lead',i,d*.94,p,.147,-.018)
chord(192,19,[60,64,67,71,76],.091)
for i,p in [(198,69),(200,76),(202,69),(206,71),(208,69),(211,71)]:note('Answer',i,4,p,.105)
def save(name,a):
 with wave.open(name+'.wav','wb') as out:
  out.setparams((1,2,R,N,'NONE','NONE'))
  b=array.array('h',(round(32767*x) for x in a))
  if sys.byteorder=='big':b.byteswap()
  out.writeframes(b.tobytes())
mix=array.array('f',[0])*N
for k,a in tracks.items():
 for i in range(N):
  if k in colors and k!='Bass':
   if i>=8571:a[i]+=.16*a[i-8571]
   if i>=2077:a[i]+=.085*a[i-2077]
  a[i]*=min(1,(N-i)/4200)
  mix[i]+=a[i]
 save(k,a)
save('Duath-sketch',[.985*tanh(1.74*x) for x in mix])
