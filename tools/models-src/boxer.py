"""The boxer: a blue rally saloon of the late nineties, gold wheels, a scoop and a tall wing. Measured on six photographs, see the readme."""
import os,sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
K=measured('boxer');B,D='#0a0a0c','#15171b'
S,F,L,W,U,R=[grid_of(*a) for a in(('side',60,200,1.3),('front',40,40,1.2),('fl',0,60,1.2),('wing',0,100,1.2),('blue',0,60,1.2),('rear',20,120,1.25))]
C.update(FP=1.45,RP=-1.45,arch=.343,deep=.48,stations=24,top=1.6,across=15,shoulder=shoulder(K,.06),rings=[.194,.215,.26,.33,.40,.47,.525,.552,.578,.605,.65,.71,.77],steps=(.4,.75,1))
# ---- glass
DOOR=soft(S('side',[(668,18),(760,24),(840,45),(905,82),(960,118),(1000,148),(1008,170),(684,157)]),1,.06)
REAR=soft(S('side',[(655,16),(580,13),(525,17),(478,36),(436,66),(402,100),(383,130),(394,148),(676,156)]),1,.10)
SCR=both([(0,.215),(.30,.202),(.505,.166),(.668,.868),(.40,.985),(.20,1.035),(0,1.05)])
BACK=both([(0,-1.042),(.30,-1.036),(.466,-1.022),(.588,-1.44),(.35,-1.515),(0,-1.545)])
for d in(DOOR,REAR): opening(grow(d,-.006),'side')
for d in(SCR,BACK): opening(grow(d,-.010),'top',mirror=False)
FRAME=S('side',[(1066,184),(1040,162),(960,107),(905,71),(845,37),(770,14),(655,7),(520,8),(470,26),(420,60),(380,98),(350,130),(362,150),(400,157),(684,167)])
def frame(out,holes):
    """The black surround of the side windows, in one piece: everything between the outer line and the panes."""
    bm=bmesh.new();e=[]
    for q in [fine(out,.10)]+[fine(h,.10) for h in holes]:
        v=[bm.verts.new((a,b,0)) for a,b in q];e+=[bm.edges.new((v[i],v[(i+1)%len(v)])) for i in range(len(v))]
    bmesh.ops.triangle_fill(bm,use_beauty=True,edges=e);bm.verts.index_update();uv=np.array([x.co[:2] for x in bm.verts]);t=np.array([[x.index for x in f.verts] for f in bm.faces]);bm.free();c=uv[t].mean(1);t=t[~np.any([inside(c,h) for h in holes],0)];q=land(uv,'side');n=normal(q);put('satin',q+n*.004,n,t,B,True)
frame(FRAME,[DOOR,REAR])
for d in(DOOR,REAR): ring('trim',d,'side',0,.012,B,.004,.12,sink=.012);glaze(grow(d,-.010),'side')
for d in(SCR,BACK): ring('trim',d,'top',.004,.026,B,.004,.12,False,sink=.006);glaze(grow(d,-.018),'top',step=.15,mirror=False)
cabin((-.12,.44),.28,(.52,.87,.64),back=(-.90,.46,.52,.44),high=.62)
# ---- lamps: real hollows behind clear glass
HL=soft(L('front',[(512,509),(560,507),(626,506)]).tolist()+L('front',[(622,572),(590,570),(482,560),(492,535)]).tolist(),1,.06)
IL=soft(L('front',[(631,506),(690,506),(718,510),(726,530),(717,566),(660,572),(627,572)]),1,.08)
m,_=lamp(HL,'front',.085,'#a9aeb4','#7e848b',.02);bulb((m[0]+.05,m[1],m[2]-.030),.050,.05);bulb((m[0]-.075,m[1]+.002,m[2]-.028),.036,.04)
m,_=lamp(IL,'front',.05,'#b4b8bd','#9a9fa5',.02);egg((m[0]-.02,m[1],m[2]-.03),(.018,.022,.018),'gloss','#d8640a',2,True,(8,5))
for q in(HL,IL): ring('trim',q,'front',.004,.004,B,.004,.12)
# ---- the grille and the mouth
GR=both(np.array([(0,.678),(.10,.680)]+[tuple(p) for p in L('front',[(400,490),(452,506)])]+[tuple(p) for p in L('front',[(464,516),(440,552),(380,553)])]+[(0,.557)]));GR=soft(GR,1,.10)
lamp(GR,'front',.05,'#0b0b0d','#070708',.01,False,'trim',None)
for k in range(-5,6):
    for s in(1,-1): ribbon(FR([(k*.055+s*.030,.665),(k*.055,.618),(k*.055+s*.030,.572)]),'front',.004,'#34363b',-.012,.08,False)
