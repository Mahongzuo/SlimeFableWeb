"""Blender 5.2, --background --factory-startup --python scripts/pet-studio/sculpt.py
Original vertex-painted articulated models. Author coordinates are Y up, +Z towards the nose.
Each pivot owns a continuous local coordinate frame; the game poses the hierarchy at runtime.
"""
import bpy, math, random, os, sys
from math import sin,cos,pi,sqrt,exp,atan2
from mathutils import Vector, Euler
from pathlib import Path
from functools import lru_cache
root=Path(__file__).resolve().parents[2]
out=root/'public/models/pet-studio'
studio=root/'qa/evidence/pet-studio'
out.mkdir(exist_ok=True,parents=True)
studio.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
V=Vector
@lru_cache(None)
def rgb(h):
    return tuple(((int(h[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))
def color(c):return rgb(c) if isinstance(c,str) else c
def mix(a,b,w):
    w=max(0,min(1,w))
    return tuple(u+(v-u)*w for u,v in zip(color(a),color(b)))
def tone(c,v):return tuple(t*v for t in color(c))
def vec(v):return (v[0],-v[2],v[1])
def bell(t):return exp(-t*t)
def smooth(t):
    t=max(0,min(t,1))
    return t*t*(3-2*t)
def material(name,rough):
    m=bpy.data.materials.new(name);m.use_nodes=True
    tree=m.node_tree;bs=tree.nodes.get('Principled BSDF')
    vc=tree.nodes.new("ShaderNodeVertexColor");vc.layer_name='Pigment'
    tree.links.new(vc.outputs['Color'],bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value=rough
    return m
fur=material('Brushed velvet',.84)
glass=material('Polished iris',.26)
milk='fff4da';white='fffbf1';peach='ff9980';nose='492932';ink='291b24';pink='ed907d';amber='ffae33'
class Part:
    def __init__(self,name,pivot,parent=None):
        self.name=name;self.pivot=V(pivot);self.parent=parent
        self.verts=[];self.faces=[];self.cols=[]
        parts.append(self)
    def loft(self,rows,n):
        prev=None
        for row in rows:
            start=len(self.verts)
            for p,col in row:
                self.verts.append(vec(V(p)-self.pivot));self.cols.append((*color(col),1))
            if prev!=None:
                for j in range(n):
                    k=(j+1)%n
                    self.faces.append((prev+j,prev+k,start+k,start+j))
            prev=start
    def egg(self,center,radii,col,rot=(0,0,0),n=20,m=12,shape=None):
        c=V(center);R=Euler(rot).to_matrix()
        def sample(j,i):
            a=2*pi*j/n;b=(i/m-.5)*pi
            x,y,z=sin(a)*cos(b),sin(b),cos(a)*cos(b)
            p=V(shape(x,y,z) if shape else (x,y,z))
            v=c+R@V([p[t]*radii[t] for t in range(3)])
            paint=col(x,y,z) if callable(col) else col
            return v,tone(paint,.84+.16*y)
        self.loft(([sample(j,i) for j in range(n)] for i in range(m+1)),n)
    def plume(self,points,c,n=10):
        # Tapered ribbon with an elliptical cross-section, following a curved spine.
        rows=[];basis=None
        if n>=18 and len(points)>=5:
            paint=c;path=[V(p) for p in points];points=[]
            for k in range(len(path)-1):
                a,b,c,d=path[max(k-1,0)],path[k],path[k+1],path[min(k+2,len(path)-1)]
                for t in [0,1/3,2/3]:
                    points.append((b*2+(c-a)*t+(a*2-b*5+c*4-d)*t*t+(-a+b*3-c*3+d)*t**3)*.5)
            points.append(path[-1]);c=paint
        for i,(x,y,z,r,*w) in enumerate(points):
            d=(V(points[min(i+1,len(points)-1)][:3])-V(points[max(0,i-1)][:3])).normalized()
            if basis==None:basis=V((1,0,0)) if abs(d.x)<.9 else V((0,0,1))
            b=d.cross(basis).normalized();basis=b.cross(d).normalized()
            t=i/(len(points)-1)
            rows.append([(V((x,y,z))+basis*(r*cos(a))+b*((w[0] if w else r)*sin(a)),c(t,a) if callable(c) else c) for a in [j*2*pi/n for j in range(n)]])
        self.loft(rows,n)
    def line(self,points,r,c,n=7):
        self.plume([(*p,r*(.1 if i in (0,len(points)-1) else 1)) for i,p in enumerate(points)],c,n)
    def finish(self):
        mesh=bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.verts,[],self.faces);mesh.update()
        attr=mesh.color_attributes.new(name='Pigment',type='BYTE_COLOR',domain='POINT')
        for v,c in zip(attr.data,self.cols):v.color=c
        mesh.color_attributes.active_color=attr
        mesh.polygons.foreach_set("use_smooth",[True]*len(mesh.polygons))
        mesh.materials.append(glass if self.name.startswith('Eye') else fur)
        obj=bpy.data.objects.new(self.name,mesh);bpy.context.collection.objects.link(obj)
        if self.parent:obj.parent=self.parent.obj
        if self.name=='Lids':obj.scale=(.001,)*3
        obj.location=vec(self.pivot-(self.parent.pivot if self.parent else V((0,0,0))))
        self.obj=obj
        return obj

def facepaint(x,y,z):
    u=abs(x);c=base
    if dog:
        c=mix(c,'ffcf80',smooth((z-.15)*2))
        c=mix(c,milk,smooth((-y-.23+.25*bell(u/.42))*8)*smooth(z*6))
    if cat:
        c=mix('f69c47','ffbf67',smooth((.62-y)*1.3))
        for i in range(3):
            stripe=bell((u-(.23+i*.23)*(1+.25*y))/.072)
            c=mix(c,'bc512a',stripe*smooth((y-.34-i*.10)*6))
        c=mix(c,'bc512a',smooth((u-.64)*8)*(bell((y+.10-.23*(u-.7))/.065)+bell((y+.30-.18*(u-.7))/.06)))
        c=mix(c,white,smooth((-y-.19+.32*bell(u/.26))*9)*smooth(z*5))
    if bun:
        c=mix('d8a682','fff1d9',smooth((.30-u+.17*bell((y+.35)/.42))*14))
        c=mix(c,white,smooth((-y-.32)*6))
    if pig:
        c=mix('613a33' if x<0 else 'da7639',milk,smooth((.20-u+.17*bell((y+.36)/.62)+.06*sin(6*y))*11))
        c=mix(c,milk,smooth((-y-.46)*6))
    if ham:c=mix(c,milk,smooth((-y-.17+.23*bell(u/.3)+.18*bell((u-.75)/.2))*9))
    if hedge:c=mix('fff1cd','d99870',smooth((u-.32)*1.5)*smooth((y+.44)*2))
    if parrot:
        c=mix('70b047','ffe85a',smooth((z+.17)*2.6))
        c=mix(c,'254d35',(.5+.46*cos(46*y+3*x))*smooth((y-.16)*8)*smooth((.55-z)*3))
        c=mix(c,'406bb0',smooth((.19-math.hypot(u-.68,y+.24))*20)*smooth(z*5))

    if slug=='chick':c=mix(c,'fff0b5',smooth((-y-.08)*2.8))
    if duck and slug=='duckling':c=mix(c,'fff2bc',smooth((-y+.09-.28*bell((u-.6)/.2))*5))
    if not parrot:
        c=mix(c,peach,.74*bell((u-.63)/.21)*bell((y+.245)/.14)*smooth(z*4))
    c=tone(c,1-.18*bell((u-.47)/.19)*bell((y+.04)/.22)*smooth(z*6)-.105*bell((y+.4)/.29)*bell(u/.51)*smooth(z*4))
    return c

def face():
    global head
    def shape(x,y,z):
        cheek=1+(.155 if ham else .035 if pig or hedge else .085)*bell((y+.32)/.41)
        return x*cheek,y*(1-.07*y),z*(1-.08*y)
    head=Part('Crown',(0,Y-.12,Z-.10),body)
    head.egg((0,Y,Z),(W,H,D),facepaint,n=80,m=48,shape=shape)
    lids=Part('Lids',(0,Y,Z),head)
    for side in (-1,1):
        u=.54 if ham or pig else .47 if not bird else .50
        X=W*u*side;F=Z+D*sqrt(1-u*u)-.009
        eyeY=Y-.04*H;R=W*(.142 if pig else .156 if not bird else .166)
        eye=Part('EyeL' if side<0 else 'EyeR',(X,eyeY,F),head)
        def iris(x,y,z):
            r=math.hypot(x,y)
            c=mix('1f1822','885037' if not cat else '508269',smooth((-y-.18)*1.6))
            return mix(c,'291523',smooth((r-.8)*7))
        eye.egg((X,eyeY,F),(R,1.12*R,.54*R),iris,(0,side*.38,0),32,20)
        for dx,dy,r in [(-.21,.42,.248),(.29,.09,.098)]:
            eye.egg((X+R*(dx+.21*side),eyeY+R*dy,F+.49*R),(R*r,)*3,'ffffff',n=12,m=8)
        lids.line([(X+R*a,eyeY+R*(.19-.35*a*a),F+R*(.46-.40*side*a-.115*a*a)) for a in [i/5 for i in range(-5,6)]],.009,ink,8)
        if cat or dog:
            head.egg((X*1.05,Y+.245*H,F-.011),(.042,.014,.022),milk,(0,side*.44,-side*.19))
        if not bird:
            for i in (0,1):
                if not (cat or pig or ham or bun):break
                head.line([(side*W*.43,Y-H*(.34+i*.09),Z+D*.91),(side*W*.73,Y-H*(.35+i*.13),Z+D*.86),(side*W*1.06,Y-H*(.32+i*.23),Z+D*.79)],.0037,'9c6951')
    if cat or dog or ham or bun:
        for j in range(-1,2):
            x=j*.052
            head.plume([(x,Y+.70*H,Z+.045,.028),(x,Y+.89*H,Z+.067,.043),(x+.019,Y+H*.97,Z+.046,.031),(x+.052,Y+H*(1.069-abs(j)*.04),Z+.029,.001)],mix(base,light,.27),12)
    if bird:
        if parrot:
            head.egg((0,Y-.031,Z+D),(.071,.044,.044),'80afcf')
            for s in (-1,1):
                head.egg((s*.029,Y-.022,Z+D+.04),(.010,.008,.008),'30465f',n=10,m=6)
                for j in range(2):
                    u=.28+.17*j
                    head.egg((s*W*u,Y-.522*H,Z+D*sqrt(1-.49**2-u*u)),(.016,.018,.014),'2e4255',n=12,m=8)
            head.plume([(0,Y-.032,Z+D+.02,.038),(0,Y-.06,Z+D+.061,.069),(0,Y-.105,Z+D+.085,.046),(0,Y-.154,Z+D+.08,.001)],'f79935',20)
        else:
            w=.141 if duck else .088
            head.egg((0,Y-.074,Z+D+.022),(w,.034,.137 if duck else .076),'d95b21',(-.05,0,0))
            head.egg((0,Y-.042,Z+D+.032),(w*1.07,.044,.143 if duck else .085),'ff9d27',(.07,0,0),28,14)
            if duck:
                for s in (-1,1):head.egg((s*.041,Y-.003,Z+D+.067),(.009,.005,.017),'a64e22',n=10,m=6)
        return
    muzzle=Part('Muzzle',(0,Y-.10,Z+D*.91),head)
    snout=.116 if dog else .095 if hedge else .029
    for s in (-1,1):
        muzzle.egg((s*W*.119,Y-H*.305,Z+D*.88+snout*.36),(W*.23,H*.21,.085+snout*.51),milk,n=22,m=14)
    F=Z+D*.88+snout*.85+.077
    noseY=Y-.216*H
    nr=.063 if dog else .045 if hedge else .032
    muzzle.egg((0,noseY,F),(nr,nr*.72,nr*.70),nose if dog or hedge else 'c67569',shape=lambda x,y,z:(x*(1+.29*y),y,z))
    muzzle.egg((-.22*nr,noseY+.34*nr,F+.58*nr),(.27*nr,.114*nr,.12*nr),'ffded0',n=10,m=6)
    for s in (-1,1):
        muzzle.line([(s*x,noseY-nr*.53-y,F-.008-z) for x,y,z in [(0,.0,0),(0,.024,0),(.014,.033,.001),(.03,.031,.004),(.042,.019,.008)]],.006,ink)
    if dog:
        muzzle.egg((0,noseY-.079,F-.019),(.05,.06,.031),'5a2825')
        tongue=Part('Tongue',(0,noseY-.08,F),muzzle)
        tongue.egg((0,noseY-.112,F+.003),(.037,.052,.025),'ff7985',(-.25,0,0))
        tongue.line([(0,noseY-.08,F+.026),(0,noseY-.11,F+.029),(0,noseY-.134,F+.029)],.0027,'bc4d59')

def ears():
    if bird:
        if slug=='hen':
            for j in range(3):head.egg((0,Y+H*.91,Z+.135-j*.105),(.055,.102-j*.013,.083),'dc423c',(.17,0,0))
            for s in (-1,1):head.egg((s*.039,Y-.135,Z+D*.87),(.045,.085,.05),'ed644e')
        elif not parrot:
            for i in range(3):
                x=(i-1)*.067
                head.plume([(x,Y+H*.73,Z,.03),(x,Y+H*.88,Z,.054),(x+.022,Y+H*1.06,Z-.046,.037),(x+.058,Y+H*(1.17-.067*abs(i-1)),Z-.102,.001)],light)
        return
    for s in (-1,1):
        X=s*W*.76;F=Z+.015
        ear=Part('EarL' if s<0 else 'EarR',(X,Y+.54*H,F),head)
        if dog or bun:
            l=.70 if bun else .53
            ear.egg((s*W*1.02,Y+.56*H-l*.42,F+.014),(.146 if dog else .124,l*.56,.132 if dog else .10),
                lambda x,y,z:mix('ad5527','ed9e49',smooth(y*.5+.52)) if dog else mix('deb088','f6a18e',smooth((z-.70)*10)*smooth((.82-abs(y+.06))*11)),
                (-.17,0,s*.09),32,24,lambda x,y,z:(x*(1-.29*y)-s*.48*y*y,y,z))

        elif cat:
            for radius,front,c in [(1,.0,'ef8735'),(.62,.064,'f79a90')]:
                ear.plume([(X*.68,Y+.47*H,F+front,.12*radius,.07*radius),
                    (X*.83,Y+.71*H,F+front,.159*radius,.097*radius),
                    (X*.99,Y+.99*H,F+front,.106*radius,.080*radius),
                    (X*1.08,Y+(1.07+.2*radius)*H,F+front-.007,.038*radius,.04*radius),
                    (X*1.10,Y+(1.14+.2*radius)*H,F+front-.02,.002,.002)],c,24)
        else:
            scale=.09 if hedge else .119
            ec='a55b38' if not pig else '643731'
            ear.egg((X,Y+.66*H,F), (scale,scale*1.11,scale*.6),ec,(0,s*.26,-s*.43))
            ear.egg((X+s*.008,Y+.68*H,F+.035),(scale*.74,scale*.79,scale*.38),pink,(0,s*.26,-s*.43))

def coat(x,y,z):
    c=base
    if pig:
        c=mix(milk,'aa5528',smooth((-z-.08+.16*x)*10))
        c=mix(c,'472a2a',smooth((-x-.21)*6)*smooth((.29-z)*7))
    if parrot:c=mix('50b87a','21856b',smooth((-z-.05)*1.5))
    if cat:
        for j in range(4):
            c=mix(c,'c25a2a',bell((z+.70-j*.35-.13*x*x)/.074)*smooth((y+.28+.2*sin(j*3))*3))
    if hedge:c=mix('f8dbad','76452d',smooth((y+.37)*7))
    c=mix(c,light,smooth((-y-.16+.7*max(z,0)**2)*4))
    return tone(c,1-.26*smooth((z-.12)*2)*smooth((y+.5)*2)-.14*bell((abs(x)-.8)/.3)*bell((y+.4)/.29))

def legs():
    for s in (-1,1):
        suffix='L' if s<0 else 'R'
        if bird:
            wing=Part('Wing'+suffix,(s*B*.84,C+.065,-.052),body)
            for j in range(4):
                wing.egg((s*(B*.91-.006*j),C+.066-.043*j,-.207+.046*j),(.083,.084,.254-.038*j),
                    ('276d54' if j%2 else '508755') if parrot else mix(base,light,.25+j*.21),
                    (.22,-s*.25,0),18,10)
            wing.egg((s*B*.985,C+.034,-.067),(.092,.123,.168),'9bbf39' if parrot else base,(.23,-s*.15,0))
            if parrot:
                for j in range(4):
                    for k in range(3):
                        wing.egg((s*(B*1.214-k*.009),C+.096-j*.036,-.13-.061*k+.019*j),(.014,.015,.029),'294d46',(.29,-s*.32,0),10,6)
            x=s*.116
            foot=Part('Foot'+suffix,(x,C-.098,.01),body)
            orange='d99c89' if parrot else 'f58e29'
            foot.egg((x,.125,.018),(.036,.119,.036),orange)
            foot=Part('Ankle'+suffix,(x,.043,.01),foot)
            if duck:foot.egg((x,.034,.084),(.104,.032,.135),orange)
            for j in (-1,0,1):foot.egg((x+.039*j,.031,.092),(.032,.031,.098),orange,(0,j*.4,0),14,9)
            foot.egg((x,.034,-.018),(.028,.024,.068),orange)
        else:
            for front in (False,True):
                z=.139 if front else -.338
                x=s*B*.593
                y=C-.014
                thick=.099 if dog or cat or bun else .084
                leg=Part(('Fore' if front else 'Hind')+suffix,(x,y,z),body)
                leg.egg((x,y*.63,z), (thick,y*.56,thick*1.15),
                    lambda x,y,z:mix(milk if not hedge else '895042',base,smooth((y+.62)*2)),(.04 if front else -.14,0,0))
                if not front:
                    leg.egg((x*1.13,y*.8,z),(thick*1.31,y*.53,thick*1.59),base if not pig else 'ad512b',(-.14,0,0))
                paw=Part(('Paw' if front else 'Heel')+suffix,(x,.082,z),leg)
                pc=milk if not hedge else '82513b'
                paw.egg((x,.069,z+.029),(thick*.97,.069,.155 if bun and not front else thick*1.28),pc)
                for j in (-1,0,1):paw.egg((x+j*thick*.45,.052,z+thick*1.16),(.037,.039,.044),pc,n=12,m=8)
                for j in (-1,1):
                    paw.line([(x+j*.022,.03,z+thick*1.47),(x+j*.022,.053,z+thick*1.55),(x+j*.022,.078,z+thick*1.38)],.0038,'cf9070')
def finish():
    if cat or dog:
        tail=Part('Tail',(0,C,-.484),body)
        if cat:
            tail.plume([(0,C,-.44,.065),(.04,C+.038,-.60,.076),(.106,C+.14,-.67,.071),(.143,C+.29,-.67,.067),
                        (.128,C+.42,-.65,.069),(.079,C+.493,-.64,.073),(.0,C+.523,-.64,.065),(-.064,C+.51,-.63,.049),(-.105,C+.488,-.61,.002)],
                        lambda t,a:mix(mix(base,'bc5423',smooth(2*cos(t*29))),milk,smooth((t-.64)*9)),20)
        else:
            tail.plume([(0,C,-.39,.074),(.03,C+.048,-.534,.103),(.09,C+.122,-.653,.097),(.11,C+.244,-.72,.074),(.105,C+.345,-.705,.04),(.082,C+.418,-.67,.001)],lambda t,a:mix(base,milk,smooth((t-.56)*2.7)),18)
        # Pointed ruff just below the chin.
        for j in range(-3,4):
            body.plume([(j*.048,C+.105,.147,.03),(j*.056,C,.197,.073),(j*.061,C-.082,.208,.053),(j*.066,C-.16+.021*abs(j),.196,.002)],light)
    if bun or ham:
        tail=Part('Tail',(0,C,-.51),body)
        tail.egg((0,C+.025,-.54),(.128,.134,.122) if bun else (.047,.052,.046),white)
    if bird:
        tail=Part('Tail',(0,C,-.319),body)
        for j in (-1,0,1):
            l=.32 if parrot else .147
            tail.egg((j*.076,C+.08,-.31-l*.4),(.071,.057,l*(1-.17*abs(j))),('286787' if j==0 else '479e68') if parrot else light,(.38,-j*.19,0))
    if hedge:
        # Alternate rows of tapered quills, inset at the root.
        for i in range(15):
            a=(i+.35)*pi/16
            for j in range(19):
                b=(j-9+(i%2)*.47)*.204
                x,y,z=sin(b)*sin(a),cos(b)*sin(a),cos(a)
                p=V((x*B,C+y*.292,-.101+z*.449))
                d=V((x+.085*sin(i*5+j),y+.09*cos(j*3+i),-.72+z*.68)).normalized()
                if z>.41 and abs(x)<.58:continue
                r=.054*min(1,.35+sin(a))
                body.plume([(*(p-d*.09),r*.65),(*p,r),(*(p+d*.065),r*.73),(*(p+d*(.102+.024*sin(i*8+j))),.002)],
                           lambda t,a:mix('754231' if j%3 else '975734','ffe1ae',smooth((t-.44)*2.5)),9)

styles={
# main coat, light coat, head width, height, depth, centre y/z, shoulder, belly
'golden-retriever':('efaa55','ffdf99',.382,.342,.318,.626,.273,.289,.38),
'orange-tabby':('f49746','fff0cf',.382,.337,.303,.63,.268,.277,.381),
'lop-eared-rabbit':('e2b78c','fff3d7',.376,.332,.319,.625,.228,.298,.359),
'hamster':('f2b36d','fff2cf',.373,.317,.282,.426,.173,.355,.318),
'guinea-pig':('ac542c','fff2cf',.318,.289,.304,.429,.249,.322,.31),
'hedgehog':('dca267','ffe1ac',.346,.294,.273,.409,.257,.336,.295),
'chick':('ffce4c','fff2bb',.365,.334,.317,.572,.10,.307,.36),
'duckling':('ffdc79','fff1b3',.333,.311,.296,.56,.184,.30,.34),
'budgerigar':('58be78','a3db63',.303,.312,.277,.592,.146,.257,.385),
'hen':('c26537','ffe4ac',.285,.274,.275,.657,.23,.322,.399),
'pekin-duck':('fff9ed','fff1cb',.269,.273,.274,.65,.22,.313,.387)}
for index,(slug,(base,light,W,H,D,Y,Z,B,C)) in enumerate(styles.items()):
    dog=slug=='golden-retriever';cat=slug=='orange-tabby';bun=slug=='lop-eared-rabbit'
    pig=slug=='guinea-pig';ham=slug=='hamster';hedge=slug=='hedgehog'
    duck=slug in ('duckling','pekin-duck');parrot=slug=='budgerigar';bird=duck or parrot or slug in ('chick','hen')
    parts=[]
    body=Part('Buddy',(0,C,-.1))
    body.egg((0,C,-.1),(B,.292 if not bird else .286,.38 if ham else .457 if not bird else .365),coat,n=52,m=30,shape=lambda x,y,z:(x*(1-.12*z),y,z))
    face();ears();legs();finish()
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:p.finish().select_set(True)
    bpy.context.view_layer.objects.active=body.obj
    bpy.ops.export_scene.gltf(filepath=str(out/(slug+'.glb')),export_format='GLB',use_selection=True,export_animations=False,export_yup=True,export_texcoords=False,export_cameras=False,export_lights=False,export_vertex_color='ACTIVE',export_attributes=False)
    body.obj.name=slug
    body.obj.location.x+=2*(index%4);body.obj.location.y+=2*(index//4)
    for ob in parts[1:]:ob.obj.name=slug+'_'+ob.name
bpy.ops.wm.save_as_mainfile(filepath=str(studio/'Companions.blend'))
