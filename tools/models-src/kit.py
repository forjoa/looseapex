"""Everything the cars share: a skin that is one smooth function, a grid laid over it, drawings laid
onto it, a few solid shapes, wheels, the dark corners, and the way out to a file.
x: to the car's left, h: metres above the ground as it stands in the game, z: forward."""
import bpy,bmesh,sys,os,math,json,numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
bpy.ops.wm.read_factory_settings(use_empty=True)
C=dict(f=None,FP=1.5,RP=-1.5,axles=(1.2,-1.2),hub=.3,arch=.35,deep=.5,floor=.2,rings=[],stations=22,steps=(.3,.62,.85,1),shoulder=None,top=1.7,across=14,hide=lambda q,n:np.zeros(len(q),bool),tone=lambda c:np.zeros(len(c),int),tones=[('paint','#ffffff')],well='#0b0b0d',cuts=[],holes=[],cams={},size={})
from skin import smax,smin,spline,clip,flare,body
import skin
def solve(p,d,lo,hi,n=0):
    """First crossing coming in from outside: p + d*t, t from hi down to lo. The skin tells about how far away it is, so the steps are as long as that allows."""
    f=C['f'];N=len(p);t=np.full(N,float(hi));a=t.copy();b=np.full(N,np.nan);on_=np.arange(N)
    for k in range(130):
        v=f(*(p[on_]+d[on_]*t[on_,None]).T);hit=v<=0;b[on_[hit]]=t[on_[hit]];go=on_[~hit];a[go]=t[go];t[go]-=np.clip(v[~hit]*.55,.005,.08);on_=go[t[go]>lo]
        if not len(on_): break
    miss=np.isnan(b);b=np.where(miss,hi,b);a=np.where(miss,hi,a)
    for _ in range(18):
        m=(a+b)/2;ins=f(*(p+d*m[:,None]).T)<=0;b=np.where(ins,m,b);a=np.where(ins,a,m)
    return p+d*((a+b)/2)[:,None]
def normal(p,e=2e-3):
    f=C['f'];g=np.stack([f(*(p+np.eye(3)[k]*e).T)-f(*(p-np.eye(3)[k]*e).T) for k in range(3)],1)
    return g/(np.linalg.norm(g,axis=1,keepdims=True)+1e-12)
# ---- the grid: rings round the body up to its shoulder, then a cap
def rim():
    a=np.radians([0,8,16,24,31,37,42,47,52,58,66,76]);b=np.radians([100,110,119,126,132,137,142,147,153,161,170,180]);F,R=C['FP'],C['RP']
    return [(F,t) for t in a]+[(z,math.pi/2) for z in np.linspace(F,R,C['stations'])]+[(R,t) for t in b]
def flat(h,rays=None):
    r=rays or rim();h=np.broadcast_to(np.asarray(h,float),(len(r),));p=np.array([(0,hh,z) for (z,_),hh in zip(r,h)],float);d=np.array([(math.sin(t),0,math.cos(t)) for _,t in r]);return solve(p,d,.12,1.6,110)
def grid():
    # The lowest rings follow the underside: a bumper that ends higher up has them closer together.
    U,top_=C.get('under'),C.get('bend',.48);rows=[]
    n_=len(C['rings'])
    for i,h in enumerate(C['rings']):
        q=flat(h)
        # Where the bonnet comes down lower than a ring stands, the ring goes under it instead of over it.
        if h>=top_:
            for _ in range(2): q=flat(np.minimum(h,C['shoulder'](q[:,2],q[:,0])-.009*(n_-i)))
        if U is not None and h<top_:
            if not i:
                low=U(q[:,2])
                for _ in range(9): low=low*.5+U(flat(low+.003)[:,2])*.5
            q=flat(low+.003+(h-C['rings'][0])*(top_-low-.003)/(top_-C['rings'][0]))
        rows.append(q)
    last=C['rings'][-1];P=rows[-1];H=C['shoulder'](P[:,2],P[:,0])
    for _ in range(3): Q=flat(H);H=C['shoulder'](Q[:,2],Q[:,0])
    low_=rows[-1][:,1]
    for k in C['steps']: rows.append(flat(low_+(H-low_)*k))
    S=rows[-1];K=len(S);n=np.arange(K);e=11;zf,zr=S[0,2]-.16,S[-1,2]+.16;spine=np.interp(n,[0,e,K-1-e,K-1],[zf,C['FP']-.02,C['RP']+.02,zr]);spine[e+2:K-e-2]=S[e+2:K-e-2,2];spine[[e+1,K-e-2]]=(spine[[e,K-e-3]]+spine[[e+2,K-e-1]])/2;top=[];A=C['across'];up=np.array([0,1.,0])
    for i in range(K):
        w=np.r_[0,np.linspace(0,.12,40)[1:],np.linspace(.12,1,260)[1:]];a=S[i];xz=np.stack([a[0]*(1-w),0*w,a[2]+(spine[i]-a[2])*w],1);q=solve(xz.copy(),np.tile(up,(len(w),1)),.3,C['top'],120);q[0]=a
        N=normal(q);L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1)+.16*np.linalg.norm(np.diff(N,axis=0),axis=1))];top.append(np.stack([np.interp(np.linspace(0,L[-1],A),L,q[:,k]) for k in range(3)],1))
    top=np.array(top).transpose(1,0,2)
    for j in range(4,A): top[j]=solve(top[j]*[1,0,1],np.tile(up,(K,1)),.3,C['top'],120)
    return np.array(rows+list(top[1:]))
# ---- parts: name -> list of (points, normals, triangles, colours)
P={}
def fresh():
    old=dict(P);P.clear();return {k:join(v) for k,v in old.items()}
def join(L): return (np.concatenate([a[0] for a in L]),np.concatenate([a[1] for a in L]),np.concatenate([a[2]+o for a,o in zip(L,np.r_[0,np.cumsum([len(a[0]) for a in L])[:-1]])]),np.concatenate([a[3] for a in L]))
def hexa(c): v=[int(c.lstrip('#')[i:i+2],16)/255 for i in(0,2,4)];return np.array([(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x in v])
def put(part,v,n,t,col='#ffffff',mirror=False):
    v=np.asarray(v,float);t=np.asarray(t,int);t=t[(np.abs(v[t][:,:,0])<1.25).all(1)];fn=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]])
    if n is None:
        n=np.zeros_like(v)
        for k in range(3): np.add.at(n,t[:,k],fn)
        n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12
    else: n=np.asarray(n,float);bad=(fn*n[t].mean(1)).sum(1)<0;t=t.copy();t[bad]=t[bad][:,::-1]
    c=np.tile(hexa(col),(len(v),1));P.setdefault(part,[]).append((v,n,t,c))
    if mirror: P[part].append((v*[-1,1,1],n*[-1,1,1],t[:,::-1],c.copy()))
