import sys,os,random;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from body import *
from mathutils import Vector
from mathutils.bvhtree import BVHTree
bpy.ops.wm.read_factory_settings(use_empty=True)
rad=math.radians
# parts: name -> list of (verts Nx3 in x,h,z ; normals ; tris ; colour)
P={k:[] for k in('paint','trim','gloss','lamp','brake','rim','tyre')}
def hexa(c): c=c.lstrip('#');v=[int(c[i:i+2],16)/255 for i in(0,2,4)];return np.array([(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x in v])
def put(part,v,n,t,col='#ffffff',mirror=False):
    v=np.asarray(v,float);t=np.asarray(t,int)
    if n is None:
        n=np.zeros_like(v);fn=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]])
        for k in range(3): np.add.at(n,t[:,k],fn)
        n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12
    else:
        n=np.asarray(n,float);fn=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]);bad=(fn*n[t].mean(1)).sum(1)<0;t=t.copy();t[bad]=t[bad][:,::-1]
    P[part].append((v,n,t,np.tile(hexa(col),(len(v),1))))
    if mirror: P[part].append((v*[-1,1,1],n*[-1,1,1],t[:,::-1],np.tile(hexa(col),(len(v),1))))
# ---- where a drawing lands on the skin
TAB={}
def turn(pt,rearward):
    """(x, h) on the nose or the tail, or (None, h, z) on its corner: the direction it is seen in from the pivot."""
    h=pt[1];key=(rearward,round(h,3))
    if key not in TAB:
        a=np.radians(np.linspace(0,89.5,120));r=[(RP if rearward else FP,math.pi-t if rearward else t) for t in a];TAB[key]=(a,flat(h,r))
    a,q=TAB[key]
    if pt[0] is None: return float(np.interp(-pt[2] if not rearward else pt[2],-q[:,2] if not rearward else q[:,2],a))
    s=np.sign(pt[0]) or 1;k=int(np.argmax(q[:,0]));return float(s*np.interp(abs(pt[0]),q[:k+1,0],a[:k+1]))
def land(uv,kind):
    u,w=uv[:,0],uv[:,1];o=np.zeros(len(u))
    if kind=='side': p,d,lo,hi=np.stack([o,w,u],1),np.tile([1.,0,0],(len(u),1)),.2,1.2
    elif kind=='top': p,d,lo,hi=np.stack([u,o,w],1),np.tile([0,1.,0],(len(u),1)),.5,1.6
    elif kind=='front': p,d,lo,hi=np.stack([o,w,o+FP],1),np.stack([np.sin(u),o,np.cos(u)],1),.15,1.35
    else: p,d,lo,hi=np.stack([o,w,o+RP],1),np.stack([np.sin(u),o,-np.cos(u)],1),.15,1.35
    return solve(p.astype(float),d.astype(float),lo,hi,90)
def soft(pts,k=2,cut=.22):
    p=np.asarray(pts,float)
    for _ in range(k):
        q=np.roll(p,-1,0);p=np.stack([p*(1-cut)+q*cut,p*cut+q*(1-cut)],1).reshape(-1,2)
    return p
def grow(p,d):
    p=np.asarray(p,float);a=np.roll(p,1,0);b=np.roll(p,-1,0);t=b-a;t/=np.linalg.norm(t,axis=1,keepdims=True)+1e-9;n=np.stack([t[:,1],-t[:,0]],1)
    area=.5*np.sum(p[:,0]*b[:,1]-b[:,0]*p[:,1]);return p+n*d*(1 if area>0 else -1)
def sheet(poly,step):
    bm=bmesh.new();f=bm.faces.new([bm.verts.new((a,b,0)) for a,b in poly]);lo,hi=np.min(poly,0),np.max(poly,0)
    for ax in(0,1):
        s=step if np.isscalar(step) else step[ax]
        for c in np.arange(lo[ax]+s*.5,hi[ax],s):
            co=[0,0,0];co[ax]=c;no=[0,0,0];no[ax]=1;bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=co,plane_no=no)
    bmesh.ops.triangulate(bm,faces=bm.faces[:]);bm.verts.index_update();v=np.array([x.co[:2] for x in bm.verts]);t=np.array([[x.index for x in f.verts] for f in bm.faces]);bm.free();return v,t
