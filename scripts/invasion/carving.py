"""Hand-authored cuticle pattern for the marsh species. Coordinates in metres."""
import random
rng=random.Random(155)
black='191821';joint='302627';hide='362c29';patina='092f30';jade='105944';leaf='237d5d';sea='389c75';amber='a75b2c';brass='d7954a';lip='ffc478';ivory='edc48d';bonewhite='ffebc3'
def path(points,t):
    points=list(map(V,points))
    i=min(len(points)-2,int(max(0,t)*(len(points)-1)))
    u=t*(len(points)-1)-i
    a,b,c,d=[points[min(len(points)-1,max(i+j,0))] for j in [-1,0,1,2]]
    return .5*((b*2)+(c-a)*u+(2*a-5*b+4*c-d)*u**2+(-a+3*b-3*c+d)*u**3)
def steps(k):return max(3,round(k*[1,.61,.35][lod]))
def grid(n,m,k,func,out,metal=0,wrap=False):
    start=len(vs)
    for i in range(m+1):
        for j in range(k if wrap else k+1):
            p,col,g=func(i/m,j/k)
            if isinstance(col,str):col=C(col)
            vs.append((V(p),n,tuple(min(1,max(0,x*g)) for x in col),metal))
    stride=k if wrap else k+1
    idx=start+(m//2)*stride+(k//2)
    flip=(vs[idx+stride][0]-vs[idx][0]).cross(vs[idx+1][0]-vs[idx][0]).dot(out)>0
    for i in range(m):
        for j in range(k):
            a=start+i*stride+j;b=start+i*stride+(j+1)%stride;c=a+stride;d=b+stride
            faces.extend([(a,b,c),(c,b,d)] if flip else [(a,c,b),(c,d,b)])
def spine(n,pts,width,c,segments=6,rounds=6,flat=1):
    r=steps(segments);p=[path(pts,i/r) for i in range(r+1)]
    tube(n,p,[width*(.055+.945*(1-i/r)**.72) for i in range(r+1)],c,rounds,flat)
def seam(n,pts,r,c,seg=6):
    if lod==2:return
    k=steps(seg);tube(n,[path(pts,i/k) for i in range(k+1)],[r*(.26+.74*max(0,sin(pi*i/k))**.5) for i in range(k+1)],c,5)
def scale(n,rows,col=jade,ridge=leaf,edge=brass,frill=.08,k=10,rowsN=6):
    # Each cross-section specifies a crown, two inset eaves and a dorsal ridge.
    crowns=[V(p[0]) for p in rows];wings=[V(p[1]) for p in rows];heights=[V(p[2]) for p in rows]
    def surface(u,v):
        a=abs(v)
        t=u-(.31*sin(a*pi)**1.4+.12*a)*u**3
        return path(crowns,t)+path(wings,t)*v+path(heights,t)*(1-a**1.47+.235*math.exp(-(v*8)**2)-.12*sin(a*2*pi)**2+.12*math.exp(-((a-.91)*24)**2))
    def tile(t,v):
        p=surface(t,v*2-1)
        g=.48+.57*t+.23*abs(sin(v*pi*4))+.08*rng.random()
        return p,(ridge if abs(v-.5)<.025 else (patina if v==0 or v==1 else col)),g
    grid(n,steps(rowsN),steps(k)//2*2,tile,heights[len(rows)//2])
    if not lod:
        for s in [-1,1]:
            seam(n,[surface(t,s*.985) for t in [0,.25,.52,.77,1]],.009,edge)
            seam(n,[surface(.987,s*t) for t in [0,.22,.44,.64,.84,1]],.008,edge)
            if frill>0:
                seam(n,[surface(t,s*v) for t,v in [(.98,.0),(.69,.23),(.57,.51),(.49,.86)]],frill*.077,ridge)
        seam(n,[surface(t,0) for t in [0,.25,.5,.76,1]],.0075,ridge)
    return surface
def collar(n,p,q,r,c=jade,fac=.82):
    a,b=V(p),V(q);t=(b-a).normalized();v=t.cross(V((0,0,1)))
    if v.length<.01:v=V((1,0,0))
    v.normalize();w=t.cross(v)
    def fn(u,f):
        ang=f*2*pi;d=v*cos(ang)+w*sin(ang)
        bottom=(1-.12*abs(sin(ang*2)))*u
        radius=r*(1-.42*u+.23*u**6)*(.94+.06*cos(ang*6))
        return a.lerp(b,bottom)+d*radius,(brass if u==1 else c),.61+.38*u
    grid(n,steps(6),steps(14),fn,-v,wrap=True)
def mantis():
    b=bone('B','root',(0,.15,1.13));neck=bone('neck',b,(0,-.102,1.29));h=bone('head',neck,(0,-.61,2.283))
    # Sternum and articulated cervical column
    tube(b,[(0,.57,.93),(0,.27,1.06),(0,.044,1.24),(0,-.21,1.57)],[.11,.228,.202,.107],joint,16)
    base=V((0,-.08,1.245));top=V((0,-.606,2.343))
    rod(neck,base,top,.186,black,14)
    for i in range(11):
        p=base.lerp(top,i/11);q=base.lerp(top,(i+1.35)/11)
        r=.174+.049*sin(pi*i/9)
        collar(neck,p,q,r,hide if i%2 else joint)
    for s in [-1,1]:
        for j in range(3):
            seam(neck,[(s*(.084+j*.034),-.08,1.19),(s*(.141+j*.029),-.3,1.66),(s*(.076+j*.016),-.52,2.122),(s*.061,-.612,2.325)],.023 if j==1 else .014,[amber,patina,hide][j],12)
    for j in range(5):
        p=base.lerp(top,(j-.72)/7);q=base.lerp(top,(j+1.56)/7)
        w=[.168,.205,.241,.272,.305][j]
        scale(neck,[(q,(w,0,0),(0,-.15,-.05)),(p.lerp(q,.55),(w*.93,0,0),(0,-.228,-.056)),(p+V((0,-.224,-.032)),(.009,0,0),(0,-.015,0))],jade if j%2 else patina,leaf,amber)
        for s in [-1,1]:
            scale(neck,[(q,(0,.131,.044),(s*w,0,0)),(p.lerp(q,.5),(0,.197,.08),(s*w*1.055,0,0)),(p+V((s*w*.974,.157,-.083)),(0,.002,.006),(s*.012,0,0))],jade,sea,brass)
    # Throat lamellae and paired flanges at the neck articulation.
    for k in range(3):
        p=base.lerp(top,.68+k*.093);q=base.lerp(top,.82+k*.089)
        scale(neck,[(q,(.159,0,0),(0,-.153,-.036)),(p,(.146,0,0),(0,-.206,-.074)),(p+V((0,-.198,-.11)),(.013,0,0),(0,-.027,0))],hide,amber,patina,k=10,rowsN=5)
    for s in [-1,1]:
        scale(neck,[((s*.049,-.515,1.613),(.043*s,0,-.039),(0,-.051,0)),((s*.221,-.462,1.894),(.157*s,.021,-.123),(0,-.208,.037)),((s*.364,-.503,2.056),(.137*s,0,-.125),(0,-.167,.025)),((s*.565,-.433,2.194),(.009*s,0,0),(0,-.012,0))],jade,sea,brass,k=14,rowsN=9)
    # Swept helmet. Brow flanges pass over the compound eyes, taper into a single rostrum.
    oval(h,(0,-.69,2.43),(.282,.219,.203),joint,16,9)
    mask=scale(h,[((0,-.496,2.522),(.205,0,0),(0,-.053,.097)),((0,-.68,2.518),(.318,0,0),(0,-.128,.144)),((0,-.884,2.459),(.214,0,0),(0,-.115,.065)),((0,-.946,2.36),(.124,0,0),(0,-.135,.027)),((0,-1.113,2.125),(.009,0,0),(0,-.017,0))],jade,sea,brass,k=22,rowsN=16)
    for s in [-1,1]:
        # Ellipsoidal bronze eye with a dark sclerite and copper micro-facets.
        center=V((s*.266,-.758,2.452))
        def eye(u,v):
            th=u*pi;ang=v*2*pi
            d=V((s*.149*sin(th)*cos(ang),.188*sin(th)*sin(ang),.128*cos(th)))
            d.z+=s*d.x*.191+d.y*.12
            return center+d,'713117',(.43+.66*u**.52)*(.86+.22*rng.random())
        grid(h,steps(16),steps(30),eye,V((-s,0,0)),1,True)
        for i in range(3):
            seam(h,[(s*.069,-1.047+i*.018,2.289-i*.042),(s*.141,-.938+i*.022,2.38-i*.022),(s*.306,-.854+i*.032,2.338-i*.015),(s*.35,-.681,2.401-i*.02),(s*.319,-.589,2.501-i*.024)],.019-i*.003,[brass,patina,leaf][i],10)
        scale(h,[((s*.058,-.96,2.371),(s*.08,.032,0),(0,-.061,.012)),((s*.167,-.863,2.523),(s*.114,.045,0),(0,-.087,.068)),((s*.33,-.592,2.645),(s*.012,0,0),(0,-.014,.018))],teal,sea,brass)
        spine(h,[(s*.143,-.874,2.323),(s*.115,-.931,2.239),(s*.044,-1.024,2.198)],.059,patina)
        seam(h,[(s*.024,-1.094,2.208),(s*.066,-1.041,2.391),(s*.151,-.939,2.509),(s*.244,-.722,2.59)],.009,brass,10)
        def feel(t):return (s*(.117+1.31*t),-.957-.13*t-.123*t*t,2.526+2.22*t-2.09*t*t)
        parent=h
        oval(h,feel(0),(.05,.035,.048),amber,10,6)
        for i in range(8):
            parent=bone('feel%d_%d'%(s,i),parent,feel(i/8))
            ps=[feel((i+t)/8) for t in [0,.24,.51,.78,1.01]]
            tube(parent,ps,[(.019-.014*i/8)*x for x in [1.18,1,.94,.93,.95]],jade if i<4 else teal,7)
        # Long femora, overlapping shin guards and three tarsal hooks per foot
        for j in range(2):
            f=1 if j else -1
            a=(s*.147,.151+j*.204,1.12-j*.106);q=(s*.432,.12+.418*f,1.151-j*.125)
            kn=(s*(1.054-.084*j),.11+.79*f,1.243-j*.225);foot=(s*(1.385-.247*j),.13+1.357*f,.097)
            l='leg%d_%d'%(s,j);bone(l,b,a);bone(l+'k',l,q);bone(l+'t',l+'k',kn);bone(l+'f',l+'t',foot)
            rod(l,a,q,.074,joint);rod(l+'k',q,kn,.059,black)
            for a0,a1 in [(a,V(q)),(V(q),V(kn))]:
                for k in range(3):collar(l if a0==a else l+'k',V(a0).lerp(a1,k*.31),V(a0).lerp(a1,k*.31+.377),.068-.006*k,hide)
            for i in range(4):
                y=sin(i*pi*.5)*.043;z=cos(i*pi*.5)*.046
                seam(l+'k',[V(q)+V((0,y,z)),V(q).lerp(V(kn),.46)+V((0,y,z)),V(kn)+V((0,y,z))],.012,hide)
            for n,p,r in [(l,q,.073),(l+'k',kn,.078),(l+'t',foot,.055)]:oval(n,p,(r,r,r),joint,10,6,1)
            # Carinated femur, bands and patellar crest follow the thigh bone.
            A=V(q);B=V(kn);E=(B-A).normalized()
            W=E.cross(V((0,0,1))).normalized()*.071
            U=V((0,0,.075))
            for u in [1,-1]:
                for m in range(2):
                    p=A.lerp(B,m*.43);r=A.lerp(B,.58+m*.414)
                    scale(l+'k',[(p,W*.77,U*u*.93),(p.lerp(r,.38),W*1.19,U*u*1.062),(p.lerp(r,.81),W,U*u*.94),(r+U*u*.98,W*.08,U*u*.17)],hide,amber,patina,k=8,rowsN=4)
            scale(l+'t',[(B-E*.16,W*.51,U*.82),(B,W*1.49,U*1.43),(B+E*.118,W*1.16,U),(B+E*.184-U*.094,W*.09,U*.062)],jade,sea,brass)
            rod(l+'t',kn,foot,.073,black)
            for i in range(3):
                start=[.015,.402,.702][i];end=[.524,.781,.99][i]
                A=V(kn).lerp(V(foot),start);B=V(kn).lerp(V(foot),end);r=[.122,.085,.071][i]
                collar(l+'t',A,B,r,patina)
                for u in [-1,1]:
                    H=V((s*r*.65,u*r,.016));W=V((-s*r*.77,u*r*.5,.024))
                    scale(l+'t',[(A,W*.67,H*.67),(A.lerp(B,.33),W,H),(B+H*.945,W*.043,H*.12)],jade,leaf,amber,rowsN=5,k=8)
            a=V(foot)
            for k in [-1,0,1]:
                p=a+V((s*.095+.067*k,-.125+.042*k,-.029))
                rod(l+'f',a,p,.032,patina,6);spine(l+'f',[p,p+V((s*.06,-.052,.003)),p+V((s*.091,-.11,-.068))],.027,hide,5)

        # Broad crescent raptorial leg. Radial/tangent frame travels along a curved edge.
        A=V((s*.191,-.393,1.939));B=V((s*.643,-.866,1.592));P=V((s*.861,-1.041,2.211))
        u='arm%d'%s;v=u+'b';d=u+'c'
        bone(u,neck,A);bone(v,u,B);bone(d,v,P)
        rod(u,A,B,.073,joint,10);rod(v,B,P,.113,black,12)
        for i in range(4):
            collar(u,A.lerp(B,.04+i*.224),A.lerp(B,.32+i*.224),.084-i*.007,hide)
        for f in [-1,1]:
            seam(u,[A+V((0,f*.042,.039)),A.lerp(B,.42)+V((s*.022,f*.055,.047)),B+V((0,f*.034,.028))],.011,amber)
        scale(u,[(A,(.097*s,.042,0),(0,-.084,.063)),(A.lerp(B,.44),(.085*s,.068,0),(0,-.107,.043)),(B+V((0,-.052,.055)),(.026*s,.006,0),(0,-.031,.012))],patina,leaf,amber)
        for m,p in [(u,A),(v,B),(d,P)]:oval(m,p,(.103,.098,.088),joint,12,7,1)
        scale(u,[(A+V((-s*.158,-.094,-.288)),(.003,0,0),(0,-.035,0)),(A+V((s*.023,0,.007)),(s*.223,0,-.084),(0,-.175,.08)),(A+V((s*.221,.104,.206)),(.008,0,0),(0,-.034,0))],jade,sea,brass)
        for j in range(4):
            p=P.lerp(B,j*.211);q=P.lerp(B,.39+j*.21)
            collar(v,p,q,.126-j*.012,teal)
            scale(v,[(p,(.078*s,.05,0),(s*.035,-.092,0)),(p.lerp(q,.5),(.124*s,.074,0),(s*.066,-.132,0)),(q+V((s*.065,-.135,0)),(.007,0,0),(s*.007,-.01,0))],jade,leaf,brass)
            spine(v,[p+V((-s*.06,0,.0)),p+V((-s*.14,.024,-.007)),p+V((-s*.15,.06,-.094))],.034,amber)
        D=V((s*.73,-.684,0));U=V((0,0,1));H=V((s*.684,.73,0))
        def blade(t):
            return P+D*(1.561*t-1.137*t**3)-U*(.259*t+2.134*t*t-.724*t**3)
        def normal(t):
            a=blade(t+.001)-blade(t-.001)
            return (D*(-a.z)+U*a.dot(D)).normalized()
        def width(t):return .058*(1-t)+.117*sin(pi*t)**.67+.002
        def bladeMesh(t,v):
            r=width(t);ang=2*pi*v
            p=blade(t)+normal(t)*(r*cos(ang))+H*(r*(.28+.162*cos(ang))*sin(ang))
            return p,(ivory if cos(ang)<-.35 else (brass if cos(ang)<.22 else amber)),.83+.26*sin(ang*8)**2
        grid(d,steps(32),steps(18),bladeMesh,-normal(.5),wrap=True)
        for side in [-1,1]:
            for i in range(3):
                seam(d,[blade(t)+H*width(t)*side*.309+normal(t)*width(t)*(.13+i*.147) for t in [0,.2,.37,.49,.63,.74,.88,.99]],.012 if i==1 else .006,[brass,bonewhite,amber][i],19)
        for j in range(8):
            t=.25+.084*j;r=.066*(1-j*.076)
            p=blade(t)-normal(t)*width(t)*.74
            spine(d,[p,p-normal(t)*r*1.42,p-normal(t)*r*2.23-U*r*.58,p-normal(t)*r*2.36-U*r*1.43],r,ivory,8,8)
        for j,t in enumerate([.01,.139,.281,.408,.535]):
            a=t+.275-.012*j
            for f in [-1,1]:
                def row(u,r,wt,ht):
                    return (blade(u)+normal(u)*r,normal(u)*wt,H*ht*f)
                r=.237-.017*j
                shield=scale(d,[row(t,.044,r*.55,r*.42),row(t+.063,.065,r*.96,r*.613),row(t+.117,.063,r,r*.593),row(a,r*.824,.008,.013)],jade if j%2 else teal,sea,brass,k=12,rowsN=9)
                for line in [-1,1]:
                    seam(d,[shield(u,k*line) for u,k in [(.903,.11),(.713,.24),(.602,.52),(.433,.63),(.311,.8)]],.009,leaf)
            crest=[blade(x)+normal(x)*w for x,w in [(t,.13),(t+.066,r*1.24),(a-.04,r*1.04),(a+.037,r*1.42)]]
            spine(d,crest,.055,patina,8)
            seam(d,[p+normal(t)*.023 for p in crest],.012,brass)
        # Translucent hind wings fold down the lateral abdominal seams.
        wing=bone('wing%d'%s,b,(s*.127,.2,1.31))
        # Two arched, offset membranes. The longitudinal veins are swept along
        # the actual curved surface. The transparent parts have no stacked shells.
        for j in range(2):
            def wingpoint(t,f):
                spread=(sin(pi*t)**.77)*(.153 if j==0 else .164)
                return V((s*(.129+.198*t+.208*sin(t*pi)+spread*f-.085*j),
                          .201+t*(1.716-j*.185)+.111*spread*f,
                          1.31-.767*t+.087*sin(pi*t)-j*.164*t+spread*(.28*(1-f*f)+.52*f)))
            def membrane(t,v):
                return wingpoint(t,v*2-1),('a4edcf' if j==0 else '75dcc3'),.72+.27*t+.16*sin(v*pi*4)**2
            grid(wing,steps(20),steps(12),membrane,V((0,0,1)),2)
            for k in [-.99,-.49,0,.5,.99]:
                seam(wing,[wingpoint(t,k) for t in [0,.13,.26,.4,.6,.79,.94,1]],.012 if abs(k)>.9 else .005,brass if k>=.95 else patina,13)
            for i in range(5):
                t=.18+.137*i
                seam(wing,[wingpoint(t+.063*f,f) for f in [-.99,-.47,0,.54,.99]],.004,leaf,7)
    # Imbricated abdomen, keel, pleural membrane and ventral rings.
    parent=b
    for j in range(7):
        y=.294+j*.205;z=1.124-j*.054-j*j*.0052;r=[.261,.365,.429,.454,.43,.336,.222][j]
        parent=bone('tail%d'%j,parent,(0,y,z))
        p=pos(parent)
        oval(parent,p,(r*.95,.267,r*.93),hide,12,6)
        for side in [-1,1]:
            w=V((0,0,r*.992));a=V((r*side,0,0));t=V((0,.223,-.083))
            scale(parent,[(p-t,w*.79,a*.78),(p,w,a),(p+t,w*.92,a*.98),(p+t*1.86+a*1.07-w*.64,w*.03,a*.074)],jade,leaf,amber)
            # Lower row sweeps underneath, with a dark recessed rim on each segment.
            L=a*.657-w*.689
            K=(a+w)*.47
            scale(parent,[(p-t,K*.67,L*.864),(p,K,L),(p+t,K*.92,L*1.056),(p+t*1.83+L*1.12,K*.046,L*.057)],patina,leaf,amber,k=8,rowsN=5)
        scale(parent,[(p-V((0,.16,0)),(r,0,0),(0,0,r*.85)),(p+V((0,.126,-.05)),(r*1.17,0,0),(0,0,r)),(p+V((0,.46,r*.81)),(.01,0,0),(0,0,.01))],teal,sea,brass)
def shade_mesh(mesh):
    # Horizon occlusion is baked to the mesh, keeping the sculpt readable on mobile.
    from mathutils.bvhtree import BVHTree
    tree=BVHTree.FromPolygons([v.co for v in mesh.vertices],[f.vertices[:] for f in mesh.polygons],all_triangles=True)
    directions=[V((cos(i*2.39996)*math.sqrt(1-h*h),sin(i*2.39996)*math.sqrt(1-h*h),h)) for i in range(18) for h in [(i+.5)/9-1]]
    for i,v in enumerate(mesh.vertices):
        P,n,col,mat=vs[i];N=v.normal
        occlusion=0
        for d in directions:
            dot=N.dot(d)
            if dot<.13:continue
            hit=tree.ray_cast(P+N*.003,d,.245)[3]
            if hit!=None:occlusion+=dot*(1-hit/.245)
        f=max(.241,1.14-.203*occlusion)*(.86+.285*rng.random())
        if kind=='gull':f=.74+.24*f
        vs[i]=(P,n,tuple(c*f for c in col),mat)


def enamel(mesh):
    import numpy as np
    from mathutils import Vector
    # Projection selected per panel, facing its largest area. Physical scale is constant in all LODs.
    uv=mesh.uv_layers.new(name='Cuticle')
    for f in mesh.polygons:
        a=max(range(3),key=lambda i:abs(f.normal[i]))
        for j in f.loop_indices:
            v=mesh.vertices[mesh.loops[j].vertex_index].co
            uv.data[j].uv=(v[(a+1)%3]*1.45+1,v[(a+2)%3]*1.45+1)
    N=512 if kind=='mantis' else 256
    y,x=np.mgrid[0:N,0:N]
    gen=np.random.default_rng(3328)
    def noise(k):
        table=gen.normal(size=(k,k))
        i,j=x*k/N,y*k/N
        u,v=i.astype(int),j.astype(int)
        rx,ry=i-u,j-v
        return ((1-rx)*table[u,v]+rx*table[(u+1)%k,v])*(1-ry)+((1-rx)*table[u,(v+1)%k]+rx*table[(u+1)%k,(v+1)%k])*ry
    v=noise(13)*.25+noise(36)*.2+noise(110)*.18+noise(245)*.12+noise(512)*.13
    grain=noise(180)*.34+noise(310)*.22+noise(60)*.43
    strata=np.sin((x*39+y*11)*2*pi/N+v*4)
    cracks=np.clip((.048-np.abs(noise(14)+noise(82)*.14))*19,0,1)
    v+=.092*strata-.47*cracks
    h=v*.39+grain*.61
    def tex(name,rgb,color):
        img=bpy.data.images.new(name,N,N,alpha=False)
        if not color:img.colorspace_settings.name='Non-Color'
        data=np.dstack([*rgb,np.ones_like(v)]).clip(0,1).astype('float32')
        img.pixels.foreach_set(data.ravel());img.pack()
        return img
    albedo=tex('Cuticle flecks',[.78+v*.47,.748+v*.41,.724+v*.38],True)
    def relief(h,strength,title):
        a,b=np.gradient(h)
        normal=np.stack([-b*strength,-a*strength,np.ones_like(a)],axis=2)
        normal=.5+.5*normal/np.linalg.norm(normal,axis=2)[:,:,None]
        return tex(title,[normal[:,:,i] for i in range(3)],False)
    if kind=='gull':albedo=tex('Feather grain',[.978+v*.087,.974+v*.083,.975+v*.081],True)
    normal=relief(h,.21 if kind=='gull' else .78,'Etching')
    xx=x/6.4;yy=y/8
    a=((xx+.5)%1-.5)**2+((yy+.5)%1-.5)**2
    b=(xx%1-.5)**2+(yy%1-.5)**2
    eye=relief(-np.minimum(a,b),2.8,'Ommatidia')
    for i,m in enumerate(mesh.materials):
        if i>=3:continue
        nodes=m.node_tree.nodes;links=m.node_tree.links
        bs=nodes.get('Principled BSDF')
        bs.inputs['Roughness'].default_value=[.48,.31,.44][i]
        bs.inputs['Metallic'].default_value=[.235,.31,.1][i]
        if i>=2:continue
        n=nodes.new('ShaderNodeTexImage');n.image=eye if i else normal;n.location=(-810,-220)
        bump=nodes.new('ShaderNodeNormalMap');bump.location=(-425,-224)
        links.new(n.outputs[0],bump.inputs['Color']);links.new(bump.outputs[0],bs.inputs['Normal'])
        mix=nodes.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1
        vtx=next(t for t in nodes if t.type=='VERTEX_COLOR')
        col=nodes.new('ShaderNodeTexImage');col.image=albedo
        col.location=(-800,210);vtx.location=(-800,475);mix.location=(-390,315)
        links.new(vtx.outputs[0],mix.inputs[1]);links.new(col.outputs[0],mix.inputs[2]);links.new(mix.outputs[0],bs.inputs['Base Color'])
def stance(clip,t):
    # Analytic two-link stance with alternating diagonal pairs. Tarsi compensate the last joint.
    from mathutils import Quaternion
    keys={}
    if clip in ('Down','Jump','Q','Dodge','Cheer','Call'):return keys
    delta,rot=pose('B',clip,t)
    if clip in ('Slash','Cross','Heavy','E','R','Alert','Feed'):
        power=math.exp(-((t-.574)/.137)**2) if clip not in ('Feed','Alert') else 0
        load=sin(min(1,t/.475)*pi) if clip not in ('Feed','Alert') else 0
        rot=Euler((.195*power-.073*load+.083*(sin(t*pi)**2 if clip=='Feed' else 0),0,(-.255*power+.14*load) if clip=='Slash' else 0)).to_quaternion()
    for s in [-1,1]:
        for j in [0,1]:
            n='leg%d_%d'%(s,j)
            A=pos(n);K=pos(n+'t');F=pos(n+'f')
            aim=A0=pos('B')+delta+rot@(A-pos('B'))
            goal=F.copy();goal.z=.095
            if clip in ('Walk','Follow','Run'):
                f=(t+.5*((s>0)+j))%1
                goal.y+=(.34 if clip!='Run' else .5)*((2*f-.5) if f<.5 else (1.5-2*f))
                goal.z+=.252*max(0,-sin(f*2*pi))**1.4
            d=goal-A0;L=(K-A).length;R=(F-K).length
            e=d.normalized();D=min(d.length,L+R-.0001)
            a=(L*L-R*R+D*D)/(2*D);b=math.sqrt(max(.001,L*L-a*a))
            pole=(K-A)-e*(K-A).dot(e)
            knee=A0+e*a+pole.normalized()*b
            q1=(K-A).rotation_difference(knee-A0);q2=(F-K).rotation_difference(goal-knee)
            keys[n]=rot.inverted()@q1;keys[n+'k']=Quaternion()
            keys[n+'t']=q1.inverted()@q2;keys[n+'f']=q2.inverted()
    return keys


def attack(clip,t):
    from mathutils import Quaternion
    keys=stance(clip,t)
    if clip not in ('Slash','Cross','Heavy','Down','E','R','Q','Jump','Call','Cheer','Alert','Feed'):return keys
    f=min(1,t*1.43);die=f*f*(3-2*f) if clip=='Down' else 0
    q=sin(t*pi)**2
    moving=clip in ('Slash','Cross','Heavy','E','R','Q')
    power=math.exp(-((t-.574)/.137)**2) if moving and t>0 and t<1 else 0
    load=sin(min(1,t/.475)*pi) if moving else 0
    spread=q if clip in ('Alert','Cheer','Call','Jump') else 0
    bow=q if clip=='Feed' else 0
    keys['B']=Euler((.195*power-.073*load+.21*die+.083*bow,0,(-.255*power+.14*load) if clip=='Slash' else 0)).to_quaternion()
    keys['neck']=Euler((.235*power-.094*load+.575*die+.501*bow,0,0)).to_quaternion()
    keys['head']=Euler((-.13*power+.114*die+.27*bow,0,0)).to_quaternion()
    for s in [-1,1]:
        name='arm%d'%s
        strike=power*(.09 if clip=='Slash' and s>0 else 1)
        if clip=='Cross':
            strike=math.exp(-((t-(.45 if s<0 else .67))/.111)**2) if 0<t<1 else 0
        out=load+spread
        elbow=V((.45*s,-.47,-.35)).lerp(V((.6*s,-.244,.138)),out).lerp(V((.212*s,-.62,-.101)),strike).lerp(V((.45*s,-.38,-.32)),die)
        fore=V((.218*s,-.175,.619)).lerp(V((.46*s,-.33,.426)),out).lerp(V((-.042*s,-.65,-.078)),strike).lerp(V((.173*s,-.65,.076)),die)
        Q1=(pos(name+'b')-pos(name)).rotation_difference(elbow)
        Q2=(pos(name+'c')-pos(name+'b')).rotation_difference(fore)
        # steer the long tibia along the attack arc, independently from the wrist
        start=V((.426*s,-.398,-1.67))
        end=start.lerp(V((1.41*s,-.96,-.44)),out).lerp(V((-.49*s,-1.213,-.88)),strike).lerp(V((.43*s,-1.61,-.063)),die)
        keys[name]=(keys['B']@keys['neck']).inverted()@Q1
        keys[name+'b']=Q1.inverted()@Q2
        keys[name+'c']=Q2.inverted()@start.rotation_difference(end)
        if clip=='Down':
            for j in range(2):
                n='leg%d_%d'%(s,j)
                K=pos(n+'t');F=pos(n+'f')
                R=Quaternion().slerp((K-pos(n)).rotation_difference(V((s,2*j-1,.12))),die)
                T=Quaternion().slerp((F-K).rotation_difference(V((s,2*j-1,-.386))),die)
                keys[n]=keys['B'].inverted()@R;keys[n+'k']=Quaternion()
                keys[n+'t']=R.inverted()@T;keys[n+'f']=T.inverted()
    return keys


def lotus(n,p,length,radius,side):
    # Recurved pink lobes with an ivory central vein and thin translucent hems.
    axis=V((side,length,.44-abs(side)*.47))
    W=V((radius,-side*.19,0))
    U=V((0,-.039,.07))
    rows=[(p,W*.31,U*.43),(p+axis*.33+V((0,0,.102)),W*.9,U),(p+axis*.653+V((0,0,.109)),W,U*.84),(p+axis,W*.045,U*.031)]
    lobe=scale(n,rows,'df678e','ffdae3','ffd2a8',k=10,rowsN=7)
    for side in [-1,1]:
        seam(n,[lobe(t,s*side) for t,s in [(.047,0),(.32,.38),(.66,.63),(.92,.69)]],.009,'ffd4d6',8)

def finish_species(k):
    if k=='mantis':return
    big=k in ('io','jinan')
    lava=k in ('io','spark','skink')
    water=k in ('jelly','jinan','fish')
    b='B'
    if k=='jelly':
        for i in range(12):
            a=i*pi/6;c=cos(a);s=sin(a)
            for j in range(3):
                p=V((c*.574,s*.574,.642-j*.032));seam(b,[p,(c*.442,s*.442,.93),(c*.074,s*.074,1.106)],.011,'df7fc2')
            n='stream%d'%(i%8)
            oval(b,(c*.599,s*.599,.597),(.032,.032,.051),'ffeb97',8,4,1)
        return
    m,accent,trim={'io':('332b38','69504a','ff9f38'),'skink':('423144','a04627','f6994f'),
     'spark':('623536','b13d28','ffbe55'),'jinan':('19535b','3fa7a1','edbb62'),'fish':('1c4f79','2594b3','ffd35b'),
     'moth':('413565','997dc6','ffe6a8'),'hopper':('245035','71aa39','d3cb5e')}[k]
    def shield(n,origin,r,w,d,along,col):
        p=V(origin);r=V(r);w=V(w);d=V(d);along=V(along)
        return scale(n,[(p,r*.64,d*.74),(p+along*.48,r,d),(p+along*.806,r*.827,d*.92),(p+along*1.38+w,r*.021,d*.076)],col,accent,trim,k=10,rowsN=6)
    h='head';p=pos(h);z=1 if big else .53
    R=1 if big else .62
    def H(x,y,z):return p+V((x,y,z))*R
    # Interlocking nose, jaw hinge, eyebrow and overlapping cheek shields
    if big:
        scale(h,[(H(0,.163,.28),(.32,0,0),(0,0,.114)),(H(0,-.245,.302),(.467,0,0),(0,-.063,.24)),(H(0,-.537,.195),(.24,0,0),(0,-.145,.105)),(H(0,-.901,.021),(.113,0,0),(0,-.071,.072)),(H(0,-.981,-.144),(.007,0,0),(0,-.014,0))],m,accent,trim,k=18,rowsN=12)
    else:
        scale(h,[(H(0,.091,.23),(.183,0,0),(0,0,.047)),(H(0,-.27,.278),(.242,0,0),(0,-.035,.112)),(H(0,-.641,.062),(.098,0,0),(0,-.061,.028)),(H(0,-.684,-.18),(.01,0,0),(0,-.012,0))],m,accent,trim)
    for s in [-1,1]:
        if big:
            seam(h,[H(.013*s,-.982,-.202),H(.245*s,-.854,-.193),H(.36*s,-.68,-.172),H(.391*s,-.51,-.166)],.029,black,10)
            oval(h,H(.127*s,-.915,-.053),(.053,.032,.045),black,9,5)
            for j in range(4):
                shield(h,H(.32*s,-.42,.246-.098*j),(0,-.055,.132),(.114*s,0,-.13),(.208*s,0,.04),(.19*s,.533,-.031),m if j%2 else accent)
            for j in range(3):
                seam(h,[H(s*.168,-.643,.148+j*.018),H(s*.273,-.588,.185+j*.037),H(s*.46,-.436,.21+j*.055),H(s*.624,-.184,.314+j*.078)],.029-j*.004,[trim,m,accent][j])
            oval(h,H(s*.313,-.562,.087),(.107,.062,.079),'191421',12,7,1)
            oval(h,H(s*.322,-.607,.087),(.063,.032,.049),'ffb52c' if lava else '8ffbc7',12,7,1)
            oval(h,H(s*.328,-.631,.086),(.018,.014,.044),black,8,6,1)
            if k=='jinan':
                for j in range(4):
                    spine(h,[H(.085*s,-.738,-.302),H(s*(.216+.053*j),-.687,-.554),H(s*(.293+.072*j),-.553,-.773),H(s*(.302+.096*j),-.609,-1.058+.061*j)],.047,'ecf7e2',10)
                seam(h,[H(.12*s,-.925,-.14),H(.721*s,-1.072,.139),H(1.12*s,-.459,.318),H(1.32*s,.537,.442),H(1.154*s,.842,.67)],.026,trim,16)
                for t in range(3):
                    spine(h,[H(.21*s,.08,.32),H(.34*s,.25,.63),H((.69+.123*t)*s,.82,.98-t*.19),H((.785+.088*t)*s,1.19,1.07-t*.216)],.084,'f9e2a0',10)
            else:
                for j in range(3):
                    spine(h,[H(.33*s,-.25,.23),H(.52*s,-.05,.515),H((.68+.12*j)*s,.271,.816-.117*j)],.154,accent,5,6)
                for j in range(3):
                    spine(h,[H(.31*s,-.465,-.18),H(.434*s,-.527,-.12),H(.56*s,-.477,.197-j*.103)],.087,ivory)
        else:
            for j in range(2):
                seam(h,[H(.14*s,-.62,.127+j*.03),H(.267*s,-.53,.252+j*.049),H(.503*s,-.275,.144+j*.066)],.016,trim if not j else m)
            oval(h,H(.339*s,-.62,.132),(.051,.035,.059),black,9,6,1)
            oval(h,H(.365*s,-.654,.153),(.019,.015,.021),'fbf8ea',7,5,1)
        for j in range(4 if big else 3):
            size=(.62 if k=='io' else .39 if k=='jinan' else .361)
            y=(-.784+j*.394 if big else -.401+j*.249)
            n='plate%d_%d'%(s,min(2,j)) if k=='io' else b
            shield(n,(s*size*.714,y,z+.04),(0,.032,.341 if big else .197),(s*size*.572,0,-.091),(s*size*.636,0,.053),(.014*s,.423 if big else .261,-.069),m if j%2 else accent)
        if k in ('moth','fish','jinan','spark'):
            n='wing%d'%s
            for i in range(3):
                reach=[1.55,1.32,1.01][i] if k=='moth' else [1.26,1.112,.93][i]
                a=V((s*.221,-.188,z+.03));p=V((s*reach,-.818+.672*i,z+.251+.219*(2-i)))
                q=a.lerp(p,.59);q.z+=.116
                plume=scale(n,[(a,(0,.058,0),(0,0,.031)),(q,(0,.385,0),(0,0,.109)),(q.lerp(p,.671),(0,.311,0),(0,0,.073)),(p,(0,.016,0),(0,0,.026))],m if i%2 else accent,'e38b9b' if water else trim,trim)
                if k=='moth':
                    point=plume(.64,.42)
                    for radius,color,extra in [(.147,'ffda8e',0),(.116,m,.016),(.069,'9be3dc',.032)]:
                        oval(n,point+V((0,0,extra)),(radius*.74,radius,.028),color,12,5)
        if k in ('io','jinan','skink','hopper'):
            for j in range(2 if k!='hopper' else 3):
                n='leg%d_%d'%(s,j)
                A=pos(n);K=pos(n+'k');F=pos(n+'f')
                width=.254 if k=='io' else .141 if big else .084
                collar(n,A,K,width*1.062,m);collar(n+'k',K,F,width*.941,accent)
                for a,p,q in [(n,A,K),(n+'k',K,F)]:
                    shield(a,p,(width*.939*s,width*.25,0),(0,-width*.86,-.031),(width*s*.46,-width,.059),q-p,m)
                if k=='hopper' and j==2:
                    shield(n,A,(0,.115,.112),(s*.106,0,.015),(s*.177,.032,.142),K-A,m)
        if k=='spark':
            for i in range(5):
                thorn(b,(s*.153,.016,z+.17),(s*(.34+.103*i),.191+i*.03,z+.891-i*.143),.102,'ffd66a' if i%2 else 'a8f6e3',5)
    for j in range(11 if k=='jinan' else 5):
        n='tail%d'%j
        r=(.42 if big else .21)*(1-j/(12 if k=='jinan' else 6))
        P=pos(n)
        shield(n,P-V((0,.178 if big else .11,0)),(r,0,0),(0,0,r*.791),(0,0,r*.97),(0,.369 if big else .174,0),m)
        for s in [-1,1]:
            if k=='fish' and j==4:
                shield(n,P,(.063,0,.13),(0,.118,.087*s),(.033,0,.086*s),(0,.49,.281*s),accent)