ring('paint',GR,'front',.016,.002,'#ffffff',.010,.09,False,sink=.010)
MO=both(np.array([(0,.478),(.16,.480)]+[tuple(p) for p in U('front',[(1052,560),(1042,640)])]+[(.17,.334),(0,.338)]));MO=soft(MO,1,.10);lamp(MO,'front',.10,'#101114','#050506',.01,False,'trim',None)
for h in(.372,.405,.438): ribbon(FR([(-.30,h),(0,h),(.30,h)]),'front',.007,'#26282c',-.03,.12,False)
stick('gloss',FR(rect(-.225,.372,.225,.478)),'front','#e6e7e4',.012,(.2,.2),False)
c=U('front',[(951,608)])[0];FO=ellipse(c[0],c[1],.108,.086,18);lamp(FO,'front',.06,'#22242a','#15161a',.012,True,'trim',None);q=land(np.array([c]),'front')[0];bulb((q[0]-.005,q[1],q[2]-.022),.074,.05,look=(.18,0,1.),glow=.6);stick('clear',ellipse(c[0],c[1],.090,.074,16),'front','#ffffff',-.010,.1,dome=.012)
stick('gloss',soft(U('front',[(775,560),(910,568),(905,592),(787,588)]),1,.08),'front','#c9682a',.004,(.06,.05));ring('trim',soft(U('front',[(775,560),(910,568),(905,592),(787,588)]),1,.08),'front',.005,.002,B,.006,.1)
for q in([(787,600),(903,610),(902,627),(802,620)],[(808,634),(900,642),(903,656),(832,655)]): stick('trim',soft(U('front',q),1,.1),'front','#060607',.002,(.07,.05))
ribbon(FR([(None,.262,1.62),(.66,.255),(.30,.268),(0,.270)]),'front',.006,'#0c0d10',.003,.08)
# ---- seams
def seam(kind,pts,wide=.006,mirror=True,col='#08090c'): ribbon(pts,kind,wide,col,.003,.07,mirror)
seam('front',np.r_[S('front',[(1345,302),(1400,303)]),L('front',[(724,572),(660,576),(590,574),(480,564),(462,556)])])
hood=L('top',[(935,338),(830,378),(740,425),(690,455),(642,503)]);seam('top',hood);seam('front',np.r_[L('front',[(642,502),(560,503),(500,506),(468,509)])]);seam('front',[tuple(p) for p in L('front',[(466,508),(400,486)])]+[(0,.682)],.005)
seam('side',S('side',[(1066,186),(1082,240),(1090,300),(1084,350),(1070,402)]));seam('side',S('side',[(684,167),(694,255),(695,320),(688,402)]));seam('side',S('side',[(350,130),(322,158),(310,190),(320,218),(360,252),(408,290)]));seam('side',S('side',[(438,350),(446,385),(462,402),(690,403),(1070,404)]))
ribbon(S('side',[(425,284),(690,294),(1078,304)]),'side',.012,'#ffffff',.006,.2,True,'paint');ribbon(S('side',[(425,290),(690,300),(1078,310)]),'side',.006,'#101216',.002,.2)
ft=soft(S('side',[(198,175),(264,177),(262,226),(196,222)]),1,.12);ribbon(np.r_[ft,ft[:1]],'side',.005,mirror=False);a,b_,c_,d_=P['trim'][-1];P['trim'][-1]=(a*[-1,1,1],b_*[-1,1,1],c_[:,::-1],d_)
seam('side',S('side',[(236,272),(150,266),(62,262)]),.007);seam('rear',RR([(None,.612,-1.95),(.55,.610),(0,.606)]),.008)
for q in([(716,212),(746,208),(778,212),(780,226),(768,234),(724,232)],[(350,194),(380,191),(408,194),(412,208),(402,218),(360,216)]): p=soft(S('side',q),1,.12);stick('trim',p,'side','#050507',.002,.2);stick('paint',np.array([p.mean(0)+(e-p.mean(0))*[.86,.52]+[0,.006] for e in p]),'side','#ffffff',.012,.2)
stick('gloss',soft(S('side',[(1112,229),(1150,232),(1151,244),(1114,243)]),1,.15),'side','#d8640a',.006,.2)
# skirts and the corners of the bumpers
SK=[(-.90,.232),(-.90,.292),(0,.284),(.875,.278),(.875,.212),(0,.212)];stick('satin',SK,'side',D,.016,(.16,.06));ribbon(S('side',[(441,401),(690,405),(1106,405)]),'side',.010,'#2a2d33',.014,.2,True,'satin')
stick('satin',RR([(.42,.436),(None,.430,-1.98),(None,.365,-1.66),(None,.310,-1.66),(None,.388,-1.98),(.44,.396)]),'rear',D,.010,(.09,.05))
# ---- scoop: its skin, and the dark behind its mouth
def scoop():
    de=C['f'];secs=[]
    for z,w,up in((1.432,.292,.030),(1.418,.300,.074),(1.390,.300,.088),(1.32,.292,.090),(1.22,.272,.078),(1.12,.248,.056),(1.02,.222,.024),(.97,.205,.002)):
        xs=np.array([1,.985,.93,.80,.5,0,-.5,-.80,-.93,-.985,-1])*w;y=land(np.stack([xs,0*xs+z],1),'top')[:,1];k=np.array([-.01,.45,.80,.97,1,1,1,.97,.80,.45,-.01]);secs.append([(x,h+(up*q if q>0 else -.01),z) for x,h,q in zip(xs,y,k)])
    loft('paint',secs,'#ffffff',caps=False);a=np.array(secs[1]);i=a*1.;m=a.mean(0);i=m+(a-m)*[.95,.80,1]+[0,.0,.004];loft('trim',[i,i-[0,.0,.10]],'#050506');k=len(a)
    v=np.concatenate([a,i]);put('paint',v,np.tile([0,.1,1.],(2*k,1)),sum([[(j,j+1,k+j+1),(j,k+j+1,k+j)] for j in range(k-1)],[]))
    for x in(-.14,0,.14): box('trim',(x,m[1]+.005,1.405),(.006,.036,.03),'#1c1d21')
