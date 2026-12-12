"""Crystal Palace fabrication. Design axes are east, up, south in metres."""
import bpy, json, gzip, struct, random
from pathlib import Path
from math import pi,sin,cos,sqrt,tau
from mathutils import Vector
root=Path(__file__).resolve().parents[2]
dest=root/'public/ocean/glass'
dest.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
rng=random.Random(1860)
U=rng.uniform
scene=bpy.context.scene
palette={}
def paint(name,hexcode,kind=0):
    col=bytes.fromhex(hexcode)
    mat=bpy.data.materials.new(name)
    mat.diffuse_color=(*[(v/255)**2.2 for v in col],.34 if kind==4 else 1)
    mat.roughness={1:.38,2:.26,4:.12,5:.48,6:.28}.get(kind,.79)
    mat.metallic={1:.58,2:.79,6:.72}.get(kind,0.)
    palette[name]=(mat,col+bytes([kind]))
    return name
stone=paint('Portland limestone','c8b79d',3)
pale=paint('Carved marble','ebdcc4',3)
shadow=paint('Recessed stone','796c60',3)
floor=paint('Inlaid terrazzo','beaa90',7)
path=paint('Flagstones','bcae99',8)
iv=paint('Bone enamel','dcc8a4',1)
gold=paint('Gilt brass','d29846',2)
brass=paint('Aged bronze','986133',2)
iron=paint('Bottle green iron','244143',1)
rail=paint('Graphite','273139',1)
black=paint('In shadow','19171a')
zinc=paint('Lead flashing','4c5a60',1)
glass=paint('Cylinder glass','88a4ac',4)
pane=paint('Rolled glass','9aabb1',4)
wood=paint('Walnut','67351f',5)
cask=paint('Rosewood','8a482b',5)
pipe=paint('Polished tin','d4cabe',6)
red=paint('Velvet','922833')
teal=paint('Malachite','15665e',2)
linen=paint('Silk','ebc996')
bark=paint('Palm bark','765131',5)
leaves=[paint('Fronds '+str(i),v,9) for i,v in enumerate(['193927','26492a','536627','748839','495f23','294224','677932'])]
flowers=[paint('Petals '+str(i),v,9) for i,v in enumerate(['e14746','efaaa0','efc776','faf3dc','8e3751'])]
cloth=[paint('Taffeta '+str(i),v) for i,v in enumerate(['36667b','91464a','302835','af803d','295149','7d7b98','d9b884'])]
skin=paint('Complexion','ca9068')
water=paint('Pool','297971',10)

class Module:
    def __init__(self,name,level=0):
        self.name=name
        self.level=level
        self.parts={}
        self.copies=[]
    def put(self,x=0,y=0,z=0,rot=0,s=1):
        self.copies.append((x,y,z,rot,s))
    def mesh(self,m,pts,faces):
        vs,fs,ms,attrs=self.parts.setdefault(m in (glass,pane),([],[],[],bytearray()))
        i=len(vs)
        vs.extend(pts)
        fs.extend([tuple(i+j for j in f) for f in faces])
        ms.extend([m]*len(faces))
        attrs.extend(palette[m][1]*len(pts))
    def quad(self,m,*v):
        self.mesh(m,v,[(0,1,2,3)])
    def box(self,m,x,y,z,w,h,d):
        v=[(x+a*w*.5,y+b*h*.5,z+c*d*.5) for c in (-1,1) for b in (-1,1) for a in (-1,1)]
        self.mesh(m,v,[(0,2,3,1),(4,5,7,6),(1,3,7,5),(0,4,6,2),(2,6,7,3),(0,1,5,4)])
    def rod(self,m,a,b,r,n=5,end=None):
        a,b=Vector(a),Vector(b)
        axis=(b-a).normalized()
        u=axis.orthogonal().normalized()
        v=axis.cross(u)
        pts=[p+rad*(cos(tau*j/n)*u+sin(tau*j/n)*v) for p,rad in [(a,r),(b,end if end!=None else r)] for j in range(n)]
        faces=[(j,(j+1)%n,(j+1)%n+n,j+n) for j in range(n)]
        faces.extend([tuple(reversed(range(n))),tuple(range(n,2*n))])
        self.mesh(m,pts,faces)
    def turn(self,m,x,y,z,profile,n=12,cap=True):
        v=[(x+r*cos(tau*i/n),y+h,z+r*sin(tau*i/n)) for h,r in profile for i in range(n)]
        faces=[(a,a+n,b+n,b) for k in range(len(profile)-1) for i in range(n) for a,b in [(k*n+i,k*n+(i+1)%n)]]
        if cap:faces.extend([tuple(range(n)),tuple(reversed(range(len(v)-n,len(v))))])
        self.mesh(m,v,faces)
    def orb(self,m,x,y,z,w,h=None,d=None,n=8):
        h=h or w;d=d or w
        vs=[(x+w*cos(tau*i/n)*sin(t),y-h*cos(t),z+d*sin(tau*i/n)*sin(t)) for t in (.12,.87,1.57,2.28,3.02) for i in range(n)]
        faces=[(a,a+n,b+n,b) for k in range(4) for i in range(n) for a,b in [(k*n+i,k*n+(i+1)%n)]]
        self.mesh(m,vs,faces+[tuple(range(n)),tuple(reversed(range(4*n,5*n)))])
    def arc(self,m,x,y,z,r,width,depth,n=16,start=0,end=pi):
        v=[(x+rad*cos(a),y+rad*sin(a),z+b) for i in range(n+1) for a in [start+(end-start)*i/n] for rad,b in [(r-width,-depth/2),(r,-depth/2),(r,depth/2),(r-width,depth/2)]]
        self.mesh(m,v,[(i*4+j,i*4+(j+1)%4,i*4+(j+1)%4+4,i*4+j+4) for i in range(n) for j in range(4)])
    def frame(self,m,x,y,z,w,h,t):
        for k in (-1,1):
            self.box(m,x+k*(w-t)*.5,y,z,t,h,t)
            self.box(m,x,y+k*(h-t)*.5,z,w-2*t,t,t)
mods=[]
def module(name,level=0):
    b=Module(name,level);mods.append(b);return b
def one(name,level=0):
    b=module(name,level);b.put();return b
def solid(x,y,z,w,h,d):colliders.append([round(v,4) for v in (x,y,z,w,h,d)])
colliders=[]
def column(b,x,y,z,h,r):
    b.turn(iron,x,y,z,[(0,1.7*r),(.46,1.7*r),(.64,1.2*r),(h-.52,r),(h-.19,1.73*r),(h,1.73*r)],10)
    for yy in (.4,h-.52):
        b.turn(gold,x,y+yy,z,[(0,1.74*r),(.11,1.74*r),(.18,1.26*r)],10)

