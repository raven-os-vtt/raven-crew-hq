# Builds the "last-haiku" art pack (images + pack.json) for raven-crew-hq 1.0.0.
import numpy as np, cv2, json, os
S=144; k=S/96; R=16/3; C=4/3; W=8+2*R+8; H=4*R+2*C
A='/mnt/user-data/outputs/HQ_Art/'; HQ='/home/claude/hq/'
OUT='/home/claude/hqmod/raven-crew-hq/art-packs/last-haiku/'
px=lambda v:int(round(v*S)); Ww,Hh=px(W),px(H)
ex=12+2*R; cy_b=3*R+1.5*C; cx_r=8+2*R-C/2; cx_l=8+C/2; cy_t=R+C/2
WHT=(195,200,200)
em=cv2.imread('/mnt/user-data/uploads/39bdb163-image.png',cv2.IMREAD_UNCHANGED)
def save(name,img,q=82):
    if img.shape[2]==4: cv2.imwrite(OUT+name,img,[cv2.IMWRITE_WEBP_QUALITY,90])
    else: cv2.imwrite(OUT+name,img,[cv2.IMWRITE_WEBP_QUALITY,q])
    return name
def fit(img,w,h): return cv2.resize(img,(px(w),px(h)),interpolation=cv2.INTER_AREA)

# ---- room geometry (squares) ----
ROOMS={ # key:(catalogId|None, x,y,w,h, file stem)
 'workshop':('workshop',0,0,8,R),'serverRoom':('serverRoom',8,0,R,R),'workstation':('workstation',8+R,0,R,R),'medbay':('medbay',8+2*R,0,8,R),
 'garage':('garage',0,R+C,8,R),'trainingArea':('trainingArea',0,2*R+C,8,R),'evidenceWall':('evidenceWall',8+2*R,R+C,8,R),'lounge':('lounge',8+2*R,2*R+C,8,R),
 'ops':('moraleBoost',8+C,R+C,8,8),'stash':(None,8+C,R+C+8,8,2*R-8),
 'utility':(None,0,3*R+2*C,8,R),'studio':('studio',8,3*R+2*C,R,R),'lockup':('lockup',8+R,3*R+2*C,R,R),'entry':(None,8+2*R,3*R+2*C,8,R)}
SRC={'workshop':('workshop-empty','workshop-L1','workshop-L2'),'serverRoom':('server-empty','server-L1','server-L2'),
 'workstation':('workstation-empty','workstation-L1','workstation-L2-rugdark'),'medbay':('medbay-empty','medbay-L1','medbay-L2'),
 'garage':('garage-empty','garage-L1','garage-L2'),'trainingArea':('training-empty','training-L1','training-L2'),
 'evidenceWall':('evidence-empty-doorlit','evidence-L1-doorlit','evidence-L2-doorlit'),'lounge':None,
 'studio':('studio-empty','studio-L1','studio-L2'),'lockup':('lockup-empty','lockup-L1','lockup-L2')}
DOORS={'workshop':[(4,R,'t')],'serverRoom':[(8+R/2,R,'t')],'workstation':[(8+1.5*R,R,'t')],'medbay':[(ex,R,'t')],
 'garage':[(8,1.5*R+C,'l'),(0,R+C+375/144,'shutter',650/144,{'sound':'rhq:shutter','key':'shutter','power':True})],'trainingArea':[(8,2.5*R+C,'l')],'evidenceWall':[(8+2*R,1.5*R+C,'r')],
 'lounge':[(8+2*R,2.5*R+C,'r'),(ex,3*R+C,'bu')],'utility':[(4,3*R+2*C,'b')],'studio':[(8+R/2,3*R+2*C,'b')],
 'lockup':[(8+1.5*R,3*R+2*C,'b')],'entry':[(ex,3*R+2*C,'b')],
 'ops':[(8+C+4,R+C,'bu2'),(8+C,R+C+4,'r2'),(8+C+8,R+C+4,'l2')]}
COL={'workshop':(40,170,215),'serverRoom':(220,130,60),'workstation':(170,110,225),'medbay':(160,170,40),'garage':(40,120,220),
 'trainingArea':(100,160,200),'evidenceWall':(60,180,120),'lounge':(45,45,190),'studio':(200,80,160),'lockup':(165,140,120)}
LABEL={'workshop':'Workshop','serverRoom':'Server Room','workstation':'Workstation','medbay':'Medbay','garage':'Garage','trainingArea':'Training Area',
 'evidenceWall':'Evidence Wall','lounge':'Lounge','studio':'Studio','lockup':'Lockup','utility':'Utility Room','entry':'Entry','stash':'Crew Stashes'}
# What each room does, in short. Source: No Place Like Home DLC (pp. 3-6), summarised. [built, upgraded]
INFO={'evidenceWall':['Lawmen and Medias: +2 to investigation skills (Criminology, Deduction, Library Search and more) on ongoing cases.','Lawmen get +3 instead. A Media story built here counts as +1 Credibility for Believability.'],
 'garage':['The crew owns a Compact Groundcar. It can take Vehicle Upgrades but can never be sold.','Nomads can spend a week of downtime to redo their Moto choices.'],
 'lockup':['Hold one prisoner. No escape without BODY 13 or higher.','Three separate cells. Lawmen: +2 Interrogation once a prisoner has spent a day inside.'],
 'lounge':['Fixers: +2 to social and deal-making skills in meetings held here.','Fixers and Medias: +2 to set up an in-person meeting with their contacts or sources.'],
 'medbay':['Crew heal as if BODY were 2 higher. Medtechs: +2 First Aid, Paramedic and Surgery.','A Medtech can make, upgrade and invent Street Drugs using Science (Chemistry).'],
 'moraleBoost':['Monthly Lifestyle costs 50eb less for everyone.','Each further level adds a perk: Humanity recovery, faster healing, LUCK, better Hustles.'],
 'serverRoom':['The HQ gets its own NET Architecture: 20,000eb of home defences.','A Netrunner can make, upgrade and invent cyberdecks, hardware and programs.'],
 'studio':['Rockerboys: +2 to Acting, Composition, Play Instrument, Paint/Draw/Sculpt and Photograph/Film here.','A week of downtime refining a project gives +2, stacking each week until it is done or a 1 is rolled.'],
 'trainingArea':['A week of downtime to Practice one combat skill or Athletics: +1 with it until the next group IP.','Solos Practice two skills at once.'],
 'workshop':['A Tech using Maker specialties here banks the same time toward a second project.','And toward a third project as well.'],
 'workstation':["One of the Exec's Team Members becomes a full crew member who earns IP and pay.",'That Team Member stays loyal no matter what, unless the Exec betrays them.'],
 'utility':['Boiler, power and laundry. Always here.'],'entry':['The way in, and the stairs up to the apartments.'],'stash':['Personal lockers and the crew stash.']}
# Morale Boost level -> art stage (Open: Lawless to confirm)
STAGES=[(0,0),(1,1),(2,2),(3,4),(5,7),(8,None)]
tiles=[]; lights=[]
def rectpx(key): _,x,y,w,h=ROOMS[key]; return [px(x),px(y),px(w),px(h)]

# ---- room tiles ----
for key,(cat,x,y,w,h) in ROOMS.items():
    if key in SRC:
        st=[]
        for lvl,stem in enumerate(('empty','L1','L2')):
            img=cv2.imread(HQ+f'lounge-{stem}-southdoor.png') if key=='lounge' else cv2.imread(A+SRC[key][lvl]+'.png')
            name=save(f'{key}-{lvl}.webp',fit(img,w,h))
            st.append({'min':lvl,'max':lvl if lvl<2 else None,'src':name})
        for s_,lab in zip(st,('Not built','Built','Upgraded')): s_['label']=lab
        tiles.append({'key':key,'rect':rectpx(key),'sort':10,'source':cat,'label':LABEL[key],'info':INFO[cat],'states':st})
# ops floor by morale stage, emblem painted on
st=[]
for s,(lo,hi) in enumerate(STAGES):
    hall=cv2.imread(A+f'opsfloor-stage{s}.png')
    st.append({'min':lo,'max':hi,'src':save(f'ops-{s}.webp',fit(hall,8,8)),'label':f'Morale stage {s}'})
tiles.append({'key':'ops','rect':rectpx('ops'),'sort':10,'source':'moraleBoost','label':'Operations Floor','info':INFO['moraleBoost'],'states':st})
for key,img in (('utility',cv2.imread(A+'utility.png')),('entry',cv2.imread(A+'entry.png')),('stash',cv2.imread(HQ+'stash-cage-3gates.png')[250:775,30:1506])):
    _,x,y,w,h=ROOMS[key]; tiles.append({'key':key,'rect':rectpx(key),'sort':10,'source':None,'label':LABEL[key],'info':INFO[key],'states':[{'min':0,'max':None,'src':save(f'{key}.webp',fit(img,w,h))}]})

