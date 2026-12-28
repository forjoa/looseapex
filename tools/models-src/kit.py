"""Everything the cars share: a skin that is one smooth function, a grid laid over it, drawings laid
onto it, a few solid shapes, wheels, the dark corners, and the way out to a file.
x: to the car's left, h: metres above the ground as it stands in the game, z: forward."""
import bpy,bmesh,sys,os,math,numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
bpy.ops.wm.read_factory_settings(use_empty=True)
C=dict(f=None,FP=1.5,RP=-1.5,axles=(1.2,-1.2),hub=.3,arch=.35,deep=.5,floor=.2,rings=[],stations=22,steps=(.3,.62,.85,1),shoulder=None,top=1.7,across=14,hide=lambda q,n:np.zeros(len(q),bool),tone=lambda c:np.zeros(len(c),int),tones=[('paint','#ffffff')],well='#060607',cuts=[])
clip=np.clip
# ---- curves and soft edges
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
def flare(z,h,out,inner,wide,low=.15):
    """How far a wing swells round its wheel."""
    r=np.minimum(*[np.hypot(z-a,h-C['hub']) for a in C['axles']])
    return out*np.exp(-np.clip((r-inner)/wide,0,None)**2)*np.clip((h-low)/.12,0,1)
def solve(p,d,lo,hi,n=70):
    """First crossing coming in from outside: p + d*t, t from hi down to lo."""
    f=C['f'];ts=np.linspace(hi,lo,n);v=np.stack([f(*(p+d*t).T) for t in ts]);i=np.maximum(np.argmax(v<=0,axis=0),1);a=ts[i-1];b=ts[i]
    for _ in range(26):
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
    rows=[flat(h) for h in C['rings']];last=C['rings'][-1];P=rows[-1];H=C['shoulder'](P[:,2],P[:,0])
    for _ in range(3): Q=flat(H);H=C['shoulder'](Q[:,2],Q[:,0])
    for k in C['steps']: rows.append(flat(last+(H-last)*k))
    S=rows[-1];K=len(S);n=np.arange(K);e=11;zf,zr=S[0,2]-.16,S[-1,2]+.16;spine=np.interp(n,[0,e,K-1-e,K-1],[zf,C['FP']-.02,C['RP']+.02,zr]);spine[e+1:K-e-1]=S[e+1:K-e-1,2];top=[];A=C['across'];up=np.array([0,1.,0])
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
    v=np.asarray(v,float);t=np.asarray(t,int);fn=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]])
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
    F+=[tuple(range(K-1,-1,-1))+tuple(O+i for i in range(1,K-1))];bm=bmesh.new();vs=[bm.verts.new((x,-z,h)) for x,h,z in v]
    for f in F:
        try: bm.faces.new([vs[i] for i in f])
        except ValueError: pass
    bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=2e-4);bmesh.ops.dissolve_degenerate(bm,edges=bm.edges,dist=1e-5);bmesh.ops.holes_fill(bm,edges=bm.edges[:],sides=8)
    # Where one material ends and another begins the triangles are cut, so that the line is a line.
    for (x,h,z),(a,b,c) in C['cuts']: bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(x,-z,h),plane_no=(a,-c,b))
    bmesh.ops.triangulate(bm,faces=bm.faces[:]);bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
    me=bpy.data.meshes.new('shell');bm.to_mesh(me);bm.free();o=bpy.data.objects.new('shell',me);bpy.context.scene.collection.objects.link(o);me.materials.append(bpy.data.materials.new('skin'));well=bpy.data.materials.new('well')
    for z in C['axles']:
        for s in(1,-1):
            bpy.ops.mesh.primitive_cylinder_add(vertices=36,radius=C['arch'],depth=.8,location=(s*(C['deep']+.4),-z,C['hub']),rotation=(0,math.pi/2,0));c=bpy.context.object;c.data.materials.append(well);k=o.modifiers.new('c','BOOLEAN');k.object=c;k.operation='DIFFERENCE';k.solver='EXACT';k.material_mode='TRANSFER'
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();e.calc_loop_triangles();v=np.array([(x.co.x,x.co.z,-x.co.y) for x in e.vertices]);names=[m.name if m else '' for m in e.materials];skin=[];hole=[]
    for t in e.loop_triangles: (hole if 'well' in names[t.material_index] else skin).append(tuple(t.vertices))
    w=v[np.array(hole)].reshape(-1,3);put('trim',w,None,np.arange(len(w)).reshape(-1,3),C['well'])
    t=np.array(skin);n=normal(v);hid=C['hide'](v,n);q=v-n*np.where(hid,.02,0)[:,None];c=v[t].mean(1);keep=~hid[t].all(1)&~((n[t][:,:,1]<-.9).all(1)&(c[:,1]<C['floor']+.012));t=t[keep];kind=C['tone'](c[keep])
    for k,(part,col) in enumerate(C['tones']):
        s=t[kind==k]
        if len(s): u,i=np.unique(s,return_inverse=True);put(part,q[u],n[u],i.reshape(s.shape),col)
    print('shell',len(t),'triangles')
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
            if lug<=.01: put('tyre',about([(e*w*.28,R+.001,-.006),(e*w*.9,R-.004,.010),(e*w*.9,R-.004,.018),(e*w*.28,R+.001,.002)],a),np.tile([0,math.cos(a),math.sin(a)],(4,1)),[(0,1,2),(0,2,3)],'#0a0a0c')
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
        if not k.startswith('pop'): add(v,t)
    for z in C['axles']:
        for s in(1,-1):
            for v,n,t,c in wheel.values(): add(v*[s,1,1]+[s*track,C['hub'],z],t)
    add(np.array([(-4,-.005,-5),(4,-.005,-5),(4,-.005,5),(-4,-.005,5)],float),np.array([(0,2,1),(0,3,2)]));B=BVHTree.FromPolygons([tuple(p) for p in np.concatenate(V)],[tuple(map(int,q)) for q in np.concatenate(T)]);rng=np.random.default_rng(4);D=rng.normal(size=(36,3));D/=np.linalg.norm(D,axis=1,keepdims=True)
    for k,(v,n,t,c) in body.items():
        if k.split('_')[-1] in('lamp','brake') or k.startswith('pop'): continue
        # Points that share a place share their light: once each.
        key=np.round(np.concatenate([v*200,n*4],1)).astype(int);_,first,back=np.unique(key,axis=0,return_index=True,return_inverse=True);a=np.empty(len(first))
        for i,j in enumerate(first):
            d=D+n[j]*1.02;d/=np.linalg.norm(d,axis=1,keepdims=True);q=Vector(v[j]+n[j]*.012);h=0
            for e in d:
                r=B.ray_cast(q,Vector(e),.9)
                if r[0] is not None: h+=1-r[3]/.9*.6
            a[i]=1-h/len(d)
        a=a[back.reshape(-1)];body[k]=(v,n,t,c*np.clip(a*1.12,.18,1)[:,None]**(1. if k=='paint' else .8))
