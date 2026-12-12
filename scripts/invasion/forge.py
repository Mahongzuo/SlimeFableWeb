"""Blender background forge. Z up, animal faces -Y. Rigid shell islands with a shared deformation skeleton."""
import bpy,math,sys,os,json,struct
from math import sin,cos,pi
from mathutils import Vector as V, Euler
from pathlib import Path
base=Path(__file__).resolve().parents[2]
art=base/'art/invasion'
out=base/'public/models/invasion'
art.mkdir(parents=True,exist_ok=True);out.mkdir(parents=True,exist_ok=True)
bpy.context.preferences.filepaths.save_version=0
def bone(n,p,v):
    rig[n]=(p,V(v))
    return n
def pos(n):return rig[n][1]
def C(h):
    return tuple((int(h[i:i+2],16)/255)**2.2 for i in [0,2,4])
def tube(n,ps,rs,col,k=9,flat=1,axis=(1,0,0),metal=0):
    k=max(3,round(k*[1,.64,.39][lod]))
    ps=list(map(V,ps));start=len(vs)
    for j,(p,r) in enumerate(zip(ps,rs)):
        t=(ps[min(j+1,len(ps)-1)]-ps[max(j-1,0)]).normalized()
        u=t.cross(V(axis))
        if u.length<.01:u=t.cross(V((0,0,1)))
        u.normalize();w=u.cross(t)
        for i in range(k):
            a=i*2*pi/k
            d=u*cos(a)*flat+w*sin(a)
            v=p+d*r
            shade=(.67+.33*(d.z+1)/2)*(.88+.12*sin(pi*j/(len(ps)-1)))
            if k>=8 and i==0:shade*=1.18
            vs.append((v,n,tuple(min(1,x*shade) for x in C(col)),metal))
            if j:
                b=start+j*k+i;c=start+j*k+(i+1)%k
                faces.extend([(b-k,c-k,c),(b-k,c,b)])
    end=len(vs)-k
    for i in range(1,k-1):faces.extend([(start,start+i+1,start+i),(end,end+i,end+i+1)])
def oval(n,p,r,c,k=10,steps=6,m=0):
    x,y,z=p;a,b,d=r
    tube(n,[(x,y,z-d*cos(pi*i/steps)) for i in range(steps+1)],[max(.01,sin(pi*i/steps))*a for i in range(steps+1)],c,k,b/a,metal=m)
def rod(n,a,b,r,c,k=8):
    a,b=V(a),V(b)
    tube(n,[a,a.lerp(b,.17),a.lerp(b,.8),b],[r*.6,r,r*.72,r*.34],c,k)
def thorn(n,a,b,r,c,k=7):
    a,b=V(a),V(b)
    tube(n,[a,a.lerp(b,.35),b],[r,r*.8,.002],c,k)
