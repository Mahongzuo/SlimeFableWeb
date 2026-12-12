"""Independent harbour guide. Coordinates in metres, beak points down the Y axis."""
gullClips=dict(Idle=1.6,Glide=2.4,Bank=2.4,Brake=1.6,Look=2.4)
def gull():
    white='fffdf4';silver='d8e6ef';pale='eef4fa';storm='8099b0';slate='667e9b'
    ink='152235';primary='233449';ochre='e89b25';butter='ffe096'
    b=bone('B','root',(0,0,.63));h=bone('head',b,(0,-.314,.696))
    # Closed, tapered contours from the nape to the keel. Ridge widths vary independently.
    def loft(n,rows,dorsal,ventral,k=32,m=18,metal=0):
        def surface(t,u):
            v=path([(row[0],row[1],row[2]) for row in rows],t)
            H=path([(0,row[3],0) for row in rows],t).y
            theta=2*pi*u
            c=cos(theta)
            p=(v.z*sin(theta)*(1-.06*c),v.x,v.y+c*H)
            return p,(dorsal if c>.35 else ventral),.85+.145*(.5+.5*c)
        grid(n,m,k,surface,V((0,0,-1)),metal,True)
    loft(b,[(-.418,.664,.003,.003),(-.321,.65,.122,.135),(-.182,.622,.164,.161),(-.008,.622,.17,.152),(.18,.626,.14,.11),(.352,.64,.081,.058),(.456,.65,.003,.003)],storm,pale,36,29)
    loft(h,[(-.582,.706,.004,.004),(-.541,.72,.087,.079),(-.458,.735,.122,.11),(-.374,.718,.126,.112),(-.29,.69,.097,.084),(-.249,.677,.002,.002)],white,pale,36,24)
    # Curved bill, separate lower jaw and a vermilion gonys spot.
    jaw=bone('jaw',h,(0,-.518,.691))
    loft(h,[(-.757,.675,.0008,.001),(-.738,.696,.019,.018),(-.699,.712,.024,.018),(-.622,.716,.036,.021),(-.552,.723,.053,.038),(-.519,.721,.014,.024)],'ffcf49',ochre,18,20)
    loft(jaw,[(-.737,.673,.001,.002),(-.699,.685,.022,.014),(-.663,.683,.027,.016),(-.597,.685,.033,.018),(-.532,.687,.042,.022),(-.503,.686,.001,.002)],'e4a022','ffc145',16,16)
    for s in [-1,1]:
        def P(x,y,z):return V((x*s,y,z))
        seam(h,[P(.077,-.516,.695),P(.046,-.569,.7),P(.033,-.633,.697),P(.025,-.696,.694),P(.012,-.747,.675)],.0036,'74401d',13)
        oval(jaw,P(.026,-.673,.678),(.0035,.019,.011),'f15527',12,8)
        oval(h,P(.038,-.61,.723),(.0028,.014,.004),'9d5825',12,6)
        # Fine concentric orbital skin, glass pupil and a highlight on the upper iris.
        for x,y,z,r,c,m in [(.096,-.494,.752,.034,'ede5cf',0),(.103,-.492,.75,.028,'b05e34',0),(.107,-.492,.75,.0255,ink,1),(.112,-.494,.75,.021,'edb24b',1),(.118,-.496,.751,.0155,'0c1420',1),(.128,-.502,.759,.0048,'ffffff',1)]:
            oval(h,P(x,y,z),(.59*r,r,.96*r),c,32,16,m)
        seam(h,[P(.092,-.524,.757),P(.104,-.508,.779),P(.114,-.476,.783),P(.125,-.435,.767)],.008,white,10)
        seam(h,[P(.105,-.512,.729),P(.114,-.478,.72),P(.115,-.436,.723)],.0048,silver,10)
    def plume(n,A,B,width,col,light,edge=None,bend=.02,roll=.11):
        a,c=V(A),V(B);axis=(c-a).normalized();w=V((-axis.y,axis.x,0)).normalized();N=axis.cross(w).normalized()
        def point(t,v):
            widthAt=width*(.16+.84*max(0,sin(pi*t**1.54))**.54)*(1-.93*t**25)
            return a.lerp(c,t)+w*(v*widthAt)+N*(bend*4*t*(1-t)+widthAt*(.16*(1-v*v)+v*roll))
        def layer(t,f):
            v=f*2-1
            base=edge if edge and t>.84 else light if abs(v)<.04 else col
            return point(t,v),base,.716+.294*t+.048*sin(pi*f*4+t*12)+.058*abs(v)
        grid(n,13,8,layer,N)
        seam(n,[point(t,0) for t in [.06,.31,.52,.74,.958]],min(.0027,width*.05),light,9)
    # Twelve rectrices form a shallow, cambered fan. Trailing feet are tucked under the tail.
    for s in [-1,1]:
        tail=bone('fan%d'%s,b,P(.029,.213,.641))
        for i in range(6):
            f=(i+.5)/6
            plume(tail,P(.065*f,.187,.627),P(.19*f,.593-.046*f*f,.647+.036*f*f),.041,silver if i%2 else pale,white,white,.023,-s*.24)
        leg=bone('feet%d'%s,b,P(.064,.074,.54))
        rod(leg,P(.064,.074,.54),P(.057,.184,.474),.021,'d6894c')
        seam(leg,[P(.057,.184,.474),P(.058,.23,.482),P(.068,.289,.499)],.012,ochre,8)
        for i in [-1,0,1]:
            spine(leg,[P(.068,.277,.502),P(.066+i*.013,.31,.495),P(.063+i*.021,.359-.012*abs(i),.502)],.008,'e1a039')
        for i in range(6):
            f=i/6
            plume(b,P(.102,-.29+f*.217,.727),P(.136+.029*sin(f*3),-.094+f*.344,.641),.049,pale if i<3 else silver,white,None,.017,-s*.21)
        # Scapulars and mantle break the bare transition from arm to spine.
        for j in range(4):
            for k in range(5):
                f=k/4
                x=.014+f*.133
                y=-.267+.084*j
                z=.775-.038*f**1.74-.042*((j-2)/2)**2
                plume(b,P(x,y,z),P(x+.026,y+.195,z+.012-.03*(j-1)),.024,'8a9eb3' if k%2 else '96acc1','bfcfdc',None,.028,s*.17)
        for i in range(6):
            f=i/5
            plume(h,P(.113,-.429+f*.092,.726),P(.089,-.274+f*.072,.665+.059*f),.021,pale,white,None,.014,s*.2)
        # The forward edge is a continuous airfoil. Soft weights straddle the elbow and wrist.
        n=bone('shoulder%d'%s,b,P(.088,-.115,.676))
        elbow=bone('elbow%d'%s,n,P(.353,-.023,.72))
        wrist=bone('wrist%d'%s,elbow,P(.691,-.221,.773))
        tip=bone('tip%d'%s,wrist,P(.929,-.208,.797))
        def chord(t):
            return path([P(.075,-.191,.714),P(.314,-.17,.756),P(.481,-.207,.765),P(.728,-.331,.813),P(.955,-.286,.802),P(1.174,-.178,.755)],t)
        def foil(u,v):
            p=chord(u)
            a=2*pi*v;ch=.146-.053*u-.086*u**5
            return p+V((0,ch*(1-cos(a)),(.073-.048*u-.024*u**14)*sin(a))),storm if sin(a)>.07 else silver,.96+.056*cos(a)
        grid(n,34,20,foil,V((0,1,0)),0,True)
        # Long black primaries, pale mirrors on the outer vanes, pearl-tipped secondaries.
        for i in range(10):
            f=i/9
            a=P(.675+.322*f,-.229+.056*f,.77+.026*f)
            c=P(.853+.601*f,.206-.207*f-.079*f*f,.71-.038*f+.019*sin(pi*f))
            plume(wrist,a,c,.057-.013*f,primary if i>=3 else slate,'98aec3',white if i>=6 or i<4 else None,.028,s*.26)
        for i in range(13):
            f=i/12
            a=chord(.034+.58*f)+V((0,.052,-.019))
            c=P(.22+.592*f,.29-.085*f,.637+.073*f)
            plume(elbow,a,c,.056,storm if i%2 else '8ba3b6',silver,white,.042,s*.21)
        for j in range(3):
            for i in range(15-j):
                f=i/(14-j)
                u=.022+.872*f
                a=chord(u)+V((0,.012,.007))
                c=a+V((s*(.058+.142*f),(.333-.074*j)*(1-.51*f),-.036+.018*j-.024*f))
                plume(n,a,c,.057-j*.003,['8ca4b9','a6bcce','c1d0dd'][j],pale,'d6e4ef' if j==0 else None,.088-.011*j-.05*f**1.35,s*.17)
        seam(n,[chord(t)+V((0,0,.008)) for t in [0,.13,.25,.38,.51,.67,.82,.93,1]],.012,white,22)