def stick(part,poly,kind,col,up=.002,step=.12,mirror=True,dome=0):
    uv,t=sheet(np.asarray(poly,float),step);up+=.003;q=land(uv,kind);n=normal(q);o=np.full(len(q),up)
    if dome:
        c=uv.mean(0);r=np.linalg.norm((uv-c)/((uv.max(0)-uv.min(0))/2),axis=1);o=up+dome*np.sqrt(np.clip(1-r*r,0,1));nn=q+n*o[:,None];cc=nn.mean(0)-n.mean(0)*.10;n=nn-cc;n/=np.linalg.norm(n,axis=1,keepdims=True);q=nn;put(part,q,n,t,col,mirror);return
    put(part,q+n*o[:,None],n,t,col,mirror)
def ribbon(path,kind,wide=.007,col='#08090c',up=.0015,step=.05,mirror=True,part='trim'):
    p=np.asarray(path,float);L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))];s=np.linspace(0,L[-1],max(2,int(L[-1]/step)+1));p=np.stack([np.interp(s,L,p[:,k]) for k in(0,1)],1)
    t=np.gradient(p,axis=0);t/=np.linalg.norm(t,axis=1,keepdims=True)+1e-9;n=np.stack([-t[:,1],t[:,0]],1)*wide/2
    if kind in('front','rear'): n[:,0]/=.6
    uv=np.concatenate([p+n,p-n]);m=len(p);T=[];[T.extend([(i,i+1,m+i+1),(i,m+i+1,m+i)]) for i in range(m-1)];q=land(uv,kind);nn=normal(q);put(part,q+nn*(up+.003),nn,T,col,mirror)
FR=lambda pts:[(turn(p,False),p[1]) for p in pts]
RR=lambda pts:[(turn(p,True),p[1]) for p in pts]
def box(part,c,s,col,rot=0,mirror=False):
    v=np.array([(a,b,d) for a in(-1,1) for b in(-1,1) for d in(-1,1)],float)*np.array(s)/2
    if rot: v=np.stack([v[:,0],v[:,1]*math.cos(rot)-v[:,2]*math.sin(rot),v[:,1]*math.sin(rot)+v[:,2]*math.cos(rot)],1)
    F=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)];V=[];T=[]
    for f in F: k=len(V);V+=[v[i] for i in f];T+=[(k,k+1,k+2),(k,k+2,k+3)]
    V=np.array(V);n=None
    put(part,V+np.array(c),n,T,col,mirror)
def lathe(part,prof,col,seg=32,arc=None,x0=0):
    """prof: (x, r). Turned about the axle."""
    pr=np.array(prof,float);a=np.linspace(0,2*math.pi,seg+1);V=np.array([[(x+x0,r*math.cos(t),r*math.sin(t)) for x,r in pr] for t in a]).reshape(-1,3);m=len(pr)
    dt=np.gradient(pr,axis=0);N=np.array([[(-d[1],d[0]*math.cos(t),d[0]*math.sin(t)) for d in dt] for t in a]).reshape(-1,3);N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
    T=[];[T.extend([(i*m+j,i*m+j+1,(i+1)*m+j+1),(i*m+j,(i+1)*m+j+1,(i+1)*m+j)]) for i in range(seg) for j in range(m-1)];put(part,V,N,T,col)
def loft(part,secs,col,mirror=False,caps=True):
    S=np.array(secs,float);a,b,_=S.shape;v=S.reshape(-1,3);T=[];[T.extend([(i*b+j,i*b+(j+1)%b,(i+1)*b+(j+1)%b),(i*b+j,(i+1)*b+(j+1)%b,(i+1)*b+j)]) for i in range(a-1) for j in range(b)]
    if caps: T+=[(0,j+1,j) for j in range(1,b-1)]+[((a-1)*b,(a-1)*b+j,(a-1)*b+j+1) for j in range(1,b-1)]
    c=v.mean(0);t=np.array(T);fn=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]);vol=np.sum(v[t[:,0]]*fn)
    if vol<0: t=t[:,::-1]
    put(part,v,None,t,col,mirror)
DARK,BLACK,GLASS='#0b0c0f','#050608','#0b1016'
# ---- the shell, with real holes for the wheels
def inside(p,poly):
    x,y=p[:,0],p[:,1];r=np.zeros(len(p),bool);n=len(poly)
    for i in range(n):
        (a,b),(c,d)=poly[i],poly[(i+1)%n];w=((b>y)!=(d>y))&(x<(c-a)*(y-b)/((d-b) if d!=b else 1e-12)+a);r^=w
    return r
