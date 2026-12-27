"""Blender 5.2. Crown shafts, split fronds, rosettes, kelp, intertidal stone."""
import bpy as b,bmesh,random as R,numpy as np,json
from pathlib import Path
from math import sin,cos,pi,sqrt
R.seed(113)
U=R.uniform;T=pi*2
d=Path.cwd()/'public/ocean/models'
masters=Path.cwd()/'release/steam/masters/sea'
masters.mkdir(exist_ok=True,parents=True)
support={};profiles=[];coastal=[]
def reset():
 b.ops.wm.read_factory_settings(use_empty=True)
def rgb(hex):
 return np.array([((n/255+.055)/1.055)**2.4 for n in bytes.fromhex(hex)])
def begin():
 global points,colors,faces
 points=[];colors=[];faces=[]
def rows(grid,loop=True):
 n=len(grid[0]);base=len(points)
 for k,row in enumerate(grid):
  for j,(point,c) in enumerate(row):
   if k and (loop or j<n-1):
    l=base+(k-1)*n;u=l+j;v=l+(j+1)%n
    faces.append([u,v,v+n,u+n])
   points.append(point);colors.append(c)
def tube(curve,N=10):
 rows([[((x+r*cos(T*j/N),y,z+r*sin(T*j/N)),c*(.9+.1*sin(T*j/N))) for j in range(N)] for x,y,z,r,c in curve])
def shoot(p,az,L,H,W,lo,hi,drop=0.,split=False,twist=0):
 grid=[]
 for i in range(16):
  t=i/15
  a=az+twist*sin(t*pi)
  w=W*(.018+sin(pi*t)**.74)*(.65 if split and i%3==2 else 1)
  shade=(lo*(1-t)+hi*t)*(.88+.1*sin(6*t))
  r=L*t**1.16
  grid.append([((p[0]+r*cos(a)-j*w*sin(a),p[1]+H*t-drop*t*t-abs(j)*w*.55,p[2]+r*sin(a)+w*j*cos(a)),shade*(1.2 if j==0 else 1 if j>0 else .86)) for j in [-1,0,1]])
 rows(grid,False)
def palm(i):
 lean=U(-.18,.18);q=[]
 for j in range(23):
  for t,v,c in [(0,1,'75482d'),(.23,1.18,'c7975e'),(.71,1,'aa7243')]:
   f=(j+t)/23
   q.append((lean*f*f,.78*f,.042*sin(pi*f),(.014+.009*(1-f)**3)*v,rgb(c)))
 tube(q,11)
 for j in range(16):
  a=j*2.4
  shade=rgb(R.choice(['6cae46','96cb51','a6c348','4da464']))
  L=.33-j*.012
  H=.34+.12*j/16
  D=.61-.027*j
  shoot((lean,.747+j*.003,0),a,L,H,.046,rgb('235636'),shade,D,True)
  if j<11:
   for k in range(3,10):
    t=k/11; r=L*t**1.16
    p=(lean+r*cos(a),.747+j*.003+H*t-D*t*t,r*sin(a))
    for sign in [-1,1]:
     shoot(p,a+1.04*sign,.09*sin(t*pi),.01,.011,rgb('367746'),shade,.061)
 for j in range(6):
  a=j*T/6
  tube([(lean+.032*cos(a),.74+.022*sin(f),.032*sin(a),.017*cos(f),rgb('bd862a')) for f in np.linspace(-1.54,1.54,7)],8)
def stone(i,shore):
 a=U(.58,.95);h=U(.34,.67);phase=U(0,T)
 grid=[]
 for t,w in [(0,.76),(.12,.92),(.27,1),(.48,.98),(.66,.86),(.84,.72),(.96,.48),(1,.21),(1.012,.0001)]:
  row=[]
  for j in range(19):
   angle=j*T/19
   r=w*.5*(1+.07*cos(angle*4+phase)+.12*sin(angle*3+.52*t)+U(-.027,.027))
   x=r*cos(angle)+.07*t;z=a*r*sin(angle)
   y=h*t*(1+.16*x-.12*z+.025*sin(angle*6)*w)
   c=rgb('5a5151')*(1-t)+rgb('cbb899')*t if not shore else rgb('425261')*(1-t)+rgb('91a396')*t
   row.append(((x,y,z),c*U(.76,1.08)*(.78 if t==.48 else 1)))
  grid.append(row)
 rows(grid)
 faces.append(list(range(19)))