scoop()
for q in([(590,412),(645,392),(676,395),(626,416)],[(655,419),(706,397),(734,402),(686,423)]): p=soft(L('top',q),1,.12);stick('trim',p,'top','#08080a',.003,.12);ring('paint',p,'top',.010,.001,'#ffffff',.007,.12,True,.004)
for a,b in(((-.50,1.055,.92),(-.02,1.03)),((.10,1.075,.94),(.58,.95))): p=[(a[0],a[1]),((a[0]+b[0])/2,(a[1]+b[1])/2+.005),(b[0],b[1])];q=land(np.array(p),'top')+[0,.016,0];tube('trim',q,.008,B,5)
# ---- mirrors
egg((.868,.968,.615),(.105,.070,.062),'paint','#ffffff',3.2,True,(12,7));soften('trim',(.772,.925,.625),(.075,.040,.07),B,.012,True);box('gloss',(.868,.968,.556),(.165,.098,.006),'#39434d',0,True)
# ---- tail lamps
TL=soft(W('rear',[(470,592),(474,560),(488,540),(515,526),(570,515),(690,513),(728,528),(741,560),(742,606),(600,609),(480,608)]),1,.08)
stick('gloss',TL,'rear','#8c0a0e',.007,(.045,.035));stick('gloss',soft(W('rear',[(476,574),(560,577),(661,577),(661,605),(600,606),(482,605)]),1,.05),'rear','#c8560a',.012,(.045,.035));stick('gloss',soft(W('rear',[(667,576),(735,573),(738,602),(667,604)]),1,.08),'rear','#d9d6d0',.010,.1)
stick('brake',soft(W('rear',[(505,534),(570,520),(685,518),(722,534),(732,566),(660,569),(500,568)]),1,.10),'rear','#ffffff',.012,(.045,.035));ring('trim',TL,'rear',.007,.002,B,.008,.09)
# ---- boot
seam('rear',np.r_[W('rear',[(612,512),(604,470),(600,434)])]);seam('rear',W('rear',[(744,610),(748,630)]));seam('rear',[tuple(W('rear',[(748,630)])[0]),(W('rear',[(748,630)])[0][0]*.5,.640),(0,.638)]);ribbon(RR([(.36,.850),(0,.856)]),'rear',.012,'#ffffff',.008,.1,True,'paint');ribbon(RR([(.36,.840),(0,.846)]),'rear',.006,'#101216',.002,.1)
PL=RR([(-.335,.500),(.335,.500),(.255,.372),(-.255,.372)]);lamp(PL,'rear',.030,'#ffffff','#ffffff',.012,False,'paint',None);q=land(np.array(RR([(0,.440)])),'rear')[0];box('gloss',(0,q[1],q[2]+.022),(.50,.108,.006),'#e6e7e4');box('trim',(0,.505,q[2]+.01),(.36,.018,.03),B)
seam('top',[tuple(p) for p in W('top',[(515,392)])]+[(.55,-1.56),(.60,-1.80)])
# ---- the wing: a base along the edge of the boot, two uprights that lean out, a long blade
zb=-1.93
def blade(y,z,x,chord,thick,col='#ffffff',lift=.0,n=7):
    secs=[]
    for t in np.linspace(-1,1,n): prof=[(-.5,.0),(-.30,.42),(.10,.5),(.42,.30),(.5,0),(.42,-.35),(.0,-.5),(-.35,-.3)];secs.append([(x*t,y+b*thick-lift*a*chord+.004*(1-t*t),z+a*chord) for a,b in prof])
    loft('paint',secs,col)