def sink(q,n):
    """Under the glass the metal steps back, so that it never shows through."""
    side=inside(q[:,[2,1]],DLO2)&(np.abs(n[:,0])>.45)
    top=(inside(q[:,[0,2]],SCR[0])|inside(q[:,[0,2]],SCR[1]))&(n[:,1]>.25)&(q[:,1]>.95)
    return q-n*np.where(side|top,.022,0)[:,None]
def cutter():
    m=bpy.data.materials.new('well');obs=[]
    for z in(1.28,-1.24):
        for s in(1,-1):
            bpy.ops.mesh.primitive_cylinder_add(vertices=40,radius=.384,depth=.62,location=(s*.80,-z,.275),rotation=(0,math.pi/2,0));o=bpy.context.object;o.data.materials.append(m);obs.append(o)
    return obs
def body():
    paint=bpy.data.materials.new('paint');o=shell([paint]);me=o.data
    bm=bmesh.new();bm.from_mesh(me);bmesh.ops.holes_fill(bm,edges=bm.edges[:],sides=8);bmesh.ops.triangulate(bm,faces=bm.faces[:]);bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]);bm.to_mesh(me);bm.free()
    for c in cutter():
        k=o.modifiers.new('c','BOOLEAN');k.object=c;k.operation='DIFFERENCE';k.solver='EXACT';k.material_mode='TRANSFER'
    d=bpy.context.evaluated_depsgraph_get();e=o.evaluated_get(d).to_mesh();e.calc_loop_triangles()
    v=np.array([(x.co.x,x.co.z,-x.co.y) for x in e.vertices]);names=[m.name if m else '' for m in e.materials];tr={'paint':[],'well':[]}
    for t in e.loop_triangles: tr['well' if 'well' in names[t.material_index] else 'paint'].append(tuple(t.vertices))
    print('faces',len(tr['paint']),len(tr['well']),names)
    for k,part,col in(('paint','paint','#ffffff'),('well','trim','#060607')):
        t=np.array(tr[k]);u,i=np.unique(t,return_inverse=True);i=i.reshape(t.shape)
        if k=='paint':
            q=v[u];nq=normal(q);w=sink(q,nq);hid=np.linalg.norm(w-q,axis=1)>1e-6;c=q[i].mean(1);keep=~hid[i].all(1)&~((nq[i][:,:,1]<-.9).all(1)&(c[:,1]<.215));print('faces kept',keep.sum(),'of',len(keep));put(part,w,nq,i[keep],col)
        else:
            w=v[t].reshape(-1,3);put(part,w,None,np.arange(len(w)).reshape(-1,3),col)
DLO=[(-1.065,.955),(-.6,.938),(-.2,.928),(.3,.910),(.70,.897),(.60,.985),(.515,1.042),(.342,1.142),(.168,1.225),(-.04,1.283),(-.267,1.305),(-.6,1.303),(-.77,1.268),(-.91,1.165),(-1.02,1.03)]
def screen(z0,z1,x0,x1,k):
    e=np.linspace(-1,1,13);return [(x0*t,z0-k*(x0*t)**2) for t in e]+[(x1*t,z1-k*(x1*t)**2) for t in e[::-1]]
DLO2=soft(DLO,2,.18)
SCR=[np.array(screen(*q)) for q in((.905,.275,.65,.525,.20),(-1.465,-.995,.59,.505,-.20))]
body()
# ---- glass
dlo=soft(DLO,2,.18);stick('trim',grow(dlo,.020),'side',BLACK,.0015,.10)
def clip(p,a,b):
    out=[];n=len(p)
    for i in range(n):
        A,B=p[i],p[(i+1)%n];ia=a<=A[0]<=b;ib=a<=B[0]<=b
        if ia: out.append(A)
        if ia!=ib:
            e=a if (A[0]<a)!=(B[0]<a) else b;t=(e-A[0])/(B[0]-A[0]);out.append(A+(B-A)*t)
    return np.array(out)
for a,b in((-2,-.300),(-.250,2)): stick('gloss',soft(clip(dlo,a,b),1,.03),'side',GLASS,.007,.08)
for z0,z1,x0,x1,k in((.915,.265,.665,.535,.20),(-1.475,-.985,.60,.515,-.20)):
    p=np.array(screen(z0,z1,x0,x1,k));stick('trim',grow(soft(p,1,.1),.022),'top',BLACK,.0015,.10,False);stick('gloss',soft(p,1,.1),'top',GLASS,.007,.08,False)
