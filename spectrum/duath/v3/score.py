"""Duath Maethor, v3. Positions and lengths in sixteenths."""
import struct
from pathlib import Path
names=['Melody','Harmony','Bass','Countermelody','Percussion']
tracks=[[] for _ in names]
def add(k,t,d,v,*notes):
 for p in notes:tracks[k].append((round(t*120),round((t+d)*120),p,v))
for t,d,ps in [(0,2.85,[60,64,67,71]),(6,1.84,[62,66,69]),(8,3.75,[59,62,64]),(14,1.88,[57,60,63]),(16,1.4,[64]),(18,1.9,[59,64,67]),(22,1.8,[62,67,71]),(24,1.8,[57,61,64]),(26,1.86,[47,54,59]),(28,2.35,[57,60,63]),(32,2.9,[60,64,66,71]),(38,1.89,[62,66,69]),(40,3.78,[59,62,64]),(46,1.88,[57,62,69]),(48,1.42,[64]),(50,1.86,[59,64,67]),(54,.85,[60,67])]:
 for j,p in enumerate(ps):add(1,t+.022*j,d,76 if j==len(ps)-1 else 67,p)
for t,n in [(4,35),(8,40),(10,28),(20,35),(24,33),(26,35),(36,36),(40,40),(42,28),(52,35)]:
 add(2,t,1.9,88,n)
for t in (10,42):add(3,t,1.82,68,47)
add(3,53,1.75,72,47)
for j,n in enumerate([51,52,54,55,57,59,60,62,63]):add(0,55+j,.97,63+j*4,n)
for b in (64,128):
 for offset,p,pattern in [(0,40,[(0,1.91),(4,1.9),(8,1.8)]),(14,38,[(0,.92)]),(15,40,[(0,.94)]),(16,37,[(0,1.22),(2,2),(4,1.65),(6,1.9),(8,2)]),(26,33,[(0,1)]),(32,33,[(0,1.95),(4,1.9),(8,1.95),(14,1.94)]),(48,35,[(0,1.25),(2,1.85),(6,1.92),(8,2.2)])]:
  for j,d in pattern:add(2,b+offset+j,d,84 if j%4==0 else 76,p)
 for j,d,ps in [(0,5.8,[64]),(6,9.75,[64,67]),(10,3.7,[59]),(14,1.82,[57,66]),(16,11.8,[69,71]),(18,5.85,[61]),(24,3.76,[64]),(28,3.78,[57]),(32,11.85,[64,67,71]),(38,5.88,[60]),(44,3.92,[60,64,67]),(48,13.83,[63,66])]:
  for p in ps:
   if not any(l<=round((b+j)*120)<r and n==p for l,r,n,_ in tracks[0]):add(1,b+j,d,54,p)
 for j,d,p in [(8,2,62),(10,2,66),(16,2,76),(32,2,69),(44,3.9,72),(56,2,69)]:add(3,b+j,d,59,p)
add(2,188,1.86,81,35)
for t,d,p in [(88,3.8,74),(94,1,71),(95,1,69),(96,1.9,62),(128,4.9,67),(158,1.6,59),(186,3.85,69)]:
 add(3,t,d,71,p)
def phrase(t,notes):
 for j,(d,n) in enumerate(notes):
  add(0,t,d-.06,95 if t%4==0 else 87 if d>=2 else 80,n)
  t+=d
 return t
common=[(2,64),(4,69),(2,70),(2,71)]
assert phrase(64,[(6,71)]+common+[(4,69),(2,67),(6,66),(4,76),(2,67),(2,69),(2,71),(2,72),(4,71),(4,69),(2,67),(2,66),(2,67),(2,64),(2,66),(1,67),(4,66),(1,64)])==128
assert phrase(128,[(4,62),(2,64)]+common+[(6,67),(6,66),(4,76),(2,60),(2,62),(2,64),(2,66),(4,67),(4,69),(10,71),(2,67),(2,66)])==190
add(2,192,22.4,91,36)
add(1,192,22.4,70,60,64,67,71)
add(3,192,6,56,66)
add(0,192,6.2,85,79)
add(0,198.25,16.15,81,74)
add(3,198.25,16.15,68,76)
add(1,202,12.4,61,69)
# Leave room for the tune when the sustained accompaniment is in unison.
for t,u,p,v in tracks[0]:
 for k in (1,3):
  new=[]
  for l,r,n,w in tracks[k]:
   if n!=p or t>=r or u<=l:new.append((l,r,n,w))
   elif t-l>=110:new.append((l,t-4,n,w))
  tracks[k]=new
for i in [0,7,8,14,18,24,26,28,32,39,40,46,50,62,63]+list(range(64,193,8))+[79,110,143,174]:add(4,i,.72,94 if i%2==0 else 74,36)
for i in list(range(4,53,8))+list(range(68,189,8))+[190,191]:add(4,i,.67,84 if i<190 else 68,38)
for i in [0,6,8,14,18,22,24,28,32,38,40,46,50,64,70,76,84,128,134,140,148,177,184,192]:add(4,i,1.5,70 if i<54 else 57,49 if i in (0,64,128,192) else 46)
for i in list(range(2,53,4))+list(range(66,192,2)):
 if not any(t==i*120 and p>=46 for t,u,p,v in tracks[4]):add(4,i,.4,50 if i%4 else 33,42)
def vlq(x):
 b=bytes([x&127])
 while x>=128:
  x>>=7;b=bytes([128+(x&127)])+b
 return b
def chunk(k,b):return k+struct.pack('>I',len(b))+b
def write(count,name):
 data=chunk(b'MThd',struct.pack('>HHH',1,count+1,480))
 data+=chunk(b'MTrk',b'\0\xff\x51\x03'+round(60000000/105).to_bytes(3,'big')+b'\0\xff\x58\x04\x04\x02\x18\x08\0\xff\x2f\0')
 for k in range(count):
  ch=[0,1,2,3,9][k];title=names[k].encode()
  track=b'\0\xff\x03'+vlq(len(title))+title+bytes([0,192+ch,0])
  events=[];ends={}
  for i,u,p,v in sorted(tracks[k]):
   assert i>=ends.get(p,0),(k,p,i,ends[p] if p in ends else 0)
   ends[p]=u
   events.extend([(i,144+ch,p,v),(u,128+ch,p,0)])
  last=0
  for t,*event in sorted(events):
   track+=vlq(t-last)+bytes(event);last=t
  data+=chunk(b'MTrk',track+b'\0\xff\x2f\0')
 Path(name+'.mid').write_bytes(data)
write(4,'Piano');write(5,'Duath-v3')
