from spectrum import spec
from math import *
import array,sys
def profile(x,t):
 b=spec(x,t,1820)
 c=[0.]*96
 for i,v in enumerate(b[16:1024],16):
  p=69+12*log2(i*12000/4096/440)
  c[round(p)-20]+=v*v
 return [sqrt(z) for z in c]
def similarity(a,b):
 return sum(x*y for x,y in zip(a,b))/(1e-15+sqrt(sum(x*x for x in a)*sum(y*y for y in b)))
xs=[array.array('h',open(fn,'rb').read()) for fn in sys.argv[1:]]
for start,end in [(0,55),(55,64),(64,128),(128,192),(192,214),(0,214)]:
 scores=[[],[]]
 for i in range(start,end):
  ref,*others=[profile(x,(i+.5)/7) for x in xs]
  for s,y in zip(scores,others):s.append(similarity(ref,y))
 print(start,end,[round(sum(s)/len(s),3) for s in scores],flush=True)