# ---- drawings: laid onto the skin from the side, from above, or round the nose and the tail
_seen={}
def turn(pt,back):
    """(x, h) on the nose or the tail, or (None, h, z) on its corner: the direction it is seen in from the pivot."""
    h=pt[1];key=(back,round(h,3));R,F=C['RP'],C['FP']
    if key not in _seen: a=np.radians(np.linspace(0,89.5,160));_seen[key]=(a,flat(h,[(R if back else F,math.pi-t if back else t) for t in a]))
    a,q=_seen[key]
    if pt[0] is None: return float(np.interp(pt[2] if back else -pt[2],q[:,2] if back else -q[:,2],a))
    s=np.sign(pt[0]) or 1;k=int(np.argmax(q[:,0]));return float(s*np.interp(abs(pt[0]),q[:k+1,0],a[:k+1]))
FR=lambda pts:[(turn(p,False),p[1]) for p in pts]
RR=lambda pts:[(turn(p,True),p[1]) for p in pts]
def land(uv,kind):
    u,w=uv[:,0],uv[:,1];o=0.*u;one=lambda *v:np.tile(np.array(v,float),(len(u),1))
    if kind=='side': p,d,lo,hi=np.stack([o,w,u],1),one(1,0,0),.15,1.5
    elif kind=='top': p,d,lo,hi=np.stack([u,o,w],1),one(0,1,0),.3,C['top']
    elif kind=='front': p,d,lo,hi=np.stack([o,w,o+C['FP']],1),np.stack([np.sin(u),o,np.cos(u)],1),.12,1.6
    else: p,d,lo,hi=np.stack([o,w,o+C['RP']],1),np.stack([np.sin(u),o,-np.cos(u)],1),.12,1.6
    return solve(p.astype(float),d.astype(float),lo,hi,110)
def soft(pts,k=2,cut=.2):
    p=np.asarray(pts,float)
    for _ in range(k): q=np.roll(p,-1,0);p=np.stack([p*(1-cut)+q*cut,p*cut+q*(1-cut)],1).reshape(-1,2)
    return p
def grow(p,d):
    p=np.asarray(p,float);a=np.roll(p,1,0);b=np.roll(p,-1,0);t=b-a;t/=np.linalg.norm(t,axis=1,keepdims=True)+1e-9;n=np.stack([t[:,1],-t[:,0]],1);return p+n*d*(1 if np.sum(p[:,0]*b[:,1]-b[:,0]*p[:,1])>0 else -1)
def sheet(poly,step):
    bm=bmesh.new();bm.faces.new([bm.verts.new((a,b,0)) for a,b in poly]);lo,hi=np.min(poly,0),np.max(poly,0)
    for ax in(0,1):
        s=step if np.isscalar(step) else step[ax]
        for c in np.arange(lo[ax]+s*.5,hi[ax],s): co=[0,0,0];co[ax]=c;no=[0,0,0];no[ax]=1;bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=co,plane_no=no)
    bmesh.ops.triangulate(bm,faces=bm.faces[:]);bm.verts.index_update();v=np.array([x.co[:2] for x in bm.verts]);t=np.array([[x.index for x in f.verts] for f in bm.faces]);bm.free();return v,t
def stick(part,poly,kind,col,up=.005,step=.10,mirror=True,dome=0,skin=None):
    uv,t=sheet(np.asarray(poly,float),step);q=land(uv,kind);n=normal(q);o=np.full(len(q),up)
    if dome: r=np.linalg.norm((uv-uv.mean(0))/((uv.max(0)-uv.min(0))/2),axis=1);o=up+dome*np.sqrt(np.clip(1-r*r,0,1));q=q+n*o[:,None];n=q-(q.mean(0)-n.mean(0)*.10);n/=np.linalg.norm(n,axis=1,keepdims=True)
    else: q=q+n*o[:,None]
    put(part,q,n,t,col,mirror)
def ribbon(path,kind,wide=.007,col='#08090c',up=.0045,step=.06,mirror=True,part='trim'):
    p=np.asarray(path,float);L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))];s=np.unique(np.r_[L,np.linspace(0,L[-1],max(2,int(L[-1]/step)+1))]);p=np.stack([np.interp(s,L,p[:,k]) for k in(0,1)],1)
    t=np.gradient(p,axis=0);t/=np.linalg.norm(t,axis=1,keepdims=True)+1e-9;n=np.stack([-t[:,1],t[:,0]],1)*wide/2
    if kind in('front','rear'): n[:,0]/=.6
    uv=np.concatenate([p+n,p-n]);m=len(p);T=[]
    for i in range(m-1): T+=[(i,i+1,m+i+1),(i,m+i+1,m+i)]
    q=land(uv,kind);nn=normal(q);put(part,q+nn*up,nn,T,col,mirror)
def ellipse(x,y,a,b,n=20): return [(x+a*math.cos(t),y+b*math.sin(t)) for t in np.linspace(0,2*math.pi,n,endpoint=False)]
def rect(x0,y0,x1,y1): return [(x0,y0),(x1,y0),(x1,y1),(x0,y1)]
def bow(z,r0,r1,a0,a1,n=18):
    """A band round a wheel, as a drawing from the side. Degrees from the front of the car over the top."""
    A=np.radians(np.linspace(a0,a1,n));return [(z+r1*math.cos(a),C['hub']+r1*math.sin(a)) for a in A]+[(z+r0*math.cos(a),C['hub']+r0*math.sin(a)) for a in A[::-1]]
# ---- measured on photographs: pixels through the camera of the photograph onto the skin
def _rot(a):
    t=np.linalg.norm(a);k=a/t;K=np.array([[0,-k[2],k[1]],[k[2],0,-k[0]],[-k[1],k[0],0]]);return np.eye(3)+math.sin(t)*K+(1-math.cos(t))*K@K
def seen(photo,pts,mirror=True):
    """Where on the car the pixels of a photograph lie. On its right side: moved over to the left."""
    c=np.array(C['cams'][photo]);w,h=C['size'][photo];R=_rot(c[1:4]);o=-R.T@c[4:7];p=np.asarray(pts,float);d=np.stack([(p[:,0]-w/2)/math.exp(c[0]),(p[:,1]-h/2)/math.exp(c[0]),np.ones(len(p))],1)@R;d/=np.linalg.norm(d,axis=1,keepdims=True)
    D=np.linalg.norm(o);O=np.tile(o,(len(p),1));q=solve(O,-d,-(D+3),-(D-3))
    # Right at the edge of the car a pixel may pass by it: then the place it comes nearest to.
    ts=np.linspace(D-2.8,D+2.8,700);f=C['f']
    for i in np.where(np.linalg.norm(q-O,axis=1)<D-2.95)[0]: q[i]=o+d[i]*ts[np.argmin(f(*(o+d[i]*ts[:,None]).T))]
    return q*[-1,1,1] if mirror and q[:,0].mean()<0 else q
def on(kind,q):
    if kind=='side': return q[:,[2,1]]
    if kind=='top': return q[:,[0,2]]
    return np.stack([np.arctan2(q[:,0],(q[:,2]-C['FP']) if kind=='front' else (C['RP']-q[:,2])),q[:,1]],1)
def T(kind,photo,pts,mirror=True): return on(kind,seen(photo,pts,mirror))
def grid_of(photo,x0,y0,s):
    """Pixels as they were read off an enlarged piece of a photograph."""
    return lambda kind,pts,mirror=True:T(kind,photo,[(x/s+x0,y/s+y0) for x,y in pts],mirror)
