"""The coupe: a white-over-black hatchback coupe of the eighties with lamps that rise. Measured on eight photographs, see the readme."""
import os,sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
K=measured('coupe');B,G='#0a0a0c','#050608'
line=lambda z:.578-.013*z          # where white ends and black begins, all along
C.update(FP=1.40,RP=-1.42,arch=.335,deep=.46,stations=24,top=1.6,across=15,shoulder=shoulder(K),rings=[.182,.205,.25,.33,.42,.462,.50,.522,.548,.575,.60,.635,.66],steps=(.4,.75,1),
    cuts=[((0,.578,0),(0,1,.013)),((0,.612,0),(0,1,0)),((0,.548,0),(0,1,0))],tones=[('paint','#ffffff'),('satin','#09090b')])
def tone(c):
    h,z=c[:,1],c[:,2];dark=h<line(z);dark|=(z>1.785)&(h<.612);dark|=(z<-1.9)&(h<.548);return dark.astype(int)
C['tone']=tone
# ---- glass
DOOR=soft(T('side','011',[(764,256),(846,258),(872,271),(936,312),(1000,366),(1034,410),(816,407),(788,332)]),1,.06)
REAR=soft(T('side','011',[(552,380),(608,328),(684,261),(738,258),(760,324),(778,408),(584,406)]),1,.08)
s_=T('top','012',[(442,250),(466,408)]);m_=T('top','012',[(640,242),(740,396)]);SCR=both([(0,m_[0,1]),(.25,m_[0,1]-.004),(s_[0,0]-.020,s_[0,1]-.01),(s_[1,0]-.022,s_[1,1]),(.35,m_[1,1]-.004),(0,m_[1,1])])
b_=T('top','011',[(626,264),(502,373)]);BACK=both([(0,-1.0),(b_[0,0],b_[0,1]),(b_[1,0],b_[1,1]),(0,-1.775)])
seal=.024
for d in(DOOR,REAR): opening(grow(d,-.010),'side')
for d in(SCR,BACK): opening(grow(d,-.012),'top',mirror=False)
skin_=shell()
for d in(DOOR,REAR): ring('trim',d,'side',.002,seal,B,.004,.10,sink=.006);glaze(grow(d,-seal+.006),'side')
for d in(SCR,BACK): ring('trim',d,'top',.002,seal,B,.004,.12,False,sink=.006);glaze(grow(d,-seal+.006),'top',step=.15,mirror=False)
lining(skin_,.60,-1.85,.60,.20);cabin((-.18,.42),.26,(.50,.80,.62),back=(-.95,.44,.50,.42),high=.60)
# ---- the two lines along the flank
def along(z0,z1,lo,hi,col,up=.006): stick('paint' if col=='#ffffff' else 'satin',[(z0,lo-.013*z0),(z1,lo-.013*z1),(z1,hi-.013*z1),(z0,hi-.013*z0)],'side',col,up,(.14,.06))
along(-.79,.83,.480,.524,'#ffffff',.010);along(-.79,.83,.524,.529,'#0b0b0d',.004)
for z,a0,a1 in((1.2,34,166),(-1.2,12,146)): stick('trim',bow(z,.330,.392,a0,a1,24),'side','#0d0d10',.007,(.10,.07))
# ---- nose
stick('trim',FR([(None,.556,1.785),(.55,.560),(0,.562),(0,.612),(.55,.611),(None,.612,1.785)]),'front','#0b0b0d',.002,(.08,.03))
L=[(-.012,.560),(.32,.560),(.32,.606),(-.012,.606)]
for h in(.574,.590): ribbon(FR([(-.31,h),(0,h),(.31,h)]),'front',.005,'#2b2d32',.008,.1,False)
stick('gloss',FR([(.335,.566),(.60,.564),(.60,.606),(.335,.607)]),'front','#1b1d22',.012,(.07,.04))
mk=soft(T('side','012',[(660,540),(712,541),(718,561),(660,562)]),1,.05)
stick('trim',grow(FR([(.64,.566),(None,.562,1.79),(None,.622,1.79),(.60,.614)]),.006),'front',B,.005,(.05,.04));stick('gloss',soft(FR([(.645,.572),(None,.568,1.80),(None,.615,1.80),(.615,.609)]),1,.05),'front','#d8640a',.012,(.05,.04))
# the band of the bumper: a black edge on top, white at its corners, lamps, and slats between them
stick('paint',FR([(.572,.462),(None,.464,1.42),(None,.520,1.40),(.575,.510)]),'front','#ffffff',.008,(.06,.04))
stick('gloss',FR(rect(.385,.450,.560,.508)),'front','#d8640a',.010,(.08,.05));ring('trim',FR(rect(.385,.450,.560,.508)),'front',.007,0,B,.011,.1)
stick('trim',FR(rect(-.375,.446,.375,.512)),'front','#050506',.003,(.12,.05),False)
for h in(.466,.482,.498): ribbon(FR([(-.37,h),(.37,h)]),'front',.005,'#34363c',.008,.1,False)
for x in(.29,.20,.11): ribbon(FR([(x,.448),(x,.510)]),'front',.006,'#25272c',.010,.1)
ribbon(FR([(None,.533,1.45),(.60,.532),(0,.534)]),'front',.030,'#1d1e22',.010,.08)
ribbon(FR([(None,.440,1.55),(.60,.436),(0,.436)]),'front',.006,'#26272b',.006,.08)
stick('trim',FR(rect(-.173,.225,.173,.393)),'front','#101114',.012,(.2,.2),False);stick('gloss',FR(rect(-.165,.233,.165,.385)),'front','#e6e7e4',.018,(.2,.2),False)
for x in(.41,): soften('trim',(x,.262,2.030),(.150,.095,.06),'#101114',.008,True);box('gloss',(x,.262,2.062),(.132,.078,.006),'#f2c200',0,True);box('trim',(x,.322,2.02),(.02,.05,.03),'#101114',0,True)
stick('trim',FR([(None,.186,1.62),(.6,.184),(0,.184),(0,.214),(.6,.214),(None,.214,1.62)]),'front','#141518',.010,(.08,.05))
# ---- lines
lid=T('top','012',[(694,502),(806,498),(836,536),(722,538)]);POP=soft(lid,1,.05)
ribbon(np.r_[POP,POP[:1]],'top',.006);hood=T('top','012',[(502,410),(598,456),(694,502)]);ribbon(hood,'top',.007);ribbon([hood[0],(.40,.672),(0,.690)],'top',.007)
d1=T('side','011',[(1032,410),(1054,436),(1068,472),(1070,590)]);ribbon(np.r_[d1,[(d1[-1,0]-.01,.225)]],'side');d2=T('side','011',[(800,412),(808,460),(810,588)]);ribbon(np.r_[d2,[(d2[-1,0]+.02,.225)]],'side');ribbon([(d2[-1,0]+.02,.225),(d1[-1,0]-.01,.225)],'side')
ft=soft(T('side','011',[(582,470),(624,470),(626,532),(582,532)]),1,.12);ribbon(np.r_[ft,ft[:1]],'side',.005,mirror=False);P['trim'][-1]=(P['trim'][-1][0]*[-1,1,1],P['trim'][-1][1]*[-1,1,1],P['trim'][-1][2][:,::-1],P['trim'][-1][3])
ribbon(T('side','011',[(552,380),(520,412),(505,438)]),'side',.007);ribbon([(-.62,.225),(.60,.225)],'side',.010,'#25262a',.006)
hd=T('side','011',[(828,434),(860,434),(860,448),(826,448)]);stick('trim',soft(hd,1,.15),'side',B,.010,.2);stick('trim',ellipse(hd[:,0].mean()+.005,hd[:,1].min()-.035,.010,.010,8),'side',B,.006,.2)
soften('trim',(.800,.922,.560),(.180,.110,.075),'#0d0e11',.024,True,rot=.05);box('trim',(.70,.892,.555),(.08,.035,.06),'#0d0e11',0,True);box('gloss',(.800,.924,.520),(.150,.082,.006),'#39434d',0,True)
for x in(.10,-.38): tube('trim',[(x,.905,.672),(x+.03,.915,.62)],.008,B,5);tube('trim',[(x+.03,.913,.632),(x+.24,.916,.600),(x+.46,.905,.600)],.007,B,5)
# ---- tail
stick('trim',RR([(None,.552,-1.965),(.60,.548),(0,.548),(0,.796),(.60,.796),(None,.794,-1.965)]),'rear',B,.004,(.08,.06))
stick('gloss',RR([(.192,.640),(.498,.638),(.498,.760),(.192,.762)]),'rear','#8c0a0e',.011,(.08,.06));stick('gloss',RR([(.505,.638),(None,.632,-1.985),(None,.766,-1.985),(.505,.760)]),'rear','#b84a0a',.011,(.05,.06))
stick('brake',RR(rect(.205,.690,.485,.750)),'rear','#ffffff',.015,(.08,.05));stick('gloss',RR(rect(.330,.644,.400,.708)),'rear','#cfcac4',.017,(.08,.05));ribbon(RR([(.192,.742),(None,.744,-1.985)]),'rear',.018,'#4a0709',.0135,.07)
ring('trim',RR([(.192,.638),(None,.632,-1.985),(None,.766,-1.985),(.192,.762)]),'rear',.006,.004,'#050506',.018,.07)
stick('gloss',RR(rect(-.165,.585,.165,.745)),'rear','#e6e7e4',.014,(.2,.2),False);soften('trim',(.178,.655,-2.035),(.02,.10,.02),'#111215',.004,True)
stick('paint',RR([(None,.470,-1.50),(.62,.474),(0,.476),(0,.536),(.62,.534),(None,.530,-1.50)]),'rear','#ffffff',.012,(.08,.04))
ribbon(RR([(None,.545,-1.55),(.6,.546),(0,.546)]),'rear',.012,'#1d1e22',.010,.08);ribbon(RR([(None,.400,-1.60),(.6,.400),(0,.400)]),'rear',.006,'#26272b',.006,.08)
tube('trim',[(-.36,1.00,-1.745),(-.12,1.035,-1.665),(.16,1.035,-1.655)],.007,B,5);soften('trim',(-.36,.99,-1.76),(.05,.03,.05),B,.008)
pipe(-.46,.215,-1.85,-2.17,.036)
for z,x in((-1.2,.70),(1.2,.70)): flaps(z,x,.21,.075,.30 if z<0 else .28,'#0d0d10')
tube('trim',[(0,1.262,-.98),(0,1.285,-1.0)],.006,B,5)
# ---- the lamps that rise. Drawn risen: the game sinks them by DROP until their lids lie in the bonnet
DROP=.135
def pops():
    top=land(np.array(POP),'top');uv,t=sheet(POP,.10);q=land(uv,'top');n=normal(q);q=q+n*.004+[0,DROP,0];put('pop_paint',q,n,t,'#ffffff',True)
    o=top+normal(top)*.004+[0,DROP,0];m=len(o);low=o-[0,.15,0];v=np.concatenate([o,low]);T_=[]
    for i in range(m): j=(i+1)%m;T_+=[(i,j,m+j),(i,m+j,m+i)]
    s=v[np.array(T_)].reshape(-1,3);put('pop_trim',s,None,np.arange(len(s)).reshape(-1,3),'#0b0c0e',True)
    c=o.mean(0);z=o[:,2].max()-.012;h=o[:,1].min()-.066;soften('pop_trim',(c[0],h,z-.02),(.275,.130,.05),'#0d0e11',.012,True);box('pop_gloss',(c[0],h-.004,z+.008),(.200,.112,.006),'#b9bfc6',0,True);box('pop_lamp',(c[0],h-.004,z+.013),(.178,.092,.006),'#fff6e0',0,True)
    return c,h,z
print('lamp',pops())
def wheel():
    """Eight thin spokes of dark magnesium, deep in their rim."""
    D='#4b4d52';tyre(.289,.095,.196);barrel(.196,.095,'#5a5c62',.045,.012);brake(.118,'#7d8086','#2f3136')
    spokes(8,[(.030,.036,.030,.045),(.070,.024,.034,.038),(.120,.022,.044,.030),(.160,.026,.058,.026),(.186,.044,.066,.022)],D);hub(.052,.036,D,4,.036,'#15161a')
finish('coupe',wheel,.695,(1.24,-1.16,-.589),'#f3f3ef')
