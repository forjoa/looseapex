"""The roadster: small, red and round, a black cloth roof and lamps that rise."""
import os,sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
plan=spline([(1.9,.745),(1.5,.800),(1.12,.818),(.6,.804),(0,.797),(-.5,.802),(-1.08,.826),(-1.5,.805),(-1.92,.73)])
sect=spline([(.17,-.07),(.28,-.028),(.42,-.004),(.54,.002),(.64,-.006),(.74,-.030),(.82,-.068),(.90,-.13)])
front=spline([(.17,1.76),(.24,1.83),(.34,1.885),(.44,1.905),(.52,1.892),(.60,1.838),(.68,1.72),(.76,1.54)])
rear=spline([(.19,1.72),(.28,1.82),(.42,1.895),(.54,1.910),(.61,1.895),(.70,1.862),(.78,1.825),(.84,1.76),(.90,1.66)])
deck=spline([(1.95,.46),(1.85,.570),(1.7,.650),(1.45,.722),(1.12,.785),(.8,.828),(.5,.850),(0,.838),(-.6,.846),(-1.1,.864),(-1.5,.852),(-1.75,.812),(-1.92,.70)])
crown=spline([(1.8,.055),(1.2,.060),(.6,.050),(-.6,.045),(-1.8,.060)])
roof=spline([(1.0,.70),(.72,.862),(.52,.985),(.33,1.095),(.17,1.170),(0,1.212),(-.25,1.232),(-.50,1.220),(-.68,1.175),(-.82,1.085),(-.95,.975),(-1.06,.875),(-1.2,.74)])
green=spline([(.80,.718),(.90,.692),(1.0,.655),(1.1,.608),(1.18,.555),(1.26,.47)])
def f(x,h,z):
    a=np.abs(x);side=a-(plan(z)+sect(h)+flare(z,h,.018,.36,.09));nose=z-(front(h)-.50*a**3-.06*a*a);tail=-z-(rear(h)-.40*a**3.4-.05*a*a)
    top=h-(deck(z)-crown(z)*(a/.8)**2);b=smax(side,top,.11);b=smax(b,nose,.07);b=smax(b,tail,.07);b=smax(b,.175-h,.05)
    w=np.where(z>-.3,z+.20*a*a*clip((z+.3)/.4,0,1),z-.26*a*a*clip((-.4-z)/.4,0,1))
    g=smax((h-(roof(w)-.040*(a/.5)**2))*.75,(a-(green(h)-.045*clip((z-.1)/.6,0,1)**2-.09*clip((-.5-z)/.6,0,1)**2))*.92,.07);return smin(b,smax(g,.79-h,.02),.018)
DOOR=soft([(.400,.888),(-.405,.898),(-.372,1.085),(-.27,1.135),(.030,1.135),(.150,1.085)],1,.10);SCR=pane(.690,.225,.615,.480,.20);BACK=soft(pane(-.985,-.735,.445,.365,-.26),1,.12)
CLOTH,HEAD=.874,.125
C.update(f=f,FP=1.28,RP=-1.22,axles=(1.12,-1.08),hub=.31,arch=.352,deep=.45,floor=.175,stations=19,shoulder=lambda z,x:deck(clip(z,-1.78,1.72))-crown(z)*(np.minimum(x,.78)/.8)**2-.065,
    rings=[.182,.202,.25,.33,.42,.50],steps=(.35,.7,1),across=18,hide=under([grow(DOOR,-.015)],[pane(.675,.240,.595,.460,.20),grow(BACK,-.018)],.89),
    cuts=[((0,CLOTH,0),(0,1,0)),((0,1,HEAD),(0,0,1))],tones=[('paint','#ffffff'),('trim','#1b1b1e')],tone=lambda c:((c[:,1]>CLOTH)&(c[:,2]<HEAD)).astype(int))
