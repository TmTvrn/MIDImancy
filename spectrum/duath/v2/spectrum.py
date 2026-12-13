import array,math,cmath
from math import *
N=4096
w=[cmath.exp(-2j*pi*i/N) for i in range(N)]
rev=[int(f'{i:012b}'[::-1],2) for i in range(N)]
def spec(x,t,n=1700):
 k=round(t*12000)-n//2
 b=[x[k+i]*(1-cos(2*pi*i/n))/n if 0<=k+i<len(x) else 0 for i in range(n)]+[0]*(N-n)
 b=[b[i] for i in rev]
 h=1
 while h<N:
  for i in range(0,N,h*2):
   for j in range(i,i+h):
    v=b[j+h]*w[(j-i)*N//(2*h)]
    b[j+h]=b[j]-v;b[j]+=v
  h*=2
 return list(map(abs,b[:N//2]))
def peaks(b):
 return sorted([(b[i],(i+.5*(b[i-1]-b[i+1])/(b[i-1]+b[i+1]-2*b[i]))*12000/N) for i in range(2,len(b)-1) if b[i-1]<b[i]>b[i+1]],reverse=True)
