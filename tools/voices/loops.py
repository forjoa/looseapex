# Step 2: loops of an engine at steady revs, cut out of recordings where the revs move.
# Usage: python loops.py DIR car    after trace.py. Writes DIR/out/<car>.mp3 and .json; publish.py puts them in the game.
import sys,subprocess,json,numpy as np
R=sys.argv[1]; car=sys.argv[2]; SR=32000
def load(f): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f'{R}/rec/{f}.mp3','-ac','1','-ar','48000','-f','f32le','-'],capture_output=True).stdout,np.float32).astype(float)
# revs of the loops; shift: which revs of the source a loop is taken from (below 1 = a deeper engine)
C={
'crossover':dict(cyl=4,on=[750,1150,1550,2000,2500,3000,3500,4000,4500,5100,5800,6500],off=[750,1300,1900,2600,3400,4300,5400,6500],
  src_on=['coupe_on','xv_idle'],src_off=['coupe_off','xv_idle'],shift=1.22,clean=0.85,tilt=-7,rest=0.22,edge=1700,low=3),
'boxer':dict(cyl=4,on=[750,1100,1500,2000,2450,2900,3400,3900,4400,5000,5700,6400],off=[850,1300,1900,2500,3100,3800,4800,6000],
  src_on=['boxer_c','boxer_b','boxer_a','boxer_idle'],src_off=['boxerb_a','boxerb_b','boxerb_idle'],shift=1,clean=0.35,tilt=2,rest=0.7,edge=2600,low=2),
'coupe':dict(cyl=4,on=[1050,1500,2000,2450,2900,3400,3900,4400,4900,5500,6100,6800,7500],off=[1100,1700,2400,3100,3900,4900,6000,7200],
  src_on=['coupe_on','coupe_idle'],src_off=['coupe_off','coupe_idle'],shift=1,clean=0.7,tilt=0,rest=0.25,edge=3400,low=0),
'hatch':dict(cyl=4,on=[900,1350,1800,2300,2800,3300,3800,4300,4800,5400,6000,6700],off=[900,1500,2200,3000,3700,4400,5300,6500],
  src_on=['hatch_on','hatch_on0','hatch_idle'],src_off=['hatch_off','hatch_idle'],shift=1,clean=0.65,tilt=0,rest=0.4,edge=2600,low=0),
'truck':dict(cyl=4,on=[800,1100,1400,1700,2050,2450,2850,3250,3700,4200],off=[800,1150,1600,2100,2700,3400,4100],
  src_on=['truck_on','truck_idle'],src_off=['truck_off','truck_idle'],shift=1,clean=0.55,tilt=1,rest=0.5,edge=2300,low=3),
'bike':dict(cyl=1,on=[1480,2000,2600,3200,3800,4400,5000,5600,6200,6900,7700,8600],off=[1480,2150,2900,3600,4300,5200,6500,8200],
  src_on=['bike_on2','bike_on3','bike_on','bike_mid','bike_idle'],src_off=['bike_off','bike_mid','bike_idle'],shift=1,clean=0.4,tilt=1,rest=0.7,edge=3000,low=1),
'six':dict(cyl=6,on=[950,1350,1800,2300,2800,3300,3850,4450,5100,5800,6600,7500],off=[950,1500,2200,3000,3900,5000,6300,7500],
  src_on=['six_on','six_on2','six_on3','race_idle'],src_off=['six_off','race_off2','race_idle'],shift=0.8,clean=0.75,tilt=2,rest=0.25,edge=2600,low=1),
'rotary':dict(cyl=4,on=[1100,1600,2150,2750,3400,4100,4900,5700,6600,7500,8300],off=[1100,1750,2550,3500,4600,5900,7300,8300],
  src_on=['race_on','race_on0','race_hold','race_idle'],src_off=['race_off','race_off2','race_idle'],shift=1,relabel=1.5,clean=0.6,tilt=3,rest=0.35,edge=3000,low=0),
'fastback':dict(cyl=6,on=[800,1150,1550,2000,2500,3000,3550,4150,4800,5500,6300,7100],off=[800,1250,1850,2550,3400,4500,5800,7100],
  src_on=['race_on','race_on0','race_hold','race_idle'],src_off=['race_off','race_off2','race_idle'],shift=0.85,clean=0.45,tilt=-1,rest=0.45,edge=2100,low=3),
'tourer':dict(cyl=6,on=[850,1250,1700,2200,2750,3300,3850,4400,5000,5700,6500,7200],off=[850,1350,2000,2800,3700,4800,6000,7200],
  src_on=['tourer_on','tourer_on0','tourer_low','race_idle'],src_off=['tourer_off','tourer_low','race_idle'],shift=1,clean=0.6,tilt=0,rest=0.35,edge=2500,low=2),
'v8':dict(cyl=8,on=[700,1000,1350,1750,2200,2650,3100,3600,4150,4800,5600,6500],off=[700,1100,1600,2200,2900,3800,5000,6500],
  src_on=['v8_on','v8_idle'],src_off=['v8_off','v8_off2','v8_idle'],shift=0.92,clean=0.45,tilt=1,rest=0.6,edge=2400,low=3),
'electric':dict(cyl=10,on=[2400,3300,4300,5500,6900,8500,10300,12300,14500,17000],off=[2400,3700,5400,7600,10400,13600,17000],
  src_on=['electric_on'],src_off=['electric_on'],shift=2.2,clean=0.75,tilt=0,rest=0.12,edge=1500,low=0,above=330),
}
from scipy.signal import resample_poly,butter,sosfiltfilt
from numpy.fft import rfft,irfft
cache={}
def seg(n):
    k=C[car].get('relabel',1)
    if n not in cache:
        z=np.load(f'{R}/py/{n}.npz'); x=load(str(z['src'])); x=sosfiltfilt(butter(6,C[car]['above'],'high',fs=48000,output='sos'),x) if 'above' in C[car] else x; t,r=z['t'],z['r']*k; s48=np.arange(int(t[0]*48000),int(t[-1]*48000)); y=x[s48]; rr=np.interp(s48/48000,t,r)
        # level through the sweep comes from the engine table, not from the microphone
        e=np.sqrt(np.convolve(y*y,np.ones(4800)/4800,'same'))+1e-6; y=y/e
        cache[n]=(y,rr,np.cumsum(rr/120/48000))
    return cache[n]