blade(1.228,-1.955,.600,.200,.030,lift=.14)
for s in(1,-1):
    secs=[]
    for x,y,z,c_,w in((.545,.930,-1.80,.34,.050),(.640,.965,-1.82,.32,.052),(.668,1.03,-1.86,.27,.048),(.640,1.13,-1.915,.23,.042),(.600,1.218,-1.955,.215,.036),(.590,1.240,-1.955,.205,.030)): secs.append([(s*(x+a*w),y+b*.0,z+e*c_) for a,b,e in((-.5,0,-.42),(0,0,-.5),(.5,0,-.42),(.5,0,.35),(0,0,.5),(-.5,0,.35))])
    loft('paint',secs,'#ffffff')
q=np.linspace(-1,1,9);secs=[]
for t in q: x=.56*t;up=.030+.012*(abs(t)<.4);secs.append([(x,h+dy,z) for z,h,dy in[(zz,float(land(np.array([(x,zz)]),'top')[0,1]),d) for zz,d in((-1.72,.002),(-1.78,up*.8),(-1.90,up),(-1.965,up*.7),(-1.985,-.015))]])
loft('paint',secs,'#ffffff');stick('brake',RR(rect(-.19,.950,.19,.966)),'rear','#ffffff',.016,.1,False)
pipe(.345,.268,-1.90,-2.10,.046)
for z,x,h in((-1.26,.71,.30),(1.26,.72,.27)): flaps(z,x,.20,.075,h,'#121318')
def wheel():
    """Seven gold spokes that widen towards the rim."""
    G='#c99a3c';tyre(.306,.102,.212);barrel(.212,.102,'#c99a3c',.032,.013);brake(.140,'#8a8d93','#b3231c')
    spokes(7,[(.030,.046,.052,.036),(.070,.034,.058,.034),(.120,.032,.064,.030),(.165,.040,.068,.026),(.200,.066,.070,.022)],G);hub(.056,.056,G,5,.036,'#2a2114')
lining(shell(),.80,-1.50,.70,.20)
finish('boxer',wheel,.708,(1.28,-1.24,-.624),'#1d49b8')