gold='ffd578';light='b7ffbf';ink='10313b';teal='117361';mint='42ce91';jade='169773'
def other(id):
    big=id in ('io','jinan')
    lava=id in ('io','skink','spark')
    fish=id in ('jinan','fish')
    fly=id in ('moth','spark','jelly')
    jelly=id=='jelly'
    c,a,e={'io':('353142','ec672c','82ffdf'),'jinan':('237a87','7bdccb','ff9ab6'),'moth':('6a529d','a69eec','ffe1bc'),'hopper':('346449','7cce51','fecd63'),'skink':('48394c','be5734','ffd66a'),'spark':('5c3549','ed8d48','aaffed'),'fish':('2672af','55ccd0','ffca67'),'jelly':('9261b3','ffa5cc','faffc2')}[id]
    z=1 if big else .53
    b=bone('B','root',(0,0,z))
    oval(b,(0,0,z),(.65 if id=='io' else .39,.87 if big else .51,.51 if big else .32),c,16,9)
    if id=='io':
        for s in [-1,1]:
            for j in range(3):
                n=bone('plate%d_%d'%(s,j),b,(.47*s,-.55+.48*j,1.16))
                oval(n,pos(n),(.265,.368,.316),'38394b',8,5)
                thorn(n,pos(n),pos(n)+V((s*.34,.32,.27)),.18,'1b232e')
                rod(n,pos(n)+V((s*.245,-.15,0)),pos(n)+V((s*.25,.13,.07)),.024,'ffba55',6)
    if jelly:
        oval(b,(0,0,.69),(.64,.64,.396),a,24,12,2)
        for j in range(8):
            th=j*pi/4;x=cos(th);y=sin(th)
            tube(b,[(x*.1,y*.1,1),(x*.26,y*.26,1.08),(x*.51,y*.51,.9),(x*.7,y*.7,.52)],[.042,.143,.127,.016],e if j%2 else a,7,.45,(-y,x,0))
            p=(x*.43,y*.43,.53);n=bone('stream%d'%j,b,p)
            rod(n,p,(x*.39,y*.39,.175),.041,e,6)
            q=bone(n+'tip',n,(x*.39,y*.39,.175))
            rod(q,pos(q),(x*.48,y*.48,-.25+j%3*.074),.033,a,6)
        return
    parent=b
    for j in range(11 if id=='jinan' else 5):
        y=(.66+j*.31 if big else .3+j*.139)
        r=(.42 if big else .21)*(1-j/(12 if id=='jinan' else 6))
        zz=z+(.21*sin(j*.74) if fish else -.065*j)
        parent=bone('tail%d'%j,parent,(0,y,zz))
        oval(parent,(0,y,zz),(r,.38 if big else .19,r*.84),a if j%2 else c,13 if big else 8,6 if big else 4)
        if id=='jinan':
            lotus(parent,pos(parent)+V((0,0,r*.74)),.48 if j<9 else .63,.152 if j<9 else .245,0)
            if j>=9:
                for side in [-1,1]:lotus(parent,pos(parent),.754,.142,side*.59)
        elif big:
            for u in [-.42,0,.42]:
                thorn(parent,(r*u,y,zz+r*.64),(r*u*1.84,y+.39,zz+r*1.35),r*.27,e if u==0 else gold)
        if id=="fish":
            for s in [-1,1]:thorn(parent,(s*r*.68,y,zz),(s*r*1.92,y+.36,zz+.124),r*.39,e)
    if id=='jinan':
        n=b
        for j,(y,high) in enumerate([(-.43,1.12),(-.75,1.28),(-.927,1.56),(-1.038,1.88),(-1.274,2.098),(-1.595,2.162)]):
            n=bone('cervical%d'%j,n,(0,y,high))
            P=pos(n)
            oval(n,P,(.305,.39,.327),c,16,8)
            oval(n,P+V((0,-.127,-.119)),(.261,.294,.25),'e7ebb7',14,6)
            for s in [-1,1]:
                side=V((s*.295,0,0));W=V((0,.107,.173));along=V((0,.321,-.164))
                scale(n,[(P-along*.48,W*.87,side*.91),(P,W,side),(P+along*.39,W,side),(P+side*1.04+along,W*.01,side*.04)],'207676','65cab6','c29753')
            lotus(n,P+V((0,.073,.224)),.51,.18,0)
        h=bone('head',n,(0,-1.827,2.181))
    else:h=bone('head',b,(0,-.62 if big else -.36,z+.11))
    p=pos(h)
    def off(x,y,z):return p+V((x,y,z))*(1 if big else .62)
    oval(h,off(0,-.19,0),(.52 if big else .31,.5 if big else .29,.46 if big else .26),a,16,8)
    if big:
        oval(h,off(0,-.57,-.12),(.394,.389,.216),c,13,7)
        oval(h,off(0,-.53,-.245),(.33,.361,.14),gold,12,6)
        for j in range(4):
            y=-.44+j*.339
            if id=='jinan':
                lotus(b,V((0,y,z+.37)),.51,.163,0)
                continue
            for side in [-1,0,1]:
                x=.36*side
                zz=z+.31-.096*abs(side)
                oval(b,(x,y,zz),(.23,.34,.223),c if lava else a,10,6)
                start=V((x,y,zz+.102));tip=V((x*1.55,y+.233,zz+.59+.28*sin(j)))
                tube(b,[start,start.lerp(tip,.24),start.lerp(tip,.68),tip],[.147,.166,.111,.009],e,6)
                for a0 in [-1,1]:
                    spine(b,[start+V((a0*.111,0,0)),start.lerp(tip,.31)+V((a0*.132,-.091,0)),start.lerp(tip,.76)+V((a0*.068,-.044,0))],.027,'e1ffd8',5,5)
                collar(b,start,start.lerp(tip,.38),.189,'784035')
                thorn(b,(x+.073,y-.092,zz+.087),(x*1.81,y+.118,zz+.41),.082,a)
    for s in [-1,1]:
        oval(h,off(.302*s,-.493,.102),(.113,.092,.11) if big else (.085,)*3,ink,10,6)
        oval(h,off(.332*s,-.55,.121),(.069,)*3,e,9,5,1)
        if id=='io':
            tube(h,[off(s*.31,-.47,0),off(s*.57,-.71,.03),off(s*.66,-.65,.41),off(s*.61,-.48,.67)],[.126,.123,.098,.005],gold,8)
            oval(h,off(s*.17,-.897,-.076),(.083,.06,.064),'171824',8,4)
        if id=='jinan':
            tube(h,[off(.15*s,.02,.23),off(.26*s,.14,.48),off(.38*s,.4,.78),off(.27*s,.51,1.12)],[.094,.085,.047,.004],gold,8)
            thorn(h,off(.304*s,.21,.59),off(.54*s,.3,.8),.071,gold)
            for k in range(4):
                tube(h,[off(s*.21,-.53,-.21),off(s*.26,-.33,-.41),off(s*(.27+.071*k),.18,-.77+.079*k)],[.048,.083,.005],'e3fff9',7)
        if big:
            thorn(h,off(.144*s,-.62,.239),off(.584*s,-.29,.307),.102,c)
            for j in range(5 if fish else 2):
                tube(h,[off(.249*s,-.101,.154-j*.06),off(.54*s,.03,.45-j*.153),off((.644+.07*j)*s,.274,.78-j*.267)],[.075,.145,.003],a if j%2 else e,9,.45,(0,0,1))
            for j in range(3):thorn(h,off(.236*s,-.68+.126*j,-.146),off(.26*s,-.711+.126*j,-.316),.046,'fff5ce')
        if fish or id=='moth' or id=='hopper':
            parent=h
            for j in range(4):
                def whisk(k):return off(s*(.23+.218*k),-.699+.078*k*k,-.105+.19*sin(k*1.61) if big else .26+k*.144)
                parent=bone('feel%d_%d'%(s,j),parent,whisk(j))
                rod(parent,whisk(j),whisk(j+1),.037 if big else .017,gold,6)
        if fly or fish:
            n=bone('wing%d'%s,b,(.23*s,-.17,z))
            for j in range(5 if big else 3):
                tube(n,[pos(n),(.64*s,-.33+j*.23,z+.205),((1.46-j*.134)*s,-.59+j*.445,z+.5-j*.094)],[.044,.223,.025],e if j%2 else a,8,.31,axis=(0,1,0),metal=2 if fly else 0)
        if not fly and id!='fish':
            for j in range(2 if big or id=='skink' else 3):
                y=(-.51+j*1.17) if big else -.24+j*.25
                w=.58 if big else .31
                l='leg%d_%d'%(s,j)
                bone(l,b,(s*w*.64,y,z))
                knee=(s*w*1.27,y+.195*(1 if j else -1),z*.64)
                foot=(s*w*1.19,y-.04,.112 if big else .07)
                bone(l+'k',l,knee);bone(l+'f',l+'k',foot)
                r=(.283 if lava else .164) if big else .088
                rod(l,pos(l),knee,r,a);rod(l+'k',knee,foot,r*.85,c)
                oval(l+'k',knee,(r,r,r),c,10,6)
                oval(l+'f',foot,(r,r*1.3,r*.51),a,9,5)
                for k in [-1,0,1]:thorn(l+'f',V(foot)+V((r*k*.54,-r*.61,0)),V(foot)+V((r*k*.85,-r*1.82,-.048)),.067 if big else .03,gold,6)
        if id=='spark':
            for j in range(3):
                n=bone('stream%d'%(j+(s+1)*2),b,(s*.208,j*.211-.27,.48))
                thorn(n,pos(n),(s*.61,j*.23-.16,.131),.083,e)
