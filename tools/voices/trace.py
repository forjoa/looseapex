# Step 1: how fast the engine turned at every moment of a recording.
# Usage: python trace.py DIR car    with DIR/rec/<freesound id>.mp3, listed in docs/engine-recordings.md
# Needs numpy, scipy, matplotlib and ffmpeg. Writes DIR/py/<piece>.npz, and DIR/plots to check by eye:
# the lines have to lie on the harmonics.
import sys,os,subprocess,numpy as np
from scipy.signal import stft
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
R=sys.argv[1]; SR=22050
for d in ('py','plots','out'): os.makedirs(f'{R}/{d}',exist_ok=True)
def load(f): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,np.float32).astype(float)
# piece: recording, cylinders that sound apart, (second, revs) read off a spectrogram; the rest is found
SEG={
'coupe_on':('183654',4,[(5.6,2430),(12,4350),(18,6150),(23.0,7480)]),
'coupe_off':('183654',4,[(23.25,6900),(24.4,4500),(25.2,3400),(26.2,2300)]),
'coupe_idle':('183654',4,[(28.3,1130),(31.0,1080)]),
'hatch_on':('669623',4,[(4.4,2550),(7,4400),(9.1,6480)]),
'hatch_on0':('669623',4,[(1.2,1350),(2.0,1950),(2.5,2550),(3.6,3840)]),
'hatch_off':('669623',4,[(44.6,4800),(47,4350),(50.6,3500)]),
'hatch_idle':('669623',4,[(0.05,890),(0.8,890)]),
'truck_on':('865222',4,[(11.2,1150),(12.4,1500),(13.2,1900),(15.3,2200),(17,3500),(17.9,3900)]),
'truck_off':('865222',4,[(18.0,3800),(18.8,2300),(19.5,1050)]),
'truck_idle':('865222',4,[(0.2,815),(4.6,815)]),
'bike_on':('361407',1,[(18.0,3300),(18.8,5500)]),
'bike_on2':('361407',1,[(19.4,3950),(20.6,6100)]),
'bike_on3':('361407',1,[(21.1,4600),(23.0,6000)]),
'bike_off':('361407',1,[(29,4300),(31,3500),(33.5,2950)]),
'bike_mid':('361407',1,[(8.8,2300),(15.8,2150)]),
'bike_idle':('361407',1,[(35.6,1480),(37.9,1480)]),
'boxer_a':('273334',1,[(10.35,3750),(10.8,3000),(11.1,2480)]),
'boxer_b':('273334',1,[(16.7,4350),(17.0,3850),(17.6,3000)]),
'boxer_c':('273334',1,[(25.35,4480),(25.8,3900),(26.5,3000),(27.0,2500),(27.3,2200)]),
'boxer_idle':('273334',4,[(0.3,733),(6.8,733)]),
'boxerb_a':('369797',1,[(25.3,3700),(26.0,3100),(26.5,2500),(27.0,2000)]),
'boxerb_b':('369797',1,[(15.9,3000),(16.6,2500),(17.4,1900)]),
'boxerb_idle':('369797',4,[(6.8,860),(11.3,860)]),
# The six and the V8s: revs are the sound of the cylinders, times 120, over their number.
'six_on':('194701',6,[(24.4,1140),(25.4,2100),(26.0,2840),(26.6,3900),(27.15,4880)]),
'six_on2':('194701',6,[(28.25,3060),(29.2,3600),(30.1,4280)]),
'six_on3':('194701',6,[(3.7,1240),(5.0,2500),(6.0,3680)]),
'six_off':('194701',6,[(9.45,2960),(10.1,1700)]),
'tourer_on':('496171',6,[(18.6,3660),(20.0,4000),(22.0,5000),(23.0,5960),(24.0,7240),(25.35,8400)]),
'tourer_on0':('496171',6,[(11.7,3240),(15.0,3440),(18.0,3600)]),
'tourer_off':('496171',6,[(25.8,8000),(26.5,6100),(27.5,4100),(28.5,2500),(29.2,2000)]),
'tourer_low':('496171',6,[(29.4,1940),(31.0,1640)]),
'race_on':('185151',6,[(56.1,4080),(56.7,4800),(57.3,5840),(57.95,6500)]),
'race_on0':('185151',6,[(36.75,1960),(37.0,2800),(37.3,3960)]),
'race_hold':('185151',6,[(52.1,5600),(53.6,6000)]),
'race_off':('185151',6,[(37.45,3920),(37.8,2800),(38.0,2040)]),
'race_off2':('185151',6,[(53.9,5300),(54.6,4300),(55.0,4000)]),
'race_idle':('185151',6,[(22.7,1100),(25.1,1100)]),
'v8_on':('360451',8,[(48.5,2190),(49.0,3075),(49.4,3750),(49.8,4725),(50.15,5430)]),
'v8_off':('360451',8,[(35.0,3450),(35.5,2670),(36.1,1950),(37.0,1170),(37.9,750)]),
'v8_off2':('360451',8,[(23.0,3180),(23.7,2250),(24.7,1230),(25.6,720)]),
'v8_idle':('360451',8,[(5.0,690),(9.0,675)]),
# An electric car: the teeth of its one gear sing at 6, 10 and 12 times a turn of 120 / revs seconds.
'electric_on':('761685',10,[(0.25,5760),(0.4,7200),(0.57,8880),(0.7,10080),(0.9,11640),(1.1,13200),(1.25,14400),(1.38,15600),(1.6,17160),(1.9,19320),(2.3,21840),(2.6,23760),(2.9,25560),(3.2,27000),(3.5,28440),(4.0,30960),(4.4,32400)]),
'xv_idle':('397351',4,[(0.5,770),(17,750)]),
}
def refine(x,cyl,A,tol=.09,win=.12):
    a=np.array(A,float); t0,t1=a[0,0],a[-1,0]; pad=.15
    i0=int(max(0,t0-pad)*SR); y=x[i0:int((t1+pad)*SR)]; n=int(win*SR); h=int(.005*SR); nf=32768
    f,t,Z=stft(y,SR,'hann',n,n-h,nf); L=np.log(np.abs(Z)+1e-5); k=int(130/(SR/nf)); m=np.cumsum(np.pad(L,((k,k),(0,0)),'edge'),0); W=L-(m[2*k:]-m[:-2*k])[:len(L)]/(2*k)
    tt=t+i0/SR; c=np.exp(np.interp(tt,a[:,0],np.log(a[:,1]))); g=np.arange(-tol,tol+1e-9,.004); S=np.zeros((len(g),len(t)))
    for i,e in enumerate(g):
        r=c*np.exp(e); o0=r/120
        for q in range(1,41):
            fr=q*o0; ok=fr<(3300 if cyl==10 else 1600); w=(1 if q%cyl==0 else .45)/np.sqrt(q/cyl+.5)
            S[i]+=np.where(ok,W[(fr/(SR/nf)).round().astype(int).clip(0,len(W)-1),np.arange(len(t))]*w,0)
    S/=8; D=S[:,0].copy(); B=[]
    for j in range(1,len(t)):
        C=np.stack([np.where((np.arange(len(g))-d>=0)&(np.arange(len(g))-d<len(g)),np.roll(D,d),-1e9)-.05*abs(d) for d in range(-3,4)]); b=C.argmax(0); D=C.max(0)+S[:,j]; B.append(np.arange(len(g))-(b-3))
    p=[int(D.argmax())]
    for b in B[::-1]: p.append(int(b[p[-1]]))
    e=g[np.array(p[::-1])]; K=np.hanning(15); K/=K.sum(); e=np.convolve(np.pad(e,7,'edge'),K,'valid')
    u=(tt>=t0)&(tt<=t1); return tt[u],(c*np.exp(e))[u],(tt,f,W),e