for s,x in((1,.10),(1,-.38)): ribbon([(x-.02,.90-.2*x*x),(x+.42,.83-.2*(x+.4)**2)],'top',.016,'#101114',.012,.08,False)
# ---- nose
lens=FR([(.385,.590),(.60,.586),(.70,.590),(None,.600,1.86),(None,.620,1.81),(None,.650,1.79),(None,.678,1.82),(.70,.694),(.60,.704),(.385,.712)])
stick('trim',grow(soft(lens,2,.12),.012),'front',BLACK,.0015,(.03,.03));stick('gloss',soft(lens,2,.12),'front','#aeb8c4',.010,(.03,.03))
stick('lamp',soft(FR([(.41,.605),(.585,.603),(.60,.650),(.585,.692),(.41,.698)]),2,.2),'front','#fff6e0',.015,(.04,.04))
ribbon(FR([(.622,.592),(.625,.702)]),'front',.008,'#6d7680',.012)
grille=FR([(-.345,.612),(0,.606),(.345,.612),(.362,.660),(.350,.706),(0,.716),(-.350,.706),(-.362,.660)])
stick('trim',soft(grille,2,.15),'front',BLACK,.002,(.10,.05),False)
for h in(.632,.653,.674,.695): ribbon(FR([(-.335,h),(0,h+.003),(.335,h)]),'front',.0045,'#3a3d44',.006,.08,False)
ribbon(FR([(-.36,.604),(0,.598),(.36,.604)]),'front',.007,'#8d939c',.004,.08,False,'gloss')
stick('trim',soft(FR([(-.365,.325),(0,.318),(.365,.325),(.385,.40),(.37,.468),(0,.474),(-.37,.468),(-.385,.40)]),2,.18),'front',BLACK,.002,(.10,.06),False)
for h in(.36,.44): ribbon(FR([(-.36,h),(.36,h)]),'front',.006,'#26282d',.006,.08,False)
def ring(x,h,r,n=22): return FR([(x+r*math.cos(t),h+r*math.sin(t)) for t in np.linspace(0,2*math.pi,n,endpoint=False)])
stick('trim',ring(.565,.395,.110),'front',BLACK,.002,(.1,.06));stick('gloss',ring(.565,.395,.098),'front','#8c939b',.006,(.09,.05));stick('lamp',ring(.565,.395,.082),'front','#f4f0e2',.012,(.07,.04),True,.022)
stick('gloss',soft(FR([(.715,.492),(None,.490,1.86),(None,.538,1.85),(.715,.540)]),2,.2),'front','#e06a10',.003,(.1,.05))
stick('trim',soft(FR([(.715,.330),(None,.335,1.90),(None,.455,1.86),(.715,.460)]),2,.2),'front',BLACK,.002,(.1,.05))
for h in(.362,.395,.428): ribbon(FR([(.722,h),(None,h,1.915)]),'front',.010,'#1a1c20',.006)
stick('gloss',FR([(-.18,.345),(.18,.345),(.18,.440),(-.18,.440)]),'front','#d9dadd',.016,(.2,.2),False)
stick('trim',FR([(-.72,.214),(0,.212),(.72,.214),(.72,.244),(0,.240),(-.72,.244)]),'front','#0d0e11',.002,(.15,.05),False)
# ---- lines of the bonnet, boot, doors
ribbon(FR([(-.70,.720),(-.6,.725),(-.38,.732),(0,.737),(.38,.732),(.6,.725),(.70,.720)]),'front',.006,step=.06,mirror=False)
ribbon([(.725,1.86),(.728,1.6),(.715,1.25),(.70,.93)],'top');ribbon([(.70,.93),(.4,.968),(0,.985)],'top')
ribbon([(.845,.895),(.838,.75),(.845,.60),(.848,.285)],'side');ribbon([(-.232,.925),(-.212,.74),(-.215,.285)],'side')
ribbon([(-1.10,.975),(-1.175,.90),(-1.20,.83),(-1.175,.745),(-1.09,.675),(-.99,.61),(-.915,.53),(-.885,.42),(-.882,.285)],'side')
ribbon([(-.882,.285),(.848,.285)],'side')
ribbon(RR([(.405,.640),(.405,.985)]),'rear');ribbon([(.62,-1.96),(.635,-1.75),(.625,-1.52)],'top')
stick('trim',[(-.86,.207),(.90,.207),(.90,.262),(-.86,.262)],'side','#101115',.004,(.12,.05))
fuel=soft([(-1.56,.755),(-1.40,.755),(-1.40,.885),(-1.56,.885)],2,.2);ribbon(np.r_[fuel,fuel[:1]],'side',.005,mirror=False)
P['trim'][-1]=tuple([P['trim'][-1][0]*[-1,1,1],P['trim'][-1][1]*[-1,1,1],P['trim'][-1][2][:,::-1],P['trim'][-1][3]])
for z,h in((-1.045,.800),(-.055,.772)):
    e=[(z+.085*math.cos(t),h+.031*math.sin(t)) for t in np.linspace(0,2*math.pi,16,endpoint=False)];stick('trim',e,'side',BLACK,.002,.2)
    stick('paint',[(z-.072,h-.004),(z+.062,h-.004),(z+.062,h+.018),(z-.072,h+.018)],'side','#ffffff',.012,.2)