def both(half):
    """A drawing of the left half, closed over the middle: first and last point lie near it."""
    h=np.asarray(half,float);o=h[::-1]*[-1,1];return np.concatenate([h,o[np.abs(o[:,0])>1e-6]])
def fine(p,step):
    """The same outline with points no further apart than step."""
    p=np.asarray(p,float);out=[]
    for a,b in zip(p,np.roll(p,-1,0)): n=max(1,int(np.ceil(np.linalg.norm(b-a)/step)));out+=[a+(b-a)*i/n for i in range(n)]
    return np.array(out)
def crosses(p):
    """Whether an outline runs over itself."""
    m=len(p);x=lambda a,b,c:(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    for i in range(m):
        for j in range(i+2,m-(i==0)):
            a,b,c,e=p[i],p[i+1],p[j],p[(j+1)%m]
            if x(a,b,c)*x(a,b,e)<0 and x(c,e,a)*x(c,e,b)<0: return True
    return False
def opening(poly,kind,inn=.12,out=.35,mirror=True):
    """Cuts this outline out of the shell: along the direction it faces, or the nearest one from which it does not overlap itself."""
    p=np.asarray(poly,float);q=land(p,kind);k=np.linalg.norm(q-np.roll(q,1,0),axis=1)>.005;p,q=p[k],q[k];m=q.mean(0);d0=np.array([1.,0,0]) if kind=='side' else np.array([0,1.,0]) if kind=='top' else np.array([m[0],0,m[2]-(C['FP'] if kind=='front' else C['RP'])]);d0/=np.linalg.norm(d0)
    for w in(0,.12,-.12,.25,-.25,.4,-.4,.55,-.55,.7,-.7,.85,-.85,1,-1):
        d=d0 if kind=='top' else np.array([d0[0]*math.cos(w)+d0[2]*math.sin(w),0,d0[2]*math.cos(w)-d0[0]*math.sin(w)]);t=(q-m)@d;base=q-t[:,None]*d;e=np.array([1.,0,0]) if kind=='top' else np.array([d[2],0,-d[0]]);u=np.cross(d,e)
        if not crosses(np.stack([base@e,base@u],1)): break
    else: raise ValueError(f'this outline cannot be cut out: {kind} {np.round(p.mean(0),2)}')
    n=len(q);v=np.concatenate([base+d*(t.min()-inn),base+d*(t.max()+out)])
    F=[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[((i+1)%n,i,n+i,n+(i+1)%n) for i in range(n)];C['holes'].append((v,F))
    if mirror: C['holes'].append((v*[-1,1,1],F))
def ring(part,poly,kind,out,inn,col,up=.003,step=.09,mirror=True,sink=0.):
    """A band along an outline: a seal, a frame. sink: how much deeper its inner edge lies."""
    p=fine(poly,step);a,b=land(grow(p,out),kind),land(grow(p,-inn),kind);na,nb=normal(a),normal(b);n=len(p);T_=[]
    for i in range(n): j=(i+1)%n;T_+=[(i,j,n+j),(i,n+j,n+i)]
    put(part,np.concatenate([a+na*up,b+nb*(up-sink)]),np.concatenate([na,nb]),T_,col,mirror)
def frame(out,holes,col='#0a0a0c',part='satin',kind='side',up=.004,step=.10,mirror=True):
    """The black surround of the side windows, in one piece: everything between the outer line and the panes."""
    bm=bmesh.new();e=[]
    for q in [fine(out,step)]+[fine(h,step) for h in holes]:
        v=[bm.verts.new((a,b,0)) for a,b in q];e+=[bm.edges.new((v[i],v[(i+1)%len(v)])) for i in range(len(v))]
    bmesh.ops.triangle_fill(bm,use_beauty=True,edges=e);bm.verts.index_update();uv=np.array([x.co[:2] for x in bm.verts]);t=np.array([[x.index for x in f.verts] for f in bm.faces]);bm.free();c=uv[t].mean(1);t=t[~np.any([inside(c,h) for h in holes],0)];q=land(uv,kind);n=normal(q);put(part,q+n*up,n,t,col,mirror)
def glaze(poly,kind,col='#ffffff',part='glass',up=-.006,step=.12,mirror=True): stick(part,poly,kind,col,up,step,mirror)
def lamp(poly,kind,deep=.07,wall='#8f959c',back='#5d6268',shrink=.012,mirror=True,part='rim',cover='clear',tint_='#ffffff',step=.05):
    """A lamp with a depth: an opening, walls that go in, something at the back of it, clear glass over it. Gives back what is needed to put bulbs in."""
    opening(grow(poly,-.002),kind,.05,.2,mirror);p=fine(poly,step);q=land(p,kind);m=q.mean(0);d=np.array(dict(front=(0,0,1.),top=(0,.6,.8)).get(kind,(0,0,-1.)));n=len(p);c=q*1.;low=m+(q-m)*(1-shrink/np.maximum(np.linalg.norm(q-m,axis=1,keepdims=True),.02));low=low-d*deep
    v=[];t=[];N=[]
    for i in range(n): j=(i+1)%n;k=len(v);v+=[c[i],c[j],low[j],low[i]];e=np.cross(c[j]-c[i],low[i]-c[i]);e/=np.linalg.norm(e)+1e-9;e=e if e@(m-d*deep/2-(c[i]+low[j])/2)>0 else -e;N+=[e]*4;t+=[(k,k+1,k+2),(k,k+2,k+3)]
    put(part,v,N,t,wall,mirror);uv,tt=sheet(p,.2);z=land(uv,kind);s=m+(z-m)*.985-d*deep;put(part,s,np.tile(d,(len(s),1)),tt,back,mirror);
    if cover: stick(cover,poly,kind,tint_,.001,(.07,.05),mirror)
    return m,d
def bulb(at,r,deep=.045,mirror=True,ringcol='#d5d9de',lens='#fff6e0',look=(0,0,1.),glow=.55,seg=16):
    """A round reflector and the light in it, looking forward."""
    d=np.array(look,float);d/=np.linalg.norm(d);a=np.cross([0,1.,0],d);a/=np.linalg.norm(a);b=np.cross(d,a);A=np.linspace(0,2*math.pi,seg+1);pr=[(0,r*1.06),(.004,r),(-deep*.55,r*.80),(-deep,r*.42)];V=np.array([np.array(at)+(a*math.cos(t)+b*math.sin(t))*q+d*e for t in A for e,q in pr]);m=len(pr);t_=[];N=np.array([-(a*math.cos(t)+b*math.sin(t))*.75+d*.66 for t in A for _ in pr])
    for i in range(seg):
        for j in range(m-1): t_+=[(i*m+j,i*m+j+1,(i+1)*m+j+1),(i*m+j,(i+1)*m+j+1,(i+1)*m+j)]
    put('rim',V,N,t_,ringcol,mirror);L=[np.array(at)-d*deep*.35]+[np.array(at)-d*deep*.7+(a*math.cos(t)+b*math.sin(t))*r*glow for t in A[:-1]];put('lamp',L,np.array([d]+[(a*math.cos(t)+b*math.sin(t))*.5+d*.86 for t in A[:-1]]),[(0,i,i%seg+1) for i in range(1,seg+1)],lens,mirror)
def seam(kind,pts,wide=.006,mirror=True,col='#08090c'): ribbon(pts,kind,wide,col,.003,.07,mirror)
def half(pts):
    """The left half of a drawing that lies over the middle: its first and last points are put exactly there."""
    p=np.asarray(pts,float).copy();p[0,0]=p[-1,0]=0;return both(p)
def lone(pts,kind='side',wide=.005):
    """A closed line on one side of the car only: the fuel flap, on its right."""
    ribbon(np.r_[pts,pts[:1]],kind,wide,mirror=False);a,b,c,d=P['trim'][-1];P['trim'][-1]=(a*[-1,1,1],b*[-1,1,1],c[:,::-1],d)
def lip(path,out,thick,col='#101114',part='satin',back=.05,step=.08):
    """A splitter along the foot of the nose or the tail: path is a drawing (kind, points), out how far it reaches past the skin."""
    kind,pts=path;p=np.asarray(pts,float);L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))];s=np.linspace(0,L[-1],int(L[-1]/step)+2);p=np.stack([np.interp(s,L,p[:,k]) for k in(0,1)],1);q=land(p,kind);n=normal(q)*[1,0,1];n/=np.linalg.norm(n,axis=1,keepdims=True);o=out if np.ndim(out)==0 else np.interp(s/L[-1],np.linspace(0,1,len(out)),out)[:,None]
    loft(part,np.stack([q-n*back,q+n*(o-.006),q+n*o+[0,.004,0],q+n*o+[0,thick-.004,0],q+n*(o-.008)+[0,thick,0],q-n*back+[0,thick*1.3,0]],1),col)