if __name__=='__main__':
    want=sys.argv[2:]; N=[s for s in SEG if (s.split('_')[0] if s[:6]!='boxerb' else 'boxerb') in want]; fig,ax=plt.subplots(1,len(N),figsize=(5*len(N),7),squeeze=False)
    for A,s in zip(ax[0],N):
        f,cyl,a=SEG[s]; x=load(f'{R}/rec/{f}.mp3'); t,r,(tt,fr,W),e=refine(x,cyl,a,.03 if 'idle' in s or 'mid' in s or cyl==10 else .09); m=fr<(3000 if cyl==10 else 700)
        A.pcolormesh(tt[::2],fr[m][::3],W[m][::3,::2],vmin=0,vmax=4,cmap='magma',shading='nearest')
        for q in ((2,4,6,8) if cyl==4 else (cyl/2,cyl,1.5*cyl,2*cyl) if cyl>4 else (1,2,3,4,6)): A.plot(t,r/120*q,'c',lw=.5)
        A.set_title(f'{s} {r[0]:.0f}-{r[-1]:.0f} e{abs(e).max():.2f}'); np.savez(f'{R}/py/{s}.npz',t=t,r=r,src=f,cyl=cyl)
    fig.tight_layout(); fig.savefig(f'{R}/plots/seg_{want[0]}.png',dpi=52)
