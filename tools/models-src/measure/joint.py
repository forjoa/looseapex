"""joint.py car [rounds] : cameras, points and shape in turn, each held against the outlines"""
import sys,os,json,importlib,time,numpy as np
os.environ.setdefault('OMP_NUM_THREADS','2')
sys.path[:0]=['.','..'];import skin,fit;from ba import rot,solve_car
def step(car):
    M=importlib.import_module('pts_'+car);J=json.load(open(car+'.json'));K=json.load(open(f'K_{car}.json'));f=skin.body(K);ids=list(M.photos);M.LENS={p:(3. if p not in getattr(M,'KEEP',()) else w) for p,w in getattr(M,'LENS',{}).items()}
    O,D,tag=fit.rays(car,M,{**J,'cams':{p:J['cams'][p] for p in ids}},K,110);T,y=fit.near(f,O,D);P=O+D*T[:,None];low=getattr(M,'LOW',.36);ok=(np.abs(y)<.22)&(P[:,1]>low+.03)
    for z in K['axles']:
        for x in(-.7,.7): t=(x-O[:,0])/np.where(np.abs(D[:,0])<1e-6,1e-6,D[:,0]);Q=O+D*t[:,None];ok&=np.hypot(Q[:,1]-K['hub'],Q[:,2]-z)>K['hub']+.05
    tag=[t for t,k in zip(tag,ok) if k];I=np.array([ids.index(t[0]) for t in tag]);UV=np.array([t[1:] for t in tag],float);W=np.array([J['size'][p] for p in ids],float);dt=np.linspace(-.24,.24,13);T=T[ok];hold=[None,None]
    def more(C,X,names):
        O=np.empty((len(I),3));D=np.empty((len(I),3))
        for i,c in enumerate(C):
            k=I==i;R=rot(c[1:4]);e=np.exp(c[0]);o=-R.T@c[4:7];d=np.stack([(UV[k,0]-W[i,0]/2)/e,(UV[k,1]-W[i,1]/2)/e,np.ones(k.sum())],1)@R;O[k]=o;D[k]=d/np.linalg.norm(d,axis=1)[:,None]
        # the nearest pass by the skin, along a ray that may have moved
        t=np.einsum('ij,ij->i',hold[0]-O,D) if hold[0] is not None else T;Q=O[:,None]+D[:,None]*(t[:,None]+dt)[...,None];v=f(*Q.reshape(-1,3).T).reshape(len(I),-1);
        if hold[0] is None: hold[0]=O+D*(t+dt[v.argmin(1)])[:,None]
        j=np.clip(v.argmin(1),1,11);r=np.arange(len(I));a,b,c_=v[r,j-1],v[r,j],v[r,j+1];q=a-2*b+c_;s=np.where(q>1e-9,(a-c_)/(2*np.where(q>1e-9,q,1)),0);m=b-.25*(a-c_)*np.clip(s,-1,1)
        return np.r_[m*250*.45,f(*X.T)*np.array([0. if n in getattr(M,'OFF',()) else 25. for n in names])]
    c,P,face=solve_car(M,True if os.environ.get('LOUD') else False,J,more);J.update(cams=c,pts=P,face=face,lift=M.lift);json.dump(J,open(car+'.json','w'))
    for p in ids: q=np.array(c[p]);print(p,'f/w %.2f'%(np.exp(q[0])/J['size'][p][0]),'at',(-rot(q[1:4]).T@q[4:7]).round(2),end='; ')
    print()
if __name__=='__main__':
    os.environ['MORE']='1';t=time.time()
    for i in range(int((sys.argv+['2'])[2])): step(sys.argv[1]);print('cameras',round(time.time()-t));fit.main(sys.argv[1],3);print('shape',round(time.time()-t),flush=True)
