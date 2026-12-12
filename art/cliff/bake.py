"""Headland hotel, bath gallery and furniture. All dimensions in game metres."""
from pathlib import Path
import runpy
globals().update({k:v for k,v in runpy.run_path(str(Path(__file__).parents[1]/'palace/fabric.py')).items() if not k.startswith('__')})
ivoryLamp=paint('Opal hotel','fff1cd',12)
plaster=paint('Chalk stucco','f2e0bd',13)
slate=paint('Fish-scale terracotta','ae3432',14)
sash=paint('Sea windows','284357',15)
rock=paint('Greywacke','716d65',16)
rock2=paint('Mineral seams','817968',16)
tile=paint('Blue porcelain','30878b',17)
enamel=paint('Veranda','fff2d7',1)
canvas=paint('Coral stripe','c34538',18)
foyer=paint('Oak parquet','96683f',5)
ledge=one('Windward shelf')
ledge.box(stone,62,10.07,-8,54,.66,42)
# Closed skirt with shared strata, fractured faces and a breach at the ramp.
rim=[]
for x,z,dx,dz,n in [(35,13,54,0,36),(89,13,0,-42,28),(89,-29,-54,0,36),(35,-29,0,42,28)]:
    rim.extend((x+dx*j/n,z+dz*j/n) for j in range(n))
N=len(rim)
rings=[]
for j,(x,z) in enumerate(rim):
    dx=(x-62)/27;dz=(z+8)/21
    out=(.1 if z==13 and abs(x-62)<=6 else 1)
    yaw=.31*sin(j*1.62)+.3*sin(j*.69)
    strata=.34*cos(j*.18)+.4*cos(j*.43)
    rings.append([(x+dx*d*out,h,z+dz*d*out) for d,h in [
        (0,10.02),(.57+yaw,9.64+strata*.33),(2.1+yaw*2,9.12+strata*.43),
        (1.7+yaw*2.4,7.2+strata), (2.6+yaw*2,6.8+strata),(3.4+yaw*3,5.8+strata),
        (2.86+yaw*2,4.35+strata*.69),(4.1+yaw*3,4+strata*.62),(6.08+yaw*2.8,1.32)]])
for j,pts in enumerate(rings):
    adj=rings[(j+1)%N]
    for k in range(8):
        ledge.quad(rock2 if k in (1,3,6) else rock,pts[k],pts[k+1],adj[k+1],adj[k])
# An open central arch, double height reception and sea-view arcade.
house=one('Marine hotel')
for s in (-1,1):
    house.box(plaster,62+s*12,19,4,16,17.2,1)
    house.box(plaster,62+s*20,19,-7,1,17.2,21)
    house.box(plaster,62+s*12,19,-18,16,17.2,1)
    house.box(plaster,62+s*2,19,-18,4,17.2,1)
    for z in (4.76,-18.73):
        for y in (11,16,21.35,26.52,27.45):
            house.box(enamel,62+s*12,y,z,16,.28,.68)
            house.box(brass,62+s*12,y-.195,z,16,.07,.64)
    for y in (11,16,21.35,26.52,27.45):
        house.box(enamel,62+20.6*s,y,-7,.54,.31,21)
    for i in range(4):
        x=62+s*(5.5+3.37*i)
        house.box(enamel,x,29.26,2.75,2.83,3.4,3.15)
        house.arc(slate,x,30.76,2.76,1.68,1.64,3.86)
        house.arc(enamel,x,30.76,4.74,1.44,.12,.15)
        house.box(sash,x,29.66,4.397,1.94,2.21,.136)
        house.frame(enamel,x,29.66,4.53,2.11,2.42,.12)
        house.box(enamel,x,29.66,4.57,.095,2.16,.111)
    for i in range(6):
        x=62+s*(4.32+i*2.91)
        # Hollow capitals and turned posts on the sea gallery.
        for y in (10.5,15.91,21.25):
            house.turn(enamel,x,y,7.56,[(0,.264),(.71,.264),(.86,.194),(4.42,.171),(4.63,.27),(4.82,.34)],8)
            if i<5:
                house.arc(enamel,x+1.455*s,y+3.85,7.56,1.47,.17,.35)
    for j in range(3):
        y=10.42+j*5.34
        x=62+s*11.71
        house.box(stone,x,y+.13,6.27,15.42,.26,3.54)
        house.box(enamel,x,y+1.39,7.95,15.42,.145,.22)
        for i in range(37):
            house.turn(enamel,x-7.37+i*.41,y+.26,7.95,[(0,.111),(.22,.092),(.45,.126),(.78,.063),(1.06,.098)],6)
    for x in (53,71):
        z=-7+5*s
        column(house,x,10.4,z,16.7,.37)
        house.turn(teal,x,10.4,z,[(0,.87),(.45,.78),(.68,.57)],12)
        house.turn(gold,x,12,z,[(0,.44),(.24,.42)],12)