def span(part,x,secs,col,n=9,lift=.0,curve=None):
    """A blade from one side to the other: secs is its profile (z, h), lift how much higher its middle stands."""
    loft(part,[[(x*t,h+lift*(1-t*t)+(curve(abs(t)) if curve else 0),z) for z,h in secs] for t in np.linspace(-1,1,n)],col)
def slab(part,pts,x,thick,col,mirror=True):
    """A flat piece drawn from the side (z, h), standing at x."""
    p=np.asarray(pts,float);m=p.mean(0);loft(part,[[(a,q[1],q[0]) for q in(m+(p-m)*k)] for a,k in((x-thick/2,.94),(x-thick*.25,1),(x+thick*.25,1),(x+thick/2,.94))],col,mirror)
def card(kind,h,w=.52,t=.11,up=.012,back=False):
    """The number plate: blank."""
    q=land(np.array([(0.,h)]),kind)[0];s=-1 if kind=='rear' else 1;box('trim',(0,q[1],q[2]+s*up*.5),(w+.012,t+.012,.012),'#15161a');box('gloss',(0,q[1],q[2]+s*(up*.5+.006)),(w,t,.006),'#e6e7e4')
def pops(lid,drop,size=(.275,.130,.05),glass=(.178,.092)):
    """Lamps that rise. Drawn risen: the game sinks them by drop until their lids lie in the bonnet. How far they sink is in car-glb.ts too."""
    top=land(np.array(lid),'top');uv,t=sheet(lid,.10);q=land(uv,'top');n=normal(q);q=q+n*.004+[0,drop,0];put('pop_paint',q,n,t,'#ffffff',True)
    o=top+normal(top)*.004+[0,drop,0];m=len(o);low=o-[0,drop+.015,0];v=np.concatenate([o,low]);T_=[]
    for i in range(m): j=(i+1)%m;T_+=[(i,j,m+j),(i,m+j,m+i)]
    s=v[np.array(T_)].reshape(-1,3);put('pop_trim',s,None,np.arange(len(s)).reshape(-1,3),'#0b0c0e',True)
    c=o.mean(0);z=o[:,2].max()-.012;h=o[:,1].min()-size[1]*.5;soften('pop_trim',(c[0],h,z-.02),size,'#0d0e11',.012,True);box('pop_gloss',(c[0],h-.004,z+.008),(glass[0]+.022,glass[1]+.02,.006),'#b9bfc6',0,True);box('pop_lamp',(c[0],h-.004,z+.013),(*glass,.006),'#fff6e0',0,True);print('lamp',c.round(3),round(float(h),3),round(float(z),3))
# ---- what is behind the glass
def lining(skin_,z0,z1,h0,ratio=.22,deep=.028,col='#1d1e22'):
    """The inside of the shell, seen through the windows: the same skin, turned round, a little further in."""
    v,n,t=skin_;c=v[t].mean(1);t=t[(c[:,2]<z0)&(c[:,2]>z1)&(c[:,1]>h0)];u,i=np.unique(t,return_inverse=True);me=bpy.data.meshes.new('l');me.from_pydata([(x,-z,h) for x,h,z in v[u]-n[u]*deep],[],i.reshape(-1,3)[:,::-1].tolist());o=bpy.data.objects.new('l',me);bpy.context.scene.collection.objects.link(o);bpy.context.view_layer.objects.active=o
    bm=bmesh.new();bm.from_mesh(me);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.004);bm.to_mesh(me);bm.free();k=o.modifiers.new('d','DECIMATE');k.ratio=ratio;e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();e.calc_loop_triangles();w=np.array([(x.co.x,x.co.z,-x.co.y) for x in e.vertices]);tt=np.array([x.vertices[:] for x in e.loop_triangles]);put('trim',w,None,tt,col)
def cabin(seat,floor,dash,wide=.36,back=None,seat_col='#2a2b30',driver=True,wheel_=True,high=.66,head=True,suit='#30343c',helmet='#e9e9e6',lean=.34):
    """seat: (z, h) of the cushion. dash: (z of its face, h of its top, half width). Dark and simple: it is seen through tinted glass."""
    z,h=seat;zd,hd,wd=dash;x=wide
    box('trim',(0,floor,(zd+(back[0] if back else z-.35))/2),(2*wd,.02,abs(zd-(back[0] if back else z-.35))+.3),'#141518');soften('trim',(0,hd-.10,zd+.16),(2*wd,.20,.40),'#17181b',.05)
    for s in(1,-1):
        soften('trim',(s*x,h-.05,z+.02),(.48,.15,.50),seat_col,.05,rot=-.10);t=.62;soften('trim',(s*x,h+.02+t/2*math.cos(lean),z-.24-t/2*math.sin(lean)),(.47,t,.13),seat_col,.05,rot=-lean)
        if head: soften('trim',(s*x,h+.12+t*math.cos(lean),z-.26-t*math.sin(lean)),(.26,.17,.09),seat_col,.035,rot=-lean)
    if back: zb,hb,wb,tall=back;soften('trim',(0,hb-.05,zb+.22),(2*wb,.14,.44),seat_col,.05);soften('trim',(0,hb+tall/2*math.cos(lean),zb-.05-tall/2*math.sin(lean)),(2*wb,tall,.12),seat_col,.05,rot=-lean)
    if wheel_:
        c=np.array([x,hd-.02,zd-.10]);tl=.42;ring_=[c+.18*np.array([math.cos(a),math.sin(a)*math.cos(tl),math.sin(a)*math.sin(tl)]) for a in np.linspace(0,2*math.pi,15)];tube('trim',ring_,.014,'#0b0b0d',5);tube('trim',[ring_[0],c,ring_[7]],.012,'#0b0b0d',4);tube('trim',[c,c+[0,-.12,.25]],.02,'#0b0b0d',5)
    if driver:
        hz=z-.26-.50*math.sin(lean);hh=h+high;egg((x,hh,hz+.06),(.125,.145,.150),'trim',helmet,2.2,False,(12,8));egg((x,hh+.012,hz+.10),(.108,.062,.128),'gloss','#0a0c10',2.4,False,(12,6))
        egg((x,h+.32,hz+.07),(.235,.27,.13),'trim',suit,2.6,False,(12,7));w=[np.array([x+s*.16,hd-.02,zd-.13]) for s in(1,-1)]
        for s,q in zip((1,-1),w): tube('trim',[(x+s*.22,h+.44,hz+.08),(x+s*.29,h+.24,(hz+zd)/2+.02),q],.045,suit,6);egg(q,(.045,.05,.05),'trim','#17181b',2.2,False,(8,5))