stick('gloss',soft([(.93,.728),(1.01,.728),(1.01,.760),(.93,.760)],2,.25),'side','#e06a10',.004,.2)
# ---- tail
tl=RR([(.425,.700),(.62,.694),(None,.700,-1.93),(None,.725,-1.82),(None,.785,-1.785),(None,.842,-1.82),(None,.866,-1.92),(.62,.878),(.425,.872)])
stick('trim',grow(soft(tl,2,.14),.012),'rear',BLACK,.0015,(.035,.035));stick('gloss',soft(tl,2,.14),'rear','#8e0c10',.010,(.035,.035))
stick('brake',soft(RR([(.445,.800),(.62,.798),(None,.800,-1.90),(None,.845,-1.92),(.62,.862),(.445,.857)]),2,.15),'rear','#ffffff',.014,(.04,.05))
stick('gloss',soft(RR([(.585,.728),(None,.735,-1.93),(None,.778,-1.90),(.585,.778)]),2,.15),'rear','#e2700f',.014,(.12,.06))
stick('gloss',soft(RR([(.445,.722),(.555,.720),(.555,.778),(.445,.780)]),2,.15),'rear','#d8d4cc',.014,(.12,.06))
stick('gloss',RR([(-.19,.425),(.19,.425),(.19,.530),(-.19,.530)]),'rear','#d9dadd',.012,(.2,.2),False)
stick('trim',RR([(-.70,.214),(0,.212),(.70,.214),(.70,.272),(0,.268),(-.70,.272)]),'rear','#0d0e11',.002,(.15,.05),False)
ribbon(RR([(None,.605,-1.72),(.7,.606),(0,.606),(-.7,.606)]),'rear',.009,mirror=False)
# exhaust, one big pipe on the left
a=np.linspace(0,2*math.pi,18)
for r,part,col,z0,z1 in((.056,'rim','#b9bcc2',-1.90,-2.215),(.046,'trim','#030303',-2.10,-2.214)):
    V=[];[V.extend([(.50+r*math.cos(t),.212+r*math.sin(t),z0),(.50+r*math.cos(t),.212+r*math.sin(t),z1)]) for t in a];T=[];[T.extend([(2*i,2*i+2,2*i+1),(2*i+1,2*i+2,2*i+3)]) for i in range(17)]
    if part=='trim': V=[(x,y,-2.205) for x,y,_ in V[::2]];T=[(0,i,i+1) for i in range(1,17)]
    V=np.array(V);n=None if part=='trim' else np.stack([(V[:,0]-.5)/r,(V[:,1]-.212)/r,0*V[:,0]],1);put(part,V,n if n is not None else np.tile([0,0,-1.],(len(V),1)),T,col)
