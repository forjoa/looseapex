"""The truck: a rally-raid pick-up. Blades over the front wheels, a cab far forward, nothing but tubes and springs behind. Measured on three photographs, see the readme."""
import os,sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
K=measured('truck');B,D='#0a0a0c','#17181b';TIN='#a9adb3'
G=lambda photo,pts,kind: grid_of(photo,0,0,1.)(kind,pts)
A=lambda kind,pts: G('fl',pts,kind)
N=lambda kind,pts: G('front',pts,kind)
S=lambda kind,pts: G('back',pts,kind)
def half(p): p=np.array(p);p[[0,-1],0]=0;return both([tuple(q) for q in p])
C.update(FP=1.55,RP=-1.45,arch=.590,deep=.44,stations=24,top=2.2,across=15,shoulder=shoulder(K,.06,-2.02,2.04),bend=.93,rings=[.42,.50,.60,.70,.80,.90,.98,1.07,1.15,1.22,1.28],steps=(.4,.75,1))
# ---- glass
DOOR=soft(A('side',[(640,332),(634,288),(696,214),(760,205),(794,212),(800,306),(790,324)]),1,.05)
VENT=soft(A('side',[(944,236),(966,262),(970,304),(946,300)]),1,.08)
SCR=half(N('top',[(757,121),(938,123),(985,245),(737,243)]))
opening(grow(DOOR,-.004),'side');opening(grow(SCR,-.012),'top',mirror=False)
ring('trim',DOOR,'side',.012,.020,B,.004,.12,sink=.008);glaze(grow(DOOR,-.014),'side')
ring('trim',SCR,'top',.004,.036,B,.004,.12,False,sink=.006);glaze(grow(SCR,-.028),'top',step=.15,mirror=False)
stick('trim',VENT,'side',B,.004,(.08,.08));tube('trim',land(A('side',[(658,312),(782,303)]),'side')+[.012,0,0],.008,'#8b8f95',5,True)
cabin((-.02,.88),.60,(.80,1.36,.70),high=.62,seat_col='#26272c')
# ---- the front: a black six-sided frame, two dark mouths in it, a sheet of metal under it
UP_,LO_=[soft(half(N('front',p)),1,.05) for p in([(585,358),(762,364),(780,408),(756,434),(585,432)],[(590,474),(778,478),(780,520),(590,514)])]
FRM=soft(half(N('front',[(585,349),(772,350),(808,392),(836,458),(802,530),(600,522)])),1,.04);uv,f=sheet(np.array(FRM),.055);f=np.array(f);c=uv[f].mean(1);f=f[~(inside(c,grow(UP_,.012))|inside(c,grow(LO_,.012)))];q=land(uv,'front');n=normal(q);put('satin',q+n*.014,n,f,'#17181c')
for m in(UP_,LO_): ring('satin',m,'front',.034,.012,'#1d1e22',.018,.07,False,sink=.022)
UP,LO=UP_,LO_
for m,hs in((UP,(.975,1.01,1.045,1.08)),(LO,(.825,.855))):
    lamp(m,'front',.07,'#0c0d0f','#060607',.01,False,'trim',None)
    for h in hs: ribbon(FR([(-.36,h),(0,h),(.36,h)]),'front',.006,'#2c2e33',-.02,.12,False)
stick('gloss',FR(rect(-.24,.895,.24,.945)),'front','#2b2d32',.020,(.1,.05),False)
loft('rim',[[(-w,h,z),(w,h,z),(w,h-.016,z-.02),(-w,h-.016,z-.02)] for w,h,z in((.455,.812,2.235),(.440,.735,2.225),(.28,.560,2.130),(.26,.470,1.92),(.26,.370,1.35))],TIN,flat_=True)
stick('gloss',FR(rect(-.150,.790,.150,.838)),'front','#e6e7e4',.034,(.2,.2),False)
for x,h,z in((.40,.775,2.232),(.20,.590,2.150)): egg((x,h,z),(.026,.026,.012),'trim','#3a2c22',2,True,(8,5))
# ---- lamps drawn back along the wings
HL=soft(N('front',[(834,367),(920,352),(1008,337),(1010,370),(986,396),(920,402),(860,404)]),1,.05)
lamp(HL,'front',.050,'#8d949b','#3c4046',.012);ring('trim',HL,'front',.006,.004,B,.004,.12)
q=land(N('front',[(940,378),(882,386)]),'front');bulb(q[0]-[.012,0,.024],.046,.03,look=(.25,0,1.));bulb(q[1]-[.004,0,.024],.034,.03,look=(.1,0,1.))
ribbon(N('front',[(850,372),(925,358),(1000,345)]),'front',.012,'#eef1f4',-.010,.08,True,'rim')
# ---- blades
def blade(pts,inn,wide,drop,thick=.016,part='paint',col='#ffffff'):
    sec=[]
    for z,h,x in pts: i=land(np.array([(z,h+drop)]),'side')[0];sec.append([(min(i[0],x)-inn,h+drop,z),(x-wide,h+drop*.45,z),(x,h,z),(x-.004,h-thick,z),(min(i[0],x)-inn,h+drop-thick*2.2,z)])
    loft(part,sec,col,True)