def gullWeights(skin):
    for s in [-1,1]:
        names=['shoulder%d'%s,'elbow%d'%s,'wrist%d'%s,'tip%d'%s]
        for i,(p,n,_,_) in enumerate(vs):
            if n not in names:continue
            skin.vertex_groups[n].remove([i])
            x=abs(p.x)
            factors=[min(1,max(0,(x-pivot+.145)/.29)) for pivot in [.353,.691,.929]]
            a,b,c=[u*u*(3-2*u) for u in factors]
            for key,value in zip(names,[1-a,a-b,b-c,c]):
                if value>0:skin.vertex_groups[key].add([i],value,'REPLACE')
def gullPose(n,clip,t):
    x=y=z=0.;v=V((0,0,0));u=t*2*pi;w=3*u
    wing=1 if clip=='Idle' else .067 if clip in ('Glide','Look') else .09 if clip=='Bank' else .68
    lean=sin(u) if clip=='Bank' else 0
    brake=sin(pi*t)**2 if clip=='Brake' else 0
    if n=='B':
        v.z=-.032*wing*sin(w-.64)+.012*sin(u)
        x=.025*wing*sin(w)-brake*.241;y=lean*.364
    elif n=='head':
        x=.045*cos(u)+.212*brake;y=-lean*.309;z=(.64 if clip=='Look' else .106)*sin(u)+lean*.34
    elif n=='jaw':x=.17*brake
    else:
        s=-1 if '-' in n else 1
        if n.startswith('shoulder'):y=-s*(.37*wing*sin(w)+.047+.15*brake);x=.038*wing*cos(w)
        if n.startswith('elbow'):y=-s*(.16*wing*sin(w-.59)-.073);z=s*.083*wing*cos(w)
        if n.startswith('wrist'):y=-s*(.28*wing*sin(w-1.42)-.025);z=s*(.086*wing*sin(w-.77)-.082*brake)
        if n.startswith('tip'):y=-s*.181*wing*sin(w-1.89)
        if n.startswith('fan'):x=.094*wing*sin(w+.51)-.217*brake;z=-s*.24*brake-.145*lean
        if n.startswith('feet'):x=-brake*.78
    return v,Euler((x,y,z)).to_quaternion()