shell()
B,G='#07080a','#0c1118'
stick('trim',grow(DOOR,.014),'side',B,.007,.07);stick('gloss',DOOR,'side',G,.013,.06);ribbon([(.205,.893),(.080,1.115)],'side',.016,B,.016)
stick('trim',grow(SCR,.016),'top',B,.0045,.08,False);stick('gloss',SCR,'top',G,.010,.08,False)
stick('trim',grow(BACK,.014),'top','#0c0c0e',.0045,.08,False);stick('gloss',BACK,'top','#1a2028',.009,.08,False)
for x in(.08,-.40): ribbon([(x,.690-.20*x*x),(x+.42,.630-.20*(x+.40)**2)],'top',.014,'#101114',.014,.08,False)
# ---- the cloth: seams over its bows, and the strip along its foot
for z in(-.22,-.56): ribbon([(x,z+.26*x*x*(z<-.4)) for x in np.linspace(-.47,.47,9)],'top',.012,'#0d0d0f',.006,.08,False)
ribbon([(-.43,.880),(-.70,.886),(-.92,.892)],'side',.018,'#0d0d0f',.006)
# ---- nose: a small smile, slim lamps, nothing else
M=[(-.330,.372),(-.20,.386),(0,.390),(.20,.386),(.330,.372),(.318,.318),(.20,.282),(0,.272),(-.20,.282),(-.318,.318)]
stick('trim',FR(soft(M,1,.16)),'front','#050506',.004,(.08,.04),False);[ribbon(FR([(-.27,h),(0,h),(.27,h)]),'front',.005,'#26282c',.008,.1,False) for h in(.312,.345)]
I=soft(FR([(.425,.480),(.60,.478),(None,.490,1.625),(None,.532,1.600),(.60,.538),(.430,.532)]),1,.18);stick('trim',grow(I,.007),'front',B,.004,(.05,.04));stick('gloss',I,'front','#dfe3e6',.010,(.05,.04));stick('gloss',soft(FR([(.59,.486),(None,.494,1.632),(None,.528,1.610),(.59,.531)]),1,.2),'front','#e8963c',.015,(.05,.04))
stick('gloss',soft(rect(1.500,.392,1.610,.432),1,.2),'side','#e07a18',.006,.08)
stick('trim',FR(rect(-.190,.410,.190,.520)),'front','#0f1013',.012,(.2,.2),False);stick('gloss',FR(rect(-.178,.421,.178,.509)),'front','#d9dadd',.018,(.2,.2),False)
stick('trim',FR([(None,.182,1.52),(.55,.180),(0,.180),(0,.206),(.55,.206),(None,.206,1.52)]),'front','#121316',.006,(.09,.05))
# ---- lines
POP=soft([(.325,1.640),(.625,1.585),(.625,1.355),(.325,1.385)],1,.08);ribbon(np.r_[POP,POP[:1]],'top',.006)
ribbon([(.665,1.32),(.690,1.0),(.690,.74)],'top',.006);ribbon([(.665,1.32),(.640,1.60)],'top',.006);ribbon(FR([(-.56,.560),(0,.578),(.56,.560)]),'front',.006,mirror=False)
ribbon([(.545,.860),(.570,.62),(.545,.285)],'side');ribbon([(-.440,.872),(-.500,.62),(-.455,.285)],'side');ribbon([(-.455,.285),(.545,.285)],'side')
stick('trim',rect(-.665,.182,.700,.240),'side','#111215',.006,(.14,.05))
ribbon([(.60,-1.72),(.625,-1.45),(.605,-1.20),(.40,-1.13),(0,-1.11)],'top',.006);ribbon(RR([(None,.600,-1.44),(.6,.600),(0,.602)]),'rear',.007)
stick('trim',ellipse(-.335,.742,.058,.022,12),'side',B,.004,.2);stick('rim',ellipse(-.335,.742,.044,.012,12),'side','#c9ccd1',.009,.2)
fuel=ellipse(-1.30,.745,.065,.055,14);ribbon(fuel+fuel[:1],'side',.005,mirror=False);stick('gloss',ellipse(.80,.600,.024,.018,10),'side','#e07a18',.006,.1)
egg((.885,.940,.455),(.092,.058,.055),'paint','#ffffff');soften('trim',(.790,.900,.475),(.10,.05,.06),B,.016,True);box('gloss',(.885,.940,.401),(.132,.076,.006),'#27303a',0,True)
# ---- tail: two pills of red and amber with a round white eye
T_=soft(RR([(.350,.672),(.60,.668),(None,.690,-1.640),(None,.755,-1.600),(.60,.782),(.350,.778)]),2,.20)
stick('trim',grow(T_,.008),'rear',B,.004,(.05,.04));stick('gloss',T_,'rear','#8c0b0f',.010,(.05,.04));stick('gloss',soft(RR([(.640,.690),(None,.702,-1.665),(None,.748,-1.635),(.640,.764)]),1,.2),'rear','#d9680f',.015,(.05,.04))
stick('brake',soft(RR(rect(.465,.686,.622,.766)),1,.15),'rear','#ffffff',.015,(.06,.05));stick('gloss',ellipse(*FR([(0,.6)])[0],.01,.01,4) if 0 else [(turn((.400,.725),True)+.055*math.cos(t),.725+.036*math.sin(t)) for t in np.linspace(0,2*math.pi,14,endpoint=False)],'rear','#e3e0da',.016,(.1,.1))
stick('trim',RR(rect(-.190,.655,.190,.775)),'rear','#0f1013',.006,(.2,.2),False);stick('gloss',RR(rect(-.177,.667,.177,.763)),'rear','#d9dadd',.012,(.2,.2),False);stick('brake',RR(rect(-.055,.800,.055,.816)),'rear','#ffffff',.006,.1,False)
stick('gloss',soft(rect(-1.665,.440,-1.560,.478),1,.2),'side','#8c0b0f',.006,.08);stick('trim',RR([(-.55,.182),(0,.182),(.55,.182),(.55,.220),(0,.216),(-.55,.220)]),'rear','#121316',.006,(.10,.04),False)
pipe(-.43,.198,-1.6,-1.905,.032);flaps(-1.08,.71,.20,.08,.27);tube('trim',[(-.640,.80,-1.24),(-.640,1.28,-1.30)],.0045,'#0c0d10',5)
DROP=.13
def pops():
    top=land(np.array(POP),'top');uv,t=sheet(POP,.10);q=land(uv,'top');n=normal(q);q=q+n*.004+[0,DROP,0];put('pop_paint',q,n,t,'#ffffff',True)
    o=top+normal(top)*.004+[0,DROP,0];m=len(o);low=o-[0,.15,0];v=np.concatenate([o,low]);T=[]
    for i in range(m): j=(i+1)%m;T+=[(i,j,m+j),(i,m+j,m+i)]
    s=v[np.array(T)].reshape(-1,3);put('pop_trim',s,None,np.arange(len(s)).reshape(-1,3),'#0b0c0e',True)
    x,z=.475,1.600;h=float(land(np.array([(x,1.61)]),'top')[0,1])+DROP-.078;soften('pop_trim',(x,h,z-.012),(.262,.142,.05),'#0d0e11',.014,True)
    for part,r,d,col in(('pop_gloss',.066,.016,'#b4bcc4'),('pop_lamp',.057,.021,'#fff6e0')): put(part,[(x,h,z+d+.012)]+[(x+r*math.cos(t),h+r*math.sin(t),z+d) for t in np.linspace(0,2*math.pi,18,endpoint=False)],np.array([(0,0,1.)]+[(.3*math.cos(t),.3*math.sin(t),.95) for t in np.linspace(0,2*math.pi,18,endpoint=False)]),[(0,i,i%18+1) for i in range(1,19)],col,True)
pops()
def wheel():
    """Seven fat rounded spokes in plain silver."""
    S='#c3c7cc';tyre(.31,.092,.205);barrel(.205,.092,S,.014,.010);brake(.120)
    spokes(7,[(.030,.038,.062,.040),(.070,.036,.068,.038),(.115,.044,.072,.034),(.160,.058,.072,.030),(.195,.074,.070,.026)],S);hub(.052,.072,S,4,.036,'#6a6e75')
finish('roadster',wheel,.735,-.303,'#c4161c')