# ---- scoop
def scoop():
    U,W=17,12;u=np.linspace(-1,1,U);w=np.linspace(0,1,W);Z0,Z1=.985,1.40;V=[]
    for b in w:
        half=.165+.085*b**.7;z=Z0+(Z1-Z0)*b;x=u*half;g=land(np.stack([x,np.full(U,z)],1),'top')[:,1];r=np.clip(b/.62,0,1);r=r*r*(3-2*r);e=(1-np.abs(u)**4.5)
        V.append(np.stack([x,g-.004+.082*r*e,np.full(U,z)-.03*b*e],1))
    V=np.array(V);T=[];[T.extend([(i*U+j,i*U+j+1,(i+1)*U+j+1),(i*U+j,(i+1)*U+j+1,(i+1)*U+j)]) for i in range(W-1) for j in range(U-1)]
    v=V.reshape(-1,3);t=np.array(T);fn=np.cross(v[t[0,1]]-v[t[0,0]],v[t[0,2]]-v[t[0,0]]);t=t if fn[1]>0 else t[:,::-1];put('paint',v,None,t)
    edge=V[-1];g=land(edge[:,[0,2]],'top')[:,1];inner=np.stack([edge[:,0]*.93,g+(edge[:,1]-g)*.80,edge[:,2]+.002],1);lip=np.concatenate([edge,inner]);T=[];[T.extend([(j,j+1,U+j+1),(j,U+j+1,U+j)]) for j in range(U-1)];put('paint',lip,np.tile([0,.25,.97],(2*U,1)),T)
    back=np.concatenate([inner,np.stack([inner[:,0],g-.004,inner[:,2]+.001],1)]);T=[];[T.extend([(j,j+1,U+j+1),(j,U+j+1,U+j)]) for j in range(U-1)];put('trim',back,np.tile([0,0,1.],(2*U,1)),T,'#030304')
    c=len(inner)//2;box('paint',(0,(inner[c,1]+g[c])/2,edge[c,2]-.012),(.012,inner[c,1]-g[c],.03),'#ffffff')
scoop()
for k in(0,1):
    z=1.34+.105*k;stick('trim',soft([(.365,z),(.545,z-.045),(.555,z+.022),(.375,z+.067)],2,.2),'top',BLACK,.002,.1)
# ---- mirrors
def egg(c,s,part,col,p=2.6,cut=None):
    A=np.linspace(0,2*math.pi,15)[:-1];B=np.linspace(-math.pi/2,math.pi/2,9);sg=lambda q:np.sign(q)*np.abs(q)**(2/p);V=np.array([[c[0]+s[0]*sg(math.cos(b))*sg(math.cos(a)),c[1]+s[1]*sg(math.sin(b)),c[2]+s[2]*sg(math.cos(b))*sg(math.sin(a))] for b in B for a in A]).reshape(-1,3) if False else np.array([(c[0]+s[0]*float(sg(math.cos(b))*sg(math.cos(a))),c[1]+s[1]*float(sg(math.sin(b))),c[2]+s[2]*float(sg(math.cos(b))*sg(math.sin(a)))) for b in B for a in A])
    m=len(A);T=[];[T.extend([(i*m+j,(i+1)*m+j,(i+1)*m+(j+1)%m),(i*m+j,(i+1)*m+(j+1)%m,i*m+(j+1)%m)]) for i in range(len(B)-1) for j in range(m)];n=(V-np.array(c))/np.array(s)**2;n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9;put(part,V,n,T,col,True)
egg((.905,.985,.585),(.098,.064,.058),'paint','#ffffff');box('trim',(.80,.945,.60),(.10,.035,.06),BLACK,0,True)
box('gloss',(.907,.986,.530),(.128,.074,.006),'#27303a',0,True)
# ---- the wing: one arch from wing to wing
def wing():
    key=np.array([(.640,.985,-1.74,.34,.040),(.690,1.045,-1.83,.32,.036),(.728,1.125,-1.925,.29,.034),(.728,1.190,-1.985,.265,.034),(.690,1.232,-2.018,.25,.034),(.600,1.250,-2.030,.245,.044),(.35,1.262,-2.036,.245,.048),(0,1.266,-2.038,.245,.048)])
    s=np.linspace(0,1,len(key));t=np.concatenate([np.linspace(0,s[5],13),np.linspace(s[5],1,5)[1:]]);K=np.stack([spline(list(zip(s,key[:,k])))(t) for k in range(5)],1);K=np.concatenate([K,(K[:-1]*[-1,1,1,1,1])[::-1]])
    C=K[:,:3];T=np.gradient(C,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True);secs=[]
    for c,t,(ch,th) in zip(C,T,K[:,3:]):
        d=np.array([0,-.12-.10*(1-min(1,abs(c[0])/.62)),1.]);d/=np.linalg.norm(d);f=np.array([t[0],t[1],0]);f/=np.linalg.norm(f);n=np.cross(d,f);n/=np.linalg.norm(n);a=np.linspace(0,2*math.pi,15)[:-1]
        secs.append([c+d*ch/2*math.cos(q)+n*th/2*np.sign(math.sin(q))*abs(math.sin(q))**.6*(.85-.15*math.cos(q)) for q in a])
    loft('paint',secs,'#ffffff')