# ---- crew emblem: overlay tiles whose picture is chosen per headquarters (none, a bundled preset, or any image) ----
def square_crop(path):
    im=cv2.imread(path,cv2.IMREAD_UNCHANGED); ys,xs=np.nonzero(im[...,3]>8); x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
    d=max(x1-x0,y1-y0); out=np.zeros((d,d,4),np.uint8); ox,oy=(d-(x1-x0))//2,(d-(y1-y0))//2; out[oy:oy+(y1-y0),ox:ox+(x1-x0)]=im[y0:y1,x0:x1]
    return cv2.resize(out,(640,640),interpolation=cv2.INTER_AREA)
save('emblem-last-haiku.webp',square_crop(A+'Last-Haiku-Emblem.png')); save('emblem-last-haiku-full.webp',square_crop(A+'Last-Haiku-Full.png'))
_,ox,oy,_,_=ROOMS['ops']; _,nx,ny,_,_=ROOMS['entry']
EA=[0.22,0.42,0.55,0.70,0.86,0.92]   # painted-on stencil at low morale, crisp inlay at high
tiles.append({'key':'emblem-ops','rect':[px(ox+3.92-1.0),px(oy+3.85-1.0),px(2.0),px(2.0)],'sort':12,'source':'moraleBoost','image':'floor',
              'states':[{'min':lo,'max':hi,'alpha':EA[s]} for s,(lo,hi) in enumerate(STAGES)]})
tiles.append({'key':'emblem-entry','rect':[px(nx+745/192-1.15),px(ny+715/192-1.15),px(2.3),px(2.3)],'sort':12,'source':None,'image':'entry',
              'states':[{'min':0,'max':None,'alpha':0.5}]})
EMBLEMS=[{'id':'last-haiku','name':'The Last Haiku','floor':'emblem-last-haiku.webp','entry':'emblem-last-haiku-full.webp'}]