def pane(z0,z1,x0,x1,k,n=11):
    """A windscreen or a rear window seen from above: foot and head, half widths, and how much it is wrapped."""
    e=np.linspace(-1,1,n);return np.array([(x0*t,z0-k*(x0*t)**2) for t in e]+[(x1*t,z1-k*(x1*t)**2) for t in e[::-1]])
def inside(p,poly):
    x,y=p[:,0],p[:,1];r=np.zeros(len(p),bool);n=len(poly)
    for i in range(n): (a,b),(c,d)=poly[i],poly[(i+1)%n];r^=((b>y)!=(d>y))&(x<(c-a)*(y-b)/((d-b) if d!=b else 1e-12)+a)
    return r
def under(sides=(),tops=(),low=.7):
    """What lies behind glass: found once, stepped back, and left out."""
    def hide(q,n):
        r=np.zeros(len(q),bool)
        for s in sides: r|=inside(q[:,[2,1]],s)&(np.abs(n[:,0])>.4)
        for s in tops: r|=inside(q[:,[0,2]],s)&(n[:,1]>.12)&(q[:,1]>low)
        return r
    return hide
# ---- solid shapes
def box(part,c,s,col,rot=0,mirror=False,taper=(1,1)):
    """rot: about the axle. taper: how wide and how long the top is, as shares of the foot."""
    v=np.array([(a*(taper[0] if b>0 else 1),b,d*(taper[1] if b>0 else 1)) for a in(-1,1) for b in(-1,1) for d in(-1,1)],float)*np.array(s)/2
    if rot: v=np.stack([v[:,0],v[:,1]*math.cos(rot)-v[:,2]*math.sin(rot),v[:,1]*math.sin(rot)+v[:,2]*math.cos(rot)],1)
    V=[];T=[]
    for f in [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]: k=len(V);V+=[v[i] for i in f];T+=[(k,k+1,k+2),(k,k+2,k+3)]
    put(part,np.array(V)+np.array(c),None,T,col,mirror)
def soften(part,c,s,col,r=.02,mirror=False,rot=0,seg=2):
    """A box with round edges, by Blender's bevel."""
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=1)
    for v in bm.verts: v.co=Vector((v.co.x*s[0],v.co.y*s[1],v.co.z*s[2]))
    bmesh.ops.bevel(bm,geom=bm.edges[:],offset=r,segments=seg,profile=.5,affect='EDGES');bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]);bmesh.ops.triangulate(bm,faces=bm.faces[:]);bm.verts.index_update()
    v=np.array([x.co[:] for x in bm.verts]);t=np.array([[x.index for x in f.verts] for f in bm.faces]);bm.free()
    if rot: v=np.stack([v[:,0],v[:,1]*math.cos(rot)-v[:,2]*math.sin(rot),v[:,1]*math.sin(rot)+v[:,2]*math.cos(rot)],1)
    # Flat faces stay flat, only the edges are round.
    h=np.array(s)/2-r;w=v if not rot else np.stack([v[:,0],v[:,1]*math.cos(-rot)-v[:,2]*math.sin(-rot),v[:,1]*math.sin(-rot)+v[:,2]*math.cos(-rot)],1);n=w-np.clip(w,-h,h);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
    if rot: n=np.stack([n[:,0],n[:,1]*math.cos(rot)-n[:,2]*math.sin(rot),n[:,1]*math.sin(rot)+n[:,2]*math.cos(rot)],1)
    put(part,v+np.array(c),n,t,col,mirror)
def loft(part,secs,col,mirror=False,caps=True,flat_=False):
    S=np.array(secs,float);a,b,_=S.shape;v=S.reshape(-1,3);T=[]
    for i in range(a-1):
        for j in range(b): k=(j+1)%b;T+=[(i*b+j,i*b+k,(i+1)*b+k),(i*b+j,(i+1)*b+k,(i+1)*b+j)]
    if caps: T+=[(0,j+1,j) for j in range(1,b-1)]+[((a-1)*b,(a-1)*b+j,(a-1)*b+j+1) for j in range(1,b-1)]
    t=np.array(T);fn=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]])
    if np.sum((v[t[:,0]]-v.mean(0))*fn)<0: t=t[:,::-1]
    if flat_: v=v[t].reshape(-1,3);t=np.arange(len(v)).reshape(-1,3)
    put(part,v,None,t,col,mirror)
def tube(part,path,r,col,seg=8,mirror=False):
    p=np.asarray(path,float);T=np.gradient(p,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True)+1e-9;secs=[];ref=np.array([0,1.,0]) if abs(T[0,1])<.9 else np.array([1.,0,0])
    for c,t in zip(p,T): a=np.cross(t,ref);a/=np.linalg.norm(a)+1e-9;b=np.cross(t,a);ref=np.cross(a,t);secs.append([c+(a*math.cos(q)+b*math.sin(q))*r for q in np.linspace(0,2*math.pi,seg,endpoint=False)])
    loft(part,secs,col,mirror)
def egg(c,s,part,col,p=2.6,mirror=True,n=(14,9)):
    A=np.linspace(0,2*math.pi,n[0],endpoint=False);B=np.linspace(-math.pi/2,math.pi/2,n[1]);sg=lambda q:float(np.sign(q)*np.abs(q)**(2/p));V=np.array([(c[0]+s[0]*sg(math.cos(b))*sg(math.cos(a)),c[1]+s[1]*sg(math.sin(b)),c[2]+s[2]*sg(math.cos(b))*sg(math.sin(a))) for b in B for a in A]);m=len(A);T=[]
    for i in range(len(B)-1):
        for j in range(m): T+=[(i*m+j,(i+1)*m+j,(i+1)*m+(j+1)%m),(i*m+j,(i+1)*m+(j+1)%m,i*m+(j+1)%m)]
    w=(V-np.array(c))/np.array(s);N=np.sign(w)*np.abs(w)**(p-1)/np.array(s);N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9;put(part,V,N,T,col,mirror)
