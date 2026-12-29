"""The roadster: small, round and low, a cloth roof and lamps that come up out of the bonnet. Measured on six photographs, see the readme."""
import os,sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
K=measured('roadster');B,D='#0a0a0c','#191b1f';DROP=-.150
A,F,R,Q,N,S=[grid_of(*a) for a in(('fl',0,60,1.25),('fr',0,60,1.25),('rr',0,60,1.25),('rl',0,120,1.25),('front',0,0,1.35),('back',0,150,1.25))]
C.update(FP=1.25,RP=-1.30,arch=.326,deep=.46,stations=22,top=1.5,across=17,shoulder=shoulder(K,.06,-1.78,1.72),bend=.46,rings=[.205,.235,.28,.33,.38,.43,.48,.52,.56,.60,.64],steps=(.4,.75,1))
line=lambda p:[tuple(q) for q in p]
# ---- glass
DOOR=soft(S('side',[(998,106),(1060,96),(1106,92),(1128,110),(1160,150),(1190,192),(1212,242),(1120,250),(1036,255),(1014,172)]),1,.05)
SCR=both([(0,.100),(.30,.062)]+line(A('top',[(1062,74)]))+line(A('top',[(988,240),(860,232)]))+[(.28,.620),(0,.636)])
opening(grow(DOOR,-.004),'side');opening(grow(SCR,-.012),'top',mirror=False)
ring('trim',DOOR,'side',.012,.012,B,.006,.12,sink=.008);glaze(grow(DOOR,-.008),'side')
ring('trim',SCR,'top',.004,.026,B,.004,.12,False,sink=.006);glaze(grow(SCR,-.020),'top',step=.15,mirror=False)
ribbon(S('side',[(1120,96),(1158,170),(1194,244)]),'side',.018,B,.004,.12)
cabin((-.34,.40),.26,(.40,.80,.60),high=.56,head=False,seat_col='#26272c')
# ---- the cloth roof and its window
CL=both([(0,.070),(.30,.030),(.485,-.030),(.555,-.10),(.585,-.35),(.588,-.585),(.655,-.605),(.728,-.625),(.722,-.80),(.675,-1.00),(.585,-1.15),(.42,-1.205),(0,-1.225)])
stick('trim',CL,'top','#1f1f22',.012,(.075,.075),False);ribbon(np.r_[CL,CL[:1]],'top',.016,'#131315',.014,.10,False)
stick('trim',[(-.560,1.10),(-.600,.96),(-.626,.850),(-.80,.856),(-.93,.872),(-.86,1.00),(-.72,1.09)],'side','#1f1f22',.014,(.07,.07))
W=soft(both([(0,-.845),(.35,-.835),(.415,-.90),(.475,-1.08),(.455,-1.105),(0,-1.125)]),1,.08);stick('gloss',W,'top','#2b3238',.017,(.12,.09),False);ring('trim',W,'top',.014,.002,'#101012',.020,.10,False)
for z in(-.30,-.62): ribbon([(-.55,z),(-.28,z-.012),(0,z-.016),(.28,z-.012),(.55,z)],'top',.014,'#2a2a2e',.015,.12,False)
# ---- lamps that come up
POP=soft(N('top',[(1270,486),(1416,488),(1390,421),(1232,421)]),1,.05)
def pops():
    top=land(np.array(POP),'top');uv,t=sheet(POP,.10);q=land(uv,'top');n=normal(q);q=q+n*.004+[0,DROP,0];put('pop_paint',q,n,t,'#ffffff',True)
    o=top+normal(top)*.004+[0,DROP,0];m=len(o);low=o-[0,.15,0];v=np.concatenate([o,low]);T=[]
    for i in range(m): j=(i+1)%m;T+=[(i,j,m+j),(i,m+j,m+i)]
    s=v[np.array(T)].reshape(-1,3);put('pop_trim',s,None,np.arange(len(s)).reshape(-1,3),'#0b0c0e',True)
    x,z=float(top[:,0].mean()),float(top[:,2].max())-.030;h=float(land(np.array([(x,z)]),'top')[0,1])+DROP-.076;soften('pop_trim',(x,h,z-.012),(.225,.140,.05),'#0d0e11',.014,True)
    for part,r,d,col in(('pop_gloss',.066,.016,'#b4bcc4'),('pop_lamp',.057,.021,'#fff6e0')): put(part,[(x,h,z+d+.012)]+[(x+r*math.cos(t),h+r*math.sin(t),z+d) for t in np.linspace(0,2*math.pi,18,endpoint=False)],np.array([(0,0,1.)]+[(.3*math.cos(t),.3*math.sin(t),.95) for t in np.linspace(0,2*math.pi,18,endpoint=False)]),[(0,i,i%18+1) for i in range(1,19)],col,True)