clips=dict(Idle=2.4,Patrol=3,Alert=1,Feed=2,Walk=1,Run=.6,Turn=.7,Jump=.96,Land=.48,Slash=1,Cross=1.2,Heavy=1.5,Dodge=.72,E=1.6,R=1.8,Q=2.4,Hit=.45,Stagger=.82,Break=1.24,Down=1.8,Call=1.3,Follow=.82,Cheer=1.7,Recall=1.1)
def pose(n,clip,t):
    x=y=z=0.;v=V((0,0,0));w=t*pi*2;cycle=sin(w)
    walking=clip in ('Walk','Run','Follow');fly=kind in ('moth','jelly','spark','fish','jinan')
    swinging=clip in ('Slash','Cross','Heavy','E','R','Q')
    tilt={'Slash':.57,'Cross':.95,'Heavy':1.35,'E':.8,'R':.65,'Q':1.19}.get(clip,0)
    lunge=math.exp(-((t-.57)/.139)**2)*tilt if 0<t<1 else 0
    prep=sin(pi*min(1,t/.48)) if swinging else 0
    flinch={'Hit':.18,'Stagger':.36,'Break':.52}.get(clip,0)*sin(pi*t)*(1-t)*2
    down=min(1,t*1.6)**2 if clip=='Down' else 0
    jump=sin(pi*t)**2 if clip in ('Jump','Q','Cheer','Call') else 0
    tuck=sin(pi*t)**2 if clip in ('Feed','Land','R','Recall','Break') else 0
    wing=jump+prep*.6+(.75*sin(pi*t) if clip in ('Alert','E') else 0)
    aware=sin(pi*t) if clip in ('Patrol','Alert') else 0
    if n=='B':
        v.z=.034*cycle+(.112*cycle if fly else 0)+(.052*abs(cycle) if walking else 0)+jump*(.54 if clip!='Q' else .87)-.15*prep-.19*tuck-(.79 if major else .36)*down
        v.y=.15*prep-.42*lunge+.21*flinch
        v.x=.64*sin(pi*t) if clip=='Dodge' else 0
        x=-.23*lunge+.1*prep+.09*jump-.14*tuck+.54*flinch
        y=down*1.52+(.12*cycle if walking else 0)+flinch*.29
        z=(.5*cycle if clip=='Turn' else .09*aware)+(.35*prep-.32*lunge if clip=='Slash' else .03*cycle)
        if kind=='mantis' and clip=='Down': 
            f=min(1,t*1.43);v.z=-.78*f*f*(3-2*f)
    elif n=='neck':
        x=.03*cycle-.61*tuck-.36*lunge+.19*prep+.25*flinch-.3*down;z=.18*cycle*aware
    elif n=='head':
        x=.063*sin(w-.5)-.28*tuck-.29*lunge+.2*aware+.22*flinch
        z=(.52*aware+.078)*cycle;y=.12*aware+.045*cycle
    elif n.startswith('cervical'):
        j=int(n[8:])
        x=.052*sin(w-j*.69)+.061*prep+.23*lunge+.164*down-.028*jump
        z=.092*sin(w-j*.63)+(.069 if clip=='R' else 0)*sin(w*2)
    elif n.startswith('plate'):x=.08*cycle+.44*prep-.24*lunge
    elif n.startswith('tail'):
        j=int(n[4:]);x=.032*sin(w-j*.6)+.047*jump-.061*down
        z=(.16 if kind in ('jinan','fish') else .052)*sin(w-j*.65)+.032*lunge
    elif n.startswith('leg'):
        s=int(n[3:n.index('_')]);j=int(n.split('_')[1][0])
        a=w+pi*((s>0)+j)+(0 if walking else .24)
        step=sin(a) if walking else 0; lift=max(0,cos(a)) if walking else 0
        if n.endswith('k'):x=-.32*lift-.14*jump;y=.26*s*lift
        elif n.endswith('t'):x=.16*lift;y=-.32*s*lift
        elif n.endswith('f'):x=.29*lift
        else:
            z=s*(.37*step+.092*prep-.151*lunge)
            y=s*(-.26*lift-.33*jump-.32*down+.15*tuck+.026*cycle+.15*prep)
            x=.19*step-.14*down
    elif n.startswith('arm'):
        s=-1 if '-' in n else 1
        strike=lunge*(.13 if s==1 and clip=='Slash' else 1)
        if n.endswith('c'):x=-.077*cycle-.44*prep+.57*strike+.49*tuck+.57*down;y=s*(.24*prep-.24*strike)
        elif n.endswith('b'):x=.52*strike-.32*prep-.21*down+.064*cycle;y=s*(-.37*prep+.52*strike)
        else:
            z=s*(.38*prep-.62*strike+.42*jump+.13*aware+.67*down)
            x=-.12*cycle-.61*prep+.22*strike-.37*jump+flinch
            y=s*(.14*cycle+.26*strike-.18*prep)
    elif n.startswith('feel'):
        j=int(n.split('_')[1]);x=.095*sin(w-j*.46)+.095*flinch;z=.076*cos(w-j*.58)
    elif n.startswith('wing'):
        s=-1 if '-' in n else 1
        z=-s*(.045+.03*cycle+1.18*wing)
        y=s*(.48*sin(w*3) if fly else .18*wing*sin(w*5));x=.087*cycle+.42*wing
        if kind=='mantis':
            y=-s*(.26+.225*sin(w*5))*wing
            x=.036*cycle+.866*wing
    elif n.startswith('stream'):x=.27*sin(w+int(n[6]));y=.24*cos(w+int(n[6]))
    return v,Euler((x,y,z)).to_quaternion()