def pipe(x,h,z0,z1,r,mirror=False):
    a=np.linspace(0,2*math.pi,15);V=[];T=[]
    for t in a: V+=[(x+r*math.cos(t),h+r*math.sin(t),z0),(x+r*math.cos(t),h+r*math.sin(t),z1)]
    for i in range(14): T+=[(2*i,2*i+2,2*i+1),(2*i+1,2*i+2,2*i+3)]
    V=np.array(V);put('rim',V,np.stack([(V[:,0]-x)/r,(V[:,1]-h)/r,0*V[:,0]],1),T,'#a9acb3',mirror);put('trim',[(x+.85*r*math.cos(t),h+.85*r*math.sin(t),z1-.002) for t in a[:-1]],np.tile([0,0,-1.],(14,1)),[(0,i,i+1) for i in range(1,13)],'#030303',mirror)
    e=[];[e.extend([(x+q*math.cos(t),h+q*math.sin(t),z1) for q in(r,.85*r)]) for t in a];put('rim',e,np.tile([0,0,-1.],(30,1)),sum([[(2*i,2*i+1,2*i+3),(2*i,2*i+3,2*i+2)] for i in range(14)],[]),'#a9acb3',mirror)
def flaps(z,x,wide,h0,h1,col='#0c0d10',back=.09): box('trim',(x,(h0+h1)/2,z-C['arch']-back+.05),(wide,h1-h0,.014),col,-.10,True)
def spot(x,h,z,r,deep=.10,mirror=False,col='#0d0e11'):
    """A round lamp looking forward."""
    A=np.linspace(0,2*math.pi,17);pr=[(-deep,.02),(-deep*.8,r*.62),(-deep*.25,r),(.012,r),(.012,r*.90)];V=np.array([(x+q*math.cos(t),h+q*math.sin(t),z+d) for t in A for d,q in pr]);m=len(pr);T=[]
    for i in range(16):
        for j in range(m-1): T+=[(i*m+j,i*m+j+1,(i+1)*m+j+1),(i*m+j,(i+1)*m+j+1,(i+1)*m+j)]
    d=np.gradient(np.array(pr),axis=0);N=np.array([(-e[0]*-math.cos(t),e[0]*math.sin(t),-e[1]) for t in A for e in d]);N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9;put('trim',V,N,T,col,mirror)
    L=[(x,h,z+.026)]+[(x+r*.9*math.cos(t),h+r*.9*math.sin(t),z+.010) for t in A[:-1]];put('lamp',L,np.array([(0,0,1.)]+[(.35*math.cos(t),.35*math.sin(t),.94) for t in A[:-1]]),[(0,i,i%16+1) for i in range(1,17)],'#fff6e0',mirror)
def spare(draw,at,tilt,turned=0):
    """A wheel that does not roll: lying in the back, tilted from flat, radians."""
    before={k:len(v) for k,v in P.items()};draw();c,s=math.cos(tilt),math.sin(tilt)
    # The axle, x of a wheel, now points up and back.
    M=np.array([[0,0,1.],[c,-s,0],[-s,-c,0]]);w,q=math.cos(turned),math.sin(turned)
    if np.linalg.det(M)<0: M=M@np.diag([1,1,-1])
    for k in list(P):
        for i in range(before.get(k,0),len(P[k])): v,n,t,col=P[k][i];P[k][i]=(about(v,turned)@M.T+np.array(at),about(n,turned)@M.T,t,col)
def write(text,z,h,size,col='#0c0d10',up=.006,slant=.22):
    """Figures on both flanks, each the right way round."""
    cu=bpy.data.curves.new('t','FONT');cu.body=text;cu.size=1;cu.align_x='CENTER';cu.align_y='CENTER';cu.offset=.022;cu.resolution_u=2;o=bpy.data.objects.new('t',cu);bpy.context.scene.collection.objects.link(o);bpy.context.view_layer.update();me=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();me.calc_loop_triangles()
    v=np.array([x.co[:2] for x in me.vertices])*size;t=np.array([x.vertices[:] for x in me.loop_triangles]);v[:,0]+=v[:,1]*slant;bpy.data.objects.remove(o)
    for side in(1,-1): q=land(np.stack([z-side*v[:,0],h+v[:,1]],1),'side');n=normal(q);q=q+n*up;put('trim',q*[side,1,1],n*[side,1,1],t,col)
# ---- the shell, with real holes for the wheels
def shell():
    G=grid();R,K,_=G.shape;v=np.concatenate([G.reshape(-1,3),G.reshape(-1,3)*[-1,1,1]]);O=R*K;F=[]
    for j in range(R-1):
        for i in range(K-1): a,b,c,d=j*K+i,j*K+i+1,(j+1)*K+i+1,(j+1)*K+i;F+=[(a,b,c,d),(O+d,O+c,O+b,O+a)]
    # The bottom goes straight across from one side to the other, so that it follows the underside.
    F+=[(i+1,i,O+i,O+i+1) for i in range(K-1)];bm=bmesh.new();vs=[bm.verts.new((x,-z,h)) for x,h,z in v]
    for f in F:
        try: bm.faces.new([vs[i] for i in f])
        except ValueError: pass
    bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=2e-4);bmesh.ops.dissolve_degenerate(bm,edges=bm.edges,dist=1e-5);bmesh.ops.holes_fill(bm,edges=bm.edges[:],sides=8)
    # Where one material ends and another begins the triangles are cut, so that the line is a line.
    for (x,h,z),(a,b,c) in C['cuts']: bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(x,-z,h),plane_no=(a,-c,b))
    bmesh.ops.triangulate(bm,faces=bm.faces[:]);bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
    me=bpy.data.meshes.new('shell');bm.to_mesh(me);bm.free();o=bpy.data.objects.new('shell',me);bpy.context.scene.collection.objects.link(o);me.materials.append(bpy.data.materials.new('skin'));well=bpy.data.materials.new('well')
    gone=bpy.data.materials.new('gone')
    def bake(): bpy.context.view_layer.update();me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()));o.modifiers.clear();o.data=me;return len(me.polygons)
    size=lambda:sum(f.area for f in o.data.polygons)
    def cut(make,most,what):
        """A cut that takes too much with it, or nothing, is made again a hair to the side."""
        before,was=o.data.copy(),size()
        for go in range(8):
            c=make(np.array([.0004,.0007,-.0005])*go*(-1)**go);k=o.modifiers.new('c','BOOLEAN');k.object=c;k.operation='DIFFERENCE';k.solver='EXACT' if go<5 else 'FLOAT';k.material_mode='TRANSFER';n=bake();bpy.data.objects.remove(c);now=size()
            if n and was-most<now<was+most and abs(now-was)>1e-5: return
            if os.environ.get('SAY'): print('error cut',what,n,round(was,3),round(now,3))
            o.data=before.copy()
        raise RuntimeError(f'could not cut {what}')
    def drum(s,z):
        def make(d): bpy.ops.mesh.primitive_cylinder_add(vertices=36,radius=C['arch']+d[1],depth=.8,location=(s*(C['deep']+.4)+d[0],-z+d[2],C['hub']+d[1]),rotation=(0,math.pi/2,0));c=bpy.context.object;c.data.materials.append(well);return c
        return make
    def prism(v,F):
        def make(d):
            w=np.array(v)+d;m_=bpy.data.meshes.new('h');m_.from_pydata([(x,-z,h) for x,h,z in w],[],F);m_.materials.append(gone);bm=bmesh.new();bm.from_mesh(m_);bmesh.ops.triangulate(bm,faces=bm.faces[:],ngon_method='EAR_CLIP')
            if bm.calc_volume(signed=True)<0: bmesh.ops.reverse_faces(bm,faces=bm.faces[:])
            bm.to_mesh(m_);bm.free();c=bpy.data.objects.new('h',m_);bpy.context.scene.collection.objects.link(c);return c
        return make
    for z in C['axles']:
        for s in(1,-1): cut(drum(s,z),1.2,('well',s,z))
    for v,F in(C['holes'][::-1] if C.get('last_first') else C['holes']): cut(prism(v,F),2.,np.mean(v,0).round(2))
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();e.calc_loop_triangles();v=np.array([(x.co.x,x.co.z,-x.co.y) for x in e.vertices]);names=[m.name if m else '' for m in e.materials];skin=[];hole=[]
    for t in e.loop_triangles:
        if 'gone' not in names[t.material_index]: (hole if 'well' in names[t.material_index] else skin).append(tuple(t.vertices))
    w=v[np.array(hole)].reshape(-1,3);put('trim',w,None,np.arange(len(w)).reshape(-1,3),C['well'])
    t=np.array(skin);n=normal(v);hid=C['hide'](v,n);q=v-n*np.where(hid,.02,0)[:,None];c=v[t].mean(1);keep=~hid[t].all(1)&~((n[t][:,:,1]<-.9).all(1)&(c[:,1]<(C['floor'] if C.get('under') is None else C['under'](c[:,2]))+.012));t=t[keep];kind=C['tone'](c[keep])
    for k,(part,col) in enumerate(C['tones']):
        s=t[kind==k]
        if len(s): u,i=np.unique(s,return_inverse=True);put(part,q[u],n[u],i.reshape(s.shape),col)
    print('shell',len(t),'triangles');return v,n,t
