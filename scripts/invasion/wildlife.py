"""Z up, snout toward -Y. Rigid islands carry overlapping fur, scales and articulated plumage."""
catalog={}
for row in (base/'scripts/invasion/designs.txt').read_text('utf8').splitlines():
    if row and not row.startswith('#'):
        key,*values=row.split(maxsplit=8);catalog[key]=values
birds='griffin peacock eagle falcon crane flamingo phoenix heron stork raven kiwi songbird'.split()
bugs='bee dragonfly butterfly beetle wasp'.split()
ocean='narwhal whale shark ray puffer eel'.split()
low='limulus spider crab hermit scorpion snail starfish shrimp turtle frog badger beaver lizard iguana croc pangolin'.split()
serpents='eel serpent python dragon'.split()
def wildModel():
    global form,orn,behavior,air,bodyHeight,wildRate
    form,orn,el,c,d,g,behavior,_=catalog[kind]
    seed=sum((i+13)*ord(v) for i,v in enumerate(kind))
    rng.seed(seed)
    wildRate=.82+(seed%21)*.021
    pale='ffe6b6';dark='191628'
    bird=form in birds;bug=form in bugs;fin=form in ocean
    winged=(bird and form!='kiwi') or bug or form in ('bat','pegasus','serpent','ray')
    air=fin or bug or form in ('bat','serpent','raven','eagle','falcon','phoenix','songbird','shrimp')
    crawls=form in low
    snake=form in serpents
    shell=form in ('limulus','hermit','crab','scorpion','turtle','snail','beetle','spider','starfish')
    ungulate=form in ('deer','ram','horse','pegasus','camel','alpaca')
    tall=form in ('flamingo','heron','crane','stork')
    huge=form in ('elephant','whale','narwhal','puffer','ape')
    h=bodyHeight=1.14 if air else .56 if crawls or snake else 1.17 if tall or ungulate else .89
    if form=='starfish':h=bodyHeight=.26
    width=.23 if snake else .69 if huge or shell else .335 if bird or bug else .415
    w=width*(.94+.012*(seed%11))
    L=.45 if snake or form in ('starfish','puffer') else 1.13 if fin else .81 if ungulate or form in ('panther','cheetah','croc') else .64
    deep=w*(.57 if shell or form=='ray' else 1.23 if not fin else .9)
    body=bone('B','root',(0,0,h))
    def P(x=0,y=0,z=0):return V((x,y,z+h))
    def ball(n,p,r,color,shiny=False):
        oval(n,p,r,color,steps(16 if major else 12),steps(9 if major else 6),int(shiny))
    def leaflet(n,a,b,width,col,vein=g,lift=.061,axis=None,shine=0):
        a,b=V(a),V(b);u=b-a
        if not axis:
            v=u.cross(V((0,0,1)))
            if v.length<.001:v=V((1,0,0))
        else:v=V(axis)
        v.normalize();N=v.cross(u).normalized()
        if N.z<0:N=-N
        def point(t,x):
            R=(.04+.96*max(0,sin(pi*t**1.25))**.66)*width
            return a.lerp(b,t)+v*(x*R)+N*(lift*sin(t*pi)+R*(.41-.33*abs(x)**.77+.095*cos(7*x)))
        def panel(t,f):
            x=2*f-1
            return point(t,x),vein if abs(x)<.02 or abs(x)>.97 and t>.5 else col,.54+.52*t+.13*abs(x)
        grid(n,steps(9 if major else 6),steps(10 if major else 6)//2*2,panel,N,shine)
        if not lod and major:
            for side in [-1,1]:
                seam(n,[point(t,side*.91) for t in [.06,.26,.57,.77,.98]],min(.007,width*.067),vein,7)
    def jewel(n,p,r,color=g):
        ball(n,p,(r,r,r),color,True)
    def band(n,center,r,rim,color,axis='y',count=30):
        def at(a):
            x,z=cos(a)*r,sin(a)*r
            return V(center)+(V((x,0,z)) if axis=='y' else V((x,z,0)) if axis=='z' else V((0,x,z)))
        pt=[at(i*2*pi/count) for i in range(count+1)]
        tube(n,pt,[rim]*len(pt),color,7,axis=(0,1,0) if axis=='y' else (0,0,1) if axis=='z' else (1,0,0))
    def petal(n,p,r,k):
        for j in range(k):
            a=2*pi*j/k
            leaf(n,p,p+V((r*cos(a),.06,r*sin(a))),r*2.33/k,d,g,.044)
        jewel(n,p-V((0,.036,0)),r*.294,g)
    leaf=leaflet
    def taper(n,a,b,rad,col,hand=1):
        a,b=V(a),V(b)
        m=a.lerp(b,.54)+V((.029*hand,.005,.021))
        tube(n,[a,a.lerp(m,.55),m,m.lerp(b,.68),b],[rad*.69,rad,rad*.88,rad*.54,rad*.36],col,steps(14))
        if not lod:
            collar(n,a.lerp(b,.54),a.lerp(b,.85),rad*.914,d)
    # Chest tapers to waist, a light counter-shaded throat, a layered mantle.
    ball(body,P(),(w,L,deep),c)
    ball(body,P(0,-.24*L,-deep*.236),(w*.863,L*.821,deep*.831),d)
    if shell and form!='starfish':
        ball(body,P(0,.033,.072),(w*1.06,L*1.132,deep*1.131),d)
    count=5 if major else 3
    for j in range(count):
        t=(j+.4)/count;y=(1.57*t-.864)*L
        for side in [-1,1]:
            rho=math.sqrt(1-(y/L)**2)
            a=P(side*w*.38*rho,y,deep*.78*rho)
            b=P(side*w*(1.21-.26*t),y+L*.46,deep*(.021+.17*t))
            plate=bone('mantle%d_%d'%(side,j),body,a) if major else body
            leaf(plate,a,b,.179 if major else .138,d if j%2 else c,g,.107)
            if major and not lod:
                leaf(plate,P(.83*w*rho*side,y,deep*.39),P(w*side,y+.31,-deep*.287),.149,c,d,.126,(.03,1,.29))
    # Segmented serpentine spine. Tail segments also drive the forked flukes and quills.
    tails=5 if form=='fox' and orn=='aurora' else 1
    length=12 if snake else 8 if form in ('scorpion','limulus','iguana','croc','dragonfly','kangaroo') else 5
    for k in range(tails):
        parent=body
        for j in range(length):
            t=j/length
            r=w*(.65 if fin else .882 if snake else .312 if not shell else .23)*(1-.795*t)
            if bird:r=.078*(1-.7*t)
            curl=form in ('scorpion','shrimp')
            if curl:p=P(0,L*.69+.48*sin(t*3.62),.73*(1-cos(t*3.62)))
            elif snake:p=P(.394*sin(t*5.08),L*.58+t*2.18,.208*sin(t*7))
            elif fin:p=P(0,L*.63+t*1.041,.13*sin(4*t))
            else:
                spread=(k-(tails-1)*.5)*.55
                rise=.72 if form in ('fox','cat','marten','raccoon','lion') else .14
                p=P(spread*t,L*.681+t*(1.69 if length>6 else .411 if bird else .92),rise*t*t+.081*sin(5*t))
            name=('tail' if not k else 'tuft%d_'%k)+str(j)
            parent=bone(name,parent,p)
            ball(parent,p,(r,.209 if not bird else .097,r*.92),d if j%2 else c)
            if snake or (length>6 and not curl):
                for side in [-1,1]:
                    leaf(parent,p,p+V((side*r*1.24,.285,r*.841)),r*.689,c,g,.055)
            if j==length-1:
                if curl:
                    spine(parent,[p,p+V((0,-.225,-.046)),p+V((0,-.379,-.35))],.146,g,13,12)
                elif fin or form=='beaver':
                    for side in [-1,1]:
                        leaf(parent,p,p+V((side*(.61 if fin else .135),.359,.16)),.186,d,g)
                elif form in ('lion','fox','raccoon','marten','horse','wolf','pegasus'):
                    for i in range(6):
                        a=pi*i/3
                        leaf(parent,p-V((0,.16,0)),p+V((.135*cos(a),.394,.227+.14*sin(a))),.104,d if i%2 else c,g)
    # Legs and claws. Folded knees, digitigrade ankles, split hooves, opposing pincers.
    pairs=4 if form in ('spider','limulus','crab','scorpion','hermit') else 3 if bug else 0 if fin or snake and form!='dragon' or form in ('snail','starfish') else 1 if (bird and form!='griffin') or form=='bat' else 2
    for s in [-1,1]:
        for j in range(pairs):
            n='leg%d_%d'%(s,j)
            arth=pairs>=3
            t=j/max(1,pairs-1)
            y=0 if pairs==1 else (t-.5)*L*1.17
            R=.068 if arth else .077 if bird else .204 if huge else .131
            A=P(w*.643*s,y,0)
            K=P((w+.513 if arth else w*.78)*s,y*(1.71 if arth else 1)+(.12 if j else -.076),.133 if arth else -h*.365)
            F=P((w+.799 if arth else w*.832)*s,y*(1.97 if arth else 1)+.028,-(.42 if air else h-.109))
            if form=='ape' and j==0:K.x=s*.949;F.x=s*.948;F.y-=.37
            if form=='kangaroo' and j==0:F.z+=.466;R*=.69
            bone(n,body,A);bone(n+'k',n,K);bone(n+'f',n+'k',F)
            for part,a,b,rr in [(n,A,K,R*1.22),(n+'k',K,F,R*.92)]:
                taper(part,a,b,rr,c,s)
                jewel(part,a,rr*.81,d)
                if not lod:leaf(part,a+V((s*rr*.7,0,.05)),b+V((s*rr,0,.028)),rr*.71,d,g,.037,(0,1,0))
            if arth:
                spine(n+'f',[F,F+V((.026*s,0,-.07)),F+V((-.057*s,0,-.111))],.062,g)
            else:
                ball(n+'f',F+V((0,-.026,-.023)),(R*.972,R*1.26,.082),d)
                for toe in ([-1,1] if ungulate else [-1,0,1]):
                    p=F+V((R*toe*.527,-R*.598,-.029))
                    spine(n+'f',[p,p+V((0,-.09,-.012)),p+V((.018*toe,-.16,-.069))],R*.49,g,6,8)
        if form in ('crab','scorpion','shrimp','hermit'):
            n='arm%d'%s;A=P(.34*s,-.29,0);K=P(.92*s,-.641,.083);F=P(.821*s,-1.013,.278)
            bone(n,body,A);bone(n+'b',n,K);bone(n+'c',n+'b',F)
            taper(n,A,K,.162,c,s);taper(n+'b',K,F,.15,d,s)
            ball(n+'c',F,(.249,.294,.216),d)
            for a in [-1,1]:
                spine(n+'c',[F,F+V((s*.181*a,-.286,.079)),F+V((s*.069*a,-.53,.139))],.161,c if a>0 else g,12,12)
    # Wings. Flight feathers attached at the carpus, transparent cells in an insect wing.
    if winged or fin:
        for s in [-1,1]:
            n='wing%d'%s;A=P(s*w*.61,-.26,deep*.46)
            span=.82 if not winged else 1.72 if form in ('eagle','ray','griffin','heron') else 1.36
            K=A+V((s*span*.46,-.058,.324 if winged else -.171))
            T=K+V((s*span*.54,-.146,.185))
            bone(n,body,A);bone('wrist%d'%s,n,K)
            taper(n,A,K,.121,c,s);taper('wrist%d'%s,K,T,.089,d,s)
            if bug or form in ('bat','ray'):
                # A continuous vein fan continues across the wrist. The two halves
                # share the wrist rim, so flexion opens the trailing edge.
                wrist='wrist%d'%s
                def web(t,u):
                    origin=A.lerp(K,t*2) if t<.5 else K.lerp(T,2*t-1)
                    z=sin(pi*u)*sin(pi*t)
                    if form=='butterfly':
                        lobes=.92+.58*sin(pi*t)**2+.34*sin(3*pi*t)
                        p=origin+V((s*u*(.088+.19*sin(6*t)),(-.41+u*lobes)*sin(pi*t)**.37,z*.24+.38*t*t))
                    elif form=='ray':
                        p=origin+V((s*.18*u,(-.33+u*(1.91-1.52*t)),z*.215-.26*t))
                    elif form=='bat':
                        p=origin+V((0,u*(1.04-.55*t-.21*abs(sin(pi*t*5))),z*.104))
                    else:
                        p=origin+V((s*.095*u,u*.595*sin(pi*t)**.5,z*.185))
                    return p
                for j,part in enumerate((n,wrist)):
                    def membrane(v,u):
                        t=(j+v)*.5
                        rim=u<.08 or u>.91 or abs(t-.5)>.458
                        markings=sin(t*19+u*4)+.45*sin(u*14)
                        return web(t,u),g if rim else d if markings>0 else c,.83+.39*sin(u*pi)
                    grid(part,steps(16),steps(14),membrane,V((0,0,1)),2 if bug and form!='butterfly' else 0)
                    for f in [.055,.206,.363,.475]:
                        t=j*.5+f
                        seam(part,[web(t,q)+V((0,0,.015)) for q in [0,.25,.57,.81,1]],.018,g if form!='bat' else c,8)
                    if form=='butterfly':
                        pt=web(j*.5+.237,.68)+V((0,0,.042))
                        for r,color in [(.145,g),(.103,c),(.051,pale)]:
                            ball(part,pt,(r,r*1.16,.032),color,True);pt+=V((0,0,.023))
                if bug:
                    leaf(n,A,P(s*span*.84,.97 if form!='dragonfly' else .63,.19),.376 if form=='butterfly' else .147,d,g,.192,shine=2)
                continue
            feathers=13 if major else 8
            for j in range(feathers):
                f=j/(feathers-1);part=n if f<.5 else 'wrist%d'%s
                start=A.lerp(K,f*2) if f<.5 else K.lerp(T,2*f-1)
                end=start+V((s*(.17+.279*f),.815-.464*f**3,-.07+.18*f))
                if bug:end+=V((s*.19,.34*sin(pi*2*f),.28*f))
                if form=='ray':end.y+=.55*(1-f)
                leaf(part,start,end,.132,d if j%3 else c,g,.078,shine=2 if bug else 0)
                if not lod:
                    leaf(part,start+V((0,-.054,.047)),start.lerp(end,.51)+V((0,.026,.05)),.107,c if j%2 else d,g,.087)
                    if j%3==1:jewel(part,start.lerp(end,.725)+V((0,0,.093)),.044,g)
    # Raised neck, brow, iris, beak or articulated muzzle.
    neck=body
    extension=.842 if tall or form in ('camel','alpaca') else .385 if ungulate or bird else .09
    for j in range(3):
        p=P(0,-L*(.53+j*.182),extension*j*.382)
        neck=bone('nape%d'%j,neck,p)
        r=.146 if tall else .205 if snake else .238
        ball(neck,p,(r,.261,r*1.21),c if j%2 else d)
    H=P(0,-L*.969,extension+.038)
    head=bone('head',neck,H)
    def off(x,y,z):return H+V((x,y,z))
    size=.306 if bird else .372 if not huge else .491
    ball(head,H,(size,size*.926,size*.934),c)
    ball(head,off(0,-.068,-.092),(size*.88,size*.899,size*.707),d)
    jaw=bone('jaw',head,off(0,-.13,-.114))
    if bird:
        D=.693 if tall or form=='kiwi' else .414
        tube(head,[off(0,-.163,.049),off(0,-.35,.041),off(0,-D-.069,.022),off(0,-D-.095,-.084)],[.147,.114,.044,.005],g,steps(14))
        taper(jaw,pos(jaw),off(0,-D-.057,-.034),.077,g)
    elif form=='elephant':
        parent=jaw
        for j in range(6):
            a=off(0,-.374-.052*j,-.092-j*.122)
            parent=bone('trunk%d'%j,parent,a);ball(parent,a,(.123,.125,.147),c)
    elif form in ('frog','iguana','lizard','turtle','pangolin','croc'):
        D={'frog':.26,'croc':.94,'pangolin':.65,'turtle':.313}.get(form,.482)
        R=.355 if form=='frog' else .15 if form=='pangolin' else .219
        tube(head,[off(0,-.178,0),off(0,-D*.79-.084,-.05),off(0,-D-.116,-.063)],[R*1.13,R,R*(.322 if form=='pangolin' else .81)],d,steps(15),.52)
        ball(jaw,off(0,-D*.55-.094,-.157),(R,D*.551+.038,.084),pale)
        for side in [-1,1]:
            jewel(head,off(R*.34*side,-D-.076,.018),.028,dark)
            if form=='croc':
                for i in range(7):
                    a=off(side*.184,-.324-i*.107,-.1)
                    spine(head,[a,a+V((.015*side,-.024,-.088))],.033,pale,4,6)
            if form=='frog':ball(head,off(side*.242,-.125,.19),(.167,.174,.196),d)
            if orn=='sun':
                for j in range(7):
                    a=(j-3)*.441
                    leaf(head,H,off(.87*side*cos(a),.053,.465*sin(a)),.18,c if j%2 else d,g,.12,(0,0,1))
    elif fin:
        ball(jaw,off(0,-.096,-.189),(size*.955,size*.98,size*.395),pale)
        seam(jaw,[off(s*size*.855,-.072-size*math.sqrt(1-.74*s*s),-.116+.096*s*s) for s in [i/10 for i in range(-10,11)]],.018,dark,14)
        if form=='shark':
            for i in range(-5,6):
                a=off(i*.047,-.43+.004*i*i,-.067)
                taper(head,a,a+V((0,-.02,-.094)),.023,pale)
    elif shell and form!='turtle' or bug or form=='shrimp':
        for s in [-1,1]:
            spine(jaw,[off(.14*s,-.212,-.035),off(.154*s,-.374,-.128),off(.086*s,-.469,-.157),off(.012*s,-.485,-.11)],.077,g,12,8)
            if form=='spider':
                for j in range(2):jewel(head,off(.078*s,-.342,.065+.088*j),.052,g)
    elif not bug:
        D=.84 if form=='croc' else .542 if ungulate or form in ('wolf','fox','dragon','shark') else .389
        ball(head,off(0,-D*.65,-.045),(.194,D*.541,.139),d)
        ball(jaw,off(0,-D*.646,-.154),(.17,D*.521,.083),pale)
        ball(head,off(0,-D*1.161,-.026),(.117,.054,.064),dark,True)
    for s in [-1,1]:
        eye=off(.964*s*size,-.19*size,.011) if fin else off(.677*s*size,-.709*size,.059)
        if form=='frog':eye=off(s*.246,-.272,.199)
        cheek=bone('cheek%d'%s,head,eye) if major else head
        r=.132 if bug else .091 if not bird else .072
        for offset,k,color in [(0,1.23,dark),(.042,.876,g),(.065,.63,dark),(.091,.235,'ffffff')]:
            jewel(head,eye+V((s*offset*.431,-offset*.678,.028 if k<.3 else 0)),r*k,color)
        seam(cheek,[eye+V((s*x,y,z)) for x,y,z in [(-.086,-.055,.049),(.037,-.049,r*1.24),(.146,.074,.127)]],.032,d,9)
        for j in range(3 if major else 1):
            start=off(.166*s,-.162,.061-.063*j)
            leaf(cheek,start,off(s*(size+.207-.047*j),.188,.16-.151*j),.118,c if j==1 else d,g,.138,(0,0,1))
        if form in ('ram','deer','dragon','narwhal','elephant','alpaca','griffin'):
            if form=='ram':pts=[off(s*(.185+.071*i),.032+.264*sin(.75*i),.122+.283*cos(.75*i)) for i in range(8)]
            elif form=='elephant':pts=[off(.219*s,-.281,-.187),off(.329*s,-.46,-.265),off(.39*s,-.753,.107)]
            else:pts=[off(.12*s,0,.22),off(.196*s,.038,.466),off(.418*s,.128,.738),off(.534*s,.343,.848)]
            spine(head,pts,.146,pale,18,12)
            if form in ('dragon','deer'):
                for j in range(3):
                    start=pts[1].lerp(pts[2],j*.39)
                    spine(head,[start,start+V((s*.158,-.101,.133)),start+V((s*.18,-.291,.244))],.063,g,9,8)
        elif bug or form in ('snail','shrimp','limulus'):
            n=bone('feel%d_0'%s,head,off(.133*s,-.146,.237))
            end=off(.447*s,-.379,.598)
            spine(n,[pos(n),off(.242*s,-.391,.509),end],.034,g,11)
            jewel(n,end,.052)
        elif not bird and not snake and not fin and not shell and form not in ('frog','lizard','iguana','croc','pangolin'):
            height=.766 if form=='rabbit' else .474 if form in ('fox','lynx','cat','kangaroo') else .24
            start=off(.151*s,0,.106);end=off(.374*s,.044,height+.205)
            n=bone('ear%d'%s,head,start)
            leaf(n,start,end,.166,c,g,.105,(1,0,0))
            leaf(n,start+V((0,-.06,0)),end-V((0,.031,.053)),.091,d,pale,.114,(1,0,0))
        if form in ('lion','griffin','horse','wolf','lynx','cheetah','panther','ape'):
            for j in range(9):
                a=(j-4)*.293
                leaf(neck,H+V((s*.144,.098,.148)),H+V((s*(.634*cos(a)),.432,.879*sin(a))),.168,d if j%2 else c,g,.115)
    jewel(head,off(0,-.272,.204),.074)
    if form in ('turtle','pangolin'):
        for j in range(5):
            y=(j-2)*L*.345
            for k in range(-2,3):
                a=k*.491;rho=math.sqrt(1-(y/L)**2)
                mid=P(w*rho*sin(a),y,deep*rho*cos(a))
                normal=V((sin(a),0,cos(a)))
                leaf(body,mid+V((0,-.21,0)),mid+V((.09*k,.304,0)),.204,d if (j+k)%2 else c,g,.148,(cos(a),0,-sin(a)))
                if not lod:jewel(body,mid+normal*.178,.034,g)
    if form=='starfish':
        for j in range(5):
            a=j*2*pi/5
            n=bone('ray%d'%j,body,P(.38*cos(a),.38*sin(a),0))
            spine(n,[pos(n),P(.864*cos(a),.864*sin(a),-.06),P(1.199*cos(a),1.199*sin(a),-.145)],.261,d,10,13)
    if form in ('peacock','phoenix'):
        for j in range(19):
            a=(j-9)*.144
            n=bone('plume%d'%j,body,P(0,.371,.104))
            radius=1.447+.304*cos(a)
            tip=P(radius*sin(a),.876,.134+radius*cos(a))
            leaf(n,pos(n),tip,.194,d if j%2 else c,g,.152,(cos(a),0,-sin(a)))
            mark=tip.lerp(pos(n),.17)+V((0,-.138,0))
            jewel(n,mark,.093,g);jewel(n,mark-V((0,.049,0)),.066,c)
    # Regional sculpture. Distinct primary silhouette landmarks, attached to the relevant joint.
    top=P(0,0,deep*.918)
    crest=bone('crest',body,top)
    if orn in ('ring','storm','wheel','clock','sun','bell','sunflower','crater','pool'):
        r=.769 if orn in ('ring','storm') else .409
        center=top+V((0,.09,.238))
        axis='z' if orn in ('pool','storm','ring','crater') else 'y'
        for k in range(2):band(crest,center,r-k*.075,.029-k*.009,g if not k else d,axis)
        for i in range(12):
            a=i*pi/6;jewel(crest,center+V((r*cos(a),r*sin(a) if axis=='z' else 0,r*sin(a) if axis=='y' else 0)),.047,g if i%3 else d)
        if orn=='sunflower':petal(head,off(0,.211,.357),.743,18)
        if orn=='clock':
            for v in [(0,0,.33),(.212,0,.115)]:rod(crest,center,center+V(v),.032,g)
        if orn=='bell':
            tube(crest,[center+V((0,0,z)) for z in [-.324,-.25,.018,.161]],[.259,.203,.12,.042],d,16)
            jewel(crest,center-V((0,0,.361)),.071)
    elif orn in ('spiral','mushroom','dome','comb'):
        if orn=='spiral':
            pts=[top+V(((.488-.016*i)*cos(i*.614),.067,(.488-.016*i)*sin(i*.614)+.156)) for i in range(27)]
            tube(crest,pts,[.188-.005*i for i in range(27)],d,12)
            for p in pts[::2]:jewel(crest,p+V((0,-.13,0)),.066)
        else:
            R=.72 if orn=='mushroom' else .457
            ball(crest,top+V((0,.056,.175)),(R,R,.344),d)
            for j in range(10):
                a=j*pi/5
                jewel(crest,top+V((R*.799*cos(a),.056+R*.799*sin(a),.369)),.066,g)
            if orn=='dome':spine(crest,[top,top+V((0,0,.57)),top+V((0,0,.832))],.138,g,8,9)
    elif orn in ('roof','wall','steps','bridge','tower','spire','column','bamboo','sail'):
        for j in range(5):
            t=j/4;mid=top+V((0,(t-.5)*L*1.14,.063-.118*(2*t-1)**2))
            if orn in ('roof','wall','steps'):
                scale(crest,[(mid-V((0,.162,0)),(w*.63,0,0),(0,0,.088)),(mid,(w*1.29,0,.006),(0,0,.192)),(mid+V((0,.204,.043)),(w*1.13,0,0),(0,0,.094))],c,d,g)
                for s in [-1,1]:
                    spine(crest,[mid,mid+V((w*s,0,.042)),mid+V((w*s*1.43,.062,.192))],.041,g)
            else:
                for s in [-1,1]:
                    start=mid+V((w*s*.486,0,-.142))
                    tip=start+V((s*.071,.044,.315+.46*sin(t*pi)))
                    tube(crest,[start,start.lerp(tip,.81),tip],[.074,.073,.031],d,8)
                    jewel(crest,tip,.049)
                    if orn in ('bridge','sail'):seam(crest,[start-V((0,.24,0)),tip,start+V((0,.239,0))],.015,g)
    elif orn in ('lotus','flower','blossom','maple','ginkgo','fern','leaf','palm','vine','grain','pine'):
        for j in range(11):
            a=j*2*pi/11
            p=top+V((.617*cos(a),.124+.646*sin(a),.289+.162*cos(3*a)))
            leaf(crest,top,p,.136,c if j%3 else d,g,.219)
            if orn in ('lotus','flower','blossom'):jewel(crest,p,.059,g)
        if orn in ('lotus','flower','blossom','ginkgo'):petal(head,off(0,.195,.355),.406,9)
    else:
        for j in range(9):
            a=(j-4)*.354
            start=top+V((.117*sin(a),.138*cos(a),-.018))
            tip=top+V((.74*sin(a),.137,.225+.532*cos(a)))
            if orn in ('coral','crystal','frost','obsidian','cliff'):
                spine(crest,[start,start.lerp(tip,.56),tip],.138,d if j%2 else g,6,5)
                if orn=='coral':spine(crest,[start.lerp(tip,.595),tip+V((.11,0,-.049))],.085,g)
            else:leaf(crest,start,tip,.138,d if j%2 else c,g,.098,(cos(a),0,-sin(a)),2 if orn=='glass' else 0)
    if not major:
        for i,(point,n,col,m) in enumerate(vs):vs[i]=(point*.57,n,col,m)
        for n,(p,v) in rig.items():rig[n]=(p,v*.57)


def wildPose(n,clip,t):
    v,q=pose(n,clip,t)
    u=2*pi*t;walk=clip in ('Walk','Run','Follow')
    leap=sin(pi*t)**2 if clip in ('Jump','Call','Cheer','Q') else 0
    cast=clip in ('E','R','Q','Slash','Heavy','Cross')
    force=math.exp(-((t-.57)/.126)**2) if cast and 0<t<1 else 0
    load=sin(min(1,t/.43)*pi)**2 if cast else 0
    die=min(1,t*1.48)**2 if clip=='Down' else 0
    sign=-1 if '-' in n else 1
    wave=sin(u)
    small=1 if major else .57
    if n=='B':
        v.z=(.029*wave+(.109*sin(u) if air else .068*abs(wave) if walk else 0)+leap*.49-.121*load-(bodyHeight-.29)*die)*small
        v.y*=small;v.x*=small
        if die:return v,Euler((.31*die,.748*die,0)).to_quaternion()
        if cast:
            spin=2*pi*t*t*(3-2*t) if behavior=='spin' else 0
            v.z+=small*(.478*load if behavior in ('dive','leap') else -.185*load if behavior in ('mine','veil') else 0)
            v.y-=small*force*(.432 if behavior in ('dash','dive') else .048)
            return v,Euler((.228*force-.208*load,.075*wave,spin+.23*wave)).to_quaternion()
    if n.startswith('mantle'):
        j=int(n[-1])
        return v,Euler((.034*sin(u-j*.63),sign*(.065*sin(u-j*.55)-.28*load+.194*force),sign*.081*leap)).to_quaternion()
    if n.startswith('cheek'):return v,Euler((.055*wave+.21*load,-sign*.097*wave,sign*(.18*force-.12*load))).to_quaternion()
    if n.startswith('leg'):
        i=int(n.split('_')[1][0]);w=u+pi*((sign>0)+i)
        step=sin(w) if walk else 0;lift=max(0,cos(w)) if walk else 0
        if n.endswith('k'):x=-.632*lift-.17*leap;y=.088*sign*lift
        elif n.endswith('f'):x=.367*lift;y=0
        else:x=.398*step+.239*lift+(.287*force if not i else 0);y=sign*(.132*lift-.44*leap-.86*die+.072*load)
        return v,Euler((x,y,.12*step*sign)).to_quaternion()
    if n.startswith(('wing','wrist')):
        wrist=n.startswith('wrist')
        flap=sin(u*(3 if air else 2)-(.92 if wrist else 0))
        y=-sign*((.36 if air else .085)*flap+.42*load+.31*leap-.41*force-.65*die)
        return v,Euler((.22*flap,y,sign*(.14*flap+.257*force))).to_quaternion()
    if n.startswith(('tail','tuft')):
        i=int(n[4:]) if n.startswith('tail') else int(n.split('_')[1])
        z=(.196 if form in serpents or form in ocean else .073)*sin(u-i*.56)
        return v,Euler((.062*sin(u-i*.66)+.071*load,.038*wave,z+.096*force)).to_quaternion()
    if n.startswith('plume'):
        j=int(n[5:])-9
        return v,Euler((-.133*wave-.31*load,-j*(.018+.025*wave-.032*force),.022*wave)).to_quaternion()
    if n.startswith('nape'):return v,Euler((.026*wave-.099*load+.22*force+.167*die,0,.043*wave)).to_quaternion()
    if n=='crest':return v,Euler((.052*wave-.34*load+.32*force,.093*wave,2*pi*t if orn in ('ring','storm','wheel') else .131*wave)).to_quaternion()
    if n=='jaw':return v,Euler((.09+.09*wave+.67*force,0,0)).to_quaternion()
    if n.startswith(('ear','trunk','ray')):return v,Euler((.156*wave+force*.26,.16*wave*sign,.064*wave)).to_quaternion()
    return v,q
