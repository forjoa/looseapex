"""Points read off the ruled crops of crop.py: crop pixels in, photo pixels out."""
import os
import numpy as np
from PIL import Image
def geo(f):
    m=np.asarray(Image.open(f[:-4]+'-mask.png'))>127;y,x=np.where(m);w,h=Image.open(f).size;b=[max(x.min()-20,0),max(y.min()-20,0),min(x.max()+20,w),min(y.max()+20,h)];return (int(b[0]),int(b[1]),float(min(1600/(b[2]-b[0]),1100/(b[3]-b[1])))),(w,h)
def table(car,views):
    """views {id:(azimuth,distance,{point:(X,Y)},[skip boxes in crop pixels])} -> photos, SKIP"""
    P={};S={}
    for v,(az,d,pts,skip) in views.items():
        f=f"{os.environ.get('PHOTOS','photos')}/{car}-{v}.jpg";(a,b,s),wh=geo(f);P[v]=(f,wh,az,d,{n:(x/s+a,y/s+b) for n,(x,y) in pts.items()});S[v]=[(q[0]/s+a,q[1]/s+b,q[2]/s+a,q[3]/s+b) for q in skip]
    return P,S