blade([(2.03,.985,1.13),(1.94,1.050,1.165),(1.80,1.165,1.14),(1.57,1.262,1.09),(1.35,1.286,1.035),(1.17,1.272,.985)],.05,.05,.030)
blade([(-1.08,1.030,.99),(-1.19,1.095,1.10),(-1.46,1.180,1.14),(-1.73,1.190,1.14),(-1.92,1.165,1.12)],.05,.05,.024,part='satin',col='#1b1c20')
# ---- seams and what sits on the flanks
def seam(kind,pts,wide=.007,mirror=True): ribbon(pts,kind,wide,'#08090c',.003,.07,mirror)
seam('side',A('side',[(572,345),(590,420),(586,505),(622,565),(624,592)]));seam('side',A('side',[(804,322),(834,400),(864,500),(865,572)]));seam('side',A('side',[(586,517),(700,510),(864,494),(1000,490)]))
seam('front',N('front',[(772,350),(880,345),(1000,328)]),.008);seam('top',A('top',[(350,392),(440,340),(530,322)]))
seam('side',A('side',[(988,318),(1080,310),(1150,307)]),.006)
stick('trim',soft(rect(-.02,1.135,.13,1.175),1,.2),'side',B,.006,.2)
o=ellipse(*A('side',[(842,430)])[0],.036,.060,12);stick('trim',o,'side','#050506',.006,.2)
tube('rim',[(.865,.405,1.02),(.905,.405,.80),(.905,.405,-.80),(.875,.405,-1.02)],.022,TIN,6,True)
stick('satin',rect(-.88,.450,.90,.560),'side',D,.006,(.12,.06))
write('58',.16,.885,.50)
for x,z,a in((.50,1.33,.10),(.50,1.90,.040)): stick('trim',ellipse(x,z,a,a*.45,12),'top',B,.006,.12)
ribbon([(-.55,1.62),(0,1.66),(.55,1.62)],'top',.006,'#08090c',.003,.08,False)
# ---- mirrors
egg((1.02,1.475,.800),(.110,.095,.080),'paint','#ffffff',3,True,(12,7));soften('paint',(.89,1.425,.79),(.20,.045,.06),'#ffffff',.014,True);box('gloss',(1.02,1.478,.722),(.165,.130,.006),'#39434d',0,True)
for a,b in(((-.52,1.05),(-.02,1.10)),((.12,1.11),(.60,1.02))): p=[a,((a[0]+b[0])/2,(a[1]+b[1])/2-.03),b];q=land(np.array(p),'top')+[0,.016,0];tube('trim',q,.010,B,5)
# ---- the roof: an air box that runs down behind the cab, two pairs of lamps beside it
y=lambda z: float(land(np.array([(0,z)]),'top')[0,1])
loft('trim',[[(-w,b,z),(-w*.92,t,z),(w*.92,t,z),(w,b,z)] for w,b,t,z in((.235,y(-.42)-.02,y(-.42)+.012,-.42),(.245,y(-.62)-.02,2.005,-.62),(.25,1.84,2.035,-1.10),(.25,1.60,2.010,-1.30),(.25,1.34,1.42,-1.62))],D)
stick('trim',[(-.62,-1.16),(.62,-1.16),(.70,-1.40),(.70,-1.98),(-.70,-1.98),(-.70,-1.40)],'top','#141518',.010,(.07,.07),False)
for x in(.36,.49): put('trim',[(x+r*math.cos(t),1.78+r*math.sin(t),z) for r,z in((.050,-1.412),(.050,-1.34),(.030,-1.28)) for t in np.linspace(0,2*math.pi,10,endpoint=False)],None,[t for j in(0,1) for i in range(10) for t in((j*10+i,j*10+(i+1)%10,j*10+10+(i+1)%10),(j*10+i,j*10+10+(i+1)%10,j*10+10+i))],B,True)
for x in(.36,.49): put('gloss',[(x,1.78,-1.415)]+[(x+.046*math.cos(t),1.78+.046*math.sin(t),-1.410) for t in np.linspace(0,2*math.pi,12,endpoint=False)],np.tile([0,0,-1.],(13,1)),[(0,i%12+1,i) for i in range(1,13)],'#5d1518',True)
# ---- the back: open, with the springs in it
BK=soft([(-.785,.760),(-.785,1.300),(-.64,1.345),(.64,1.345),(.785,1.300),(.785,.760)],1,.06);lamp(BK,'rear',.42,'#141518','#0a0b0d',.02,False,'trim',None)
tube('rim',[(-.44,1.335,-2.06),(.04,.965,-1.98)],.024,'#8f9298',6,True);tube('trim',[(-.80,1.315,-2.10),(0,1.325,-2.11),(.80,1.315,-2.10)],.022,'#8f9298',6)
tube('trim',[(.76,1.29,-2.10),(.50,1.12,-1.90)],.014,B,5,True)
L=[];k=5
for i in range(k*6+1): t=i/6*2*math.pi;u=i/(k*6);c=np.array([.585-.045*(1-u),.930+.33*u,-1.88]);L.append(tuple(c+[.050*math.cos(t),0,.050*math.sin(t)]))
tube('gloss',L,.011,'#3f9d2f',4,True);tube('rim',[(.52,.86,-1.88),(.59,1.30,-1.88)],.026,'#5b5e64',6,True)
put('trim',[(0,1.12,-1.735)]+[(.20*math.cos(t),1.12+.17*math.sin(t),-1.73) for t in np.linspace(0,2*math.pi,16,endpoint=False)],np.tile([0,0,-1.],(17,1)),[(0,i%16+1,i) for i in range(1,17)],'#1d1f23')
loft('gloss',[[(-w,h,z),(w,h,z),(w,h-.004,z+.02),(-w,h-.004,z+.02)] for w,h,z in((.485,.985,-2.175),(.51,.800,-2.195))],'#b08a3c',flat_=True)
for r,h,z in(((.09,.27,.43),.940,-2.184),((.0,.18,.36),.850,-2.193)):
    for x in r: put('trim',[(x+.024*math.cos(t),h+.018*math.sin(t),z-.0045) for t in np.linspace(0,2*math.pi,8,endpoint=False)],np.tile([0,0,-1.],(8,1)),[(0,i+1,i) for i in range(1,7)],'#141518',x>0)
