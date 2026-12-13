# Optional analysis. Input is 12 kHz signed 16-bit little-endian interleaved stereo.
import sys,json,array
from spectrum import spec,peaks
from score import parts
a=array.array('h',open(sys.argv[1],'rb').read())
m=[(l+r)/2 for l,r in zip(a[::2],a[1::2])]
frames=[]
for j in range(860):
 tick=(j/4-.12)
 out={}
 targets=[]
 for k,notes in parts.items():
  for i,d,p in notes:
   if i-.2<=tick<i+d+.36:
    f=440*2**((p-69)/12)
    for h in range(1,14):
     if f*h>3600:break
     targets.append((f*h,k,p,h,0 if i<=tick<i+d else .35))
 for v,f in peaks(spec(m,j/28,1220))[:45]:
  if v<125 or not 37<f<3620:continue
  cand=[(abs(g-f)/max(4,g*.014)+.075*h+pen,g,k,p,h) for g,k,p,h,pen in targets if abs(g-f)<max(4.5,g*.021)]
  if not cand:continue
  _,g,k,p,h=min(cand)
  if k=='Bass' and h==1 and abs(f-g)>3:continue
  key=f'{k}:{p}:{h}'
  if key not in out:out[key]=[round(v/16384,5),round(f,2)]
 frames.append(out)
json.dump(frames,open('dynamics.json','w'),separators=(',',':'))
