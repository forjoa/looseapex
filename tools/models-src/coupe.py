"""The coupe: a white-over-black hatchback coupe of the eighties with lamps that rise."""
import os,sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
import kit
plan=spline([(2.06,.755),(1.8,.782),(1.24,.806),(.6,.814),(-.3,.818),(-1.16,.816),(-1.8,.795),(-2.2,.77)])
sect=spline([(.17,-.05),(.26,-.022),(.40,-.004),(.56,.002),(.64,.0),(.74,-.012),(.84,-.036),(.92,-.07)])
front=spline([(.17,1.985),(.24,2.02),(.34,2.04),(.46,2.05),(.56,2.046),(.588,2.03),(.602,1.985),(.655,1.965),(.69,1.93),(.75,1.82)])
rear=spline([(.20,2.07),(.28,2.12),(.40,2.155),(.52,2.16),(.565,2.15),(.585,2.085),(.70,2.066),(.80,2.058),(.86,2.05),(.92,2.03)])
deck=spline([(2.1,.60),(1.97,.668),(1.8,.708),(1.5,.762),(1.24,.803),(.95,.845),(.74,.872),(0,.885),(-1,.905),(-1.6,.915),(-1.95,.915),(-2.06,.90)])
crown=spline([(2.0,.02),(1.2,.038),(0,.03),(-1.4,.03),(-2.1,.03)])
roof=spline([(1.05,.70),(.745,.882),(.55,.995),(.30,1.142),(.10,1.255),(-.02,1.298),(-.25,1.328),(-.50,1.328),(-.76,1.302),(-1.05,1.222),(-1.40,1.105),(-1.72,.992),(-1.95,.905),(-2.2,.80)])
green=spline([(.80,.762),(.90,.728),(1.0,.688),(1.12,.632),(1.22,.580),(1.30,.530),(1.38,.47)])
def f(x,h,z):
    a=np.abs(x);side=a-(plan(z)+sect(h)+flare(z,h,.016,.35,.05));nose=z-(front(h)-.52*a**6-.05*a*a);tail=-z-(rear(h)-.40*a**6-.04*a*a)
    top=h-(deck(z)-crown(z)*(a/.8)**2);b=smax(side,top,.05);b=smax(b,nose,.028);b=smax(b,tail,.028);b=smax(b,.185-h,.04)
    w=np.where(z>-.4,z+.16*a*a*clip((z+.4)/.5,0,1),z-.07*a*a*clip((-.7-z)/.4,0,1))
    g=smax((h-(roof(w)-.032*(a/.55)**2))*.8,(a-(green(h)-.05*clip((z-.1)/.7,0,1)**2-.115*clip((-.75-z)/1.05,0,1)**1.6))*.92,.055);return smin(b,smax(g,.80-h,.02),.016)
SPLIT=.512
DLO1=soft([(.49,.905),(-.415,.925),(-.378,1.246),(-.06,1.246),(.03,1.205),(.27,1.055)],1,.08)
DLO2=soft([(-.545,.930),(-1.40,.955),(-1.60,.975),(-1.49,1.000),(-1.18,1.098),(-.88,1.192),(-.76,1.222),(-.508,1.246)],1,.10)
SCR=pane(.715,.075,.635,.485,.15);BACK=pane(-1.80,-.84,.555,.445,-.06)
C.update(f=f,FP=1.42,RP=-1.45,axles=(1.24,-1.16),hub=.30,arch=.342,deep=.46,floor=.185,stations=20,shoulder=lambda z,x:deck(clip(z,-1.98,1.92))-crown(z)*(np.minimum(x,.78)/.8)**2-.045,
    rings=[.192,.212,.26,.36,.46,SPLIT-.0008,SPLIT+.0008,.555,.575,.589,.602,.63],steps=(.35,.7,1),across=14,hide=under([grow(DLO1,-.015),grow(DLO2,-.015)],[pane(.70,.09,.615,.465,.15),pane(-1.78,-.86,.535,.425,-.06)],.86),tones=[('paint','#ffffff'),('paint','#0a0a0c')],tone=lambda c:(c[:,1]<SPLIT).astype(int))