def grain(n,phase,cycles,spc):
    y,rr,ph=seg(n); want=phase+np.arange(int(round(cycles*spc)))/spc
    a=max(0,np.searchsorted(ph,want[0])-2); b=min(len(ph),np.searchsorted(ph,want[-1])+3)
    if b-a<4: a,b=max(0,len(ph)-8),len(ph)
    return np.interp(want,ph[a:b],y[a:b])
rng=np.random.default_rng(4)
def pool(names,r):
    best=[]
    for n in names:
        y,rr,ph=seg(n); u=np.where(abs(np.log(rr/r))<.05)[0]
        if len(u)>4800*1.2: best.append((0,n,ph[u[0]],ph[u[-1]]))
        else:
            j=abs(np.log(rr/r)).argmin(); d=abs(np.log(rr[j]/r)); w=int(48000*(1.6 if 'idle' in n and car=='v8' else .22)); a,b=max(0,j-w),min(len(ph)-1,j+w); best.append((d+.05,n,ph[a],ph[b]))
    best.sort(key=lambda q:q[0]); m=best[0][0]; return [q for q in best if q[0]<=m+.03 and (q[3]-q[2])>2.5]or best[:1]
def eq(x,fn):
    n=len(x); X=rfft(x); f=np.fft.rfftfreq(n,1/SR); return irfft(X*fn(f),n)