# ---- wheels: axle along x, face to +x, about their own middle
def spin(part,prof,col,seg=26):
    pr=np.array(prof,float);a=np.linspace(0,2*math.pi,seg+1);V=np.array([[(x,r*math.cos(t),r*math.sin(t)) for x,r in pr] for t in a]).reshape(-1,3);m=len(pr);d=np.gradient(pr,axis=0);N=np.array([[(-e[1],e[0]*math.cos(t),e[0]*math.sin(t)) for e in d] for t in a]).reshape(-1,3);N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9;T=[]
    for i in range(seg):
        for j in range(m-1): T+=[(i*m+j,i*m+j+1,(i+1)*m+j+1),(i*m+j,(i+1)*m+j+1,(i+1)*m+j)]
    put(part,V,N,T,col)
def about(q,a): q=np.asarray(q,float);return np.stack([q[:,0],q[:,1]*math.cos(a)-q[:,2]*math.sin(a),q[:,1]*math.sin(a)+q[:,2]*math.cos(a)],1)
def tyre(R,w,r,blocks=24,lug=.006,seg=28,deep=.012):
    """R: tread, w: half width, r: where the rim begins."""
    s=(R-r);spin('tyre',[(-w*.93,r-.004),(-w,r+s*.62),(-w*.8,R-s*.08),(-w*.46,R),(w*.46,R),(w*.8,R-s*.08),(w,r+s*.62),(w*1.01,r+s*.28),(w*.94,r)],'#2b2b30',seg)
    for k in range(blocks):
        for e in(1,-1):
            a=k/blocks*2*math.pi+(math.pi/blocks if e<0 and lug>.01 else 0)
            if lug<=.01: put('tyre',about([(e*w*.20,R+.0012,-.006),(e*w*.80,R-s*.08+.0012,.010),(e*w*.80,R-s*.08+.0012,.018),(e*w*.20,R+.0012,.002)],a),np.tile([0,math.cos(a),math.sin(a)],(4,1)),[(0,1,2),(0,2,3)],'#0a0a0c')
            else:
                b=2*math.pi/blocks*R*.30;q=[(e*w*.10,R-.012,-b),(e*w*.985,R-.088,-b),(e*w*.985,R-.088,b),(e*w*.10,R-.012,b)];top=[(e*w*x,y+lug,z*.86) for x,y,z in((.12,R-.010,-b),(1.0,R-.035,-b),(1.0,R-.035,b),(.12,R-.010,b))];V=about(q+top,a);put('tyre',V[np.array([(4,5,6),(4,6,7),(0,1,5),(0,5,4),(1,2,6),(1,6,5),(2,3,7),(2,7,6),(3,0,4),(3,4,7)])].reshape(-1,3),None,np.arange(30).reshape(-1,3)[:,::-e],'#232327') # one half is the mirror of the other: turned round, or it is inside out
def barrel(r,w,col,dish=.02,lip=.010,seg=28):
    """The rim itself: a bright edge, and how far in the face of the wheel sits."""
    spin('rim',[(w*.94,r+.004),(w,r-.002),(w*.98,r-lip),(w*.80,r-lip-.008),(w-dish-.03,r-lip-.016),(-w*.8,r-lip-.018)],col,seg);spin('tyre',[(-.02,r-lip-.016),(-.02,.02)],'#08080a',14)
def behind(r):
    """What closes a wheel from the side of the car: a plate and a drum. For a car that stands so high that one sees it."""
    spin('tyre',[(-.045,.03),(-.045,r)],'#1c1d21',18);spin('rim',[(-.115,.0005),(-.115,.115),(-.108,.128),(-.045,.132)],'#54575e',14)
    spin('rim',[(-.119,.222),(-.141,r+.014)],'#8b8e94',18)
def brake(r,col='#84888f',caliper='#3a3c42'):
    spin('rim',[(.010,r),(.018,r-.004),(.018,.06)],col,16);loft('tyre',[[(x,q*math.cos(a+2.2),q*math.sin(a+2.2)) for x,q in((-.01,r*.62),(.04,r*.62),(.04,r*1.10),(-.01,r*1.10))] for a in np.linspace(-.5,.5,5)],caliper)
def spokes(n,secs,col,part='rim',turn=0,splay=0):
    """secs: from the hub outwards (radius, width, x of the face, thickness). splay: sideways at the rim, for pairs."""
    for k in range(n):
        a=(k+turn)/n*2*math.pi;S=[]
        for i,(r,w,x,th) in enumerate(secs): o=splay*i/(len(secs)-1);S.append(about([(x-th,r,o-w/2),(x-.007,r,o-w/2),(x,r,o-w*.28),(x,r,o+w*.28),(x-.007,r,o+w/2),(x-th,r,o+w/2)],a))
        loft(part,S,col)
def hub(r,x,col,nuts=4,ring=.045,cap=None,part='rim'):
    spin(part,[(x-.03,r),(x-.004,r-.002),(x,r-.010),(x,.03),(x+.008,.026),(x+.010,.0005)],col,14)
    for k in range(nuts): a=(k+.5)/nuts*2*math.pi;y,z=ring*math.cos(a),ring*math.sin(a);put('tyre',[(x+.0025,y+.008*math.cos(t),z+.008*math.sin(t)) for t in np.linspace(0,2*math.pi,7)[:-1]],np.tile([1.,0,0],(6,1)),[(0,i,i+1) for i in range(1,5)],cap or '#1c1c20')