shell()
B,G='#050608','#0b1016'
for d in(DLO1,DLO2): stick('trim',grow(d,.017),'side',B,.0045,.10);stick('gloss',d,'side',G,.010,.08)
for p in(SCR,BACK): stick('trim',grow(p,.022),'top',B,.0045,.10,False);stick('gloss',p,'top',G,.010,.08,False)
for x in(.06,-.42): ribbon([(x,.722-.15*x*x),(x+.44,.665-.15*(x+.42)**2)],'top',.015,'#101114',.014,.08,False)
ribbon([(0,-1.70),(-.42,-1.745)],'top',.013,'#101114',.014,.08,False)
# the black line along the flank, over a thin white one
stick('trim',rect(-.80,.542,.885,.588),'side',B,.005,(.12,.05))
for z in(1.24,-1.16): stick('trim',bow(z,.340,.388,20,160),'side',B,.006,(.10,.06))
# ---- nose: a black slot under the lip of the bonnet, a white band, and black below
SL=.600;stick('trim',FR([(None,.602,1.70),(.6,.602),(0,.602),(-.6,.602),(None,.602,1.70)][:3]+[(0,.655),(.6,.652),(None,.646,1.70)]),'front',B,.004,(.08,.04))
amber='#e8740e';stick('gloss',FR([(.62,.607),(None,.609,1.84),(None,.609,1.74),(None,.643,1.74),(None,.645,1.84),(.62,.647)]),'front',amber,.010,(.05,.04))
for h in(.618,.636): ribbon(FR([(-.58,h),(0,h),(.58,h)]),'front',.005,'#33363c',.009,.08,False)
stick('trim',FR(rect(-.335,.425,.335,.495)),'front','#030304',.004,(.12,.05),False)
for h in(.440,.460,.480): ribbon(FR([(-.33,h),(.33,h)]),'front',.006,'#3a3d43',.008,.1,False)
stick('gloss',FR(rect(.385,.425,.530,.497)),'front',amber,.007,(.08,.05));stick('gloss',FR([(.535,.425),(.69,.425),(.69,.497),(.535,.497)]),'front','#cfd3d8',.007,(.05,.05))
stick('gloss',FR(rect(-.165,.285,.165,.385)),'front','#d9dadd',.020,(.2,.2),False)
soften('trim',(.345,.262,2.045),(.17,.085,.05),'#101114',.008,True);box('gloss',(.345,.262,2.072),(.145,.062,.006),'#f0b400',0,True)
stick('trim',FR([(None,.192,1.72),(.6,.190),(0,.190),(0,.214),(.6,.214),(None,.214,1.72)]),'front','#141518',.012,(.08,.05))
# ---- lines
POP=soft([(.375,1.925),(.690,1.895),(.690,1.625),(.375,1.640)],1,.06)
ribbon(np.r_[POP,POP[:1]],'top',.006);ribbon([(.725,1.88),(.735,1.5),(.735,1.1),(.725,.76)],'top',.006);ribbon([(.725,.76),(.4,.80),(0,.815)],'top',.006)
ribbon([(.735,.865),(.735,.70),(.715,.30)],'side');ribbon([(-.475,.905),(-.485,.60),(-.445,.30)],'side');ribbon([(-.445,.30),(.715,.30)],'side')
ribbon(RR([(None,.835,-1.90),(.6,.838),(0,.838)]),'rear',.006);fuel=soft(rect(-1.66,.665,-1.51,.805),1,.15);ribbon(np.r_[fuel,fuel[:1]],'side',.005,mirror=False)
stick('trim',soft(rect(-.40,.785,-.245,.822),1,.2),'side',B,.008,.2);stick('trim',ellipse(-.345,.742,.012,.012,8),'side',B,.006,.2)
soften('trim',(.895,.955,.535),(.165,.105,.085),'#0c0d10',.022,True);box('trim',(.79,.925,.53),(.09,.03,.05),'#0c0d10',0,True);box('gloss',(.897,.957,.490),(.135,.078,.006),'#27303a',0,True)
# ---- tail: one black panel from side to side with the lamps in it
stick('trim',RR([(None,.600,-1.88),(.6,.600),(0,.600),(0,.808),(.6,.808),(None,.808,-1.88)]),'rear',B,.004,(.08,.06))
stick('gloss',RR([(.225,.622),(.585,.622),(.585,.788),(.225,.788)]),'rear','#7d0a0d',.009,(.08,.06));stick('gloss',RR([(.595,.622),(None,.622,-1.955),(None,.788,-1.955),(.595,.788)]),'rear','#d8640c',.009,(.05,.06))
stick('brake',RR(rect(.245,.708,.570,.776)),'rear','#ffffff',.014,(.08,.05));stick('gloss',RR(rect(.245,.634,.36,.692)),'rear','#cfc8c0',.014,(.08,.05))
for x in(.345,.465): ribbon(RR([(x,.622),(x,.788)]),'rear',.006,'#1a0506',.017)
for h in(.700,): ribbon(RR([(.225,h),(None,h,-1.955)]),'rear',.006,'#1a0506',.017)
stick('gloss',RR(rect(-.165,.645,.165,.765)),'rear','#d9dadd',.014,(.2,.2),False)
ribbon(RR([(None,.592,-1.60),(.6,.593),(0,.593)]),'rear',.008)
stick('trim',RR([(None,.192,-1.80),(.6,.190),(0,.190),(0,.23),(.6,.23),(None,.23,-1.80)]),'rear','#141518',.006,(.08,.05))
pipe(.46,.190,-1.9,-2.19,.034);flaps(-1.16,.70,.22,.05,.27);flaps(1.24,.70,.20,.07,.25)
# a small lip along the tail of the hatch
loft('trim',[[(x,h0+dh,z0+dz) for dh,dz in((-.014,.05),(.010,.02),(.024,-.035),(.014,-.047),(-.020,-.03))] for x,h0,z0 in((-.70,.888,-1.985),(-.60,.905,-2.0),(0,.918,-2.005),(.60,.905,-2.0),(.70,.888,-1.985))],'#0e0f12')
# ---- the lamps that rise. Drawn risen: the game sinks them by DROP until their lids lie in the bonnet
DROP=.135
def pops():
    top=land(np.array(POP),'top');uv,t=sheet(POP,.10);q=land(uv,'top');n=normal(q);q=q+n*.004+[0,DROP,0];put('pop_paint',q,n,t,'#ffffff',True)
    o=top+normal(top)*.004+[0,DROP,0];m=len(o);low=o-[0,.16,0];v=np.concatenate([o,low]);T=[]
    for i in range(m): j=(i+1)%m;T+=[(i,j,m+j),(i,m+j,m+i)]
    s=v[np.array(T)].reshape(-1,3);put('pop_trim',s,None,np.arange(len(s)).reshape(-1,3),'#0b0c0e',True)
    z=1.893;h=.690+DROP-.075;soften('pop_trim',(.532,h,z-.012),(.300,.138,.05),'#0d0e11',.012,True);box('pop_gloss',(.532,h-.004,z+.016),(.226,.106,.006),'#9aa3ad',0,True);box('pop_lamp',(.532,h-.004,z+.021),(.205,.088,.006),'#fff6e0',0,True)
pops()
def wheel():
    """Eight thick spokes of dark magnesium in a bright rim."""
    D='#33363c';tyre(.30,.098,.205);barrel(.205,.098,'#c9ccd2',.03,.014);brake(.125)
    spokes(8,[(.030,.040,.052,.045),(.070,.030,.056,.040),(.120,.030,.058,.034),(.165,.036,.060,.030),(.193,.050,.062,.026)],D);hub(.058,.058,D,4,.040)
finish('coupe',wheel,.715,-.289,'#f3f3ef')
