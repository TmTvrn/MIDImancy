"""Editable pitched parts, without oscillator bends or percussion."""
import struct
from score import parts
def vlq(x):
 b=bytes([x&127])
 while x>=128:
  x>>=7;b=bytes([128+(x&127)])+b
 return b
def chunk(k,b):return k+struct.pack('>I',len(b))+b
data=chunk(b'MThd',struct.pack('>HHH',1,len(parts)+1,480))
data+=chunk(b'MTrk',b'\0\xff\x51\x03'+round(60000000/105).to_bytes(3,'big')+b'\0\xff\x2f\0')
for ch,(name,notes) in enumerate(parts.items()):
 track=b'\0\xff\x03'+vlq(len(name))+name.encode()+bytes([0,192+ch,[33,4,10,80,48][ch]])
 events=[]
 for i,d,p in notes:
  events.extend([(i*120,144+ch,p,[85,57,81,90,63][ch]),(min(25729,(i+d)*120),128+ch,p,0)])
 last=0
 for t,*event in sorted(events):
  track+=vlq(t-last)+bytes(event);last=t
 data+=chunk(b'MTrk',track+b'\0\xff\x2f\0')
open('Duath-v2.mid','wb').write(data)