# ---- dark corners, and out
def shade(body,wheel,track):
    V=[];T=[];o=0
    def add(v,t):
        nonlocal o
        V.append(v);T.append(t+o);o+=len(v)
    for k,(v,n,t,c) in body.items():
        if not k.startswith('pop') and k not in('glass','clear'): add(v,t)
    for z in C['axles']:
        for s in(1,-1):
            for v,n,t,c in wheel.values(): add(v*[s,1,1]+[s*track,C['hub'],z],t)
    add(np.array([(-4,-.005,-5),(4,-.005,-5),(4,-.005,5),(-4,-.005,5)],float),np.array([(0,2,1),(0,3,2)]));B=BVHTree.FromPolygons([tuple(p) for p in np.concatenate(V)],[tuple(map(int,q)) for q in np.concatenate(T)]);rng=np.random.default_rng(4);D=rng.normal(size=(36,3));D/=np.linalg.norm(D,axis=1,keepdims=True)
    for k,(v,n,t,c) in body.items():
        if k.split('_')[-1] in('lamp','brake','glass','clear') or k.startswith('pop'): continue
        # Points that share a place share their light: once each.
        key=np.round(np.concatenate([v*200,n*4],1)).astype(int);_,first,back=np.unique(key,axis=0,return_index=True,return_inverse=True);a=np.empty(len(first))
        for i,j in enumerate(first):
            d=D+n[j]*1.02;d/=np.linalg.norm(d,axis=1,keepdims=True);q=Vector(v[j]+n[j]*.012);h=0
            for e in d:
                r=B.ray_cast(q,Vector(e),.9)
                # What lies on the skin, a seam or a handle, does not darken the paint round it.
                if r[0] is not None and r[3]>(.10 if k=='paint' else .03): h+=1-r[3]/.9*.6
            a[i]=1-h/len(d)
        a=a[back.reshape(-1)];body[k]=(v,n,t,c*np.clip(a*1.12,.18,1)[:,None]**(1. if k=='paint' else .8))
MAT={'glass':((.10,.12,.14),0,.05,0),'clear':((.8,.85,.9),0,.05,0),'paint':((1,1,1),.3,.3,1),'trim':((1,1,1),0,.7,0),'satin':((1,1,1),0,.42,.2),'gloss':((1,1,1),0,.07,.6),'lamp':((1,1,1),0,.1,.5),'brake':((.35,.01,.01),0,.15,.5),'rim':((1,1,1),.75,.3,.2),'tyre':((1,1,1),0,.8,0)}
def finish(name,wheel,track,game,colour='#ffffff',views=None):
    """wheel: draws one. track: where its middle stands, half. game: (front axle, rear axle, ground) in the game: the car is scaled to that wheelbase."""
    zf,zr,ground=game;S=(zf-zr)/(C["axles"][0]-C["axles"][1]);mid=(zf+zr)/2
    body=fresh();body['trim']=join([body['trim'],body.pop('tyre')]) if 'tyre' in body else body['trim'];wheel();wh=fresh();shade(body,wh,track);n=0
    for w,D in(('body',body),('wheel',wh)): n+=sum(len(d[2]) for d in D.values())*(4 if w=='wheel' else 1);print('part',w,{k:len(d[2]) for k,d in D.items()})
    print('TOTAL',name,n,'triangles on screen');print('scale',round(S,4),'wheel radius in the game',round(max(abs(wh['tyre'][0][:,1]).max(),0)*S,4),'half track',round(track*S,4));objs={};[bpy.data.objects.remove(o) for o in list(bpy.data.objects)]
    def make(nm,data,up):
        v,nn,t,c=data;me=bpy.data.meshes.new(nm);me.from_pydata([(x*S,-z*S-(mid if up else 0),h*S+(ground if up else 0)) for x,h,z in v],[],[tuple(map(int,q)) for q in t]);me.update();me.polygons.foreach_set('use_smooth',[True]*len(me.polygons));me.normals_split_custom_set_from_vertices([(a,-d,b) for a,b,d in nn]);at=me.color_attributes.new('Col','FLOAT_COLOR','POINT');at.data.foreach_set('color',np.concatenate([c,np.ones((len(c),1))],1).ravel().astype(np.float32))
        o=bpy.data.objects.new(nm,me);bpy.context.scene.collection.objects.link(o);k=nm.split('_')[-1];m=bpy.data.materials.get('M'+k)
        if not m:
            col,met,ro,coat=MAT[k];col=hexa(colour) if k=='paint' else col;m=bpy.data.materials.new('M'+k);m.use_nodes=True;nt=m.node_tree;b=nt.nodes['Principled BSDF'];a=nt.nodes.new('ShaderNodeVertexColor');a.layer_name='Col';mx=nt.nodes.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs[0].default_value=1;mx.inputs[7].default_value=(*col,1);nt.links.new(a.outputs[0],mx.inputs[6]);nt.links.new(mx.outputs[2],b.inputs['Base Color']);b.inputs['Metallic'].default_value=met;b.inputs['Roughness'].default_value=ro;b.inputs['Coat Weight'].default_value=coat;b.inputs['Coat Roughness'].default_value=.04
            if k=='lamp': b.inputs['Emission Color'].default_value=(1,.95,.8,1);b.inputs['Emission Strength'].default_value=.12
        me.materials.append(m);return o
    for k,d in body.items(): make(k if k.startswith('pop_') else 'body_'+k,d,1)
    W=[make('wheel_'+k,d,0) for k,d in wh.items()];out=os.environ.get('OUT',os.path.dirname(os.path.abspath(__file__)));bpy.ops.wm.save_as_mainfile(filepath=f'{out}/{name}.blend');bpy.ops.export_scene.gltf(filepath=f'{out}/{name}-raw.glb',export_format='GLB',export_yup=True,export_apply=False,export_normals=True,export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_materials='EXPORT',export_animations=False)
    if os.environ.get('SKIP'): return
    for z in C['axles']:
        for s in(1,-1):
            for w in W: q=w.copy();q.location=(s*track*S,-z*S-mid,C['hub']*S+ground);q.rotation_euler=(0,0,0 if s>0 else math.pi);bpy.context.scene.collection.objects.link(q)
    for w in W: w.hide_render=True
    import preview;preview.GROUND=ground;e=C.get('far',1)
    preview.shoot(f'{out}/{name}',views or {'side':((9.5*e,.05,.35),(0,.03,.02),60),'f34':((3.6*e,-5.2*e,.75*e),(0,-.2,-.02),52),'r34':((3.6*e,5.2*e,.95*e),(0,.2,.0),52),'front':((0,-9*e,.3),(0,0,.0),75)},(960,560),14)
def measured(name):
    """Curves and cameras as they were measured: see measured/ and the readme."""
    J=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'measured',name+'.json')));K=J['curves'];C.update(f=body(K),cams=J['cams'],size=J['size'],axles=K['axles'],hub=K['hub'],floor=K['floor'],under=spline(K['under']) if 'under' in K else None);return K
def shoulder(K,drop=.05,z0=-1.9,z1=1.85):
    d,c=spline(K['deck']),spline(K['crown']);return lambda z,x:d(clip(z,z0,z1))-c(z)*(np.minimum(x,.78)/.8)**2-drop