house.box(plaster,62,23.64,4,8,7.92,1)
house.arc(stone,62,15.4,4.13,4.3,.51,1.29,24)
house.arc(enamel,62,15.4,4.86,4.44,.18,.36,24)
house.arc(brass,62,15.4,5.11,4.02,.09,.24,24)
for x in (58,66):
    house.turn(enamel,x,10.4,4.68,[(0,.54),(.53,.48),(.64,.34),(4.66,.32),(5,.49)],10)
house.box(teal,62,20.72,4.77,8.31,1.35,.53)
house.frame(gold,62,20.72,5.12,8.21,1.3,.11)
for i in range(9):
    house.orb(gold,59.2+i*.7,20.72,5.16,.15,.32,.11,6)
house.box(sash,62,24.35,4.61,6.7,4.64,.21)
for j in range(7):house.box(enamel,59+j,24.35,4.8,.12,4.87,.16)
house.box(wood,62,27.75,-7,41.6,.3,24.7)
for k in range(6):
    house.box(brass,62,26.94,-16+3.6*k,39,.48,.25)
house.mesh(slate,[(41,27.9,5.5),(83,27.9,5.5),(83,27.9,-19.5),(41,27.9,-19.5),(48,37,-7),(76,37,-7)],[(0,1,5,4),(1,2,5),(2,3,4,5),(3,0,4)])
house.rod(brass,(47.7,37,-7),(76.3,37,-7),.22,8)
# Repeated windows in the round turrets and on all four facades.
win=module('Recessed sash')
win.box(sash,0,0,0,2.22,3.41,.125)
win.frame(enamel,0,0,.113,2.42,3.64,.159)
win.box(enamel,0,.55,.18,2.11,.115,.123)
win.box(enamel,0,0,.147,.114,3.29,.151)
win.box(stone,0,-1.91,.076,2.74,.21,.52)
win.box(enamel,0,1.92,.098,2.73,.2,.48)
win.box(brass,0,2.062,.118,2.64,.067,.41)
for j in range(3):
    h=13.47+j*5.31
    for s in (-1,1):
        for i in range(4):
            x=62+s*(5.49+3.39*i)
            win.put(x,h,4.613)
            win.put(x,h,-18.61,pi)
            win.put(62+20.61*s,h,-12.31+i*3.53,pi*s/2)
    for x in (60.37,63.63):win.put(x,h,-18.61,pi)
# Clerestory glazed panels from the foyer side.
for j in range(2):
    for i in range(9):win.put(48+3.5*i,13.57+6.12*j,-17.37)
turret=module('Corner turret')
turret.turn(plaster,0,10.4,0,[(0,3.92),(21.5,3.92)],16)
for h in (10.57,15.93,21.24,26.6,31.16,31.85):
    turret.turn(enamel,0,h,0,[(0,4.01),(.16,4.24),(.32,4.25)],16)
    turret.turn(brass,0,h+.32,0,[(0,4.18),(.083,4.18)],16)
