import sys,numpy as np,soundfile as sf
from scipy.signal import stft,correlate
from math import gcd
src,dst,bpm,bars,end=sys.argv[1],sys.argv[2],float(sys.argv[3]),int(sys.argv[4]),float(sys.argv[5])
x,sr=sf.read(src);m=x.mean(1);hop=128
_,_,Z=stft(m,sr,nperseg=1024,noverlap=1024-hop);S=np.log1p(100*abs(Z));on=np.maximum(np.diff(S,axis=1),0).sum(0);on-=np.convolve(on,np.ones(300)/300,'same');on=on[:int(end*sr/hop)]
fr=sr/hop;n=len(on);F=np.fft.rfft(on,2*n);ac=np.fft.irfft(abs(F)**2)[:n]/np.maximum(n-np.arange(n),1);ac/=ac[0]
# Wiederholungs-Abstand bei vier Takten genau bestimmen
for b in (1,2,4,8,16):
    c=b*4*60/bpm*fr;r=int(c*.03);lo=int(c)-r;k=lo+int(np.argmax(ac[lo:lo+2*r]));print(b,'Takte: %.4f s  = %.2f bpm, Guete %.2f'%(k/fr,b*240/(k/fr),ac[k]))
b=min(bars,8);c=b*240/bpm*fr;r=int(c*.02);lo=int(c)-r;k=lo+int(np.argmax(ac[lo:lo+2*r]));L=int(round(k/fr*bars/b*sr));real=bars*240/(L/sr)
beat=60/real*fr;ph=np.arange(0,beat,.5);idx=np.arange(int(len(on)/beat)-1)
p=ph[int(np.argmax([on[(q+idx*beat).astype(int)].sum() for q in ph]))]
best=None;w=int(1.0*fr);C=S[:220]
for i in range(int((end*fr-L/hop)/beat)-1):
    s=int(p+i*beat)
    if s<w: continue
    a=C[:,s-w:s];d=C[:,s+L//hop-w:s+L//hop];a2=C[:,s:s+w];d2=C[:,s+L//hop:s+L//hop+w]
    if a.shape!=d.shape or a2.shape!=d2.shape: continue
    e=((a-d)**2).mean()+((a2-d2)**2).mean();
    if best is None or e<best[0]: best=(e,s)
s=max(best[1]*hop-int(.012*sr),0)
W=int(.05*sr);T=x[s-W:s].mean(1);R=x[s+L-W-240:s+L+240].mean(1);sh=int(np.argmax(correlate(R,T,'valid')))-240;L+=sh
f=int(.04*sr);g=np.linspace(0,np.pi/2,f)[:,None];y=x[s:s+L].copy();y[-f:]=y[-f:]*np.cos(g)+x[s-f:s]*np.sin(g)
rms=y.std();G=min(10**(-1/20)/abs(y).max(),.16/rms);y*=G;sf.write(dst,y,sr,subtype='PCM_16')
clip=(abs(x)>.9999).sum();print('ab %.3f s, %.3f s lang, %.2f bpm, Naht %.3f, Schub %d, RMS %.3f, volle Ausschlaege im Original %d'%(s/sr,L/sr,bars*240*sr/L,best[0],sh,y.std(),clip))