box('gloss',(0,1.322,-2.140),(.30,.055,.010),'#e6e7e4')
for z0,z1,h0,h1 in((1.57,1.57,.44,.62),(-1.57,-1.57,.44,.62)): tube('trim',[(.24,h1,z0+.10),(.86,h0+.02,z1+.02)],.024,'#1c1d21',5,True);tube('trim',[(.24,h1-.20,z0-.08),(.86,h0-.10,z1)],.028,'#1c1d21',5,True)
box('trim',(0,.52,-1.55),(.52,.30,.60),'#17181b');box('trim',(0,.60,1.50),(.52,.30,.62),'#17181b')
pipe(0,.62,-1.8,-2.05,.052)
# ---- tail lamps: tall, square, two white windows in the red
TL=soft(S('rear',[(262,368),(326,362),(333,528),(268,524),(256,450)]),1,.06);stick('gloss',TL,'rear','#7d090d',.012,(.06,.05));ring('trim',TL,'rear',.008,.002,B,.013,.09)
for a,b in((378,418),(456,502)): stick('gloss',soft(S('rear',[(284,a),(322,a-2),(326,b),(284,b)]),1,.1),'rear','#d9d6d0',.018,.1)
for a,b in((420,452),(505,522)): stick('brake',soft(S('rear',[(270,a),(326,a),(328,b),(272,b)]),1,.1),'rear','#ffffff',.018,.1)
flaps(C['axles'][0],1.00,.30,.22,.60)
def wheel():
    """A cast wheel with twelve slim spokes in pairs, under a tyre with lugs like a tractor's."""
    O='#d9740c';tyre(.4615,.150,.250,17,.020,22);barrel(.250,.150,O,.030,.018,20);spin('rim',[(.010,.225),(.014,.16),(.014,.06)],'#17181b',18)
    spokes(12,[(.060,.034,.090,.040),(.170,.031,.116,.034),(.236,.052,.118,.028)],O);hub(.080,.112,O,6,.055,'#17181b');behind(.236);brake(.170,'#6d7178','#b01c1c')
lining(shell(),1.05,-1.18,1.20,.13)
finish('truck',wheel,1.00,(1.55,-1.50,-.946),'#f3f3f0')