pops();ribbon(np.r_[POP,POP[:1]],'top',.007,'#08090c',.0035,.07)
# ---- the nose: two long lenses and a smile
FI=soft(A('front',[(303,433),(314,421),(390,420),(438,431),(459,443),(455,456),(428,460),(350,455),(312,446)]),1,.10);lamp(FI,'front',.030,'#d5d9dd','#cfc5b4',.008,True,'rim');ring('trim',FI,'front',.005,.002,B,.004,.1)
q=land(A('front',[(425,443)]),'front')[0];egg(q-[.012,0,.016],(.036,.016,.016),'gloss','#d8740f',2,True,(8,5))
MO=soft(np.array(FR(both([(0,.402),(.25,.406),(.365,.396),(.425,.360),(.390,.318),(.26,.282),(0,.266)]))),1,.10);lamp(MO,'front',.10,'#101114','#050506',.02,False,'trim',None);ring('paint',MO,'front',.014,.004,'#ffffff',.006,.08,False,sink=.010)
stick('trim',FR(rect(-.262,.392,.262,.508)),'front','#131417',.018,(.07,.2),False);stick('gloss',FR(rect(-.250,.400,.250,.500)),'front','#e6e7e4',.026,(.07,.2),False)
stick('satin',FR(both([(0,.232),(.40,.234),(.66,.240),(.66,.210),(.40,.206),(0,.206)])),'front',D,.008,(.12,.05),False)
stick('gloss',soft(A('front',[(513,511),(524,504),(588,506),(596,515),(588,525),(518,524)]),1,.1),'front','#d8740f',.008,.1)
# ---- seams
def seam(kind,pts,wide=.006,mirror=True): ribbon(pts,kind,wide,'#08090c',.003,.07,mirror)
seam('top',N('top',[(1270,486),(1160,490),(1062,491)]));seam('top',A('top',[(960,243),(850,263),(720,291),(608,326)]));seam('front',A('front',[(492,394),(540,430),(570,484)]))
seam('front',line(F('front',[(876,497),(960,500),(1100,508),(1230,513),(1335,512)]))+FR([(.12,.523),(0,.524)]),.009)
seam('side',A('side',[(1008,247),(1013,330),(1011,430),(1000,521)]));seam('side',R('side',[(985,241),(1004,290),(1018,390),(1022,504)]));seam('side',line(A('side',[(1000,521),(1150,495),(1299,468)])))
seam('side',Q('side',[(206,329),(300,338),(480,366),(670,395),(768,408)]),.007)
seam('top',Q('top',[(1048,243),(1130,256),(1228,284),(1262,302)]));seam('rear',line(Q('rear',[(1270,328),(1251,434)])));seam('rear',line(R('rear',[(718,425),(640,432),(470,436),(340,428)]))+RR([(.12,.553),(0,.552)]),.011,True)
e=land(np.array([(.62,-1.335)]),'top')[0];p=ellipse(.62,-1.335,.052,.072,16);ribbon(p+p[:1],'top',.005,'#08090c',.003,.07,False)
p=S('side',[(1116,319)])[0];stick('rim',ellipse(p[0],p[1],.060,.021,14),'side','#d8dbdf',.007,.2);stick('trim',ellipse(p[0]+.012,p[1],.036,.012,12),'side','#1b1d21',.010,.2)
stick('satin',[(.80,.272),(-.80,.272),(-.80,.215),(.80,.215)],'side',D,.006,(.2,.06))
# ---- mirrors
egg((.800,.905,.345),(.092,.058,.062),'paint','#ffffff',2.5,True,(12,7));soften('paint',(.745,.840,.355),(.050,.080,.055),'#ffffff',.014,True);box('gloss',(.800,.905,.288),(.142,.082,.006),'#39434d',0,True)
for a,b in(((-.42,.62),(-.02,.585)),((.10,.61),(.50,.50))): p=[a,((a[0]+b[0])/2,(a[1]+b[1])/2-.02),b];q=land(np.array(p),'top')+[0,.014,0];tube('trim',q,.008,B,5)
q=land(np.array([(-.585,-1.35)]),'top')[0];egg(q,(.022,.018,.022),'trim',B,2,False,(8,5));tube('trim',[q,q+[0,.40,-.02],q+[0,.74,-.04]],.0035,'#2a2b2f',4)
# ---- tail
TL=soft(S('rear',[(487,386),(498,361),(530,352),(640,355),(688,374),(708,408),(700,431),(670,437),(530,435),(495,420)]),1,.10)
stick('gloss',TL,'rear','#6d0b0e',.010,(.05,.04));ring('trim',TL,'rear',.007,.002,B,.011,.09)
c=S('rear',[(523,392),(642,402)]);stick('brake',ellipse(*c[0],.070,.058,16),'rear','#ffffff',.015,.1);stick('gloss',ellipse(*c[0],.042,.036,14),'rear','#e2ded8',.020,.1);stick('gloss',ellipse(*c[1],.075,.040,14),'rear','#b4540e',.015,.1)
stick('brake',RR(rect(-.068,.772,.068,.795)),'rear','#ffffff',.008,(.2,.2),False)
stick('trim',RR(rect(-.262,.572,.262,.690)),'rear','#131417',.006,(.2,.2),False);stick('gloss',RR(rect(-.250,.580,.250,.682)),'rear','#e6e7e4',.012,(.2,.2),False)
stick('gloss',soft(R('rear',[(588,481),(600,473),(654,470),(662,480),(650,490),(592,494)]),1,.1),'rear','#a00d10',.008,.1)
pipe(-.46,.262,-1.62,-1.95,.030)
flaps(C['axles'][1],.735,.15,.13,.33,'#121317',.03)
def wheel():
    """Seven fat rounded spokes in plain silver."""
    T_='#c3c7cc';tyre(.289,.0925,.196);barrel(.196,.0925,T_,.014,.010);spin('rim',[(.004,.186),(.006,.14),(.006,.05)],'#232529',18);brake(.115)
    spokes(7,[(.030,.036,.060,.040),(.066,.036,.068,.038),(.108,.046,.074,.034),(.150,.060,.073,.030),(.186,.074,.070,.026)],T_);hub(.056,.074,T_,4,.036,'#6a6e75')
lining(shell(),.56,-1.02,.66,.13,col='#17171a')
finish('roadster',wheel,.7125,(1.12,-1.08,-.613),'#c4161c')
