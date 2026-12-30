"""Cameras of photographs and places of named points, solved together. A car is the same left and right: a point seen on either side is one unknown.
car file: WB, HUB, FACE (guess of x of the rim face), guess{name:(x,h,z)}, photos{id:(file,(w,h),azimuth deg, distance, {name:(u,v)})}; names end in L, R or nothing for the middle."""
import os
os.environ.setdefault("OMP_NUM_THREADS","1")
import sys,json,importlib,numpy as np
from scipy.optimize import least_squares
def rot(a):
    t=np.linalg.norm(a)
    if t<1e-12: return np.eye(3)
    k=a/t;K=np.array([[0,-k[2],k[1]],[k[2],0,-k[0]],[-k[1],k[0],0]]);return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
def cam0(az,d,w,up=1.5,f=1.2):
    """Looking at the car from azimuth az (0: at its nose, 90: at its left)."""
    a=np.radians(az);C=np.array([np.sin(a)*d,up,np.cos(a)*d]);z=np.array([0,.6,0])-C;z/=np.linalg.norm(z);x=np.cross(z,[0,1,0]);x/=np.linalg.norm(x);y=np.cross(z,x);R=np.stack([x,y,z])
    th=np.arccos(np.clip((np.trace(R)-1)/2,-1,1));v=np.array([R[2,1]-R[1,2],R[0,2]-R[2,0],R[1,0]-R[0,1]]);r=v/(2*np.sin(th))*th if np.sin(th)>1e-3 else np.array([0,np.pi,0]) 
    return np.r_[np.log(f*w),r,-R@C]
def proj(c,X,wh):
    q=X@rot(c[1:4]).T+c[4:7];return q[:,:2]/np.maximum(q[:,2:],.1)*np.exp(c[0])+np.array(wh)/2
def solve_car(M,verbose=True,start=None,more=None):
    ids=list(M.photos);names=sorted({n.rstrip('LR') if n[-1] in 'LR' else n for p in ids for n in M.photos[p][4]}-{'wf','wr'});mid=[n for n in names if n in M.guess and M.guess[n][0]==0]
    x0=np.concatenate([cam0(M.photos[p][2],M.photos[p][3],M.photos[p][1][0],getattr(M,'UP',{}).get(p,1.5),1.2*M.photos[p][3]/5) for p in ids]);g=np.array([M.guess[n] for n in names],float);nc=len(ids)*7
    LI=getattr(M,'LIFT',0);lift=np.zeros(len(ids))
    def unpack(v):
        lift[:]=v[-2-len(ids):-2] if LI else 0;P=dict(zip(names,v[nc:nc+3*len(names)].reshape(-1,3)*np.array([[0. if n in mid else 1.,1.,1.] for n in names])));face=v[-2:];return P,face
    def place(n,P,face):
        s=1
        if n[-1] in 'LR': s=1 if n[-1]=='L' else -1;n=n[:-1]
        if n=='wf': return np.array([s*face[0],M.HUB,M.WB/2])
        if n=='wr': return np.array([s*face[1],M.HUB,-M.WB/2])
        q=P[n]*[s,1,1]
        if n in mid: q=q*[0,1,1]
        return q
    def res(v,full=False):
        P,face=unpack(v);out=[];det=[]
        for i,p in enumerate(ids):
            f,wh,_,_,pts=M.photos[p][:5];k=list(pts);X=np.array([place(n,P,face)+([0,lift[i],0] if n[:-1] in('wf','wr') else [0,0,0]) for n in k]);u=proj(v[7*i:7*i+7],X,wh);e=(u-np.array([pts[n] for n in k]))*1280/wh[0];out.append(e.ravel());det+=[(p,n,*e[j]) for j,n in enumerate(k)]
        if full: return det
        out.append((v[nc:nc+3*len(names)]-g.ravel())*.8);out.append((v[-2:]-M.FACE)*150);out.append(np.array([(P[n][k]-val)*w for (n,k),(val,w) in getattr(M,'FIX',{}).items()]).reshape(-1));out.append((v[[7*i for i in range(len(ids))]]-x0[[7*i for i in range(len(ids))]])*np.array([getattr(M,'LENS',{}).get(p,.6) for p in ids]))
        if LI: out.append(lift*LI)
        if more: out.append(more(v[:nc].reshape(-1,7),np.array([P[n] for n in names]),names))
        return np.concatenate(out)
    v=np.r_[x0,g.ravel(),np.zeros(len(ids) if LI else 0),M.FACE]
    # first the cameras with the points where they are thought to be, then everything
    P0,face0=unpack(v)
    def first(i):
        f,wh,_,_,pts=M.photos[ids[i]][:5];k=list(pts);X=np.array([place(n,P0,face0) for n in k]);U=np.array([pts[n] for n in k])
        def one(c): return np.r_[((proj(c,X,wh)-U)*1280/wh[0]).ravel(),(c[0]-x0[7*i])*(3000. if ids[i] in getattr(M,'LENS',{}) else .6)]
        return min((least_squares(one,np.r_[cam0(M.photos[ids[i]][2]+da,M.photos[ids[i]][3]*k,M.photos[ids[i]][1][0],getattr(M,'UP',{}).get(ids[i],1.5),1.2*M.photos[ids[i]][3]/5*k)],loss='soft_l1',f_scale=10,max_nfev=80) for da in(-15,0,15) for k in((1.,) if ids[i] in getattr(M,'LENS',{}) else (.7,1.,1.4))),key=lambda r:r.cost).x
    if start: v=np.r_[np.concatenate([start['cams'][p] for p in ids]),np.concatenate([start['pts'].get(n,M.guess[n]) for n in names]),start.get('lift',np.zeros(len(ids))) if LI else [],start['face']]
    else:
        for i in range(len(ids)): v[7*i:7*i+7]=first(i)
    r=least_squares(res,v,loss='soft_l1',f_scale=2.5,max_nfev=12 if start else 60,x_scale='jac');v=r.x;P,face=unpack(v)
    M.lift=lift.tolist()
    if verbose:
        print('lift',lift.round(3))
        D=res(v,True)
        for i,p in enumerate(ids):
            e=np.array([[a,b] for q,_,a,b in D if q==p]);c=v[7*i:7*i+7];C=-rot(c[1:4]).T@c[4:7];print(p,'rms px %.1f'%np.sqrt((e**2).sum(1).mean()),'f/w %.2f'%(np.exp(c[0])/M.photos[p][1][0]),'at',C.round(2))
        print('worst',[(p,n,round(a,1),round(b,1)) for p,n,a,b in sorted(D,key=lambda d:-np.hypot(d[2],d[3]))[:10]]);print('face',face.round(3));print('outside',{n:q.round(2).tolist() for n,q in P.items() if abs(q[0])>.85})
        for n in names: print(f'  {n:10s}',P[n].round(3))
    return {p:v[7*i:7*i+7].tolist() for i,p in enumerate(ids)},{n:P[n].tolist() for n in names},face.tolist()
if __name__=='__main__':
    sys.path.insert(0,'.');M=importlib.import_module('pts_'+sys.argv[1]);c,P,face=solve_car(M);json.dump(dict(lift=M.lift,cams=c,pts=P,face=face,size={p:M.photos[p][1] for p in M.photos},file={p:M.photos[p][0] for p in M.photos}),open(f'{sys.argv[1]}.json','w'))
