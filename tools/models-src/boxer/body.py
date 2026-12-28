import bpy,bmesh,sys,os,math,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from surf import *
FP,RP=1.52,-1.60
def rim():
    """Where the lines of the grid leave: pivot and direction, from the nose round the left flank to the tail."""
    a=np.radians([0,8,16,24,31,37,42,47,52,58,66,76]);out=[(FP,t) for t in a]
    zs=np.r_[np.linspace(FP,.98,7),np.linspace(.86,-.80,9),np.linspace(-.92,RP,8)]
    out+=[(z,math.pi/2) for z in zs];b=np.radians([100,110,119,126,132,137,142,147,153,161,170,180]);out+=[(RP,t) for t in b]
    return out
RIM=rim()
def flat(h,rimset=None):
    r=rimset or RIM;h=np.broadcast_to(np.asarray(h,float),(len(r),));p=np.array([(0,hh,z) for (z,_),hh in zip(r,h)],float);d=np.array([(math.sin(t),0,math.cos(t)) for _,t in r])
    return solve(p,d,.15,1.35,90)
def grid():
    lv=[.212,.232,.275,.36,.46,.532,.545,.558,.572,.586,.602]
    rows=[flat(h) for h in lv]
    P=rows[-1];z=P[:,2];x=P[:,0]
    # The shoulder: a little under where the deck turns over, all the way round.
    H=deck(np.clip(z,-2.02,1.99))-crown(z)*(np.minimum(x,.8)/.8)**2-.055
    for _ in range(3):
        Q=flat(H);H=deck(np.clip(Q[:,2],-2.02,1.99))-crown(Q[:,2])*(np.minimum(Q[:,0],.8)/.8)**2-.055
    for k in (.3,.62,.85,1): rows.append(flat(.602+(H-.602)*k))
    S=rows[-1];K=len(S);spine=np.interp(np.linspace(0,1,K),[0,11/(K-1),1-11/(K-1),1],[2.0,1.5,-1.58,-1.98]);spine[12:K-12]=S[12:K-12,2]
    top=[]
    for i in range(K):
        w=np.r_[0,np.linspace(0,.12,40)[1:]**1.0,np.linspace(.12,1,260)[1:]];a=S[i]
        xz=np.stack([a[0]*(1-w),np.zeros_like(w),a[2]+(spine[i]-a[2])*w],1);p=xz.copy();q=solve(p,np.tile([0,1.,0],(len(w),1)),.5,1.6,110);q[0]=a
        n=normal(q);L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1)+.16*np.linalg.norm(np.diff(n,axis=0),axis=1))]
        top.append(np.stack([np.interp(np.linspace(0,L[-1],14),L,q[:,k]) for k in range(3)],1))
    top=np.array(top).transpose(1,0,2)
    # What was read off between two samples goes back to the surface.
    for j in range(1,14): top[j]=solve(top[j]*[1,0,1],np.tile([0,1.,0],(K,1)),.5,1.6,110) if j>3 else top[j]
    return np.array(rows+list(top[1:]))
def mesh(name,v,faces,n=None,mats=()):
    me=bpy.data.meshes.new(name);me.from_pydata([(x,-z,h) for x,h,z in v],[],faces);me.update();o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o)
    for m in mats: me.materials.append(m)
    me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    if n is not None: me.normals_split_custom_set_from_vertices([(a,-c,b) for a,b,c in n])
    return o
def shell(mats):
    G=grid();R,K,_=G.shape;v=np.concatenate([G.reshape(-1,3),G.reshape(-1,3)*[-1,1,1]]);O=R*K;F=[]
    for j in range(R-1):
        for i in range(K-1):
            a,b,c,d=j*K+i,j*K+i+1,(j+1)*K+i+1,(j+1)*K+i;F+=[(a,b,c,d),(O+d,O+c,O+b,O+a)]
    F+=[tuple(range(K-1,-1,-1))+tuple(O+i for i in range(1,K-1))]
    bm=bmesh.new();vs=[bm.verts.new(p) for p in v]
    for f in F:
        try: bm.faces.new([vs[i] for i in f])
        except ValueError: pass
    bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=2e-4);bmesh.ops.dissolve_degenerate(bm,edges=bm.edges,dist=1e-5);bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    bm.verts.ensure_lookup_table();v=np.array([x.co for x in bm.verts]);F=[tuple(x.index for x in f.verts) for f in bm.faces];bm.verts.index_update();F=[tuple(x.index for x in f.verts) for f in bm.faces];bm.free()
    return mesh('shell',v,F,normal(v),mats)