MAT={'paint':((1,1,1),.3,.3,1),'trim':((1,1,1),0,.7,0),'gloss':((1,1,1),0,.07,.6),'lamp':((1,1,1),0,.1,.5),'brake':((.35,.01,.01),0,.15,.5),'rim':((1,1,1),.75,.3,.2),'tyre':((1,1,1),0,.8,0)}
def finish(name,wheel,track,wheelY,colour='#ffffff',views=None):
    """wheel: draws one. track: where its middle stands, half. wheelY: height of the axle in the game."""
    body=fresh();body['trim']=join([body['trim'],body.pop('tyre')]) if 'tyre' in body else body['trim'];wheel();wh=fresh();shade(body,wh,track);n=0
    for w,D in(('body',body),('wheel',wh)): n+=sum(len(d[2]) for d in D.values())*(4 if w=='wheel' else 1);print('part',w,{k:len(d[2]) for k,d in D.items()})
    print('TOTAL',name,n,'triangles on screen');lift=wheelY-C['hub'];objs={};[bpy.data.objects.remove(o) for o in list(bpy.data.objects)]
    def make(nm,data,up):
        v,nn,t,c=data;me=bpy.data.meshes.new(nm);me.from_pydata([(x,-z,h+up) for x,h,z in v],[],[tuple(map(int,q)) for q in t]);me.update();me.polygons.foreach_set('use_smooth',[True]*len(me.polygons));me.normals_split_custom_set_from_vertices([(a,-d,b) for a,b,d in nn]);at=me.color_attributes.new('Col','FLOAT_COLOR','POINT');at.data.foreach_set('color',np.concatenate([c,np.ones((len(c),1))],1).ravel().astype(np.float32))
        o=bpy.data.objects.new(nm,me);bpy.context.scene.collection.objects.link(o);k=nm.split('_')[-1];m=bpy.data.materials.get('M'+k)
        if not m:
            col,met,ro,coat=MAT[k];col=hexa(colour) if k=='paint' else col;m=bpy.data.materials.new('M'+k);m.use_nodes=True;nt=m.node_tree;b=nt.nodes['Principled BSDF'];a=nt.nodes.new('ShaderNodeVertexColor');a.layer_name='Col';mx=nt.nodes.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs[0].default_value=1;mx.inputs[7].default_value=(*col,1);nt.links.new(a.outputs[0],mx.inputs[6]);nt.links.new(mx.outputs[2],b.inputs['Base Color']);b.inputs['Metallic'].default_value=met;b.inputs['Roughness'].default_value=ro;b.inputs['Coat Weight'].default_value=coat;b.inputs['Coat Roughness'].default_value=.04
            if k=='lamp': b.inputs['Emission Color'].default_value=(1,.95,.8,1);b.inputs['Emission Strength'].default_value=.12
        me.materials.append(m);return o
    for k,d in body.items(): make(k if k.startswith('pop_') else 'body_'+k,d,lift)
    W=[make('wheel_'+k,d,0) for k,d in wh.items()];out=os.environ.get('OUT',os.path.dirname(os.path.abspath(__file__)));bpy.ops.wm.save_as_mainfile(filepath=f'{out}/{name}.blend');bpy.ops.export_scene.gltf(filepath=f'{out}/{name}-raw.glb',export_format='GLB',export_yup=True,export_apply=False,export_normals=True,export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_materials='EXPORT',export_animations=False)
    if os.environ.get('SKIP'): return
    for z in C['axles']:
        for s in(1,-1):
            for w in W: q=w.copy();q.location=(s*track,-z,wheelY);q.rotation_euler=(0,0,0 if s>0 else math.pi);bpy.context.scene.collection.objects.link(q)
    for w in W: w.hide_render=True
    import preview;preview.GROUND=lift;e=C.get('far',1)
    preview.shoot(f'{out}/{name}',views or {'side':((9.5*e,.05,.35),(0,.03,.02),60),'f34':((3.6*e,-5.2*e,.75*e),(0,-.2,-.02),52),'r34':((3.6*e,5.2*e,.95*e),(0,.2,.0),52),'front':((0,-9*e,.3),(0,0,.0),75)},(960,560),14)