# ---- hallways by morale stage ----
m=np.ones((Hh,Ww),np.uint8)
for key,(cat,x,y,w,h) in ROOMS.items(): m[px(y):px(y+h),px(x):px(x+w)]=0
mf=m.astype(np.float32)[...,None]
fl=cv2.resize(cv2.imread(A+'opsfloor-stage0.png')[420:780,420:780],None,fx=k,fy=k,interpolation=cv2.INTER_CUBIC)
tl=np.vstack([np.hstack([fl,fl[:,::-1]]),np.hstack([fl[::-1],fl[::-1,::-1]])])
BASE=(np.tile(tl,(Hh//tl.shape[0]+1,Ww//tl.shape[1]+1,1))[:Hh,:Ww]*0.8).astype(np.float32)
rng=np.random.default_rng(7)
nz=cv2.resize(rng.random((int(Hh/(64*k))+2,int(Ww/(64*k))+2)).astype(np.float32),(Ww,Hh),interpolation=cv2.INTER_CUBIC)
nz2=cv2.resize(rng.random((int(Hh/(12*k))+2,int(Ww/(12*k))+2)).astype(np.float32),(Ww,Hh),interpolation=cv2.INTER_CUBIC)
q4=int(4*k); stn=np.zeros((Hh//q4,Ww//q4),np.float32)
for i in range(260):
    cv2.ellipse(stn,(int(rng.integers(0,Ww//q4)),int(rng.integers(0,Hh//q4))),(int(rng.integers(2,14)),int(rng.integers(2,9))),float(rng.integers(0,180)),0,360,float(rng.uniform(.15,.5)),-1)
stn=cv2.resize(cv2.GaussianBlur(stn,(0,0),2),(Ww,Hh))
ao=np.clip(cv2.distanceTransform(m,cv2.DIST_L2,3)/(22.0*k),0,1)
g=cv2.imread(A+'garage-L1.png'); u=cv2.imread(A+'utility.png'); wk=cv2.imread(A+'workshop-L2.png')
ws1=cv2.imread(A+'workstation-L1.png'); ws2=cv2.imread(A+'workstation-L2.png')
strip0=u[905:985,960:1460]
strip=cv2.resize(np.hstack([strip0,strip0[:,::-1]]),None,fx=0.35*k,fy=0.35*k,interpolation=cv2.INTER_AREA).astype(np.float32); ph=strip.shape[0]
K=lambda v:int(round(v*k))
SPOTS=[(4,R+.45),(8+R/2,R+.45),(8+1.5*R,R+.45),(ex,R+.45),(8+.45,1.5*R+C),(8+.45,2.5*R+C),(8+2*R-.45,1.5*R+C),(8+2*R-.45,2.5*R+C),
       (4,3*R+2*C-.45),(8+R/2,3*R+2*C-.45),(8+1.5*R,3*R+2*C-.45),(ex,3*R+2*C-.45),(ex,3*R+C+.45),
       (8+C+4,R+C-.45),(8+C-.45,R+C+4),(8+C+8+.45,R+C+4),(cx_l,cy_t),(cx_r,cy_t),(cx_l,cy_b),(cx_r,cy_b),(10.2,3*R+C+.45),(16.3,3*R+C+.45)]
def halls(stage):
    t=stage/5.0; f=BASE.copy()
    base=0.56+0.22*t; sk=0.75-0.5*t
    f=f*(base*(0.8+0.35*nz)*(0.93+0.14*nz2)*(1-sk*stn)*(0.5+0.5*ao))[...,None]*np.array([1.0,0.98,0.95],np.float32)
    def paint(mask,col,al):
        nonlocal f
        a=(mask*al*(0.45+0.55*nz2)*(1-0.7*stn))[...,None]*mf; f=f*(1-a)+np.array(col,np.float32)*a
    la=0.28+0.30*t
    for pts in ([(0.5,cy_t),(W-0.5,cy_t)],[(0.5,cy_b),(W-0.5,cy_b)],[(cx_l,cy_t),(cx_l,cy_b)],[(cx_r,cy_t),(cx_r,cy_b)]):
        kk=np.zeros((Hh,Ww),np.uint8); cv2.polylines(kk,[np.array([[px(x),px(y)] for x,y in pts],np.int32)],False,255,K(5),cv2.LINE_AA); paint(kk.astype(np.float32)/255,WHT,la*0.8)
    if stage<=2:
        for (x,y,rx,ry) in [(5.6,R+0.75,.55,.3),(8.6,13.2,.3,.55),(20.5,cy_b+0.1,.6,.28)][:3 if stage<2 else 1]:
            kk=np.zeros((Hh,Ww),np.float32); cv2.ellipse(kk,(px(x),px(y)),(px(rx),px(ry)),0,0,360,1,-1)
            kk=cv2.GaussianBlur(kk*(0.5+nz2),(0,0),6*k); a=np.clip(kk*1.3,0,1)[...,None]*mf
            f=f*(1-0.55*a)+np.array([60,52,45],np.float32)*a*0.25
    for (x,y) in [(5.6,R+0.75),(15.0,cy_b)]:
        c=(px(x),px(y)); r=K(15); cv2.circle(f,c,r,(22,22,22),-1,cv2.LINE_AA); cv2.circle(f,c,r,(70,70,70),K(2),cv2.LINE_AA)
        for d in range(-r+K(4),r-K(3),K(5)):
            hw=int(max(r*r-d*d,0)**.5)-K(2); cv2.line(f,(c[0]-hw,c[1]+d),(c[0]+hw,c[1]+d),(60,60,60),max(1,K(1)),cv2.LINE_AA)
    def shadow(x0,y0,x1,y1,strength=0.6,blur=7,off=5,circ=False):
        nonlocal f
        pad=K(40); X0,Y0,X1,Y1=max(x0-pad,0),max(y0-pad,0),min(x1+pad,Ww),min(y1+pad,Hh)
        kk=np.zeros((Y1-Y0,X1-X0),np.float32); o=K(off)
        if circ: cv2.circle(kk,((x0+x1)//2+o-X0,(y0+y1)//2+o-Y0),(x1-x0)//2,1,-1)
        else: cv2.rectangle(kk,(x0+o-X0,y0+o-Y0),(x1+o-X0,y1+o-Y0),1,-1)
        f[Y0:Y1,X0:X1]*=(1-strength*cv2.GaussianBlur(kk,(0,0),blur*k)[...,None])
    def cap(x0,y0,x1,y1): cv2.rectangle(f,(x0,y0),(x1,y1),(38,40,44),-1); cv2.rectangle(f,(x0,y0),(x1,y1),(75,78,82),max(1,K(1)))
    def pipe_h(xa,xb,ytop):
        x0,x1=px(xa),px(xb); L=x1-x0; tt=np.tile(strip,(1,L//strip.shape[1]+1,1))[:,:L]
        shadow(x0,ytop,x1,ytop+ph,0.55,5,4); f[ytop:ytop+ph,x0:x1]=tt
        for xe in (x0,x1-K(8)): cap(xe,ytop-K(3),xe+K(8),ytop+ph+K(3))
    def pipe_v(ya,yb,xleft):
        y0,y1=px(ya),px(yb); L=y1-y0; sv=cv2.rotate(strip,cv2.ROTATE_90_CLOCKWISE); tt=np.tile(sv,(L//sv.shape[0]+1,1,1))[:L]
        shadow(xleft,y0,xleft+ph,y1,0.55,5,4); f[y0:y1,xleft:xleft+ph]=tt
        for ye in (y0,y1-K(8)): cap(xleft-K(3),ye,xleft+ph+K(3),ye+K(8))
    yt=px(R+C)-ph-K(7)
    for xa,xb in [(0.15,7.9),(8+C+0.1,8+C+3.2),(8+C+4.8,8+C+7.9),(8+2*R+0.1,W-0.15)]: pipe_h(xa,xb,yt)
    yb=px(3*R+C)+K(7)
    for xa,xb in [(0.15,7.9),(8+2*R+0.1,ex-0.8),(ex+0.8,W-0.15)]: pipe_h(xa,xb,yb)
    pipe_v(R+C+0.1,R+C+3.2,px(8+C)-ph-K(7)); pipe_v(R+C+4.8,R+C+7.9,px(8+C)-ph-K(7))
    def prop(src,box,cx,cy,circ=False,rot=0,sc=S/192,feather=0.8,dim=1.0):
        x0,y0,x1,y1=box; p=cv2.resize(src[y0:y1,x0:x1],None,fx=sc,fy=sc,interpolation=cv2.INTER_AREA)
        if rot: p=np.ascontiguousarray(np.rot90(p,rot))
        h,ww=p.shape[:2]; X,Y=px(cx)-ww//2,px(cy)-h//2
        a=np.zeros((h,ww),np.float32)
        if circ: cv2.circle(a,(ww//2,h//2),min(h,ww)//2-int(feather*2*k),1,-1,cv2.LINE_AA)
        else: a[K(2):-K(2),K(2):-K(2)]=1
        a=cv2.GaussianBlur(a,(0,0),feather*k)[...,None]
        shadow(X,Y,X+ww,Y+h,0.6,6,5,circ); f[Y:Y+h,X:X+ww]=f[Y:Y+h,X:X+ww]*(1-a)+p.astype(np.float32)*dim*a
    tyre=(128,868,222,962); tyre2=(213,868,307,962); drum=(380,865,480,965)
    bA=(1290,698,1350,780); bB=(1353,648,1473,782); bC=(1293,785,1370,878); bD=(1378,792,1475,890)
    mS=(1320,908,1390,980); mB=(1392,875,1492,975)
    if stage<=2:
        prop(g,tyre,8.3,R+C+0.45,True); prop(g,tyre2,8.3,R+C+0.95,True); prop(g,drum,8.32,R+C+1.5,True)
        prop(g,drum,W-0.5,cy_t-0.3,True); prop(g,tyre,18.35,12.2,True)
        prop(u,bB,1.3,3*R+2*C-0.42); prop(u,bA,1.95,3*R+2*C-0.3); prop(u,bD,6.6,3*R+2*C-0.35,rot=1)
        prop(u,bC,18.32,12.75); prop(u,bA,18.25,13.25,rot=1); prop(u,bC,25.9,R+0.32)
    if stage<=1:
        prop(u,bD,11.6,R+0.36); prop(u,bA,12.2,R+0.3,rot=1); prop(g,tyre2,20.4,3*R+2*C-0.4,True); prop(u,bB,24.9,3*R+2*C-0.42,rot=2)
    prop(wk,mB,8+R,R+0.33); prop(wk,mS,8+R+0.55,R+0.26); prop(wk,mS,8+R-0.55,R+0.26,rot=1); prop(wk,mB,13.3,3*R+2*C-0.33)
    plant1=(35,45,205,240); plant2=(1018,898,1196,1106); sc=S/(1254/R); P=[]
    if stage>=3: P+=[(ws1,plant1,8.35,R+0.4),(ws2,plant2,cx_r+0.33,3*R+2*C-0.42)]
    if stage>=4: P+=[(ws2,plant2,8.33,3*R+2*C-0.42),(ws1,plant1,cx_r+0.33,R+0.4),(ws1,plant1,18.3,12.5)]
    if stage>=5: P+=[(ws2,plant2,1.3,3*R+2*C-0.42),(ws1,plant1,25.9,R+0.4),(ws2,plant2,6.6,R+0.4),(ws1,plant1,20.6,3*R+2*C-0.42)]
    for src,box,x,y in P: prop(src,box,x,y,True,sc=sc,feather=3,dim=0.62)
    q=int(4*k); gl=np.zeros((Hh//q,Ww//q),np.float32); dead={0:3,1:5}.get(stage,0)
    for i,(x,y) in enumerate(SPOTS):
        if dead and i%dead==1: continue
        cv2.circle(gl,(int(x*S/q),int(y*S/q)),int(0.55*S/q),1.0,-1)
    gl=cv2.resize(cv2.GaussianBlur(gl,(0,0),S/q*0.55),(Ww,Hh))[...,None]
    tint=np.array([150,140,120],np.float32)*(1-t)+np.array([70,120,170],np.float32)*t
    f=f*(1+(0.7+1.0*t)*gl)+tint*gl*(0.3+0.3*t)
    if stage>=4:
        runs=[((0.3,R+0.14),(W-0.3,R+0.14)),((0.3,3*R+2*C-0.14),(W-0.3,3*R+2*C-0.14))]
        if stage>=5: runs+=[((8+0.14,R+C+0.2),(8+0.14,3*R+C-0.2)),((8+2*R-0.14,R+C+0.2),(8+2*R-0.14,3*R+C-0.2))]
        dots=np.zeros((Hh,Ww),np.float32)
        for (xa,ya),(xb,yb2) in runs:
            L=max(abs(xb-xa),abs(yb2-ya)); nn=int(L/0.3)
            for i in range(nn+1):
                s=i/nn; sag=5*k*abs(np.sin(np.pi*s*L/2.0)); xx=px(xa+(xb-xa)*s); yy=px(ya+(yb2-ya)*s)
                if xa==xb: xx+= int(sag) if xa<W/2 else -int(sag)
                else: yy+= int(sag) if ya<H/2 else -int(sag)
                cv2.circle(dots,(xx,yy),K(2),1.0,-1,cv2.LINE_AA)
        glow=cv2.GaussianBlur(dots,(0,0),7*k)*9+dots
        f=f+np.clip(glow,0,1.6)[...,None]*np.array([90,170,255],np.float32)
    return np.clip(f*mf,0,255).astype(np.uint8)
st=[]
for s,(lo,hi) in enumerate(STAGES): st.append({'min':lo,'max':hi,'src':save(f'halls-{s}.webp',halls(s),80)})
tiles.append({'key':'halls','rect':[0,0,Ww,Hh],'sort':0,'source':'moraleBoost','states':st})

# ---- guide-line spurs: one small overlay per built room ----
off=0.1
def spur(key):
    col=COL.get(key,WHT); mk=np.zeros((Hh,Ww),np.uint8)
    for dx,dy,side,*_ in DOORS[key]:
        if side=='shutter': continue   # outside door, no floor line
        if side=='t': a,b,bar=(dx,dy+0.08),(dx,cy_t),((dx-.45,dy+.1),(dx+.45,dy+.1))
        elif side=='b': a,b,bar=(dx,dy-0.08),(dx,cy_b),((dx-.45,dy-.1),(dx+.45,dy-.1))
        elif side=='bu': a,b,bar=(dx,dy+0.08),(dx,cy_b),((dx-.45,dy+.1),(dx+.45,dy+.1))
        elif side=='bu2': a,b,bar=(dx,dy-0.08),(dx,cy_t),((dx-.45,dy-.1),(dx+.45,dy-.1))
        elif side=='l': a,b,bar=(dx+0.08,dy),(cx_l,dy),((dx+.1,dy-.45),(dx+.1,dy+.45))
        elif side=='r': a,b,bar=(dx-0.08,dy),(cx_r,dy),((dx-.1,dy-.45),(dx-.1,dy+.45))
        elif side=='r2': a,b,bar=(dx-0.08,dy),(cx_l,dy),((dx-.1,dy-.45),(dx-.1,dy+.45))
        elif side=='l2': a,b,bar=(dx+0.08,dy),(cx_r,dy),((dx+.1,dy-.45),(dx+.1,dy+.45))
        P=lambda p:(px(p[0]),px(p[1]))
        cv2.line(mk,P(a),P(b),255,K(7),cv2.LINE_AA); cv2.line(mk,P(bar[0]),P(bar[1]),255,K(9),cv2.LINE_AA)
    al=(mk.astype(np.float32)/255)*0.62*(0.45+0.55*nz2)*(1-0.7*stn)*m
    ys,xs=np.nonzero(mk); x0,x1,y0,y1=xs.min()-2,xs.max()+3,ys.min()-2,ys.max()+3
    rgba=np.zeros((y1-y0,x1-x0,4),np.uint8); rgba[...,:3]=col; rgba[...,3]=np.clip(al[y0:y1,x0:x1]*255,0,255)
    return [int(x0),int(y0),int(x1-x0),int(y1-y0)],rgba
for key in DOORS:
    rect,img=spur(key); cat=ROOMS[key][0]; name=save(f'line-{key}.webp',img)
    built=cat is None or key=='ops'
    tiles.append({'key':'line-'+key,'rect':rect,'sort':2,'source':None if built else cat,'states':[{'min':0 if built else 1,'max':None,'src':name}]})

# ---- walls and doors (pixels). door=1 marks a door segment ----
walls=[]
CUR=[None]
# 8th field (doors, bars): {'sound': Foundry door sound set or 'rhq:<key>' from pack.doorSounds, 'key', 'power', 'min'}
ROOMDOOR={'sound':'industrial'}
def seg(x0,y0,x1,y1,door=0,meta=None):
    w_=[px(x0),px(y0),px(x1),px(y1),door,None,CUR[0] if door else None]
    if door or meta: w_.append(dict(meta or ROOMDOOR))
    walls.append(w_)
def edge(x0,y0,x1,y1,doors):
    # a door is (x, y, side[, length in squares, meta]); default one square wide with the standard room door sound
    horiz=abs(y1-y0)<1e-6; a=x0 if horiz else y0; end=x1 if horiz else y1
    cuts=sorted([((d[0] if horiz else d[1]),(d[3] if len(d)>3 else 1)/2,(d[4] if len(d)>4 else None)) for d in doors],key=lambda t:t[0])
    for c,hw,meta in cuts:
        if horiz: seg(a,y0,c-hw,y0); seg(c-hw,y0,c+hw,y0,1,meta)
        else: seg(x0,a,x0,c-hw); seg(x0,c-hw,x0,c+hw,1,meta)
        a=c+hw
    if horiz: seg(a,y0,end,y0)
    else: seg(x0,a,x0,end)
for key,(cat,x,y,w,h) in ROOMS.items():
    if key=='stash': continue
    ds=list(DOORS.get(key,[])); on=lambda f:[d for d in ds if f(d)]
    CUR[0]=cat if (cat and key!='ops') else None
    if key=='ops': ds.append((x+w/2,y+h,'cage'))   # door from the ops floor down into the stash cage
    edge(x,y,x+w,y,on(lambda d:abs(d[1]-y)<1e-6)); edge(x,y+h,x+w,y+h,on(lambda d:abs(d[1]-(y+h))<1e-6))
    edge(x,y,x,y+h,on(lambda d:abs(d[0]-x)<1e-6)); edge(x+w,y,x+w,y+h,on(lambda d:abs(d[0]-(x+w))<1e-6))

# stash cage: chain-link fence = terrain walls (see through, can't walk through), with two gates on the bottom fence
CUR[0]=None
_,sx,sy,sw,sh=ROOMS['stash']; fy=sy+sh-0.22; n0=len(walls)
seg(sx+0.04,sy,sx+0.04,fy); seg(sx+sw-0.04,sy,sx+sw-0.04,fy)
a_=sx+0.04
for gx,gk in ((sx+1.18,'gate'),(sx+6.85,'padlock')):
    seg(a_,fy,gx-0.4,fy); seg(gx-0.4,fy,gx+0.4,fy,1,{'sound':'rhq:cage','key':gk}); a_=gx+0.4
seg(a_,fy,sx+sw-0.04,fy)
for w_ in walls[n0:]: w_[5]='terrain'

# entry: walls down both sides of the stairwell and the blast door across its top (art: tile x 819/1055 px, door at y 395 px)
_,nx_,ny_,_,nh_=ROOMS['entry']; T=lambda v:v/144
seg(nx_+T(819),ny_+T(338),nx_+T(819),ny_+nh_); seg(nx_+T(1055),ny_+T(338),nx_+T(1055),ny_+nh_)
seg(nx_+T(819),ny_+T(395),nx_+T(1055),ny_+T(395),1,{'sound':'rhq:blast','key':'blast','power':True})

# lockup cells: see-through bars with a cell door each. Cell 1 is in the art from Lockup level 1, cells 2 and 3 from level 2.
_,lx_,ly_,_,lh_=ROOMS['lockup']; CUR[0]='lockup'; n0=len(walls); by=ly_+T(494)
def bars(x0,x1,d0,d1,vx,lo,key):
    m={'min':lo}
    seg(lx_+T(x0),by,lx_+T(d0),by,0,m); seg(lx_+T(d0),by,lx_+T(d1),by,1,{'sound':'rhq:cell','key':key,'min':lo}); seg(lx_+T(d1),by,lx_+T(x1),by,0,m)
    if vx is not None: seg(lx_+T(vx),by,lx_+T(vx),ly_+lh_,0,m)
bars(0,265,100,186,265,1,'cell-1'); bars(265,503,340,426,503,2,'cell-2'); bars(503,768,580,666,None,2,'cell-3')
for w_ in walls[n0:]: w_[5]='bars'; w_[6]='lockup'
CUR[0]=None

# ---- boards over the doors of unbuilt rooms ----
def boards(horizontal):
    rngb=np.random.default_rng(3); L,Wd=int(1.5*S),int(0.62*S); im=np.zeros((Wd,L,4),np.uint8)
    for j,(yy,ang) in enumerate([(0.26,-5),(0.5,4),(0.76,-2)]):
        pl=np.zeros((Wd,L,4),np.uint8); h2=int(0.085*S); y0=int(yy*Wd)-h2; base=np.array([58,92,128])*(0.85+0.12*j)
        tex=(rngb.random((2*h2,L))*26-13); tex=cv2.GaussianBlur(tex.astype(np.float32),(0,0),sigmaX=14,sigmaY=0.8)*3
        pl[y0:y0+2*h2,int(0.04*L):int(0.96*L),:3]=np.clip(base+tex[:,int(0.04*L):int(0.96*L),None],0,255); pl[y0:y0+2*h2,int(0.04*L):int(0.96*L),3]=255
        cv2.rectangle(pl,(int(0.04*L),y0),(int(0.96*L)-1,y0+2*h2-1),(28,44,62,255),2)
        for nx in (0.08,0.92): cv2.circle(pl,(int(nx*L),y0+h2),max(2,int(0.018*S)),(150,150,155,255),-1,cv2.LINE_AA)
        M=cv2.getRotationMatrix2D((L/2,Wd/2),ang,1.0); pl=cv2.warpAffine(pl,M,(L,Wd))
        a_=pl[...,3:].astype(np.float32)/255; im=(im*(1-a_)+pl*a_).astype(np.uint8)
    sh_=cv2.GaussianBlur(im[...,3],(0,0),4); out=np.zeros_like(im); out[...,3]=(sh_*0.6).astype(np.uint8)
    a_=im[...,3:].astype(np.float32)/255; out=(out*(1-a_)+im*a_).astype(np.uint8)
    return out if horizontal else cv2.rotate(out,cv2.ROTATE_90_CLOCKWISE)
save('boards-h.webp',boards(True)); save('boards-v.webp',boards(False))
for key,(cat,x,y,w,h) in ROOMS.items():
    if not cat or key=='ops': continue
    for i,(dx,dy,side,*_) in enumerate(DOORS[key]):
        if side=='shutter': continue
        hz=side in ('t','b','bu'); bw,bh=(1.5,0.62) if hz else (0.62,1.5)
        tiles.append({'key':f'boards-{key}-{i}','rect':[px(dx-bw/2),px(dy-bh/2),px(bw),px(bh)],'sort':15,'source':cat,
                      'states':[{'min':0,'max':0,'src':'boards-h.webp' if hz else 'boards-v.webp'}]})

# ---- moving effects (looping video tiles from JB2A; skipped when that module is off) ----
J='modules/jb2a_patreon/Library/Generic/'
FX=[('utility','steam',1.3,4.2,2.6,'Fog/AmbientFog001_001_Loop_White_500x500.webm',0.6,0,None,None),
 ('workshop','sparks',5.3,2.9,1.5,'Lightning/StaticElectricity_01_Regular_Orange_400x400.webm',0.9,2,None,'auto'),
 ('medbay','mist',6.6,1.1,2.2,'Fog/AmbientFog001_001_Loop_BlueTeal_500x500.webm',0.65,2,None,'auto'),
 ('serverRoom','static',1.6,2.6,1.7,'Lightning/StaticElectricity_01_Regular_Blue_400x400.webm',0.8,1,None,'auto'),
 ('serverRoom','static2',2.9,2.6,1.7,'Lightning/StaticElectricity_02_Regular_Blue_400x400.webm',0.8,2,None,'auto'),
 ('workstation','motes',2.67,2.67,4.0,'Particles/Particles002/ParticlesComplete002_001_Few_BluePurple_600x600.webm',0.8,2,None,'auto'),
 ('studio','haze',2.67,3.3,4.6,'Fog/AmbientFog001_001_Loop_Blue_1200x1200.webm',0.4,2,None,'auto'),
 ('lounge','smoke',5.6,3.6,3.2,'Fog/AmbientFog001_001_Loop_PurpleRed_500x500.webm',0.4,2,None,'auto'),
 ('trainingArea','embers',3.2,2.9,3.2,'Fireflies/Fireflies_01_Orange_Few01_400x400.webm',0.85,2,None,'auto'),
 ('ops','fireflies',4,4,4.4,'Fireflies/Fireflies_01_Yellow_Few01_400x400.webm',0.85,8,None,'auto')]
save('blank.webp',np.zeros((4,4,4),np.uint8))
for key,nm,rx,ry,size,f_,al,lo,hi,src in FX:
    cat,x,y,w,h=ROOMS[key]
    tiles.append({'key':f'fx-{key}-{nm}','rect':[px(x+rx-size/2),px(y+ry-size/2),px(size),px(size)],'sort':20,'source':cat if src=='auto' else None,
                  'requires':'jb2a_patreon','alpha':al,'states':[{'min':lo,'max':hi,'src':J+f_}]})

# ---- lights (first pass; positions in squares inside the room, radii in metres) ----
def L(key,i,rx,ry,color,dim,bright=0,alpha=0.35,anim=None,lo=0,hi=None,src='auto'):
    cat,x,y,w,h=ROOMS[key] if key in ROOMS else (None,0,0,0,0)
    lights.append({'key':f'{key}-{i}','source':(cat if src=='auto' else src),'min':lo,'max':hi,'x':px(x+rx),'y':px(y+ry),
      'config':{'dim':dim,'bright':bright,'color':color,'alpha':alpha,'animation':anim or {'type':None}}})
cold='#9fb4c8'
A=lambda t,s=5,i=6:{'type':t,'speed':s,'intensity':i}
fl=A('torch',5,6); pulse=lambda s=5,i=7:A('pulse',s,i)
for key,(cat,x,y,w,h) in ROOMS.items():
    pass  # unbuilt rooms stay dark and unlit (Lawless, 2026-12-19)
# colour, built spots, then upgraded extras [(x,y,colour,animation,dim,bright,alpha)]
MOOD={'workshop':('#ffb060',[(2.2,2.2),(5.8,2.2)],[(5.3,2.9,'#ffd27a',A('torch',8,9),5,2,0.7)]),
 'medbay':('#8fe6dc',[(2.3,2.6),(5.6,2.6)],[(6.6,1.1,'#40d0ff',pulse(4,8),5,2,0.7)]),
 'serverRoom':('#4aa0ff',[(2.6,2.6)],[(1.6,2.6,'#38c8ff',A('grid',4,6),5,2,0.65),(4.0,4.2,'#2f7bff',pulse(3,6),4,1,0.5)]),
 'workstation':('#8a3cff',[(2.6,2.6)],[(1.9,1.3,'#6a1fd0',A('energy',4,6),6,2.5,0.7),(4.2,2.7,'#b06bff',pulse(3,5),4,1.5,0.5)]),
 'garage':('#ff9a3c',[(2.5,2.6),(6,2.6)],[(6.6,1.2,'#58c8ff',pulse(4,7),5,1.5,0.6),(6.6,4.4,'#ffb060',A('torch',5,7),4,1.5,0.6)]),
 'trainingArea':('#ffb45a',[(2.6,2.8),(6,2.6)],[(0.9,0.9,'#ff4fd8',pulse(5,8),4,1.5,0.7),(3.0,0.9,'#ffb45a',A('torch',5,7),4,1.5,0.6)]),
 'evidenceWall':('#ffb070',[(2.4,2.6),(5.8,2.8)],[(4,0.5,'#ff3020',pulse(3,7),8,2,0.65)]),
 'lounge':('#ff6a3c',[(2.2,2.4),(5.8,2.8)],[(5.6,3.9,'#ff2a20',A('torch',4,7),6,2,0.65),(5.9,0.9,'#ff9a40',pulse(3,5),4,1.5,0.5)]),
 'studio':('#f4f6ff',[(2.67,2.2)],[(0.9,4.3,'#ff1e2d',pulse(5,8),5,2,0.8),(2.67,4.5,'#ffffff',A('sunburst',3,4),4.5,1.5,0.38),(4.4,4.3,'#2350ff',pulse(6,8),5,2,0.8),
                               (1.2,1.0,'#2350ff',A('revolving',4,7),4,1.5,0.6),(4.2,1.0,'#ff1e2d',A('revolving',5,7),4,1.5,0.6)]),
 'lockup':('#e8f0ff',[(2.6,2.4)],[(2.6,2.2,'#ffffff',A('torch',7,9),5,2,0.6)])}
for key,(col,spots,ups) in MOOD.items():
    for i,(rx,ry) in enumerate(spots): L(key,f'built{i}',rx,ry,col,8,3,0.38,None,1,None)
    for i,(rx,ry,c2,an,dm,br,al) in enumerate(ups): L(key,f'up{i}',rx,ry,c2,dm,br,al,an,2,None)
L('utility','boiler',1.3,4.2,'#ff8a30',5,1.5,0.6,A('flame',5,7),0,None,None); L('utility','tube',5.6,1.6,'#bcd8ff',7,2,0.3,A('torch',6,7),0,None,None)
L('entry','stairs',7.2,4.0,'#60e0ff',5,2,0.55,pulse(3,6),0,None,None); L('entry','warm',3,2.4,'#ffb070',8,3,0.3,None,0,None,None)
L('stash','bulb',4,1.3,'#ffb060',6,2,0.4,A('torch',4,6),0,None,None)
for s,(lo,hi) in enumerate(STAGES):
    if s==0: L('ops','s0',4,4,cold,10,0,0.3,A('torch',6,8),lo,hi)
    else: L('ops',f's{s}',4,4,'#ffb060',9+s,3+s,0.25+0.04*s,A('torch',3,4) if s>=3 else None,lo,hi)
for i,(x,y) in enumerate([(cx_l,cy_t),(cx_r,cy_t),(cx_l,cy_b),(cx_r,cy_b),(4,cy_t),(4,cy_b),(ex,cy_t),(ex,cy_b)]):
    lights.append({'key':f'hall-cold-{i}','source':'moraleBoost','min':0,'max':0,'x':px(x),'y':px(y),'config':{'dim':6,'bright':0,'color':cold,'alpha':0.25,'animation':A('torch',7,9)}})
    lights.append({'key':f'hall-warm-{i}','source':'moraleBoost','min':1,'max':None,'x':px(x),'y':px(y),'config':{'dim':7,'bright':2,'color':'#ffb878','alpha':0.3,'animation':{'type':None}}})
# emergency lighting: red rotating beacons, on only in emergency mode
EM=[(x+w/2,y+h/2) for k_,(c_,x,y,w,h) in ROOMS.items()]+[(cx_l,cy_t),(cx_r,cy_t),(cx_l,cy_b),(cx_r,cy_b)]
for i,(x,y) in enumerate(EM):
    lights.append({'key':f'emergency-{i}','source':None,'mode':'emergency','min':0,'max':None,'x':px(x),'y':px(y),
                   'config':{'dim':10,'bright':3,'color':'#ff1414','alpha':0.7,'animation':A('siren',1,7)}})

# ---- sounds: one looping ambient sound per room, file chosen by facility level like the room picture ----
# Source loops: "Last Haiku HQ Audio v1" (CC BY-SA 4.0 mixes; credits per folder in audio/credits). AUDIO_SRC = unpacked zip.
import shutil, math
AUDIO_SRC=os.environ.get('HQ_AUDIO_SRC'); AOUT=OUT+'audio/'
ENV={'workshop':('Tech-Workshop-v1',['00-Bare-Concrete','01-Bench-Idle','02-Shop-Idle']),'serverRoom':('Server-Room-v1',['00-Cold-Shell','01-Single-Rack-Row','02-Twin-Rack-Rows']),
 'workstation':('Corporate-Office-v1',['00-Empty-Suite','01-Assistant-Office','02-Executive-Office']),'medbay':('Medbay-v1',['00-Empty-Ward','01-Street-Clinic','02-Cold-Storage']),
 'garage':('Garage-v1',['00-Empty-Shell','01-Parking-Bays','02-Service-Bay']),'trainingArea':('Dojo-v1',['00-Bare-Room','01-Tatami','02-Maple-Dojo']),
 'evidenceWall':('Evidence-Room-v1',['00-Empty-Archive','01-Reporters-Desk','02-Analysis-Suite']),'lounge':('Fixers-Lounge-v1',['00-Concrete-Shell','01-Back-Room','02-Private-Lounge']),
 'studio':('Broadcast-Studio-v1',['00-Empty-Stage','01-Rehearsal-Room','02-Broadcast-Suite']),'lockup':('Lockup-v1',['00-Bare-Concrete','01-Single-Cell','02-Three-Cells']),
 'ops':('Common-Hall-v1',['00-Abandoned','01-First-Night','02-Hangout','03-Open-Bar']),   # capped at Open Bar: Lawless disliked the kitchen loops (04, 05)
 'utility':('Utility-Room-v1',['02-Boiler-Running']),'entry':('Security-Entrance-v1',['00-Sealed']),'stash':('Storage-Cage-v1',['00-Quiet-Cage'])}
def aud(folder,stem,name):
    if AUDIO_SRC:
        os.makedirs(AOUT,exist_ok=True); os.makedirs(AOUT+'credits',exist_ok=True)
        shutil.copyfile(f'{AUDIO_SRC}/{folder}/{stem}.ogg',AOUT+name)
        shutil.copyfile(f'{AUDIO_SRC}/{folder}/Credits.txt',AOUT+f'credits/{folder}.txt')
    return 'audio/'+name
sounds=[]; SV=0.3   # backgrounds are a quiet bed (Lawless: louder they just read as static)
for key,(folder,stems) in ENV.items():
    cat,x,y,w,h=ROOMS[key]
    rad=round(math.hypot(w,h)/2*2+1.5,1)            # metres (2 m per square): the whole room, plus a little out of an open door
    if key=='ops': st=[{'min':lo,'max':(hi if i<len(stems)-1 else None),'src':aud(folder,stems[min(i,len(stems)-1)],f'{key}-{min(i,len(stems)-1)}.ogg')} for i,(lo,hi) in enumerate(STAGES[:len(stems)])]
    elif cat: st=[{'min':i,'max':(None if i==len(stems)-1 else i),'src':aud(folder,stems[i],f'{key}-{i}.ogg')} for i in range(len(stems))]
    else: st=[{'min':0,'max':None,'src':aud(folder,stems[0],f'{key}-0.ogg')}]
    sounds.append({'key':f'amb-{key}','source':cat,'x':px(x+w/2),'y':px(y+h/2),'radius':rad,'volume':SV,'walls':True,'easing':False,'states':st})
# corridors: one listening zone, several emitters of the same loop (Foundry plays one copy). Day loop / night loop by scene darkness.
CORR=[(cx_l,cy_t),(cx_r,cy_t),(cx_l,cy_b),(cx_r,cy_b),(4,cy_t),(4,cy_b),(ex,cy_t),(ex,cy_b),(cx_l,(cy_t+cy_b)/2),(cx_r,(cy_t+cy_b)/2)]
day=aud('Corridors-v1','01-Building-Awake','corridor-day.ogg'); night=aud('Corridors-v1','00-Night-Shift','corridor-night.ogg')
for i,(x,y) in enumerate(CORR):
    sounds.append({'key':f'amb-corridor-day-{i}','source':None,'x':px(x),'y':px(y),'radius':13,'volume':SV*0.8,'walls':True,'easing':False,'darkness':{'min':0,'max':0.69},'states':[{'min':0,'max':None,'src':day}]})
    sounds.append({'key':f'amb-corridor-night-{i}','source':None,'x':px(x),'y':px(y),'radius':13,'volume':SV*0.8,'walls':True,'easing':False,'darkness':{'min':0.7,'max':1},'states':[{'min':0,'max':None,'src':night}]})
_,ux,uy,uw,uh=ROOMS['utility']
# activity loops: a clickable spot per room switches its loop on and off for everyone (players or GM). Silent in a power cut.
SYN=os.environ.get('HQ_SYNTH_SRC')
def syn(name):
    if SYN: os.makedirs(AOUT,exist_ok=True); shutil.copyfile(f'{SYN}/{name}',AOUT+name)
    return 'audio/'+name
V2=os.environ.get('HQ_AUDIO_V2')   # unpacked "HQ Audio v2 (interactions)" folder
def aud2(sub,stem,name):
    if V2:
        os.makedirs(AOUT+'credits',exist_ok=True)
        shutil.copyfile(f'{V2}/{sub}/{stem}.ogg',AOUT+name); shutil.copyfile(f'{V2}/Credits.txt',AOUT+'credits/Interactions-v2.txt')
    return 'audio/'+name
# activity loops: (label, [(min level, source, folder, stem)], button spot in squares from the room's top-left). 'v2' = the v2 pack.
ACT={
 'garage':('Work on the car',[(1,'v1','Garage-v1','03-Hand-Tools'),(2,'v1','Garage-v1','04-Refit')],(2.0,3.6)),
 'workshop':('Machine shop',[(1,'v2','workshop','workshop-machine-shop-1')],(3.6,1.3)),
 'trainingArea':('Sparring practice',[(1,'v2','dojo','dojo-sparring-practice-1')],(4.0,2.6)),
 'workstation':('Desk work',[(1,'v1','Corporate-Office-v1','03-Desk-Work')],(2.0,1.25)),
 'medbay':('Run the clinic',[(1,'v2','medbay','medbay-cyber-clinic-1')],(2.6,3.55)),
 'lounge':('Busy bar',[(1,'v2','lounge','lounge-busy-bar-1')],(6.6,1.35)),
 'studio':('Rehearse',[(1,'v1','Broadcast-Studio-v1','03-Soundcheck')],(3.6,4.1)),
 'lockup':('Interrogation',[(1,'v1','Lockup-v1','04-Interview')],(2.6,1.9)),
 'utility':('Laundry',[(0,'v1','Utility-Room-v1','03-Wash-Cycle')],(5.6,0.7))}
SAY_ACT={ # (starting, stopping) chat lines; {n} = the character
 'garage':(["{n} gets under the car.","{n} starts working on the car."],["{n} wipes their hands and leaves the car."]),
 'workshop':(["{n} fires up the machine shop.","{n} gets to work at the bench."],["{n} shuts the machines down."]),
 'trainingArea':(["{n} starts sparring practice.","{n} steps onto the mat."],["{n} bows out of practice."]),
 'workstation':(["{n} sits down to work the desk."],["{n} logs off and pushes back from the desk."]),
 'medbay':(["{n} opens the clinic.","{n} scrubs in."],["{n} closes up the clinic."]),
 'lounge':(["{n} opens the bar.","The lounge fills up around {n}."],["{n} calls last orders."]),
 'studio':(["{n} starts rehearsing."],["{n} unplugs and calls it a night."]),
 'lockup':(["{n} sits down across from the prisoner."],["{n} ends the interrogation."]),
 'utility':(["{n} throws a load in the wash."],["{n} pulls the laundry out."])}
activities=[]
for key,(label,files,(ox,oy)) in ACT.items():
    cat,x,y,w,h=ROOMS[key]
    st=[{'min':lo,'max':(files[i+1][0]-1 if i+1<len(files) else None),'src':(aud(f,stem,f'{key}-activity-{i}.ogg') if v=='v1' else aud2(f,stem,f'{key}-activity-{i}.ogg'))} for i,(lo,v,f,stem) in enumerate(files)]
    sounds.append({'key':f'act-{key}','source':cat,'activity':key,'x':px(x+w/2),'y':px(y+h/2),'radius':round(math.hypot(w,h)/2*2+1.5,1),'volume':0.45,'walls':True,'easing':False,'states':st})
    activities.append({'key':key,'source':cat,'min':files[0][0],'label':label,'x':px(x+ox),'y':px(y+oy),'power':key in ('workshop','studio','utility','medbay'),'sayOn':SAY_ACT[key][0],'sayOff':SAY_ACT[key][1]})
# interactables: click to play a sound for everyone nearby ('oneshot', a random take) or flip something open/shut ('toggle').
# power=True: electrical, does nothing in a power cut. min/max: level of the room's facility (ops floor: Morale Boost level).
def take(spec):
    v,sub,stem=spec
    if v=='v1': return aud(sub,stem,f'int-{stem.lower()}.ogg')
    if v=='v2': return aud2(sub,stem,f'int-{stem}.ogg')
    return syn(stem)
def v2n(sub,stem,n=3): return [('v2',sub,f'{stem}-{i}') for i in range(1,n+1)]
interactables=[]
SAY={ # one-shot: lines to pick from; toggle: [opening, shutting]
 'arcade':["{n} feeds the arcade a coin.","{n} goes for a high score."],'pool':["{n} breaks.","{n} racks up and breaks."],'pool-pocket':["{n} sinks one.","{n} calls the pocket and sinks it."],
 'bar':["{n} cracks a beer.","{n} grabs a cold one."],'cheers':["{n} raises a glass. Cheers!"],'tv':["{n} turns on the TV."],'pingpong':["{n} plays a quick rally."],
 'kitchen':["{n} gets cooking.","{n} starts chopping."],'katana':["{n} runs sword drills.","Steel rings as {n} drills with the katana."],'archery':["{n} looses an arrow.","{n} puts an arrow in the target."],
 'spar':["{n} trades blows on the mat."],'whiskey':["{n} pours a whiskey over ice."],'deal':["{n} counts out the money."],'toast':["{n} raises a glass."],'cigar':["{n} lights a cigar."],
 'drill':["{n} puts the drill to work."],'weld':["{n} lays down a weld."],'press':["{n} runs the hydraulic press."],'grinder':["{n} grinds down a part."],
 'pharma':["{n} gets to work at the drug bench.","{n} cooks up some pharmaceuticals."],'surgery':["{n} starts cyberware surgery."],'cryo':["{n} vents the cryotank."],
 'wrench':["{n} works the impact wrench."],'news':["{n} cuts to breaking news."],'onair':["{n} goes on air."],'applause':["{n} takes a bow."],
 'jackin':["{n} jacks in.","{n} plugs into the Net."],'datarun':["{n} runs some data."],'espresso':["{n} pulls an espresso."],'camera':["{n} photographs the evidence."],
 'tape':["{n} plays back a tape."],'sink':["{n} runs the sink."],'breaker':["{n} checks the breaker box."],'knock':["{n} knocks on the door."],
 'shutter':["{n} hauls the garage door up.","{n} rolls the garage door down."],'lift':["{n} raises the car lift.","{n} lowers the car lift."],
 'cell':["{n} opens the cell.","{n} slams the cell shut."],'blast':["{n} opens the blast door.","{n} seals the blast door."],
 'gate':["{n} opens the cage gate.","{n} shuts the cage gate."],'padlock':["{n} unlocks the padlock.","{n} snaps the padlock shut."]}
def I(room,key,label,files,at,lo=None,kind='oneshot',labels=None,power=False,vol=0.7):
    cat,x,y,w,h=ROOMS[room]
    if lo is None: lo=1 if cat else 0
    interactables.append({'key':key,'room':room,'source':cat,'min':lo,'kind':kind,'label':label,'labels':labels,'files':[take(f) for f in files],
        'x':px(x+at[0]),'y':px(y+at[1]),'radius':round(math.hypot(w,h)/2*2+3,1),'volume':vol,'power':power,'say':SAY[key]})
# ops floor (by Morale level: the object appears in the art at that stage)
I('ops','arcade','Play the arcade',[('syn','','arcade-1.ogg'),('syn','','arcade-2.ogg'),('syn','','arcade-3.ogg')],(7.35,1.0),1,power=True,vol=0.55)
I('ops','pool','Pool: break',v2n('ops','ops-pool-break'),(6.5,0.95),3)
I('ops','pool-pocket','Pool: sink one',v2n('ops','ops-pool-pocket'),(6.5,1.55),3)
I('ops','bar','Crack a beer',v2n('ops','ops-bottle-open')+v2n('ops','ops-beer-pour'),(1.2,5.6),3)
I('ops','cheers','Cheers',v2n('ops','ops-cheers'),(2.2,6.0),3)
I('ops','tv','Turn on the TV',[('syn','','tv-on.ogg')],(2.0,0.45),5,power=True)
I('ops','pingpong','Ping pong',v2n('ops','ops-ping-pong-rally'),(6.6,5.6),5)
I('ops','kitchen','Cook',v2n('ops','ops-knife-chop')+v2n('ops','ops-timer-ding'),(1.6,6.85),8)
# rooms
I('trainingArea','katana','Katana drill',v2n('dojo','dojo-katana-clash'),(4.0,0.75))
I('trainingArea','archery','Archery',v2n('dojo','dojo-arrow-target'),(1.4,4.45))
I('trainingArea','spar','Spar',v2n('dojo','dojo-sparring-exchange'),(3.0,1.9))
I('lounge','whiskey','Pour a whiskey',v2n('lounge','lounge-whiskey-ice'),(5.0,0.75))
I('lounge','deal','Count the money',v2n('lounge','lounge-count-chips'),(5.0,3.6))
I('lounge','toast','Raise a glass',v2n('lounge','lounge-heavy-glasses'),(2.6,3.7))
I('lounge','cigar','Light a cigar',v2n('lounge','lounge-cigar-light'),(2.0,1.3))
I('workshop','drill','Drill',v2n('workshop','workshop-cordless-drill'),(2.3,2.7),power=True)
I('workshop','weld','Weld',v2n('workshop','workshop-arc-welding'),(5.2,2.4),power=True)
I('workshop','press','Hydraulic press',v2n('workshop','workshop-hydraulic-press'),(6.9,2.4),power=True)
I('workshop','grinder','Grind',v2n('workshop','workshop-angle-grinder'),(1.6,1.3),power=True)
I('medbay','pharma','Pharmaceuticals',v2n('medbay','medbay-chemistry-bench'),(6.9,2.6))
I('medbay','surgery','Cyberware surgery',v2n('medbay','medbay-surgical-drill-suction'),(2.6,1.45),power=True)
I('medbay','cryo','Cryotank',[('v1','Medbay-v1','05-Cryotank-Release')],(6.1,0.95),2,power=True)
I('garage','wrench','Impact wrench',v2n('workshop','workshop-impact-wrench'),(3.0,0.75),power=True)
I('garage','lift','Car lift',[('v1','Garage-v1','07-Lift-Raise'),('v1','Garage-v1','08-Lift-Lower')],(2.5,2.3),2,kind='toggle',labels=['Raise the lift','Lower the lift'],power=True)
I('studio','news','Breaking news',[('syn','','news-sting.ogg')],(1.0,0.55),power=True)
I('studio','onair','On air',[('v1','Broadcast-Studio-v1','05-On-Air')],(2.5,1.5),power=True)
I('studio','applause','Applause',[('v1','Broadcast-Studio-v1','06-Applause')],(2.5,4.15))
I('serverRoom','jackin','Jack in',[('syn','','netrun-jackin.ogg')],(3.3,2.2),power=True)
I('serverRoom','datarun','Data run',[('syn','','netrun-data.ogg')],(4.0,0.95),power=True)
I('workstation','espresso','Espresso',[('v1','Corporate-Office-v1','05-Espresso')],(3.7,0.55),power=True)
I('evidenceWall','camera','Photograph',[('v1','Evidence-Room-v1','05-Shutter')],(1.25,4.0))
I('evidenceWall','tape','Play the tape',[('v1','Evidence-Room-v1','06-Tape-Deck')],(2.4,2.4))
I('utility','sink','Sink',[('v1','Utility-Room-v1','05-Utility-Sink')],(6.6,1.5))
I('utility','breaker','Breaker box',[('v1','Utility-Room-v1','06-Breaker')],(0.8,0.55))
I('entry','knock','Knock',[('v1','Security-Entrance-v1','04-Knock')],(7.4,2.6))
I('stash','padlock','Padlock',[],(6.6,2.4),kind='lock',labels=['Unlock the padlock','Lock the padlock'])
interactables[-1]['door']='padlock'
# door sound sets: registered in Foundry as "rhq-<pack>-<key>"; paths starting "sounds/" are Foundry's own
FUT='sounds/doors/futuristic/'
DOORSND={'shutter':{'label':'Garage shutter','open':[take(('v1','Garage-v1','05-Shutter-Open'))],'close':[take(('v1','Garage-v1','06-Shutter-Close'))],'lock':FUT+'lock.ogg','unlock':FUT+'unlock.ogg','test':FUT+'test.ogg'},
 'blast':{'label':'Blast door','open':[take(('v1','Security-Entrance-v1','05-Blast-Open'))],'close':[take(('v1','Security-Entrance-v1','06-Blast-Shut'))],'lock':FUT+'lock.ogg','unlock':FUT+'unlock.ogg','test':FUT+'test.ogg'},
 'cell':{'label':'Cell door','open':[take(('v1','Lockup-v1','05-Cell-Open'))],'close':[take(('v1','Lockup-v1','06-Cell-Shut'))],'lock':'sounds/doors/jail/lock.ogg','unlock':'sounds/doors/jail/unlock.ogg','test':'sounds/doors/jail/test.ogg'},
 'cage':{'label':'Cage gate','open':[take(('v1','Storage-Cage-v1','03-Gate-Open'))],'close':[take(('v1','Storage-Cage-v1','05-Gate-Shut'))],'lock':[take(('v1','Storage-Cage-v1','06-Padlock-On'))],'unlock':[take(('v1','Storage-Cage-v1','02-Padlock-Off'))],'test':'sounds/doors/jail/test.ogg'}}
# details: now and then one of a room's small sounds plays, for players whose token is in that room (each player's own timing)
def D(key,files,lo=0,hi=None,vol=0.5,every=(50,130),area=None,at=None):
    cat,x,y,w,h=ROOMS[key] if key in ROOMS else (None,0,0,0,0)
    srcs=[syn(f[1]) if f[0]=='synth' else aud(f[0],f[1],f"detail-{f[1].lower()}.ogg") for f in files]
    cx,cy=at if at else (x+w/2,y+h/2)
    return {'key':f'det-{key}-{len(details)}','source':cat,'min':lo,'max':hi,'files':srcs,'volume':vol,'every':list(every),
            'x':px(cx),'y':px(cy),'radius':round(math.hypot(w,h)/2*2+2,1) if not area else area[1],'area':area[0] if area else [px(x),px(y),px(w),px(h)]}
details=[]
details.append(D('utility',[('Utility-Room-v1','05-Utility-Sink'),('Corridors-v1','06-Pipe-Knock')]))
details.append(D('stash',[('Storage-Cage-v1','04-Fence-Rattle'),('Storage-Cage-v1','02-Padlock-Off'),('Storage-Cage-v1','06-Padlock-On')]))
details.append(D('lockup',[('Lockup-v1','05-Cell-Open'),('Lockup-v1','06-Cell-Shut')],1))
details.append(D('workstation',[('Corporate-Office-v1','05-Espresso')],1,every=(70,160)))
details.append(D('lounge',[('Fixers-Lounge-v1','06-Pour-a-Drink'),('Fixers-Lounge-v1','05-Visitor-Knock')],1))
details.append(D('evidenceWall',[('Evidence-Room-v1','05-Shutter'),('Evidence-Room-v1','06-Tape-Deck')],1))
details.append(D('trainingArea',[('Dojo-v1','05-Meditation-Bowl')],1,every=(80,180)))
details.append(D('medbay',[('Medbay-v1','05-Cryotank-Release')],2,every=(80,180)))
details.append(D('entry',[('Security-Entrance-v1','03-Stair-Approach')],every=(70,160)))
details.append(D('studio',[('Broadcast-Studio-v1','05-On-Air')],1,every=(90,200)))
details.append(D('serverRoom',[('synth','netrun-jackin.ogg'),('synth','netrun-data.ogg')],1,every=(45,110)))
details.append(D('ops',[('Corridors-v1','06-Pipe-Knock')],0,2,vol=0.4))
_,ox_,oy_,ow_,oh_=ROOMS['ops']
for (cx,cy,ax,ay,aw,ah) in [(12,cy_t,0,R,16+2*R,C),(12,cy_b,0,3*R+C,16+2*R,C),(cx_l,12,8,R,C,2*R+2*C),(cx_r,12,8+2*R-C,R,C,2*R+2*C)]:
    details.append(D('ops',[('Corridors-v1','04-Passing-Boots'),('Corridors-v1','05-Distant-Door'),('Corridors-v1','06-Pipe-Knock')],vol=0.4,every=(60,150),area=([px(ax),px(ay),px(aw),px(ah)],12),at=(cx,cy)))
    details[-1]['source']=None; details[-1]['key']=f'det-corridor-{len(details)}'

POWER={'sound':aud('Utility-Room-v1','06-Breaker','breaker.ogg'),'x':px(ux+uw/2),'y':px(uy+uh/2),'radius':120,'volume':0.9,'delayMs':700}

# ---- hotspots ----
_,exx,exy,_,_=ROOMS['entry']; _,sx,sy,sw,sh=ROOMS['stash']
hot=[{'key':'stairs','x':px(exx+5.65)+px(1.55)//2,'y':px(exy+2.3)+int(0.45*S),'action':'scene','label':'Stairs up','returnLabel':'Stairs down'},
     {'key':'stash','x':px(sx+0.2)+int(6.8*S),'y':px(sy+0.3)+int(0.25*S),'action':'hqActor','label':'Crew stash'},
     {'key':'vote','x':px(ROOMS['ops'][1]+7.45),'y':px(ROOMS['ops'][2]+1.0),'action':'vote','label':'Facility vote'}]
# Enter base: where a player's token arrives (inside the entry, at the top of the stairs), the entry room to search for a
# free square in, and the stairwell below the blast door to keep out of. Art: entry tile px.
ARRIVAL={'x':px(nx_)+984,'y':px(ny_)+264,'area':[px(nx_),px(ny_),px(8),px(R)],'avoid':[[px(nx_)+819,px(ny_)+338,236,430]]}

# Button spots Lawless set by dragging on the test copy (2026-12-20): scene px of the button centre, by key
# (act-<activity>, int-<interactable>, hot-<hotspot>). They win over the positions worked out above.
SPOTS={"act-garage":[123,1648],"act-lockup":[2308,2873],"act-lounge":[3780,2073],"act-medbay":[2797,680],"act-studio":[1790,3039],"act-utility":[928,2852],"act-workshop":[663,471],"act-workstation":[2104,464],"hot-stairs":[3627,3264],"hot-stash":[1923,2405],"int-applause":[1531,3235],"int-arcade":[2465,1156],"int-archery":[878,2466],"int-bar":[1517,1672],"int-camera":[2787,1523],"int-cheers":[1603,1857],"int-cigar":[3031,1979],"int-cryo":[3498,278],"int-datarun":[1794,137],"int-deal":[3463,2357],"int-drill":[219,402],"int-grinder":[403,213],"int-jackin":[1651,280],"int-katana":[687,1826],"int-knock":[3726,3086],"int-lift":[658,1254],"int-news":[1442,2890],"int-onair":[1502,2992],"int-padlock":[2437,2468],"int-pharma":[3759,464],"int-pingpong":[2285,1766],"int-pool":[2259,1285],"int-pool-pocket":[2266,1055],"int-press":[1020,436],"int-sink":[1014,2934],"int-spar":[291,2048],"int-surgery":[3181,272],"int-tape":[3036,1238],"int-tv":[1630,1070],"int-weld":[1038,139],"int-whiskey":[3581,1836],"int-wrench":[695,1077]}
for _pre,_lst in (('act-',activities),('int-',interactables),('hot-',hot)):
    for _d in _lst:
        if _pre+_d['key'] in SPOTS: _d['x'],_d['y']=SPOTS[_pre+_d['key']]
_unused=set(SPOTS)-{pre+d['key'] for pre,l in (('act-',activities),('int-',interactables),('hot-',hot)) for d in l}
assert not _unused, _unused

pack={'id':'last-haiku','name':'Basement HQ','version':'2.7.0','format':2,'alarm':'alarm.ogg','emblems':EMBLEMS,
 'grid':{'size':S,'distance':2,'units':'m'},'width':Ww,'height':Hh,
 'environment':{'darknessLevel':0.6,'globalLight':False,'tokenVision':True,'fogExploration':True,'night':0.2,'emergency':0.85,'blackout':0.97},
 'tiles':tiles,'lights':lights,'walls':walls,'sounds':sounds,'activities':activities,'interactables':interactables,'doorSounds':DOORSND,'arrival':ARRIVAL,'details':details,'power':POWER,'hotspots':hot}
json.dump(pack,open(OUT+'pack.json','w'),indent=1)
print(len(tiles),'tiles',len(lights),'lights',len(walls),'walls',len(sounds),'sounds'); 
tot=sum(os.path.getsize(OUT+f) for f in os.listdir(OUT)); print('pack MB',round(tot/1e6,1), len(os.listdir(OUT)),'files')