turret.turn(slate,0,32.26,0,[(0,4.79),(.41,4.69),(1.53,3.74),(8.3,.76),(11.11,.093)],24)
for i in range(12):
    t=i*tau/12
    turret.rod(brass,(4.78*cos(t),32.37,4.78*sin(t)),(.1*cos(t),43.39,.1*sin(t)),.052)
turret.turn(gold,0,43.35,0,[(0,.09),(.31,.27),(.55,.14),(1.74,.014)],10)
for x in (42,82):
    for z in (-18,4):
        turret.put(x,0,z)
        for i in range(8):
            t=i*tau/8
            for h in (13.44,18.68,24,29):
                win.put(x+3.99*sin(t),h,z+3.99*cos(t),t,.88 if h<29 else .74)
# Observatory with an ogee profile.
house.turn(plaster,62,27.91,0,[(0,6.25),(11.38,6.25)],8)
for i in range(8):
    a=tau*(i+.5)/8
    for s in (-1,1):
        win.put(62+5.9*sin(a)+s*1.17*cos(a),36.69,5.9*cos(a)-s*1.17*sin(a),a,.87)
for h,r in [(33.64,6.47),(39.25,6.96),(39.78,7.15)]:
    house.turn(enamel,62,h,0,[(0,r),(.25,r+.19),(.43,r+.19)],8)
house.turn(slate,62,40.21,0,[(0,7.93),(.76,7.74),(2.24,5.72),(9.34,2.71),(12.2,.42)],8)
house.turn(gold,62,52.41,0,[(0,.34),(.74,.31),(.96,.093),(4.3,.064)],12)
house.orb(gold,62,56.81,0,.31)
# Reception desk, glazed cabinets, panelled wainscot, pendant chandeliers.
house.box(wood,62,11.03,-13,10,1.26,1.74)
house.box(stone,62,11.76,-13,10.51,.2,2)
for j in range(7):house.frame(brass,57.8+j*1.4,11.03,-12.08,1.24,.99,.067)
for x in (47,77):
    house.box(wood,x,12.61,-16.72,5.8,4.42,1.28)
    for j in range(4):
        house.box(teal,x-2.1+j*1.4,12.61,-16.04,1.21,3.57,.073)
for z in (-2,-10):
    house.rod(brass,(62,27.54,z),(62,18,z),.063)
    for i in range(12):
        t=tau*i/12;x=62+2*cos(t);v=z+2*sin(t)
        house.rod(gold,(62,18,z),(x,18.47,v),.067)
        house.orb(ivoryLamp,x,18.81,v,.23,.41,.23)

# Repeated cabana awnings, settees and slatted reclining chairs.
sun=module('Striped canopy')
for i in range(12):
    x=i*.326-1.956
    c=canvas if i%2 else enamel
    sun.quad(c,(x,0,0),(x+.326,0,0),(x+.326,-.89,2.31),(x,-.89,2.31))
    sun.box(c,x+.163,-1.032,2.31,.326,.284,.065)
    sun.arc(c,x+.163,-1.174,2.31,.163,.157,.066,7,pi,tau)
for x in (-1.92,1.92):sun.rod(brass,(x,0,0),(x,-.89,2.29),.051)
chair=module('Canvas lounger')
for s in (-1,1):
    for z in (-.68,.67):chair.box(wood,s*.38,.22,z,.085,.44,.102)
    chair.rod(wood,(s*.38,.43,-.36),(s*.38,1.22,-.93),.052)
    chair.box(wood,s*.38,.412,.251,.095,.092,1.29)
for i in range(7):
    x=i*.096-.336
    c=teal if i%2 else enamel
    chair.quad(c,(x,.432,-.35),(x+.096,.432,-.35),(x+.096,.432,.86),(x,.432,.86))
    chair.quad(c,(x,1.2,-.92),(x+.096,1.2,-.92),(x+.096,.432,-.35),(x,.432,-.35))
