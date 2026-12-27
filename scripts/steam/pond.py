"""Original Dewdrop bestiary. Run Blender --background --factory-startup --python scripts/steam/pond.py from repo root."""
import bpy as B,bmesh,math,sys,random
from math import sin,cos,pi,sqrt,exp
from mathutils import Vector
from pathlib import Path
root=Path.cwd()
dest=root/'.cache/steam/rights/pond'
dest.mkdir(parents=True,exist_ok=True)
source=root/'release/steam/masters/pond'
source.mkdir(parents=True,exist_ok=True)
def col(c):
 if isinstance(c,str):
  rgb=bytes.fromhex(c)
  return tuple(((x/255+.055)/1.055)**2.4 for x in rgb)
 return c
def mix(a,b,t):
 t=max(0,min(1,t));return tuple(i*(1-t)+j*t for i,j in zip(col(a),col(b)))
def xyz(q):return (q[0],-q[2],q[1])
def reset():
 global pts,fcs,colors,parts,bones
 B.ops.wm.read_factory_settings(use_empty=True)
 pts=[];fcs=[];colors=[];parts={};bones={}
def surface(rows,color,group='Root'):
 start=len(pts);n=len(rows[0])
 for i,row in enumerate(rows):
  for j,q in enumerate(row):
   k=len(pts);pts.append(xyz(q));parts.setdefault(group,[]).append(k)
   colors.append((*col(color(i,j,q) if callable(color) else color),1))
   if i:
    l=k+1 if j<n-1 else k+1-n
    fcs.append((k-n,l-n,l,k))
 fcs.extend([tuple(reversed(range(start,start+n))),tuple(range(len(pts)-n,len(pts)))])
def orb(c,p,d,g='Root',n=12,h=8):
 x,y,z=p;u,v,w=d
 rows=[]
 for i in range(h+1):
  a=(i/h-.5)*3.112
  rows.append([(x+u*cos(a)*sin(j*2*pi/n),y+v*sin(a),z+w*cos(a)*cos(j*2*pi/n)) for j in range(n)])
 surface(rows,c,g)
def tube(c,path,r,g='Root',n=8,thin=1,normal=(0,1,0)):
 rows=[];side=None
 for i,p in enumerate(path):
  t=(Vector(path[min(i+1,len(path)-1)])-Vector(path[max(i-1,0)])).normalized()
  if side is None:side=t.cross(Vector(normal) if abs(t.dot(Vector(normal)))<.999 else Vector((1,0,0))).normalized()
  side=(side-t*t.dot(side)).normalized();up=t.cross(side)
  rows.append([Vector(p)+r[i]*(side*cos(j*2*pi/n)+up*thin*sin(j*2*pi/n)) for j in range(n)])
 surface(rows,c,g)
def line(c,*path,r=.005,g='Root'):tube(c,path,[r]*len(path),g,6)
def eye(p,r,s,g='Root',iris='e3ac38'):
 x,y,z=p
 for d,c,a,b,l in [(1,'192330',0,0,0),(.87,iris,.28,.02,.32),(.66,'12162b',.47,.03,.48),(.25,'fffef7',.79,.31,.64),(.11,'aeefff',.62,-.31,.83)]:
  orb(c,(x+s*r*a,y+r*b,z+r*l),(r*d,)*3,g,12,7)
def fin(base,end,c,tint,r=.006):
 rows=[]
 for i in range(13):
  t=i/12; a=Vector(base(t));b=Vector(end(t))
  rows.append([a+(b-a)*v+Vector((u*r,0,0)) for v,u in [(0,-1),(.5,-.65),(1,-.16),(1,.16),(.5,.65),(0,1)]])
  if i%2==0: tube(tint,[a,a.lerp(b,.65),b],[r*1.13,r*.79,r*.19],n=5)
 surface(rows,lambda i,j,p:mix(c,tint,[0,.24,.86,.86,.24,0][j]))
