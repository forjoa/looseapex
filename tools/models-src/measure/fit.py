"""fit.py car : bends the curves of a car until its outline is the one in the photographs and its skin runs through the measured points."""
import sys,json,importlib,os,time,copy,numpy as np
from multiprocessing import Pool
os.environ.setdefault('OMP_NUM_THREADS','1')
sys.path[:0]=['.','..'];from PIL import Image;from ba import rot;import skin
CURVES=dict(plan=.03,sect=.02,front=.025,rear=.025,deck=.04,crown=.015,roof=.05,green=.03);SHEETS=dict(side=.0035,bow=.012,stern=.012,lid=.008,top=.008,cab=.008)
SC=[('nose',0,.06),('nose',1,.05),('tail',0,.04),('tail',1,.03),('glass','wf',.05),('glass','wr',.05),('glass','crown',.015),('glass','tf',.02),('glass','tr',.06)]
def pack(K):
    v=[];s=[];L=[]
    for k,w in CURVES.items(): v+=[b for a,b in K[k]];s+=[w]*len(K[k]);L.append((k,len(K[k])))
    for k,w in SHEETS.items(): a=np.array(K[k]);v+=a.ravel().tolist();s+=[w]*a.size
    for a,b,w in SC: v.append(K[a][b]);s.append(w)
    return np.array(v,float),np.array(s),L
def unpack(v,K):
    K=copy.deepcopy(K);i=0
    for k in CURVES: n=len(K[k]);K[k]=[(a,float(b)) for (a,_),b in zip(K[k],v[i:i+n])];i+=n
    for k in SHEETS: a=np.array(K[k]);K[k]=v[i:i+a.size].reshape(a.shape).tolist();i+=a.size
    for a,b,_ in SC: K[a][b]=float(v[i]);i+=1
    return K
def rays(car,M,J,K,per=260):
    O=[];D=[];W=[];tag=[]
    for p in J['cams']:
        c=np.array(J['cams'][p]);w,h=J['size'][p];f=os.environ.get('PHOTOS','photos')+'/'+J['file'][p] if not J['file'][p].startswith('/') else J['file'][p];m=np.asarray(Image.open(f.rsplit('.',1)[0]+'-mask.png'))>127
        e=m&~(np.roll(m,1,0)&np.roll(m,-1,0)&np.roll(m,1,1)&np.roll(m,-1,1));e[:3]=e[-3:]=False;e[:,:3]=e[:,-3:]=False;y,x=np.where(e)
        ok=np.ones(len(x),bool)
        for a,b,cx,d in getattr(M,'SKIP',{}).get(p,()): ok&=~((x>a)&(x<cx)&(y>b)&(y<d))
        x,y=x[ok],y[ok];g=np.random.default_rng(1).permutation(len(x))[:per];x,y=x[g],y[g];R=rot(c[1:4]);C=-R.T@c[4:7];d=np.stack([(x-w/2)/np.exp(c[0]),(y-h/2)/np.exp(c[0]),np.ones(len(x))],1)@R;d/=np.linalg.norm(d,axis=1,keepdims=True)
        O.append(np.tile(C,(len(x),1)));D.append(d);W+=[np.exp(c[0])*1280/w]*len(x);tag+=[(p,a,b) for a,b in zip(x,y)]
    return np.concatenate(O),np.concatenate(D),tag
def near(f,O,D,n=90):
    c=np.linalg.norm(O,axis=1);t=c[:,None]+np.linspace(-2.6,2.6,n)[None];P=O[:,None]+D[:,None]*t[...,None];v=f(*P.reshape(-1,3).T).reshape(len(O),n);i=v.argmin(1);return t[np.arange(len(O)),i],v.min(1)
def resid(v):
    K,O,D,T,X,v0,s=G;f=skin.body(unpack(v,K));dt=np.array([-.05,-.02,0,.02,.05]);P=O[:,None]+D[:,None]*(T[:,None]+dt)[...,None];y=f(*P.reshape(-1,3).T).reshape(len(O),5).min(1)
    return np.r_[y/.006,f(*X.T)/.009]
