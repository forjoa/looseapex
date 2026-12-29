"""The skin of a car: one smooth function of a table of curves. Plain numpy, so that the same function
can be laid under a mesh by Blender and held against photographs by whatever measures it.
x: to the car's left, h: metres above the ground, z: forward, 0 in the middle between the axles."""
import numpy as np
clip=np.clip
def spline(pts):
    p=np.array(sorted(pts),float);x,y=p[:,0],p[:,1];h=np.diff(x);d=np.diff(y)/h
    m=np.zeros(len(x));m[1:-1]=np.where(d[1:]*d[:-1]>0,3*(h[1:]+h[:-1])/((2*h[1:]+h[:-1])/np.where(d[:-1]==0,1e-9,d[:-1])+(h[1:]+2*h[:-1])/np.where(d[1:]==0,1e-9,d[1:])),0);m[0],m[-1]=d[0],d[-1]
    def f(t):
        t=np.asarray(t,float);c=np.clip(t,x[0],x[-1]);i=np.clip(np.searchsorted(x,c)-1,0,len(h)-1);u=(c-x[i])/h[i]
        r=(1+2*u)*(1-u)**2*y[i]+u*(1-u)**2*h[i]*m[i]+u*u*(3-2*u)*y[i+1]+u*u*(u-1)*h[i]*m[i+1]
        return r+(t-c)*np.where(t<x[0],m[0],m[-1])
    return f
def smax(a,b,r):
    k=np.maximum(r-np.abs(a-b),0)/r
    return np.maximum(a,b)+k*k*r/4
smin=lambda a,b,r:-smax(-a,-b,r)
def _basis(t,n):
    """n uniform cubic B-splines over 0..1: smooth twice over, whatever the numbers in front of them."""
    u=clip(t,0,1)*(n-3);i=np.minimum(u.astype(int),n-4);u=u-i;w=np.stack([(1-u)**3,3*u**3-6*u*u+4,-3*u**3+3*u*u+3*u+1,u**3])/6;return i,w
def sheet(c,ua,ub):
    """A soft hill map: c[i][j] over u in ua and v in ub."""
    c=np.asarray(c,float);n,m=c.shape
    def f(u,v):
        i,a=_basis((np.asarray(u,float)-ua[0])/(ua[1]-ua[0]),n);j,b=_basis((np.asarray(v,float)-ub[0])/(ub[1]-ub[0]),m);r=0.
        for k in range(4):
            for l in range(4): r=r+a[k]*b[l]*c[i+k,j+l]
        return r
    return f
def flare(z,h,out,inner,wide,axles,hub,low=.15):
    """How far a wing swells round its wheel."""
    r=np.minimum(*[np.hypot(z-a,h-hub) for a in axles]);return out*np.exp(-np.clip((r-inner)/wide,0,None)**2)*np.clip((h-low)/.12,0,1)
def body(K):
    """K: plan, sect, front, rear, deck, crown, roof, green: curves. nose, tail: how the ends are rounded, seen from above.
    under: how far the body reaches down, along the car; without it, floor everywhere.
    hatch: the tail runs on up to the roof, and how soft it meets it.
    side, bow, stern, lid, top, cab: soft corrections on top. r: how soft the edges are. See the cars."""
    s={k:spline(K[k]) for k in('plan','sect','front','rear','deck','crown','roof','green')};S=K['span'];zf,zr=S
    c={k:sheet(K[k],a,b) for k,a,b in(('side',(zr,zf),(.15,1.05)),('bow',(.15,1.0),(0,.85)),('stern',(.15,1.1),(0,.85)),('lid',(zr,zf),(0,.8)),('top',(-2.,1.4),(0,.7)),('cab',(-2.,1.2),(.75,1.55))) if k in K}
    o=lambda k,u,v:c[k](u,v) if k in c else 0.
    n4,n2,np_=K['nose'];t4,t2,tp=K['tail'];G=K['glass'];r=K['r'];fl=K['flare'];ax=K['axles'];hub=K['hub'];low=spline(K['under']) if 'under' in K else (lambda z:K['floor']);lo=spline(K['waist']) if isinstance(K['waist'],(list,tuple)) else (lambda z:K['waist'])
    def f(x,h,z):
        a=np.abs(x);side=a-(s['plan'](z)+s['sect'](h)+o('side',z,h)+flare(z,h,*fl,ax,hub))
        nose=z-(s['front'](h)-n4*a**np_-n2*a*a+o('bow',h,a));tail=-z-(s['rear'](h)-t4*a**tp-t2*a*a+o('stern',h,a))
        top=h-(s['deck'](z)-s['crown'](z)*(a/.8)**2+o('lid',z,a));b=smax(side,top,r['side']);b=smax(b,nose,r['nose']);b=smax(b,tail,r['tail']);b=smax(b,low(z)-h,r['floor'])
        w=np.where(z>G['mid'],z+G['wf']*a*a*clip((z-G['mid'])/.5,0,1),z-G['wr']*a*a*clip((G['zr']-z)/.45,0,1))
        g=smax((h-(s['roof'](w)-G['crown']*(a/.55)**2+o('top',z,a)))*G['kt'],(a-(s['green'](h)-G['tf']*clip((z-G['zf'])/.8,0,1)**2-G['tr']*clip((G['zr']-z)/1.,0,1)**1.6+o('cab',z,h)))*.92,r['roof'])
        if K.get('hatch'): g=smax(g,tail,K['hatch'])
        return smin(b,smax(g,lo(z)-h,.02),r['join'])
    return f