exec((Path(__file__).with_name('carving.py')).read_text('utf8'))
exec((Path(__file__).with_name('gull.py')).read_text('utf8'))
exec((Path(__file__).with_name('wildlife.py')).read_text('utf8'))
exec((Path(__file__).with_name('visitors.py')).read_text('utf8'))
def make():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    rng.seed(155)
    bone('root',None,(0,0,0))
    if kind=='mantis':mantis()
    elif kind=='gull':gull()
    elif kind in traveling:visitorModel()
    elif kind in catalog:wildModel()
    else:other(kind);finish_species(kind)
    ad=bpy.data.armatures.new(kind);ob=bpy.data.objects.new(kind,ad)
    scene=bpy.context.scene;scene.collection.objects.link(ob);bpy.context.view_layer.objects.active=ob
    ob.select_set(True);bpy.ops.object.mode_set(mode='EDIT')
    for n,(p,v) in rig.items():
        bn=ad.edit_bones.new(n);bn.head=v;bn.tail=v+V((0,.125,0))
        if p:bn.parent=ad.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT')
    mesh=bpy.data.meshes.new(kind);mesh.from_pydata([v[0] for v in vs],[],[f[::-1] for f in faces]);mesh.update()
    shade_mesh(mesh)
    skin=bpy.data.objects.new('Shell',mesh);scene.collection.objects.link(skin)
    skin.parent=ob;skin.modifiers.new('Bind','ARMATURE').object=ob
    for n in rig:skin.vertex_groups.new(name=n).add([i for i,v in enumerate(vs) if v[1]==n],1,'REPLACE')
    if kind=='gull':gullWeights(skin)
    cs=mesh.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='POINT')
    for i,v in enumerate(vs):cs.data[i].color=(*v[2],1.)
    for i in range(3):
        mat=bpy.data.materials.new(['Enamel','Lens','Veil'][i]);mat.use_nodes=True
        bs=mat.node_tree.nodes.get('Principled BSDF')
        bs.inputs['Roughness'].default_value=[.39,.16,.23][i];bs.inputs['Metallic'].default_value=[.19,.32,.08][i]
        if i==2:bs.inputs['Alpha'].default_value=.69
        vc=mat.node_tree.nodes.new('ShaderNodeVertexColor');vc.layer_name='Color'
        mat.node_tree.links.new(vc.outputs['Color'],bs.inputs['Base Color'])
        mesh.materials.append(mat)
    if kind in ('io','spark'):
        mat=bpy.data.materials.new('Thermal core');mat.use_nodes=True
        shader=mat.node_tree.nodes.get('Principled BSDF')
        shader.inputs['Base Color'].default_value=(.06,.64,.39,1)
        shader.inputs['Emission Color'].default_value=(.064,.42,.193,1)
        shader.inputs['Emission Strength'].default_value=.35
        mesh.materials.append(mat)
    for f in mesh.polygons:f.material_index=vs[f.vertices[0]][3];f.use_smooth=True
    if kind in ('io','spark'):
        for f in mesh.polygons:
            v=vs[f.vertices[0]]
            if v[1]=="B" and v[2][1]>v[2][0]*1.68 and v[2][2]>v[2][0]*1.4:f.material_index=3
    enamel(mesh)
    scene.render.fps=30
    ob.animation_data_create()
    for clip,sec in (gullClips if kind=='gull' else clips).items():
        if kind!='gull' and not major and clip not in ('Idle','Patrol','Walk','Run','Slash','E','Hit','Down','Alert','Jump'):continue
        ac=bpy.data.actions.new(clip);ac.use_fake_user=True
        ob.animation_data.action=ac
        length=round(sec*30)
        for frame in [*range(0,length,1 if kind=='gull' or kind=='mantis' and clip in ('Cross','Slash','Heavy','E','Q','Run') else 3),length]:
            locked=attack(clip,frame/length) if kind=='mantis' else {}
            for n in rig:
                if n=='root':continue
                p=ob.pose.bones[n];v,q=(gullPose if kind=='gull' else visitorPose if kind in traveling else wildPose if kind in catalog else pose)(n,clip,frame/length)
                p.rotation_quaternion=locked.get(n,q);p.keyframe_insert('rotation_quaternion',frame=frame)
                if n=='B':p.location=v;p.keyframe_insert('location',frame=frame)
        scene.timeline_markers.new(clip,frame=length)
    ob.animation_data.action=bpy.data.actions.get('Idle');scene.frame_end=72;scene.frame_set(0)
    if not lod:bpy.ops.wm.save_as_mainfile(filepath=str(art/(kind+'.blend')))
    bpy.ops.export_scene.gltf(filepath=str(out/(kind+suffix+'.glb')),export_format='GLB',export_animation_mode='ACTIONS',export_force_sampling=False,export_anim_single_armature=True,export_yup=True,export_materials='EXPORT',export_vertex_color='ACTIVE')
    data=(out/(kind+suffix+'.glb')).read_bytes()
    g=json.loads(data[20:20+struct.unpack_from('<I',data,12)[0]])
    print('DONE',kind,len(faces),len(rig),len(data),[a['name'] for a in g['animations']],g['meshes'][0]['primitives'][0]['attributes'],flush=True)
for kind in sys.argv[sys.argv.index('--')+1:]:
    major=kind in ('mantis','io','jinan') or kind in traveling or kind in list(catalog)[:76]
    for lod in ([0] if kind=='gull' else [0,1,2] if major else [0,2]):
        suffix=['','-mid','-far'][lod]
        rig={};vs=[];faces=[]
        make()
