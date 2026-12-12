"""Guest silhouettes. +Z up, -Y forward. Limbs use local pivots, in metres."""
traveling={}
for line in (base/'scripts/invasion/visitors.txt').read_text('utf8').splitlines():
    if not line or line.startswith('#'):continue
    key,host,family,motif,el,baseCol,coatCol,trimCol,style,*rest=line.split()
    traveling[key]=(family,motif,baseCol,coatCol,trimCol,style)

def visitorModel():
    global clan,look,actionStyle,altitude
    clan,look,c,d,g,actionStyle=traveling[kind]
    rng.seed(sum(ord(k) for k in kind))
    ink='121325';ivory='fff0ca'
    humanoid=clan=='person' or look=='golem'
    floating=look in ('oracle','eye','maw','golem')
    biped=look in ('sentinel','mason','dancer')
    mammal=clan=='mammal'
    large=look in ('bear','mason','golem')
    eyeColor='ffdc83' if clan=='mammal' else g
    tall=look=='stag'
    tort=look=='tortoise'
    hydra=look=='hydra'
    altitude=1.35 if floating else 1.01 if biped or large else 1.23 if tall else .86 if mammal else .54
    h=altitude
    B=bone('B','root',(0,0,h))
    def ball(n,p,r,color,k=12,sh=0):
        oval(n,p,r,color,k,steps(max(4,k//2)),sh)
    def lens(n,p,r,col):
        ball(n,p,(r,r*.81,r),col,9,1)
    def thornset(n,a,b,w,color,drift=(0,0,.055)):
        a,b=V(a),V(b)
        spine(n,[a,a.lerp(b,.46)+V(drift),b],w,color,7,8)
    def band(n,p,a,b,r,col,hor=True):
        p=V(p)
        count=steps(24)
        loop=[p+V((a*cos(2*pi*i/count),b*sin(2*pi*i/count) if hor else 0,0 if hor else b*sin(2*pi*i/count))) for i in range(count+1)]
        tube(n,loop,[r]*len(loop),col,6,axis=(0,0,1) if hor else (0,1,0),metal=1)
    def limb(n,A,F,r,R,col,trim=True):
        a,b=V(A),V(F);t=(b-a).normalized()
        tube(n,[a,a.lerp(b,.19),a.lerp(b,.72),b],[r*.79,r,R,R*.85],col,12)
        if trim:
            for f in ([.69,.81] if not lod else [.75]):
                p=a.lerp(b,f)
                tube(n,[p-.014*t,p+.014*t],[R*1.1,R*1.092],g,10,metal=1)
    def plate(n,a,b,w,col,normal=(0,-1,0),axis=(1,0,0),rise=.087):
        a,b=V(a),V(b);e=V(axis).normalized();N=V(normal).normalized()
        def point(t,x):
            return a.lerp(b,t)+w*e*x*(.025+.975*sin(pi*(.13+t*.87))**.544)+N*(rise*(1-abs(x)**1.22)*sin(pi*(.08+t*.92)))
        def surface(t,u):
            x=u*2-1
            return point(t,x),g if abs(x)<.02 or abs(x)>.992 else col,.62+.46*t+.117*cos(11*x)
        grid(n,steps(7),max(4,steps(8)//2*2),surface,N)
        if not lod:
            for s in [-1,1]:seam(n,[point(t,s*.94) for t in [0,.23,.57,.79,.994]],.008,g)
    def loft(n,rows,cols,wide=20,vertical=False):
        # positions and radii per section; each strip shares its boundary vertices.
        nr=len(rows)-1
        def shell(t,u):
            idx=min(nr-1,int(t*nr));k=t*nr-idx
            v,a,r,z=[rows[idx][i]*(1-k)+rows[idx+1][i]*k for i in range(4)]
            theta=2*pi*u
            p=V((r*cos(theta),a+z*sin(theta),v)) if vertical else V((r*cos(theta),v,a+z*sin(theta)))
            return p,cols(t,u,sin(theta)),.76+.244*sin(pi*u*2)+.053*cos(theta*9)
        grid(n,nr,steps(wide),shell,V((-1,0,0)),0,True)
    def eye(n,o,s,r=.056):
        p=V(o);q=V((s*.22,-.96,.14))
        for distance,f,col in [(0,1.42,ink),(.62,.96,eyeColor),(1.02,.58,ink),(1.38,.227,'ffffff')]:
            lens(n,p+q*r*distance+V((0,0,.021 if f<.3 else 0)),r*f,col)
    if humanoid:
        # Upright pelvic block, floating ribs and separate clavicle bridge.
        bulky=look in ('mason','golem')
        w=.57 if bulky else .39 if look=='sentinel' else .296
        chest=bone('thorax',B,(0,0,h+.045))
        ball(B,(0,.014,h),(.31,.199,.174),c)
        loft(chest,[(h-.03,0,.21,.156),(h+.16,0,w*.56,.195),(h+.418,0,w,.26),(h+.575,0,w*.975,.2),(h+.668,0,.136,.124)],lambda t,u,v:d if t>.52 else c,18,True)
        for j in range(3):
            z=h+.095+j*.129
            plate(chest,(0,-.235,z+.226),(0,-.268,z-.061),w*(.54+.135*j),d if j==2 else c)
        band(B,(0,0,h+.032),.309,.216,.035,g)
        neck=bone('pillar',chest,(0,0,h+.59))
        limb(neck,pos(neck),(0,0,h+.826),.138,.111,c)
        H=V((0,-.066,h+.891))
        head=bone('head',neck,H)
        def at(x,y,z):return H+V((x,y,z))
        ball(head,H,(.245,.208,.295),c,16)
        ball(head,at(0,-.087,-.038),(.197,.18,.226),ink,16)
        for s in [-1,1]:
            # Slit of light behind a hard sculpted mask.
            seam(head,[at(.032*s,-.269,-.022),at(.097*s,-.256,-.002),at(.169*s,-.205,.034)],.025,g,9)
            plate(head,at(.18*s,-.11,.188),at(.045*s,-.228,-.244),.078,d,(s*.46,-1,0),(s*.775,.44,-.471))
            if look=='dancer':
                for j in range(3):
                    plate(head,at(.098*s,0,.036),at((.39+.063*j)*s,.031,.483-.209*j),.103,g if j==1 else d,axis=(.6,0,-s*.8))
            elif look=='oracle':
                thornset(head,at(.152*s,-.012,.083),at(.322*s,.037,.64),.122,d)
            elif look=='mason':
                if s==1:band(head,at(0,0,.068),.242,.212,.026,g)
                ball(head,at(.216*s,-.029,0),(.072,.111,.103),g,9)
            else:
                thornset(head,at(.166*s,-.006,.113),at(.442*s,.075,.403),.114,g,(.091*s,0,-.052))
                for j in range(3):plate(head,at(.116*s,.054,.074-j*.074),at(.337*s,.087,-.132-j*.092),.091,c,axis=(s*.71,0,.59))
        if look in ('oracle','dancer'):band(head,at(0,.174,.13),.486,.482,.017,g,False)
        if look=='golem':
            H=V((0,-.312,h+.431))
            band(chest,H,.24,.237,.053,g,False)
            lens(chest,H,.191,ink);lens(chest,H+V((0,-.121,0)),.095,g)
        else:
            plate(head,at(0,-.211,.23),at(0,-.286,-.13),.075,d)
            lens(head,at(0,-.263,.114),.044,g)
            lens(chest,(0,-.363,h+.463),.082,g)
        for j in range(10):
            a=2*pi*j/10;N=V((sin(a),-cos(a),0));W=V((cos(a),sin(a),0))
            p=V((.288*sin(a),-.193*cos(a),h))
            coat=bone('cloth%d'%j,B,p)
            hem=1.03 if look=='oracle' else .68 if look=='dancer' else .39 if look=='sentinel' else .29
            p1=p+N*(.29 if not bulky else .13)+V((0,.186,-hem*(.865-.22*cos(a))))
            plate(coat,p,p1,.164 if not bulky else .154,c if j%2 else d,N,W)
            if look in ('oracle','dancer'):lens(coat,p1,.039,g)
        for s in [-1,1]:
            A=V((s*w,.014,h+.509));K=V((s*(w+.207),-.042,h+.128));F=V((s*(w+.384),-.321,h+.256 if look=='oracle' else h-.156))
            if look=='dancer':K.x*=1.21;F.x*=1.47;K.z+=.14;F.z+=.415*s+.276
            if look=='golem':A.x*=1.27;K.x*=1.32;F.x*=1.12;F.z-=.28
            arm=bone('upper%d'%s,chest,A);fore=bone('lower%d'%s,arm,K);palm=bone('hand%d'%s,fore,F)
            R=.207 if bulky else .119
            limb(arm,A,K,R,R*.73,c);limb(fore,K,F,R*1.11,R*.84,d)
            ball(arm,A,(R*1.53,R*1.21,R*1.428),d,12)
            for j in range(3):
                plate(arm,A+V((0,-R,.159-.075*j)),A+V((s*(.357-.049*j),-R*.54,.056-.12*j)),R*.84,d if j!=1 else c,(s*.29,-1,.29),(0,.23,1))
            ball(fore,K,(R*.927,R*.801,R*.86),c)
            ball(palm,F,(R,R*.81,R),c)
            for j in range(4):
                start=F+V(((j-1.5)*.38*R,-R*.36,-.046))
                end=start+V(((j-1.5)*.072*R,-R*.31,-R*(.831+.23*sin(j))))
                limb(palm,start,end,R*.233,R*.161,d,False)
                thornset(palm,end,end+V((0,R*.39,-R*.25)),R*.146,g)
            limb(palm,F+V((-s*.078,0,.026)),F+V((-s*R,-R*.78,-.055)),R*.29,R*.227,d,False)
            if look in ('oracle','dancer'):
                for j in range(3):
                    n=bone('sleeve%d_%d'%(s,j),fore,K)
                    plate(n,K+V((0,.027*j,.02)),K+V((s*(.21+.22*j),.284,-.86+.132*j)),.139,d if j%2 else c,axis=(1,0,.3*s))
            if biped:
                A=V((s*.169,.024,h));K=V((s*.235,-.118,.539));F=V((s*.267,.026,.155))
                thigh=bone('thigh%d'%s,B,A);shin=bone('shin%d'%s,thigh,K);foot=bone('foot%d'%s,shin,F)
                limb(thigh,A,K,.145,.12,c,False);limb(shin,K,F,.152,.095,c)
                plate(shin,K+V((0,-.13,.1)),F+V((0,-.091,-.014)),.132,d)
                ball(foot,F+V((0,-.082,-.042)),(.124,.213,.112),c)
                seam(foot,[F+V((s*.11,-.034,-.036)),F+V((s*.064,-.217,-.044)),F+V((0,-.281,-.082))],.024,g)
            elif look=='golem':
                for j in range(4):
                    p=V((s*.271,.063,h-.213-.145*j))
                    block=bone('fragment%d_%d'%(s,j),B,p)
                    ball(block,p,(.21-.031*j,.18-.022*j,.109),d,7)
        return

    if look in ('eye','maw'):
        face=bone('head',B,(0,-.195,h))
        ball(B,(0,.066,h),(.716,.624,.693),d,18)
        ball(face,(0,-.287,h),(.652,.486,.641),c,16)
        band(face,(0,-.579,h),.558,.563,.055,d,False)
        ball(face,(0,-.584,h),(.523,.266,.533),ink,16)
        if look=='eye':
            for r,y,col in [(.446,-.727,g),(.361,-.803,d),(.261,-.876,c),(.137,-.953,ink)]:
                ball(face,(0,y,h),(r,.095,r if col!=ink else .239),col,16,1)
            lens(face,(.12,-1.021,h+.132),.051,ivory)
            for k in range(2):band(B,(0,0,h),.954+.17*k,.81+.153*k,.019,g,k==0)
        for j in range(12):
            a=2*pi*j/12;N=V((sin(a),0,cos(a)))
            p=V((0,-.532,h))+N*.569
            jaw=bone('petal%d'%j,face,p)
            plate(jaw,p,p+N*(.544 if j%2 else .376)+V((0,.346,0)),.212,c if j%2 else d,axis=(cos(a),0,-sin(a)))
            if look=='maw':
                for f in [a-.127,a+.127]:
                    n=V((sin(f),0,cos(f)))
                    q=V((0,-.621,h))+n*.475
                    thornset(jaw,q,q-n*(.201+.094*(j%2))+V((0,-.267,0)),.093,ivory,(0,-.114,0))
            elif not j%2:lens(jaw,p+N*.19+V((0,-.061,0)),.073,g)
        for j in range(6):
            a=pi*j/3+.51;parent=B;R=V((cos(a),0,.764*sin(a)))
            p=V((0,.07,h))+R*.417
            for i in range(6):
                n=bone('tendril%d_%d'%(j,i),parent,p)
                t=(i+1)/6
                q=V((0,.061+.42*sin(4*t+j),h-.31*t))+R*(.407+t*1.21)+V((.172*sin(j+t*4),0,.21*sin(j+t*6)))
                limb(n,p,q,.13-.087*t,.114-.087*t,c if i%2 else d,not i%2)
                if i==5:lens(n,q,.074,g)
                p=q;parent=n
        return
    serpent=look=='cobra'
    heavy=look in ('bear','hydra','sail','tortoise')
    w=.47 if heavy else .284 if mammal else .35
    if serpent:
        for i in range(3):
            p=[(.95*cos(a*.28)*(1-i*.162),.34+.74*sin(a*.28)*(1-i*.16),.182+.21*i+.056*sin(a*.84)) for a in range(24)]
            for j in range(4):
                coil=bone('coil%d'%(i*4+j),B,p[j*6])
                tube(coil,p[j*6:j*6+7],[.183-i*.024]*len(p[j*6:j*6+7]),d if i==1 else c,14)
                if not lod:seam(coil,[V(q)+V((0,0,.183-i*.024)) for q in p[j*6:j*6+7]],.018,g)
        limb(B,(0,.1,h),(0,-.25,h+.09),.27,.214,c)
    else:
        deep=.34 if mammal else .262
        intro=.086 if look=='wolf' else 0
        rows=[(-.988,h+.026,.068,.101),(-.766,h+.023+intro,w*.861,deep*1.04),(-.55,h,w*1.06,deep*1.23),(-.23,h,w,deep*1.084),(.122,h+.028,w*.93,deep*.814),(.478,h+.018,w*.973,deep*.96),(.71,h,w*.851,deep*.83),(.874,h,.06,.096)]
        loft(B,rows,lambda t,u,s:ivory if s<-.72 and not heavy else c if s<-.21 or heavy else d,24)
        for s in [-1,1]:
            for j in [0,1]:
                side=s*(.24 if mammal and not large else w*.8)
                A=V((side,[-.51,.544][j],h+.048))
                K=V((side*(1.05 if mammal else 2.03),A.y+(.107 if j==0 else -.143),h*.592))
                ankle=V((side*(1.117 if mammal else 2.28),A.y+(-.038 if j==0 else .12),.18 if not tall else .246))
                toe=V((ankle.x,ankle.y-.049,.097))
                prefix='%d_%d'%(s,j)
                upper=bone('haunch'+prefix,B,A)
                lower=bone('calf'+prefix,upper,K)
                wrist=bone('ankle'+prefix,lower,ankle)
                foot=bone('paw'+prefix,wrist,toe)
                R=.19 if heavy else .094 if tall else .125
                ball(upper,A,(R*1.11,R*1.29,R*1.42),d,11)
                limb(upper,A,K,R*1.23,R*.76,d,False)
                limb(lower,K,ankle,R*.811,R*.478,c,True)
                limb(wrist,ankle,toe,R*.48,R*.5,c,False)
                ball(foot,toe,(R*.797,R*.973,.096),c,10)
                for digit in ([-1,1] if tall else [-1,0,1]):
                    start=toe+V((digit*R*.46,-.057,-.019))
                    end=start+V((digit*.032,-.158,-.058))
                    if tall:ball(foot,start,(.041,.097,.077),g,7)
                    else:thornset(foot,start,end,.052,ivory if mammal else g,(0,-.03,.012))
                if mammal:
                    for k in range(3):
                        start=A+V((s*.72*R,-.121,.125-k*.101))
                        plate(upper,start,start+V((s*.115,.271,-.186)),.084,d if k%2 else c,(s,0,0),(0,.44,.91))
            if look=='cat':
                for j in range(10):
                    y=-.588+j*.128
                    p=V((s*w*.956,y,h+.064+.12*sin(j*1.69)))
                    ball(B,p,(.027,.05,.046),ink,7)
            if look=='bear':
                for j in range(6):
                    p=V((s*.249,-.451+j*.081,h+.309))
                    plate(B,p,p+V((s*.31,.256,-.227)),.168,c if j%2 else d,(s,0,.35),(0,1,0))
        parent=B
        length=6 if mammal else 9
        p=V((0,.685,h+.06))
        for i in range(length):
            n=bone('streamer%d'%i,parent,p);t=(i+1)/length
            q=V((.275*sin(3.6*t),.7+t*(.34 if look=='bear' or tort else .62 if tall else 1.31),h+.055+(.42*sin(t*5) if look=='cat' else -.31*t if mammal else -.253*t)))
            R=(.142 if mammal else .294)*(1-.87*t)
            if look=='wolf':R+=.12*sin(t*pi)
            limb(n,p,q,R*1.23,R,c if look=='cat' and i%2 else d,False)
            if not mammal:thornset(n,q,q+V((0,.16,.139)),R*.37,g)
            if look=='wolf' and i<5:
                for s in [-1,1]:
                    plate(n,p,q+V((s*.216,.165,-.06)),.111,c if i%2 else d,(s,0,.21),(0,0,1))
            p=q;parent=n
        if tort:
            ball(B,(0,0,h+.158),(.84,.961,.534),c,19)
            band(B,(0,0,h+.182),.837,.958,.058,g)
            for j in range(12):
                a=j*pi/6;N=V((sin(a),cos(a),0))
                plate(B,(0,0,h+.669),V((0,0,h+.225))+N*.985,.229,d if j%2 else c,N+V((0,0,.78)),(cos(a),-sin(a),0),.232)
            ball(B,(0,0,h+.661),(.33,.405,.133),d)
            band(B,(0,0,h+.723),.288,.355,.022,g)
        if look in ('sail','drake'):
            for j in range(10):
                t=j/9;y=-.734+t*1.712
                p=V((0,y,h+.202))
                tip=p+V((0,.307,.188+(.86 if look=='sail' else .457)*sin(t*pi)))
                thornset(B,p,tip,.117,g if j%2 else d)
                if look=='sail':plate(B,p,tip,.191,d,(1,0,0),(0,1,0))
                else:
                    for s in [-1,1]:thornset(B,p,p+V((.44*s,.15,.32)),.132,c)
    for idx in ([-1,0,1] if hydra else [0]):
        prefix=str(idx)
        parent=B;num=7 if serpent or hydra else 4 if tall else 2
        p=V((0,-.169 if serpent else -.559,h+.046))
        for j in range(num):
            t=(j+1)/num
            n=bone('spinal'+prefix+'_'+str(j),parent,p)
            if serpent:q=V((.12*sin(t*5),-.188-.33*sin(2*t),h+t*1.718))
            elif hydra:q=V((idx*(.77*t+.174*sin(t*pi)),-.56-.58*t+.13*abs(idx),h+t*(1.56-.272*abs(idx))))
            else:q=V((0,-.525-.495*t,h+t*(.816 if tall else .293 if mammal else .112)))
            R=.166 if hydra else .194 if serpent else .27 if heavy else .185
            limb(n,p,q,R*1.145,R,c if j%2 else d,False)
            if serpent or hydra:
                ball(n,p,(R*1.07,R*1.063,R),d,11)
                ball(n,p+V((0,-R*.813,0)),(R*.85,.066,.149),g if j%2 else d,10)
            if serpent and j>2:
                for s in [-1,1]:
                    z=.211+.467*sin(pi*(j-3)/4)
                    hood=bone('veil%d_%d'%(s,j),n,p)
                    plate(hood,p,p+V((s*z,.074,.351)),.266,d if j%2 else c,axis=(0,0,1))
                    if j==5:
                        lens(hood,p+V((s*.445,-.065,.216)),.108,g)
                        lens(hood,p+V((s*.445,-.147,.216)),.056,ink)
            if mammal or hydra:
                for s in [-1,1]:
                    for a in range(3):
                        f=p+V((s*R*.54,.071,.04+a*.081))
                        plate(n,f,f+V((s*.22,.284,-.188+.108*a)),.101,c if a%2 else d,(s,0,.01),(0,.16,1))
            parent=n;p=q
        H=p;head=bone('head'+(prefix if idx else ''),parent,H)
        def at(x,y,z):return H+V((x,y,z))
        R=.347 if look=='bear' else .267 if mammal else .244
        ball(head,H,(R,R*1.21,R*.951),d,16)
        length=.634 if look in ('drake','sail') else .446 if tall or look=='wolf' else .363
        jaw=bone('mouth'+prefix,head,at(0,-.104,-.076))
        limb(head,at(0,-.091,-.019),at(0,-length,-.052),R*.708,R*.554,d,False)
        ball(jaw,at(0,-length*.693,-.154),(R*.613,length*.466,.077),ivory if mammal else c)
        if mammal:
            ball(head,at(0,-length-.032,-.039),(R*.416,.085,.071),ink,11,1)
        else:
            for s in [-1,1]:
                for j in range(4):
                    q=at(s*R*.511,-length*(.456+j*.151),-.136)
                    thornset(head,q,q+V((0,-.011,-(.123 if serpent and j==3 else .059))),.029,ivory,(0,0,0))
        for s in [-1,1]:
            eye(head,at(s*R*.711,-R*.814,.052),s,R*.187)
            seam(head,[at(s*.058,-R,.12),at(s*R*.673,-R*.887,.14),at(s*R*1.15,-.025,.11)],.029,c)
            if mammal:
                A=at(s*R*.62,.078,.136);ear=bone('ear%d'%s,head,A)
                if look=='bear':
                    ball(ear,A+V((s*.071,0,.128)),(.134,.078,.127),c)
                    ball(ear,A+V((s*.078,-.057,.123)),(.077,.047,.076),d)
                else:
                    end=at(s*(.546 if tall else .346),.164,.366 if tall else .511)
                    plate(ear,A,end,.113,c);plate(ear,A+V((0,-.041,0)),end+V((0,-.021,-.029)),.063,ivory)
                if tall:
                    pts=[at(s*.135,0,.144),at(s*.206,.018,.472),at(s*.499,.139,.736),at(s*.765,.183,1.064)]
                    spine(head,pts,.091,g,16,10)
                    for j in range(3):
                        root=pts[1].lerp(pts[2],j*.46)
                        thornset(head,root,root+V((s*.058,-.279,.265+.074*j)),.052,g)
                    if s==1:lens(head,at(0,-.237,.166),.045,g)
                for j in range(3):
                    p=at(R*.824*s,.053,.116-j*.093)
                    plate(head,p,p+V((s*.179,.178,-.12-.048*j)),.097,d if j%2 else c,(s,0,0),(0,0,1))
                    if look=='cat':seam(head,[at(.105*s,-.336,-.062),at(.21*s,-.358,-.053),at(.364*s,-.308,-.119+.042*j)],.009,ivory)
            elif hydra or look=='drake':
                thornset(head,at(.12*s,0,.12),at(.395*s,.264,.47),.09,g)


def visitorPose(n,clip,t):
    # Plant the load-bearing limbs before moving the head, hands and cloth.
    u=2*pi*t;sign=-1 if '-' in n else 1;walk=clip in ('Walk','Run','Follow')
    turn=sin(u);breath=sin(u+.18)
    peak={'Slash':.57,'Cross':.45,'Heavy':.57,'E':.57,'R':.57,'Q':.36}.get(clip)
    def pulse(t0):return math.exp(-((t-t0)/.099)**2) if .018<t<.981 else 0
    strike=pulse(peak) if peak else 0
    if clip=='Cross' and sign==1:strike=pulse(.67)
    if clip=='Slash' and sign==1:strike*=.21
    if clip=='Q':strike+=pulse(.57)+pulse(.79)
    wind=sin(pi*min(1,t/(peak*.787)))**2 if peak else 0
    fall=min(1,t*1.47)**2 if clip=='Down' else 0
    jump=sin(pi*t)**2 if clip in ('Jump','Call','Cheer') else 0
    dip=sin(pi*t)**2 if clip in ('Land','Feed','Recall','Break') else 0
    flinch=sin(t*pi)*(1-t) if clip in ('Hit','Break','Stagger') else 0
    q=V((0,0,0))
    def rot(x=0,y=0,z=0):return q,Euler((x,y,z)).to_quaternion()
    if n=='B':
        q,r=pose(n,clip,t)
        if look in ('eye','maw','golem','oracle'):q.z+=.113*turn
        if fall:
            q.z=-(altitude-(.52 if look in ('eye','maw') else .291))*fall
            return rot(-.78*fall,.43*fall,0)
        if actionStyle=='spin' and clip in ('E','Q'):return rot(.086*turn,0,2*pi*t*t*(3-2*t))
        if clan=='reptile' and look!='cobra':q.z*=.59
        return q,r
    if n=='thorax':return rot(-.037*breath+.184*wind-.31*strike+.35*flinch,.1*turn if walk else 0,.118*turn+.34*wind-.281*strike)
    if n.startswith('head'):return rot(.054*turn-.36*dip+.194*strike+.167*flinch,.045*breath,(.49 if clip=='Patrol' else .092)*turn)
    if n.startswith('spinal'):
        i=int(n.split('_')[1])
        amp=.023 if look in ('hydra','cobra') else .043
        return rot(amp*breath+.056*wind-.087*strike-.093*dip,.018*sin(u-i*.36),amp*sin(u-i*.26+sign))
    if n.startswith('mouth'):return rot(.084+.05*turn+.748*strike+.194*wind)
    if n.startswith('ear'):return rot(.176*sin(u+sign),.134*sign*wind,.094*turn)
    if n.startswith('upper'):
        swing=.36*sign*turn if walk else .076*breath
        salute=.81*jump+.294*wind
        return rot(swing+.413*wind-1.106*strike-.82*salute,sign*(-.186-.39*salute+.072*turn),-sign*.18*strike)
    if n.startswith('lower'):return rot(-.136-.34*wind-.23*strike-.134*turn,sign*.174*turn,sign*.125*turn)
    if n.startswith('hand'):return rot(.27*turn+.18*strike,.23*turn*sign,.196*wind)
    if n.startswith(('cloth','sleeve','fragment')):
        i=int(n.split('_')[-1]) if '_' in n else int(n[5:])
        return rot(.111*sin(u-i*.41)+.232*wind-.21*strike,.112*turn*sign,.071*turn+.17*strike)
    if n.startswith(('haunch','calf','ankle','paw','thigh','shin','foot')):
        leg=int(n.split('_')[1]) if '_' in n else 0
        phase=u+pi*(int(sign<0)+leg)
        swing=sin(phase) if walk else 0;lift=max(0,cos(phase)) if walk else 0
        if n.startswith(('haunch','thigh')):return rot(.43*swing-.126*lift-.29*jump+.212*wind-.181*strike,.11*sign*jump)
        if n.startswith(('calf','shin')):return rot(.589*lift+.592*jump-.31*wind+.243*strike)
        if n.startswith('ankle'):return rot(-.187*lift)
        return rot(-.394*swing-.31*lift-.19*jump+.101*wind)
    if n.startswith('streamer'):
        i=int(n[8:]);return rot(.053*sin(u-i*.43),.026*turn,(.184 if walk else .084)*sin(u-i*.56)+.078*strike)
    if n.startswith('tendril'):
        a,i=map(int,n[7:].split('_'));v=sin(u-i*.47+a)
        return rot(.137*v+.116*cos(a)*strike,.082*v,.15*cos(u-a-i*.24)+.127*wind)
    if n.startswith('petal'):
        a=int(n[5:])*pi/6;f=.147*breath+.331*wind-.49*strike
        return rot(f*cos(a),0,-f*sin(a))
    if n.startswith('veil'):return rot(.071*turn,sign*(.103*turn+.27*strike),sign*.135*wind)
    if n.startswith('coil'):return rot(.018*sin(u+int(n[4:])),.018*turn)
    return rot()