chair.turn(linen,0,.43,.5,[(0,.24),(.087,.22)],8)
bench=module('Garden seat')
for s in (-1,1):
    for z in (-.25,.25):bench.box(iron,s*1.09,.29,z,.087,.58,.09)
    bench.box(iron,s*1.09,.83,-.26,.092,.73,.09)
for k in range(5):bench.box(wood,0,.595,.14*k-.28,2.61,.079,.13)
for k in range(3):bench.box(wood,0,.79+k*.16,-.18,2.61,.138,.086)
bath=one('Sea gallery')
for i in range(13):
    x=-57.5+4*i
    sun.put(x,8.39,24.28)
    for s in (-1,1):chair.put(x+s*.74,3.9,27.15,.11*s)
for x in (-53,-39,-25,-11,9,16):
    bench.put(x,3.9,22.87,pi)
    bench.put(x,3.9,-26.81)
for x in (49,75):bench.put(x,10.4,10)
for x in (49,75):bench.put(x,10.4,-5,pi)
for x in (-54,-36,-17,14):
    for s in (-1,1):bath.rod(brass,(x+.83*s,3.9,20.84),(x+.83*s,5.45,20.84),.046)
    bath.rod(brass,(x-.88,5.45,20.84),(x+.88,5.45,20.84),.055)
    for j in (-1,1):
        bath.box(enamel if j==-1 else tile,x+.39*j,5.062,20.84,.74,.89,.147)
        bath.box(gold,x+.39*j,4.75,20.84,.75,.062,.166)
truss=module('Lattice truss')
for s in (-1,1):
    for k in range(7):
        a=k*13/7;b=(k+1)*13/7
        truss.rod(iron,(0,17.12,a*s),(0,17.12+5.31*a/13,a*s),.069) if k else None
        truss.rod(iron,(0,17.09,a*s),(0,17.03+5.32*b/13,b*s),.059)
        truss.orb(brass,0,17.1+5.38*a/13,a*s,.198,.137,.131,6) if k else None
for i in range(11):
    for z in (-15,11):truss.put(-60+i*8,0,z)
for x in range(-56,20,8):
    bath.arc(iron,x,12.79,24.25,4,.154,.38)
    bath.arc(gold,x,12.79,24.47,3.73,.064,.12)
    bath.orb(brass,x,16.61,24.57,.27,.48,.212)
    for j in range(7):
        a=pi*(j+1)/8
        bath.rod(iron,(x,12.79,24.22),(x+3.78*cos(a),12.79+3.78*sin(a),24.22),.061)
    bath.box(teal,x,12.69,24.22,8,.24,.46)
    bath.box(enamel,x,12.46,24.29,8,.21,.58)
for s in (-1,1):
    column(bath,3.86*s,3.9,24.63,8.44,.245)
    bath.turn(gold,3.86*s,5.35,24.63,[(0,.32),(.27,.33)],10)
bath.arc(teal,0,9.1,24.78,3.91,.34,.62,24)
bath.arc(enamel,0,9.1,25.21,4.05,.24,.31,24)
bath.arc(brass,0,9.1,25.39,3.74,.11,.102,24)
# Lacquered planters with cast brass rims.
pot=module('Ceramic planter')
pot.turn(teal,0,0,0,[(0,.48),(.12,.56),(.31,.49),(.93,.71),(1,.74)],12)
pot.turn(gold,0,.79,0,[(0,.69),(.08,.71)],12)
pot.turn(wood,0,1,0,[(0,.62),(.036,.61)],12)
for x in (-50,-42,-34,-26,-18,-10,-6,6,12):pot.put(x,3.9,22.09)
for x in (46,56,68,78):
    pot.put(x,10.4,2.38)
    pot.put(x,10.4,-10.8)
