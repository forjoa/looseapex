# The skin of the car as one smooth function of the measured curves. h: metres above the ground of the
# real car, z forward (front axle 1.28, rear axle -1.24), x to its left.
import numpy as np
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
plan=spline([(2.2,.775),(1.9,.80),(1.6,.826),(1.28,.838),(.6,.834),(0,.838),(-.6,.841),(-1.24,.846),(-1.65,.83),(-1.95,.80),(-2.2,.765)])
sect=spline([(.18,-.075),(.25,-.045),(.33,-.02),(.42,-.006),(.54,.004),(.62,0),(.72,-.006),(.82,-.022),(.92,-.05),(1.02,-.09)])
front=spline([(.18,2.06),(.24,2.11),(.32,2.145),(.42,2.16),(.52,2.158),(.565,2.14),(.585,2.075),(.62,2.055),(.70,2.02),(.78,1.94),(.9,1.8)])
rear=spline([(.2,2.05),(.27,2.10),(.36,2.16),(.46,2.19),(.55,2.185),(.60,2.165),(.625,2.09),(.70,2.075),(.86,2.045),(.95,2.02),(1.02,1.98)])
deck=spline([(2.2,.60),(2.08,.685),(2.0,.722),(1.85,.772),(1.6,.838),(1.28,.905),(1.0,.955),(.8,.975),(0,.965),(-1,.985),(-1.5,1.0),(-1.85,1.003),(-2.0,.992),(-2.08,.965)])
crown=spline([(2.1,.045),(1.6,.075),(1.0,.075),(0,.06),(-1.3,.05),(-2.1,.045)])
roof=spline([(1.2,.80),(.97,.955),(.80,1.055),(.58,1.178),(.38,1.282),(.22,1.345),(.02,1.38),(-.35,1.398),(-.65,1.388),(-.86,1.352),(-1.02,1.295),(-1.22,1.178),(-1.42,1.045),(-1.56,.95),(-1.8,.78)])
green=spline([(.80,.785),(.93,.752),(1.05,.708),(1.18,.655),(1.28,.608),(1.36,.565),(1.45,.51)])
def arch(z,h):
    r=np.minimum(np.hypot(z-1.28,h-.275),np.hypot(z+1.24,h-.275))
    # A lip that swells out of the wing and dies into it.
    return .034*np.exp(-np.clip((r-.385)/.085,0,None)**2)*np.clip((h-.15)/.12,0,1)
def f(x,h,z):
    ax=np.abs(x);x4=ax**4
    side=ax-(plan(z)+sect(h)+arch(z,h)+.0035*np.exp(-((h-.545)/.012)**2))
    nose=z-(front(h)-.60*x4-.03*ax**2);tail=-z-(rear(h)-.42*x4-.03*ax**2)
    top=h-(deck(z)-crown(z)*(ax/.8)**2)
    top=top-.010*np.exp(-((ax-.50)/.05)**2)*np.clip((z-1.0)/.25,0,1)*np.clip((2.0-z)/.2,0,1)
    b=smax(side,top,.075);b=smax(b,nose,.05);b=smax(b,tail,.05);b=smax(b,.205-h,.05)
    ze=np.where(z>-.35,z+.20*ax**2*np.clip((z+.35)/.5,0,1),z-.20*ax**2*np.clip((-.35-z)/.5,0,1))
    lid=(h-(roof(ze)-.045*(ax/.6)**2))*.72
    gs=ax-(green(h)-.075*np.clip((z-.1)/.9,0,1)**2-.085*np.clip((-.55-z)/.9,0,1)**2)
    g=smax(smax(lid,gs*.92,.085),.86-h,.02)
    return smin(b,g,.03)
def solve(p,d,lo,hi,n=60):
    """First crossing coming in from outside: p + d*t, t from hi down to lo."""
    ts=np.linspace(hi,lo,n);v=np.stack([f(*(p+d*t).T) for t in ts])
    i=np.argmax(v<=0,axis=0);i=np.maximum(i,1);a=ts[i-1];b=ts[i]
    for _ in range(26):
        m=(a+b)/2;ins=f(*(p+d*m[:,None]).T)<=0;b=np.where(ins,m,b);a=np.where(ins,a,m)
    return p+d*((a+b)/2)[:,None]
def normal(p,e=2e-3):
    g=np.stack([f(*(p+np.eye(3)[k]*e).T)-f(*(p-np.eye(3)[k]*e).T) for k in range(3)],1)
    return g/np.linalg.norm(g,axis=1,keepdims=True)