def plant(kind):
 for j in range(19 if kind!='grass' else 74):
  a=j*2.4
  if kind=='grass':
   shoot((U(-.6,.6),0,U(-.6,.6)),a,U(.04,.13),U(.18,.38),.026,rgb('436135'),rgb('b5ce6e'),.05)
  elif kind.startswith('shrub'):
   t=j/19
   shoot((0,.01,0),a,.89-.62*t,.67+t*.58,.125,rgb('1b5243'),rgb(R.choice(['88b758','b5cb4d','48a663'])),.43-.27*t,False,.075)
  else:
   shoot((U(-.16,.16),0,U(-.16,.16)),a,U(.06,.29),U(.48,1.32) if 'tall' in kind else U(.34,.65),U(.036,.103),rgb('145353'),rgb(R.choice(['87ba45','88ca83','359b74'])),.14,False,.48)
def mesh(name,offset=(0,0,0)):
 v=np.array(points)
 v[:,1]-=v[:,1].min()
 v/=max(np.ptp(v[:,0]),np.ptp(v[:,2])) if name.startswith(('outcrop','rock')) else v[:,1].max()
 if name.startswith('outcrop'):
  v[:,[0,2]]-=(v[:,[0,2]].min(0)+v[:,[0,2]].max(0))/2
 if name.startswith(('outcrop','palm','shrub')):
  low=v[v[:,1]<.001]
  support[name]=dict(rim=np.unique(low[:,[0,2]].round(5),axis=0).tolist(),height=float(v[:,1].max()))
 if name.startswith('rock'):
  v*=.31
  unit=(v-v.min(0))/np.ptp(v,axis=0)*2-1
  coastal.append(np.unique(unit[unit[:,1]<-.3].round(4),axis=0).tolist())
 m=b.data.meshes.new(name)
 m.from_pydata([(x,-z,y) for x,y,z in v+offset],[],faces);m.update()
 bm=bmesh.new();bm.from_mesh(m);bmesh.ops.triangulate(bm,faces=bm.faces[:]);bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]);bm.to_mesh(m);bm.free()
 if name.startswith('outcrop'):profiles.append(rock_profile(v,np.array([p.vertices[:] for p in m.polygons])))
 attr=m.color_attributes.new(name='Pigment',type='BYTE_COLOR',domain='POINT')
 m.color_attributes.active_color=attr
 for p,c in zip(attr.data,colors):p.color=(*c,1)
 obj=b.data.objects.new(name,m);b.context.collection.objects.link(obj)
 mat=b.data.materials.new('Lagoon');mat.use_nodes=True
 bs=mat.node_tree.nodes.get('Principled BSDF');bs.inputs['Roughness'].default_value=.83
 vc=mat.node_tree.nodes.new('ShaderNodeVertexColor');vc.layer_name='Pigment'
 mat.node_tree.links.new(vc.outputs[0],bs.inputs[0]);m.materials.append(mat)
def export(name):
 b.ops.wm.save_as_mainfile(filepath=str(masters/(name+'.blend')))
 b.ops.export_scene.gltf(filepath=str(d/(name+'.glb')),export_format='GLB',export_animations=False,export_yup=True)
resolution=49
def rock_profile(points, faces):
    heights = np.full((resolution, resolution), -1, dtype=np.int32)
    for p, q, r in points[faces.reshape(-1, 3)]:
        v = q-p
        w = r-p
        det = v[0]*w[2] - w[0]*v[2]
        if abs(det) < 1e-9:
            continue
        lo = np.maximum(0, np.ceil((np.minimum(np.minimum(p,q),r)[[0,2]]+.5)*(resolution-1)).astype(int))
        hi = np.minimum(resolution-1, np.floor((np.maximum(np.maximum(p,q),r)[[0,2]]+.5)*(resolution-1)).astype(int))
        for iz in range(lo[1], hi[1]+1):
            for ix in range(lo[0], hi[0]+1):
                dx, dz = ix/(resolution-1)-.5-p[0], iz/(resolution-1)-.5-p[2]
                u, t = (dx*w[2] - dz*w[0])/det, (dz*v[0] - dx*v[2])/det
                if u >= 0 and t >= 0 and u+t <= 1:
                    heights[iz, ix] = max(heights[iz, ix], round(1000*(p[1]+u*v[1]+t*w[1])))
    return heights.ravel().tolist()



reset()
for i in range(4):
 begin();palm(i);mesh('palm'+str(i))
for i in range(6):
 begin();stone(i,False);mesh('outcrop'+str(i))
for i in range(3):
 begin();plant('shrub');mesh('shrub'+str(i))
export('island-specimens')
reset()
for i in range(7):
 begin();stone(i,True);mesh('rock'+str(i+1),(.38*(i%3-1),0,.37*(i//3-1)))
export('rocks')
for key in ('grass','seaweed','seaweed_tall'):
 reset();begin();plant(key);mesh(key);export(key)
for f,a in [('island-supports',support),('island-rock-profiles',dict(heights=profiles,resolution=49)),('coast-rock-supports',coastal)]:
 (Path('src/home')/(f+'.json')).write_text(json.dumps(a,separators=(',',':')))
print('DONE',len(profiles),len(support),len(coastal))
