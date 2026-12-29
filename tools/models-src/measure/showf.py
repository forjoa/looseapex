"""showf.py car [step] : the fitted skin alone over each photograph, with the points."""
import sys,json,importlib,os
os.environ.setdefault('OMP_NUM_THREADS','1');sys.path[:0]=['.','..']
import numpy as np;from PIL import Image,ImageDraw;from multiprocessing import Pool;from ba import rot,proj;import skin
car=sys.argv[1];st=int(sys.argv[2]) if len(sys.argv)>2 else 4;J=json.load(open(car+'.json'));K=json.load(open(f'K_{car}.json'));f=skin.body(K)
PH=sys.argv[3:] or list(J["cams"])
def one(p):
    c=np.array(J['cams'][p]);w,h=J['size'][p];im=Image.open(os.environ.get('PHOTOS','photos')+'/'+J['file'][p]).convert('RGB');R=rot(c[1:4]);C=-R.T@c[4:7]
    m=np.asarray(Image.open(os.environ.get('PHOTOS','photos')+'/'+J['file'][p].rsplit('.',1)[0]+'-mask.png'))>127;y,x=np.where(m);x0,x1,y0,y1=max(x.min()-40,0),min(x.max()+40,w),max(y.min()-40,0),min(y.max()+40,h)
    X,Y=np.meshgrid(np.arange(x0,x1,st),np.arange(y0,y1,st));d=np.stack([(X-w/2)/np.exp(c[0]),(Y-h/2)/np.exp(c[0]),np.ones(X.shape)],-1).reshape(-1,3)@R;d/=np.linalg.norm(d,axis=1,keepdims=True);b=np.linalg.norm(C);ts=np.linspace(b-2.6,b+2.6,90);hit=np.full(len(d),np.nan);prev=np.ones(len(d))
    for i in range(0,len(d),4000):
        q=d[i:i+4000];v=f(*(C+q[:,None]*ts[None,:,None]).reshape(-1,3).T).reshape(len(q),-1)<0;k=v.argmax(1);hit[i:i+4000]=np.where(v.any(1),ts[k],np.nan)
    ok=~np.isnan(hit);t=hit[ok];q=d[ok];a=t-5.3/89;bb=t.copy()
    for _ in range(12): mm=(a+bb)/2;ins=f(*(C+q*mm[:,None]).T)<0;bb=np.where(ins,mm,bb);a=np.where(ins,a,mm)
    P=C+q*bb[:,None];e=2e-3;n=np.stack([f(*(P+np.eye(3)[k]*e).T)-f(*(P-np.eye(3)[k]*e).T) for k in range(3)],1);n/=np.linalg.norm(n,axis=1,keepdims=True);sh=np.zeros(len(d));sh[ok]=.35+.65*np.clip(n@np.array([.35*np.sign(C[0]),.8,.45*np.sign(C[2])]),0,1)+.12*(np.sin(n[:,1]*40)>0)
    G=np.zeros((h,w));M=np.zeros((h,w),bool);big=np.kron(sh.reshape(X.shape),np.ones((st,st)))[:y1-y0,:x1-x0];o=np.kron(ok.reshape(X.shape),np.ones((st,st),bool))[:y1-y0,:x1-x0];a=np.asarray(im)[y0:y1,x0:x1].astype(float);a1=a.copy();ed=o&~(np.roll(o,st,0)&np.roll(o,-st,0)&np.roll(o,st,1)&np.roll(o,-st,1));a1[ed]=[255,0,255]
    b=np.where(o[...,None],big[...,None]*230,a*.5);k=Image.fromarray(np.concatenate([a1,b],1).clip(0,255).astype(np.uint8));D=ImageDraw.Draw(k)
    for n_,q in J['pts'].items():
        for s in(1,-1):
            nm=n_+('L' if s>0 else 'R');M_=importlib.import_module('pts_'+car).photos[p][4]
            if nm in M_ or n_ in M_: u=proj(c,np.array([[q[0]*s,q[1],q[2]]]),(w,h))[0]-[x0,y0];D.ellipse([u[0]-3,u[1]-3,u[0]+3,u[1]+3],outline=(0,255,0));D.text((u[0]+4,u[1]-6),n_,fill=(0,120,0),font_size=12);D.ellipse([u[0]+x1-x0-3,u[1]-3,u[0]+x1-x0+3,u[1]+3],outline=(0,255,0))
    k.save(f'out/f-{car}-{p}.jpg',quality=86)
if __name__=='__main__':
    with Pool(6) as pool: pool.map(one,PH)
    ims=[Image.open(f'out/f-{car}-{p}.jpg') for p in PH]
    W=1000;ims=[i.resize((W,int(i.height*W/i.width))) for i in ims];H=[max(a.height for a in ims[r:r+2]) for r in range(0,len(ims),2)];g=Image.new('RGB',(2*W,sum(H)))
    for i,a in enumerate(ims): g.paste(a,(i%2*W,sum(H[:i//2])))
    g.save(f'out/f-{car}.jpg',quality=88)