G=None
def jac(a): v,j,h,r=a;w=v.copy();w[j]+=h;return (resid(w)-r)/h
def main(car,rounds=9):
    global G
    M=importlib.import_module('pts_'+car);S=importlib.import_module('shape_'+car);J=json.load(open(car+'.json'));K=json.load(open(f'K_{car}.json')) if os.environ.get('MORE') else S.K
    if os.environ.get('MORE'): K={**K,**{k:S.K[k] for k in('r','flare','axles','hub','floor','waist','span','under','hatch') if k in S.K}}
    skipP=getattr(M,'OFF',());X=np.array([q for n,q in J['pts'].items() if n not in skipP]);nm=[n for n in J['pts'] if n not in skipP]
    O,D,tag=rays(car,M,J,K);v0,s,L=pack(S.K);v=pack(K)[0];B=[]
    # neighbours move together
    i=0
    for k,n in L:
        for j in range(n-1): row=np.zeros(len(v));row[i+j]=-1;row[i+j+1]=1;B.append(row/(CURVES[k]*.45))
        i+=n
    for k,w in SHEETS.items():
        a=np.array(K[k]);n,m=a.shape
        for q in range(n):
            for r in range(m):
                if q<n-1: row=np.zeros(len(v));row[i+q*m+r]=-1;row[i+(q+1)*m+r]=1;B.append(row/(w*.7))
                if r<m-1: row=np.zeros(len(v));row[i+q*m+r]=-1;row[i+q*m+r+1]=1;B.append(row/(w*.7))
        i+=n*m
    B=np.array(B);t0=time.time();mu=1e-3
    # what is a tyre in the outline is not the body
    def keep(O,D):
        r=np.ones(len(O),bool)
        for z in K['axles']:
            for sg in(1,-1):
                t=(sg*.70-O[:,0])/D[:,0]
                for dx in(-.12,0,.12): t=(sg*.70+dx-O[:,0])/np.where(np.abs(D[:,0])<1e-6,1e-6,D[:,0]);P=O+D*t[:,None];r&=np.hypot(P[:,1]-K['hub'],P[:,2]-z)>K['hub']+.05
        lo=getattr(M,'LOW',.36)
        for sg in(1,-1):
            t=(sg*.78-O[:,0])/np.where(np.abs(D[:,0])<1e-6,1e-6,D[:,0]);P=O+D*t[:,None];r&=~((P[:,1]<lo)&(np.abs(P[:,2])<K['span'][0]+.1))
        for e in K['span']:
            t=(e-O[:,2])/np.where(np.abs(D[:,2])<1e-6,1e-6,D[:,2]);P=O+D*t[:,None];r&=~((P[:,1]<lo-.08)&(np.abs(P[:,0])<.85))
        return r
    T,y=near(skin.body(K),O,D);P=O+D*T[:,None];ok=keep(O,D)&(P[:,1]>getattr(M,'LOW',.30))&(np.abs(y)<.22);O,D,T=O[ok],D[ok],T[ok];tag=[t for t,k in zip(tag,ok) if k];print(len(O),'rays',len(v),'numbers')
    for it in range(rounds):
        T,_=near(skin.body(unpack(v,K)),O,D);G=(K,O,D,T,X,v0,s);r=resid(v)
        with Pool(11) as pool: Jm=np.array(pool.map(jac,[(v,j,2e-4,r) for j in range(len(v))],chunksize=6)).T
        nr=len(O);w=1/np.sqrt(1+(r/2.)**2);A=Jm*w[:,None];b=-r*w;R=np.concatenate([A,np.diag(1/s),B]);q=np.r_[b,-(v-v0)/s,-(B@(v-v0))];st=np.linalg.lstsq(R,q,rcond=None)[0];v=v+st*(1 if it>1 else .7)
        if it%4==0 or it==rounds-1: print(it,'outline mm: median %.1f  80%% %.1f'%tuple(np.percentile(np.abs(r[:nr])*6,[50,80])),'points mm %.1f'%(np.median(np.abs(r[nr:]))*9),round(time.time()-t0,1),flush=True)
        if np.abs(st/s).max()<.02: break
    K2=unpack(v,K);json.dump(K2,open(f'K_{car}.json','w'));f=skin.body(K2);T,y=near(f,O,D);e=np.argsort(-np.abs(y))[:14];print('worst outline',[(tag[i][0],int(tag[i][1]),int(tag[i][2]),round(y[i]*1000)) for i in e]);y=f(*X.T);print('points off, mm',{nm[i]:round(y[i]*1000) for i in np.argsort(-np.abs(y))[:10]})
if __name__=='__main__': main(sys.argv[1])