def fish(i):
 back,side,belly,accent,tip=[('e6d6bf','fff6df','fff9de','ea4527','ffc489'),('132431','384955','fdf3cf','ec512c','fedba6'),('ed5222','ff8e25','ffde86','ed4e22','ffedb8'),('d37923','ffbc33','fff0a9','f79132','fff09b'),('0e5549','85a759','f3e6b2','df6333','ffcd75'),('244458','51a5a0','fcc357','235b70','91d8b6')][i]
 depth=[.125,.137,.155,.108,.143,.175][i];w=[.111,.118,.12,.09,.093,.105][i]
 def profile(t):
  return max(.033,sin(pi*t)**.64*(1.26-.66*t)*(1-.55*exp(-((t-.865)/.14)**2))+.124*t)
 rows=[];n=44
 for k in range(53):
  t=k/52;a=profile(t)
  rows.append([(w*a*sin(j*2*pi/n),depth*a*cos(j*2*pi/n)+.011*sin(t*5.9),.45-.75*t) for j in range(n)])
 def pattern(k,j,p):
  x,y,z=p;t=k/52;h=cos(j*2*pi/n);a=sin(j*2*pi/n)
  c=mix(side,back,h**2 if h>0 else 0);c=mix(c,belly,-h*1.3)
  if i<2:
   if i==1 and sin(t*23+2*a+2*h)>.25:c=mix(c,belly,.93)
   if (sin(19*t+1.2*a+.8*sin(7*h))+.5*cos(12*t+a*4)>.14 or .08<t<.21 and h>.71) and h>-.23:c=accent
  if i>=4 and h>-.45:c=mix(c,'172f3b',max(0,sin(t*46+1.9*a+h))**3*(h+.6)*.51)
  if i==5 and .257<t<.36 and -.22<h<.24:c='102737'
  return mix(c,'fff9cd' if (j+k//2)%3 else '613620',(.10 if k>13 else .02)*(1 if k%2 else .32))
 surface(rows,pattern)
 long=i==2
 fin(lambda t:(0,(t-.5)*.06,-.274),lambda t:(.015*sin(t*5),(t-.5)*(.36 if long else .266),-.394-(.22 if long else .134)*abs(t*2-1)**1.7),accent,tip)
 fin(lambda t:(0,depth*profile(.28+t*.48)*.89,.24-.36*t),lambda t:(0,depth*(1.15+.54*max(0,sin((t+.02)*pi))**.59-.63*t)+(.016*sin(t*12*pi) if i>=4 else 0),.19-.384*t),back,tip)
 for s in (-1,1):
  eye((s*w*.744,.037,.324),.027,s)
  for z in [.19,-.043]:
   start=(s*w*(.78 if z>0 else .48),-.044 if z>0 else -.076,z)
   tube(accent,[start,(s*w*1.32,-.097,z-.06),(s*w*1.61,-.12,z-.125),(s*w*1.69,-.119,z-.166)],[.014,.044,.027,.002],n=9,thin=.24)
   for a in [-1,0,1]:line(tip,start,(s*w*1.32,-.086,z-.06),(s*(w*1.62+a*.012),-.115,z-.13+a*.022),r=.002)
  line(mix(back,'554443',.55),(s*w*.76,.064,.273),(s*w*.974,.005,.253),(s*w*.75,-.06,.225),r=.004)
  if i<2:tube('efba81',[(s*.031,-.019,.424),(s*.048,-.042,.425),(s*.079,-.054,.394)],[.005,.0035,.0012])
 orb('d9875b',(0,-.01,.44),(.039,.013,.014))
 line('5a3933',(-.033,-.01,.446),(0,-.013,.456),(.033,-.01,.446),r=.0025)
def frog(newt):
 back='386877' if newt else '75be47';dark='163949' if newt else '27663e';sun='ffae42' if newt else 'fff2bc'
 size=.123 if newt else .214
 orb(lambda i,j,p:mix(sun,back,(i-3)/2),(0,.022,-.061),(size,.144,.282),n=22,h=14)
 orb(lambda i,j,p:mix(sun,back,(i-4)/1.35),(0,.076,.172),(size*1.13,.151,.196),n=24,h=14)
 bones['Throat']=((0,0,.086),(0,-.107,.23),'Root')
 orb(sun,(0,-.014,.182),(size*.88,.091,.15),'Throat',18)
 for s in [-1,1]:
  x=s*size*.69
  orb(dark,(x,.158,.203),(.093 if not newt else .063,.098,.108))
  eye((x,.195,.244),.065 if not newt else .043,s,iris='ffde58')
  orb(dark,(x*.48,.113,.349),(.009,.006,.009))
  line(dark,(0,.024,.36),(x*.72,.021,.342),(x*1.27,.027,.288),(x*1.56,.06,.182),r=.004)
  for j in range(6):
   a=.115-j*.063
   orb(dark,(s*size*.46,.148-.055*(j/5)**2,a),(.021,.009,.028))
   orb('ffe469',(s*size*.76,.109-.035*(j/5)**2,a),(.009,.01,.014))
  for hind in [0,1]:
   p=(s*size*.68,.003,-.174 if hind else .096)
   q=(s*(size+.092),.034,-.025) if hind else (s*(size+.036),-.087,.026)
   a=(s*(size+.116),-.136,-.25 if hind else .169);toe=(s*(size+.184),-.15,a[2]+.122)
   h=('Rear' if hind else 'Front')+('L' if s<0 else 'R');l=h+'Shin'
   bones[h]=(p,q,'Root');bones[l]=(q,a,h)
   tube(back,[p,Vector(p).lerp(Vector(q),.51),q],[.069,.098 if hind else .055,.042],h,12)
   orb(back,q,(.05,.049,.045),h)
   tube(mix(back,dark,.2),[q,Vector(q).lerp(Vector(a),.43),a,toe],[.045,.058 if hind else .042,.025,.03],l,12)
   for k in [-1,0,1]:
    u=Vector(toe)+Vector((s*k*.061,0,.083-abs(k)*.024))
    tube(back,[toe,u],[.014,.008],l);orb(sun,u,(.015,.009,.015),l,8,5)
 if newt:
  base=(0,.027,-.223);tip=(0,.053,-.64)
  bones['Tail']=(base,tip,'Root')
  tube(back,[base,(.013,.021,-.342),(.072,.025,-.5),(.079,.032,-.656),(0,.079,-.788)],[.089,.073,.045,.024,.003],'Tail',13,thin=1.6)
  for j in range(11):orb('ff982f',(0,.164-.001*j*j,.1-j*.041),(.018,.026,.024))
def shell(p,r,gold=False):
 x,y,z=p
 def glow(i,j,q):
  ring=cos(i*.72+j*.051)
  return mix('98401e' if gold else '672733','ffdc8f' if gold else 'ffb561',.46+.20*ring+.114*cos(j*.8)+.16*sin(i*1.6))
 rows=[]
 for j in range(41):
  a=(j/40-.5)*3.11
  rows.append([(x+.63*r*sin(a),y+.88*r*cos(a)*sin(u*pi/28),z+.94*r*cos(a)*cos(u*pi/28)) for u in range(56)])
 surface(rows,glow)
 for s in [-1,1]:
  path=[]
  for j in range(88):
   f=.86*j/87
   path.append((x+s*r*.63*sqrt(1-f*f),y+.88*r*f*sin(j*.161),z+.94*r*f*cos(j*.161)))
  line('ffd88e' if gold else 'ffc57a',*path,r=r*.031)
def critter(id):
 snail=id=='pond-snail';dragon=id.startswith('dragonfly');strider=id=='water-strider';beetle='beetle' in id
 if snail:
  orb('cd9554',(0,-.085,0),(.153,.099,.428),n=20)
  tube('deac6e',[(0,-.077,.16),(0,0,.28),(0,.053,.358)],[.091,.1,.08],n=16)
  shell((0,.116,-.068),.31,True)
  for s in (-1,1):
   line('d19665',(0,.04,.32),(s*.091,.179,.45),r=.011);eye((s*.091,.179,.45),.024,s)
  return
 if dragon or beetle or strider:
  c='ff5132' if 'darter' in id else '4ae3d4' if dragon else '518bac' if beetle else 'dbaa61'
  dark='13283e';w=.165 if beetle else .059;h=.113 if beetle else .055
  orb(dark,(0,.003,.057),(w,h,.245 if beetle else .156),n=18)
  for s in (-1,1):
   if beetle:
    orb(lambda i,j,p:mix('102036',c,.2+.68*max(0,sin(j*.38))**5),(s*.074,.056,-.05),(.098,.087,.215),n=16)
   else:
    for k in range(10):
     z=-.123-k*.047
     tube(c if k%2 else dark,[(0,0,z+.029),(0,0,z-.023)],[.028-.0009*k,.028-.0009*k],n=10) if s==1 else None
    line(c,(.041*s,.036,-.037),(.048*s,.045,.073),(.034*s,.031,.166),r=.009)
   eye((s*w*.75,.032,.229 if dragon else .254),.052 if dragon else .034,s,iris=c)
   for k in range(3):
    dz=.13-.076*k;span=.5 if strider else .163 if dragon else .325
    tube(dark,[(s*.025,0,dz),(s*span*.52,.024,dz+.102-.104*k),(s*span*.83,-.098,dz+.174-.197*k),(s*span,-.118,dz+.205-.246*k)],[.012,.009,.006,.003])
  return
 long='cray' in id;hermit='hermit' in id;red='b64227' if long else 'eb6941';peach='ffb864'
 orb(red,(0,0,0),(.143 if long else .248,.121,.206),n=22)
 for j in range(6):
  a=(j-2.5)*.048
  orb(peach,(a,.109-.001*(j-2.5)**2,.023),(.015,.017,.017))
 if hermit:shell((0,.144,-.133),.267)
 if long:
  for i in range(5):orb(mix(red,peach,i*.11),(0,-i*.009,-.144-i*.061),(.124-.01*i,.102-.009*i,.065))
  for i in [-1,0,1]:orb(red,(.065*i,-.059,-.482),(.06,.021,.095))
 for s in (-1,1):
  line(peach,(s*.072,0,.116),(s*.084,.117,.183),r=.02);eye((s*.083,.128,.183),.038,s)
  if long:line(red,(s*.052,.066,.15),(s*.085,.099,.397),(s*.218,.086,.608),r=.005)
  for k in range(4):
   z=.086-.065*k;w=(.233 if long else .34)-abs(k-1.5)*.024
   tube(red,[(s*.078,0,z),(s*w,.029,z+.082-k*.067),(s*(w+.069),-.054,z+.082-k*.067),(s*(w+.137),-.151,z+.14-.097*k)],[.032,.022,.016,.004])
   orb(peach,(s*w,.029,z+.082-k*.067),(.026,)*3,n=8,h=6)
  x=.208 if long else .266
  tube(red,[(s*.121,0,.061),(s*(x+.052),.064,.106),(s*x,.043,.26)],[.045,.04,.057])
  orb(red,(s*x,.052,.269),(.079,.07,.097))
  for d in [-1,1]:
   tube(peach,[(s*(x+d*.035),.058,.299),(s*(x+d*.056),.071,.366),(s*(x+d*.011),.076,.434)],[.039,.024,.006])

def export(name):
 mesh=B.data.meshes.new(name)
 mesh.from_pydata(pts,[],fcs);mesh.update()
 bm=bmesh.new();bm.from_mesh(mesh);bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]);bm.to_mesh(mesh);bm.free()
 for poly in mesh.polygons:poly.use_smooth=True
 attr=mesh.color_attributes.new(name='Pigment',type='BYTE_COLOR',domain='POINT')
 mesh.color_attributes.active_color=attr
 for p,c in zip(attr.data,colors):p.color=c
 obj=B.data.objects.new(name,mesh);B.context.collection.objects.link(obj)
 mat=B.data.materials.new('Dewdrop pigments');mat.use_nodes=True
 nodes=mat.node_tree.nodes;bs=nodes.get('Principled BSDF');bs.inputs['Roughness'].default_value=.42
 vc=nodes.new('ShaderNodeVertexColor');vc.layer_name='Pigment'
 mat.node_tree.links.new(vc.outputs[0],bs.inputs[0]);mesh.materials.append(mat)
 scene=B.context.scene;scene.render.fps=30
 if bones:
  arm=B.data.armatures.new('River rig');rig=B.data.objects.new('River',arm);B.context.collection.objects.link(rig)
  B.context.view_layer.objects.active=rig;B.ops.object.mode_set(mode='EDIT')
  for label,(a,b,parent) in {'Root':((0,0,-.1),(0,0,.11),None),**bones}.items():
   bone=arm.edit_bones.new(label);bone.head=xyz(a);bone.tail=xyz(b)
   if parent:bone.parent=arm.edit_bones[parent]
  B.ops.object.mode_set(mode='OBJECT')
  for label,ids in parts.items():obj.vertex_groups.new(name=label).add(ids,1,'REPLACE')
  obj.parent=rig;obj.modifiers.new('Skeleton','ARMATURE').object=rig
  rig.animation_data_create();data=rig.animation_data
  for clip in (['sit','hop','croak','float','swim'] if 'frog' in name else ['rest','walk','court','swim']):
   duration={'hop':16,'swim':24,'walk':32,'croak':31,'court':45}.get(clip,60)
   action=B.data.actions.new(clip);data.action=action
   for frame in range(0,duration+1):
    ph=2*pi*frame/duration;breath=(1-cos(ph))*.5;beat=sin(ph)
    for bone in rig.pose.bones:
     label=bone.name
     left=-1 if 'L' in label else 1;lower=label.endswith('Shin');rear=label.startswith('Rear')
     bone.rotation_mode='XYZ';bone.rotation_euler=(0,0,0);bone.scale=(1,1,1)
     if label=='Root':
      bone.scale[2]=1+.035*breath
      bone.rotation_euler.x={'hop':.25*beat,'swim':.08*beat}.get(clip,.019*beat)
      if clip=='court':bone.rotation_euler.z=.22*beat
     elif label=='Throat':bone.scale=(1+breath*(.58 if clip=='croak' else .08),1,1+breath*(.71 if clip=='croak' else .04))
     elif label=='Tail':bone.rotation_euler.z=beat*(.62 if clip in ('court','swim') else .25)
     else:
      move={'hop':breath,'swim':breath,'walk':sin(ph+pi*(rear))*left,'float':beat*.14,'court':beat*.27}.get(clip,.028*beat)
      bone.rotation_euler.z=move*left*(.42 if rear else -.25)*(-1.5 if lower else 1)
      bone.rotation_euler.x=move*(-.46 if lower else .27)
     bone.keyframe_insert('rotation_euler',frame=frame)
     if label in ('Throat','Root'):bone.keyframe_insert('scale',frame=frame)
   track=data.nla_tracks.new();track.name=clip;track.strips.new(clip,0,action);data.action=None;track.mute=True
  for t in data.nla_tracks:t.mute=False
  scene.frame_start=0;scene.frame_end=60;scene.frame_set(0)
 B.ops.wm.save_as_mainfile(filepath=str(source/(name+'.blend')),compress=True)
 B.ops.export_scene.gltf(filepath=str(dest/(name+'.glb')),export_format='GLB',export_animations=bool(bones),export_animation_mode='NLA_TRACKS',export_frame_range=False,export_yup=True,export_cameras=False,export_lights=False,export_extras=False)
 print('BAKED',name,len(mesh.vertices),len(mesh.polygons),flush=True)
names='koi-kohaku koi-showa goldfish-comet golden-orfe perch bluegill common-frog smooth-newt dragonfly-darter-body dragonfly-emperor-body pond-snail hermit-crab shore-crab crayfish-signal water-strider whirligig-beetle'.split()
for i,id in enumerate(names):
 reset()
 if i<6:fish(i)
 elif i<8:frog(i==7)
 else:critter(id)
 export(id+('' if i in [6,7] else '_lo'))