wing()
# ---- mudflaps
for z in(1.28,-1.24): box('trim',(.755,.085,z-.425),(.27,.26,.014),'#0c0d10',-.10,True)
# ---- a wheel: axle along x, face to +x, about its own middle
def wheel():
    R_=.335;lathe('tyre',[(-.10,.232),(-.107,.300),(-.085,.327),(-.05,R_),(.05,R_),(.085,.327),(.107,.300),(.108,.262),(.100,.236)],'#2b2b30',28)
    for k in range(24):
        a=k/24*2*math.pi
        for s in(1,-1):
            v=np.array([(s*.030,-.006,-.004),(s*.096,-.010,.012),(s*.096,-.010,.020),(s*.030,-.006,.004)]);v[:,1]+=R_+.0062;v=np.stack([v[:,0],v[:,1]*math.cos(a)-v[:,2]*math.sin(a),v[:,1]*math.sin(a)+v[:,2]*math.cos(a)],1);put('tyre',v,np.tile([0,math.cos(a),math.sin(a)],(4,1)),[(0,1,2),(0,2,3)],'#0a0a0c')
    G='#c99b2e';lathe('rim',[(.100,.238),(.106,.232),(.104,.222),(.088,.214),(.02,.206),(-.08,.204)],G,28);lathe('tyre',[(-.02,.206),(-.02,.02)],'#08080a',14)
    lathe('rim',[(.012,.150),(.020,.146),(.020,.060)],'#84888f',18)
    c=[];
    for a in np.linspace(-.55,.55,6): c.append([(x,r*math.cos(a+2.2),r*math.sin(a+2.2)) for x,r in((-.01,.095),(.045,.095),(.045,.172),(-.01,.172))])
    loft('tyre',c,'#a81a1c')
    for k in range(6):
        a=k/6*2*math.pi;secs=[]
        for r,w,x,th in((.035,.040,.070,.040),(.075,.034,.068,.038),(.120,.031,.072,.034),(.165,.036,.082,.030),(.195,.048,.090,.026),(.214,.066,.094,.024)):
            q=np.array([(x-th,r,-w/2),(x-.008,r,-w/2),(x,r,-w/2*.55),(x,r,w/2*.55),(x-.008,r,w/2),(x-th,r,w/2)]);secs.append(np.stack([q[:,0],q[:,1]*math.cos(a)-q[:,2]*math.sin(a),q[:,1]*math.sin(a)+q[:,2]*math.cos(a)],1))
        loft('rim',secs,G)
    lathe('rim',[(.030,.066),(.066,.062),(.072,.052),(.072,.030),(.082,.026),(.084,.0005)],G,14)
    for k in range(5):
        a=(k+.5)/5*2*math.pi;y,z=.044*math.cos(a),.044*math.sin(a);p=[(.080,y+.0085*math.cos(t),z+.0085*math.sin(t)) for t in np.linspace(0,2*math.pi,7)[:-1]];put('tyre',p,np.tile([1.,0,0],(6,1)),[(0,i,i+1) for i in range(1,5)],'#2a2a2e')
BODY={k:list(v) for k,v in P.items()}
for k in P: P[k]=[]
wheel();WHEEL={k:list(v) for k,v in P.items()}
join=lambda L:(np.concatenate([a[0] for a in L]),np.concatenate([a[1] for a in L]),np.concatenate([a[2]+o for a,o in zip(L,np.r_[0,np.cumsum([len(a[0]) for a in L])[:-1]])]),np.concatenate([a[3] for a in L]))
BODY={k:join(v) for k,v in BODY.items() if v};WHEEL={k:join(v) for k,v in WHEEL.items() if v}
# ---- light that does not get everywhere: baked into the vertices, with wheels and ground in place
def shade():
    V=[];T=[];o=0
    def add(v,t):
        nonlocal o
        V.append(v);T.append(t+o);o+=len(v)
    for v,n,t,c in BODY.values(): add(v,t)
    for z in(1.28,-1.24):
        for s in(1,-1):
            for v,n,t,c in WHEEL.values(): add(v*[s,1,1]+[s*.755,.275,z],t)
    add(np.array([(-4,-.06,-5),(4,-.06,-5),(4,-.06,5),(-4,-.06,5)],float),np.array([(0,2,1),(0,3,2)]))
    B=BVHTree.FromPolygons([tuple(p) for p in np.concatenate(V)],[tuple(map(int,q)) for q in np.concatenate(T)]);rng=np.random.default_rng(4);D=rng.normal(size=(40,3));D/=np.linalg.norm(D,axis=1,keepdims=True)
    def look(v,n):
        out=np.empty(len(v))
        for i,(p,m) in enumerate(zip(v,n)):
            d=D+m*1.02;d/=np.linalg.norm(d,axis=1,keepdims=True);q=Vector(p+m*.012);h=0
            for e in d:
                r=B.ray_cast(q,Vector(e),.9)
                if r[0] is not None: h+=1-r[3]/.9*.6
            out[i]=1-h/len(d)
        return out
    for k,(v,n,t,c) in BODY.items():
        if k in('lamp','brake'): continue
        a=np.clip(look(v,n)*1.12,.18,1)**(1.0 if k=='paint' else .8);BODY[k]=(v,n,t,c*a[:,None])