# Turned balustrades along the cliff promenade with a clear landing at both ends.
pier=one('Promenade')
for s in (-1,1):
    for i in range(19):
        x=6.45+2.77*i;z=45.1+2.76*s
        pier.turn(iron,x,2.58,z,[(0,.115),(.18,.124),(.32,.086),(1.13,.065),(1.23,.1)],8)
        pier.orb(gold,x,3.9,z,.117)
        if i<18:
            for h in (.52,.96):pier.rod(teal,(x,2.58+h,z),(x+2.77,2.58+h,z),.044,6)
            for k in range(4):
                u=x+.38+.64*k
                pier.rod(brass,(u,3.088,z),(u+.26,3.54,z),.024,4)
    for j in range(7):
        x=7+7.6*j
        pier.rod(wood,(x,.12,45.1+2.72*s),(x+3.68,2.32,45.1+2.72*s),.154)
# Valance on the raised entrance and a turned crest, echoing the smaller bays.
for s in (-1,1):
    for j in range(11):
        x=62+s*(.19+j*.38)
        house.rod(gold,(x,21.83,4.76),(x,22.07+.56*cos(j*.29),4.76),.093)
    for i in range(5):
        x=62+s*(7.8+i*2.11)
        house.box(wood,x,11.45,-17.29,2.08,2.1,.29)
        house.frame(gold,x,11.41,-17.095,1.84,1.83,.071)
    for i in range(7):
        x=62+s*(5.36+i*2.12)
        house.box(teal,x,21.38,-17.32,2.08,.71,.32)
        house.box(brass,x,21.82,-17.13,2.08,.11,.28)
    for z in (-3,-9):
        for j in range(6):
            house.box(wood,62+19.31*s,11.69,z+j*.781,.29,2.58,.75)
# Export grouped indexed triangles. Keep linked furniture editable in Blender.
def export():
    buf=bytearray();parts=0
    for mod in mods:
        if not mod.copies:continue
        col=bpy.data.collections.new(mod.name)
        scene.collection.children.link(col)
        for glazed,(v,f,ms,attrs) in mod.parts.items():
            mesh=bpy.data.meshes.new(mod.name)
            mesh.from_pydata([(a,-c,b) for a,b,c in v],[],f)
            names=list(dict.fromkeys(ms))
            for m in names:mesh.materials.append(palette[m][0])
            mesh.polygons.foreach_set('material_index',[names.index(m) for m in ms])
            mesh.update();mesh.calc_loop_triangles()
            idx=[i for tri in mesh.loop_triangles for i in tri.vertices]
            buf.extend(struct.pack('<5I',len(v),len(idx),len(mod.copies),int(glazed),mod.level))
            buf.extend(struct.pack('<%df'%(len(v)*3),*(c for p in v for c in p)))
            buf.extend(attrs);buf.extend(struct.pack('<%dI'%len(idx),*idx))
            parts+=1
            for x,y,z,rot,k in mod.copies:
                obj=bpy.data.objects.new(mod.name,mesh)
                col.objects.link(obj)
                obj.location=(x,-z,y);obj.rotation_euler.z=rot
                obj.scale=(k,k,k)
                buf.extend(struct.pack('<5f',x,y,z,rot,k))
    (dest/'headland.bin.gz').write_bytes(gzip.compress(b'CP03'+struct.pack('<I',parts)+buf,mtime=0))
    scene.world=bpy.data.worlds.new('Pacific');scene.world.color=(.53,.66,.81)
    bpy.ops.object.light_add(type='SUN',location=(46,-25,75))
    bpy.context.object.rotation_euler=(.78,-.43,-.42);bpy.context.object.data.energy=3
    bpy.ops.object.camera_add(location=(96,-78,31))
    scene.camera=bpy.context.object
    scene.camera.rotation_euler=(Vector((62,0,20))-scene.camera.location).to_track_quat('-Z','Y').to_euler()
    bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/cliff/Headland.blend'),compress=True)
export()