def loop(names,r,cfg,ref,on):
    src=min(r*cfg['shift'],1e9); P=pool(names,src); spc=SR*120/r
    N=max(8,int(round(1.25*r/120))); G=max(2,min(6,int(r/120*.16))); 
    def pick(target):
        p=P[rng.integers(len(P))]; span=p[3]-p[2]-(G+1)-.6; base=p[2]+.1+max(0,span)*rng.random(); L=int(round((G+1)*spc)); best=None
        # where in the cycle it starts, so that it continues what is there
        for o in np.linspace(0,1,25)[:-1]:
            g=grain(p[1],base+o,G+1,spc); k=min(len(target),len(g)); a,b=low(g[:k]),target[:k]; c=(a*b).sum()/np.sqrt((a*a).sum()*(b*b).sum()+1e-9)
            if best is None or c>best[0]: best=(c,base+o,p[1])
        o0=best[1]
        for o in np.linspace(-.03,.03,9):
            g=grain(best[2],o0+o,G+1,spc); k=min(len(target),len(g)); a,b=low(g[:k]),target[:k]; c=(a*b).sum()/np.sqrt((a*a).sum()*(b*b).sum()+1e-9)
            if c>best[0]: best=(c,o0+o,best[2])
        return best[0],grain(best[2],best[1],G+1,spc)
    sos=butter(2,r/120*13 if 'above' in cfg else min(900,r/120*(14 if cfg['cyl']==1 else 12)),fs=SR,output='sos'); low=lambda g:sosfiltfilt(sos,g)
    total=int(round(N*spc)); out=np.zeros(total); W=np.zeros(total); score=[]
    # one mean cycle: every grain is laid in its phase, and part of its noise is averaged away
    m=int(round(spc)); cyc=ref if ref is not None else None
    if cyc is None: p=P[0]; tmpl=low(grain(p[1],(p[2]+p[3])/2,G+1,spc))
    else: tmpl=low(np.interp((np.arange(int((G+1)*spc))/spc%1)*len(cyc),np.arange(len(cyc)+1),np.append(cyc,cyc[0])))
    gs=[pick(tmpl) for _ in range(26)]
    # A piece that does not resemble its neighbour is laid over itself instead.
    if np.median([c for c,_ in gs])<.5: p=P[0]; tmpl=low(grain(p[1],(p[2]+p[3])/2,G+1,spc)); gs=[pick(tmpl) for _ in range(26)]
    k=min(len(g) for _,g in gs); q=np.array([c for c,_ in gs]); top=np.argsort(-q)[:16]; mean=np.mean([gs[i][1][:k] for i in top],0)
    ck=int(spc*G)//int(spc); mc=np.mean([np.interp(np.arange(512)/512*spc+j*spc,np.arange(k),mean) for j in range(ck)],0)
    pos=0; h=0; win=np.hanning(int(2*spc)+2)[1:-1]; 
    fade=int(spc); env=np.ones(k); env[:fade]=np.sin(np.linspace(0,np.pi/2,fade))**2; env[-fade:]=np.cos(np.linspace(0,np.pi/2,fade))**2
    st=0.0
    while st<N-1e-6:
        i=int(round(st*spc)); g=gs[top[h%len(top)]][1][:k]; h+=1; score.append(q[top[(h-1)%len(top)]])
        idx=(i+np.arange(k))%total; out[idx]+=(cfg['clean']*mean+(1-cfg['clean'])*g)*env; W[idx]+=env; st+=min(G,N-st) if N-st>=G else N-st
    out/=np.maximum(W,.2); f1=r/120*cfg['cyl']
    lo=lambda f:1/(1+(np.maximum(1,26)/np.maximum(f,1e-3))**6)
    def curve(f):
        c=lo(f)*10**(cfg['low']/20/(1+(f/140)**2)); e=cfg['edge']*(1 if on else .62)*(.75+.5*r/cfg['on'][-1]); c*=1/np.sqrt(1+(f/e)**4)
        c*=10**(cfg['tilt']/20*np.exp(-(np.log(np.maximum(f,1)/1100)/.8)**2)*(1 if on else -.6))
        c*=1-.86*np.exp(-((f-5800)/2300)**4)   # the whistle band
        return c*(f<9500)
    # The loop is N whole cycles, so what belongs to the engine sits on every Nth line, and the room between them.
    X=rfft(out); j=np.arange(len(X)); d0=np.abs((j+N/2)%N-N/2); near=np.exp(-(d0/max(1.2,N*.07))**2); X*=near+(1-near)*np.where(j<N*1.5,1,cfg['rest']); out=irfft(X,len(out))
    y=eq(out,curve); y/=np.sqrt((y*y).mean()); d=(1.1 if on else .7); y=np.tanh(y*.5*d+.06)-np.tanh(.06); y=eq(y,lambda f:lo(f)*(1-.7*np.exp(-((f-5800)/2300)**4))*(f<9500)); y/=np.sqrt((y*y).mean())
    return y,mc,float(np.mean(score)),[p[1] for p in P]
def main():
    cfg=C[car]; out={}; parts=[]; at=0.0; meta=[]; PADS=int(.06*SR); marker=np.zeros(int(.1*SR)); marker[int(.05*SR)]=.95
    stream=[marker]; pos=len(marker); mids=None; rep=[]
    for layer in ('on','off'):
        L=cfg[layer]; mid=len(L)//2; res={}; ref=mids
        order=list(range(mid,len(L)))+list(range(mid-1,-1,-1)); refs={}
        for i in order:
            rf=refs.get(i-1) if i>mid else refs.get(i+1) if i<mid else mids
            y,mc,sc,ps=loop(cfg['src_'+layer],L[i],cfg,rf,layer=='on'); refs[i]=mc; res[i]=y; rep.append(f'{layer}{L[i]}:{sc:.2f}{"/".join(p.split("_")[-1] for p in ps)}')
        if mids is None: mids=refs[mid]
        for i in range(len(L)):
            y=res[i]*.16; y=np.clip(y,-.95,.95); stream+= [y[-PADS:],y,y[:PADS],np.zeros(int(.02*SR))]; meta.append([layer,L[i],pos+PADS,len(y),round(max(8,int(round(1.25*L[i]/120)))*120*SR/len(y),3)]); pos+=2*PADS+len(y)+int(.02*SR)
    s=np.concatenate(stream); s.astype(np.float32).tofile(f'{R}/out/{car}.f32'); json.dump(dict(car=car,sr=SR,marker=int(.05*SR),loops=meta),open(f'{R}/out/{car}.json','w'))
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i',f'{R}/out/{car}.f32','-c:a','libmp3lame','-b:a','64k','-write_xing','0',f'{R}/out/{car}.mp3'],check=True)
    import os; print(car,f'{len(s)/SR:.1f}s',os.path.getsize(f'{R}/out/{car}.mp3')//1024,'kB',' '.join(rep))
main()