shade()
n=0
for w,D_ in(('body',BODY),('wheel',WHEEL)):
    for k,(v,nn,t,c) in D_.items(): print('tris',w,k,len(t),len(v));n+=len(t)*(4 if w=='wheel' else 1)
print('tris total on screen',n)
# ---- into Blender objects
MAT={'paint':((.018,.085,.52),.35,.28,1),'trim':((1,1,1),0,.6,0),'gloss':((1,1,1),0,.06,.6),'lamp':((1,1,1),0,.1,.5),'brake':((.35,.01,.01),0,.15,.5),'rim':((1,1,1),.85,.3,.2),'tyre':((1,1,1),0,.75,0)}
def make(name,data,lift):
    v,nn,t,c=data;me=bpy.data.meshes.new(name);me.from_pydata([(x,-z,h+lift) for x,h,z in v],[],[tuple(map(int,q)) for q in t]);me.update();me.polygons.foreach_set('use_smooth',[True]*len(me.polygons));me.normals_split_custom_set_from_vertices([(a,-c_,b) for a,b,c_ in nn])
    at=me.color_attributes.new('Col','FLOAT_COLOR','POINT');at.data.foreach_set('color',np.concatenate([c,np.ones((len(c),1))],1).ravel().astype(np.float32))
    o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o);k=name.split('_')[-1];col,met,ro,coat=MAT[k]
    m=bpy.data.materials.get(k) if k in bpy.data.materials and bpy.data.materials[k].use_nodes and 'done' in bpy.data.materials[k] else None
    if not m:
        m=bpy.data.materials.new(k);m['done']=1;m.use_nodes=True;nt=m.node_tree;b=nt.nodes['Principled BSDF'];a=nt.nodes.new('ShaderNodeVertexColor');a.layer_name='Col';mx=nt.nodes.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs[0].default_value=1;mx.inputs[7].default_value=(*col,1);nt.links.new(a.outputs[0],mx.inputs[6]);nt.links.new(mx.outputs[2],b.inputs['Base Color']);b.inputs['Metallic'].default_value=met;b.inputs['Roughness'].default_value=ro;b.inputs['Coat Weight'].default_value=coat;b.inputs['Coat Roughness'].default_value=.04
        if k=='lamp': b.inputs['Emission Color'].default_value=(1,.95,.8,1);b.inputs['Emission Strength'].default_value=.12
    me.materials.append(m);return o
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
LIFT=-.602
bo=[make('body_'+k,d,LIFT) for k,d in BODY.items()];wh=[make('wheel_'+k,d,0) for k,d in WHEEL.items()]
if __name__=='__main__':
    import json
    out=os.path.dirname(os.path.abspath(__file__));bpy.ops.wm.save_as_mainfile(filepath=out+'/boxer.blend')
    bpy.ops.export_scene.gltf(filepath=out+'/boxer-raw.glb',export_format='GLB',export_yup=True,export_apply=False,export_normals=True,export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_materials='EXPORT',export_animations=False)
    for z in(1.28,-1.24):
        for s in(1,-1):
            for w in wh: q=w.copy();q.location=(s*.755,-z,-.327);q.rotation_euler=(0,0,0 if s>0 else math.pi);bpy.context.scene.collection.objects.link(q)
    for w in wh: w.hide_render=True
    if os.environ.get('SKIP'): sys.exit(0)
    import preview;preview.GROUND=-.662
    preview.shoot(out+'/preview',{'side':((9.5,.05,.35),(0,.03,.02),60),'f34':((3.6,-5.2,.75),(0,-.2,-.02),52),'r34':((3.6,5.2,.95),(0,.2,.0),52),'front':((0,-9,.3),(0,0,.0),75)},(960,560),16)
