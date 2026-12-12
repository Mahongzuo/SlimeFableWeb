from pathlib import Path
import runpy
globals().update({k:v for k,v in runpy.run_path(str(Path(__file__).with_name('fabric.py'))).items() if not k.startswith('__')})

# A linked bay is shared by the two wings and upper galleries.
bay=module('Arcade • cast spandrel')
fil=module('Finial • wrought iron',1)
for x in (-1.5,-1,-.5,0,.5,1,1.5):bay.box(zinc,x,2.46,0,.036,4.92,.072)
for y in (1.32,2.62,3.83):bay.box(iron,0,y,0,4,.047,.117)
bay.box(iv,0,4.91,.08,4,.18,.38)
bay.box(brass,0,4.77,.22,4,.08,.19)
bay.box(iv,0,.1,.07,4,.2,.36)
bay.arc(iv,0,2.52,.18,1.99,.138,.21)
bay.arc(brass,0,2.52,.285,1.84,.052,.071)
bay.box(iv,-2,2.46,.12,.18,4.92,.29)
for y in (.42,2.48,4.54):
    bay.box(iv,-2,y,.14,.31,.15,.39)
for s in (-1,1):
    fil.arc(iv,1.48*s,4.13,.182,.408,.062,.085,10,0,tau)
    fil.arc(gold,1.48*s,4.13,.24,.132,.047,.08,8,0,tau)
    for t in range(4):
        fil.rod(iv,(1.48*s,4.13,.19),(1.48*s+.4*cos(t*pi/2),4.13+.4*sin(t*pi/2),.19),.026,4)
    fil.rod(iv,(s*.82,4.37,.18),(s*1.16,4.8,.18),.035,4)
    fil.box(brass,1.96*s,2.49,.28,.12,4.08,.092)
# Cast leaf capitals, brass voussoirs and shaded double drip mouldings.
for k in range(13):
    a=(k+.5)*pi/13
    fil.rod(gold,(1.79*cos(a),2.52+1.79*sin(a),.249),(1.97*cos(a),2.52+1.97*sin(a),.345),.038,5,.071)
bay.box(iron,0,4.676,.173,4,.062,.28)
bay.box(gold,0,4.593,.255,4,.046,.136)
for h in (.29,2.31,2.65):
    bay.box(teal,-2,h,.219,.342,.088,.23)
def facade(name,x,z,count,floors,rot=0,door=False):
    b=one(name)
    def xyz(a,y,d):return x+a*cos(rot)+d*sin(rot),y,z-a*sin(rot)+d*cos(rot)
    for i in range(count):
        a=(i+.5-count/2)*4
        entrance=door and abs(a)<4
        for j in range(floors):
            if entrance and j==0:continue
            p=xyz(a,7.4+5*j,0)
            bay.put(*p,rot);fil.put(*p,rot)
        base=12.4 if entrance else 7.4
        top=7.4+floors*5
        b.quad(pane if i%3==0 else glass,xyz(a-2,base,-.08),xyz(a+2,base,-.08),xyz(a+2,top,-.08),xyz(a-2,top,-.08))
    if not door:
        solid(x,10,z,.26 if rot else count*4,5.2,count*4 if rot else .26)
    else:
        for s in (-1,1):solid(s*10,10,z,12,5.2,.26)
    return b

def vault(name,r,length,centres,step):
    roof=module(name+' • glazed vault')
    rib=module(name+' • lattice rib')
    end=module(name+' • radial transept')
    n=36
    def pos(a,h,d):return (h*cos(a),h*sin(a),d)
    for j in range(n):
        a=j*pi/n;c=(j+1)*pi/n
        roof.quad(pane if j%4==1 else glass,pos(a,r,0),pos(c,r,0),pos(c,r,-length),pos(a,r,-length))
        roof.rod(zinc,pos(a,r,0),pos(a,r,-length),.074,5)
        rib.rod(iron,pos(a,r-.18,0),pos(c,r-.94,0),.065,4)
        rib.rod(iron,pos(a,r-.15,0),pos(a,r-.97,0),.046,4)
        if j%2==0:
            end.rod(iv,pos(a,1,.12),pos(a,r-.25,.12),.06)
            end.rod(iv,pos(a,r-.9,.28),pos(c,r-.1,.28),.071)
        else:end.rod(iv,pos(a,r-.1,.28),pos(c,r-.9,.28),.071)
        end.mesh(glass,[(0,0,0),pos(a,r,0),pos(c,r,0)],[(0,1,2)])
    for v in (.15,.92):
        rib.arc(iron,0,0,0,r-v,.15,.25,n)
        end.arc(iv,0,0,.29,r-v+.19,.17,.22,n)
    for scale in (.14,.32,.67,.87):end.arc(brass,0,0,.18,r*scale,.105,.143,n)
    for x,y,z,ang in centres:
        roof.put(x,y,z,ang);end.put(x,y,z,ang)
        end.put(x-length*sin(ang),y,z-length*cos(ang),ang+pi)
        for k in range(length//step):
            d=k*step+.46
            rib.put(x-d*sin(ang),y,z-d*cos(ang),ang)
vault('Nave',16,48,[(0,27.4,0,0)],4)
vault('Galleries',10,56,[(s*72,22.4,-23,s*pi/2) for s in (-1,1)],4)
vault('End pavilions',10,40,[(s*82,22.4,-3,0) for s in (-1,1)],5)
facade('Grand portal',0,0,8,4,door=True)
facade('North light',0,-48,8,4,pi)
shell=one('Masonry • stylobate')
shell.box(floor,0,4.81,-22,196,5.18,60)
solid(0,4.81,-22,196,5.18,60)
for s in (-1,1):
    facade('Vestibule',s*44,-4,14,2)
    facade('Garden side',s*44,-33,14,3,pi)
    facade('East and west',s*92,-23,10,3,s*pi/2)
    facade('Pavilion',s*82,-3,5,3)
    facade('Pavilion north',s*82,-43,5,3,pi)
    for j in range(14):
        x=s*(18+4*j)
        bay.put(x,17.4,-13);fil.put(x,17.4,-13)
    shell.quad(glass,(s*16,17.4,-13),(s*72,17.4,-13),(s*72,22.4,-13),(s*16,22.4,-13))
    for j in range(28):
        x=s*(17+2*j)
        shell.quad(glass,(x-1,17.4,-4),(x+1,17.4,-4),(x+1,18.6,-13),(x-1,18.6,-13))
        shell.rod(zinc,(x-1,17.44,-4),(x-1,18.64,-13),.08)
    for z,w in [(-8.5,9),(-38,10)]:
        shell.box(pane,s*72,13,z,.19,11.2,w)
        solid(s*72,13,z,.21,11.2,w)
    for z,w in [(-2,4),(-40.5,15)]:
        shell.box(glass,s*16,17.4,z,.092,20,w)
        solid(s*16,17.4,z,.23,20,w)
    for j in range(12):
        z=-2-4*j
        column(shell,s*15.9,7.4,z,20,.235)
        solid(15.9*s,10,z,.63,5,.63)
        bay.put(s*16,22.4,z,s*pi/2)
        shell.box(pane,s*16,24.9,z,.066,5,4)
    for j in range(4):
        x=s*15.48;h=7.4+j*5
        for d in (-.48,.48):
            shell.box(iv,x+d,h+2.5,.56,.2,5,.33)
            for k in range(3):
                shell.rod(iv,(x+d,h+k*1.67,.57),(x-d,h+(k+1)*1.67,.57),.058,4)
        shell.box(gold,x,h+.18,.56,1.36,.26,.55)
    for j in range(4):
        x=s*(16+j*4)
        shell.box(iv,x,17.63,-3.85,.55,.66,.57)
    for x in (16,72,92):
        shell.box(iv,s*x,15,-3,.42,15.3,.51)
    for z in (-13,-33):
        for i in range(7):
            x=s*(20+i*8)
            column(shell,x,7.4,z,15,.24)
            solid(x,10,z,.66,5,.66)
    # towers and lanterns
    x=s*100;z=-39
    for a in range(8):
        t=tau*a/8
        p=x+3*cos(t);q=z+3*sin(t)
        column(shell,p,2.4,q,31,.32)
        for j in range(4):
            shell.rod(iron,(p,3+j*7.5,q),(x+3*cos(t+pi/4),10.5+j*7.5,z+3*sin(t+pi/4)),.079)
    for y in (4,12,20,28,33):shell.turn(iv,x,y,z,[(0,3.4),(.37,3.4)],8)
    shell.turn(iron,x,33.4,z,[(0,3.8),(.6,4.5),(1,4.5),(1.4,4),(7,4),(7.3,4.5),(7.7,4.5),(12.5,.2)],8)
    for j in range(16):
        a=j*tau/16
        shell.rod(iv,(x+4*cos(a),34,z+4*sin(a)),(x+4*cos(a),41,z+4*sin(a)),.118)
    shell.orb(gold,x,46,z,.38)
    solid(x,17,z,6,30,6)
shell.rod(brass,(0,43,0),(0,49,0),.07)
for j in range(18):
    def flag(k,h):return (k*.235,48.7-h+sin(k*.56)*.16,.38*sin(k*.52))
    for low,high,m in [(0,.8,red if j in (8,9) else rail),(.8,1.16,red),(1.16,2,red if j in (8,9) else rail)]:
        shell.quad(m,flag(j,low),flag(j+1,low),flag(j+1,high),flag(j,high))
    for h in (.77,1.2,2*j/18,2-2*j/18):
        shell.rod(pale,flag(j,h),flag(j+1,h),.045,4)
# Promenade balcony, awning and gilded railings
gall=module('Pierced gallery')
for h in (0,.68,1.74):
    gall.box(iron,0,h,0,4,.15,.24)
    gall.box(gold,0,h+.092,.102,4,.045,.079)
for i in range(4):
    x=i-1.5
    for s in (-1,1):
        gall.rod(iron,(x-.5*s,.05,0),(x+.5*s,.63,0),.065,4)
        gall.rod(iron,(x-.5*s,.74,0),(x+.5*s,1.68,0),.038,4)
    gall.arc(gold,x,1.22,.08,.315,.054,.05,8,0,tau)
gall.box(iron,-1.96,.87,0,.12,1.74,.19)
for s in (-1,1):
    for z in (-10,-36):
        shell.box(wood,11.5*s,13.07,z,9,.33,16)
        for j in range(4):gall.put(7*s,12.58,z-6+4*j,-s*pi/2)
        for d in (-7.7,7.7):
            column(shell,7.2*s,7.4,z+d,5.42,.17)
            solid(7.2*s,10,z+d,.5,5,.5)
    for z in (-9,-29.5):
        shell.box(wood,44*s,13.09,z,55.96,.31,7)
        for i in range(14):gall.put((18+4*i)*s,12.58,z+(-3.5 if z==-9 else 3.5),0)
shell.box(cask,0,12.35,1.1,9,.32,2.2)
for x in (-2,2):gall.put(x,12.45,2.13)
for x in (-4,-2,0,2,4):column(shell,x,12.5,2,3.4,.07)
for i in range(17):
    x=(i-8)*.51
    shell.quad(red,(x-.255,16.92,.14),(x+.255,16.92,.14),(x+.255,15.93,2.51),(x-.255,15.93,2.51))
    shell.rod(brass,(x-.255,16.92,.14),(x-.255,15.93,2.51),.032,5)
    shell.box(red,x,15.82,2.51,.51,.22,.051)
    shell.arc(gold,x,15.71,2.51,.252,.049,.078,8,pi,tau)
for s in (-1,1):
    column(shell,s*4.18,7.4,1.94,4.83,.19)
    solid(s*4.18,9.81,1.94,.61,4.83,.61)
    shell.rod(iv,(s*4.18,10.29,1.94),(s*2.46,12.24,1.94),.094)
shell.arc(gold,0,12.5,1.23,4.2,.18,.2)

# Concert platform, pleated sun cloth, polished ranks and choir.
organ=one('Concert • organ case')
organ.box(wood,0,9,-37.65,26,3.2,16.7)
solid(0,9,-37.65,26,3.2,16.7)
for i in range(8):
    organ.box(wood,0,7.36+(.39*i+.37)*.5,-27.04-.3*i,4,.39*i+.37,.3)
    organ.box(brass,0,7.688+.39*i,-26.875-.3*i,4,.074,.03)
    solid(0,7.36+(.39*i+.37)*.5,-27.04-.3*i,4,.39*i+.37,.3)
organ.box(black,0,17,-44,25.6,14,2)
for i in range(-4,5):
    x=2.8*i
    if abs(i)>1:organ.box(cask,x,9,-29.21,2.7,2.95,.19)
    if abs(i)>1:organ.frame(gold,x,9,-29.08,2.42,2.62,.064)
    if abs(i)>1:organ.arc(brass,x,9,-29,.77,.087,.11,20,0,tau)
    organ.box(cask,x,13,-42,2.69,6,.58)
    organ.frame(gold,x,13,-41.66,2.44,4,.078)
    organ.box(wood,x,21.41,-43,2.72,12,.41)
    organ.frame(brass,x,21.3,-42.69,2.52,11.6,.082)
for y,d in [(10.5,1.2),(14.82,2.24),(15.21,1.76),(26.86,1.21)]:
    organ.box(wood,0,y,-42,26,.34,d)
    organ.box(gold,0,y+.2,-42,26.1,.081,d+.2)
for i in range(-39,40):
    x=i*.262;h=4.54+4.18*abs(cos(i*.138))**2+.93*cos(.33*i)
    organ.turn(pipe,x,15.43,-41.43,[(0,.039),(.51,.121),(h,.121)],10)
    organ.box(rail,x,16.24+.096*(i%5),-41.307,.12,.068,.018)
    organ.turn(gold,x,15.45+h,-41.43,[(0,.151),(.08,.151)],8)
for i in range(-2,3):
    x=i*4.48
    top=24.55+1.43*cos(i*2.69)
    organ.arc(gold,x,top,-41.03,2.21,.18,.39)
    for s in (-1,1):
        column(organ,x+s*2.09,15.4,-41.03,top-15.4,.119)
    organ.orb(gold,x,top+2.26,-41.03,.39)
for j in range(108):
    def canopy(i,k):
        a=i*pi/108;t=k/9
        r=.14+13.85*t
        return (r*cos(a),35.8-9*(1-(1-t)**2)+.16*(i%2),-39+r*sin(a))
    for k in range(9):organ.quad(linen if j%2 else iv,canopy(j,k),canopy(j+1,k),canopy(j+1,k+1),canopy(j,k+1))
    organ.rod(gold,canopy(j,9),canopy(j+1,9),.08)
    if j%3==0:organ.orb(brass,*canopy(j,9),.105,.36,.105)
organ.rod(gold,(0,35.7,-39),(0,42.8,-39),.065)
choir=module('Concert • chorister',1)
choir.turn(rail,0,0,0,[(0,.21),(.68,.17),(.94,.218),(1.04,.13)],7)
choir.orb(skin,0,1.19,0,.105,.14,.111,6)
choir.orb(black,0,1.265,-.024,.118,.091,.114,6)
choir.turn(pale,0,.87,0,[(0,.208),(.095,.23),(.18,.126)],7)
choir.box(wood,0,.795,.224,.34,.225,.05)
for j in range(8):
    for s in (-1,1):
        x=s*7.53;y=10.79+j*.47;z=-30.23-j*1.34
        organ.box(wood,x,y-.18,z,10.2,.36,1.34)
        organ.box(brass,x,y-.17,z+.71,10.25,.067,.09)
        for k in range(13):choir.put(s*(3.2+k*.72),y,z,-s*.21,U(.9,1.06))
    organ.box(red,0,10.69+j*.47,z,4.84,.18,1.34)
# Terraced approach and arcade. Stair collision uses a continuous slope.
garden=one('South terraces')
steps=[]
def flight(z,end,a,b,w,count):
    steps.append([z,end,a,b,w])
    dz=(end-z)/count
    for i in range(count):
        yy=a+(b-a)*i/count
        garden.box(path,0,(yy+2.18)*.5,z+dz*(i+.5),w,yy-2.18,dz)
        if a>b:garden.box(pale,0,yy-.052,z+dz+.026,w,.095,.052)
    if a==b:return
    for s in (-1,1):
        x=s*(w/2-.21)
        garden.rod(pale,(x,a+1,z),(x,b+1,end),.14,8)
        for i in range(count+1):
            garden.turn(stone,x,a+(b-a)*i/count,z+dz*i,[(0,.14),(.35,.11),(.64,.17),(.9,.085),(1,.115)],7)
flight(8,20,7.4,4.8,15,18)
flight(20,37,4.8,4.8,15,1)
flight(37,55,4.8,2.57,15,16)
flight(55,67,2.57,2.57,12,1)
bal=module('Carved parapet')
bal.box(pale,0,1,0,4.5,.21,.55)
bal.box(stone,0,.135,0,4.5,.27,.59)
bal.box(brass,0,.869,0,4.5,.048,.43)
bal.box(pale,-2.25,1.34,0,.54,.12,.73)
bal.turn(stone,-2.25,1.4,0,[(0,.19),(.1,.142),(.18,.067)],8)
for j in range(8):bal.turn(pale,-1.99+.56*j,.27,0,[(0,.162),(.12,.105),(.3,.17),(.55,.075),(.63,.142)],8)
bal.box(stone,-2.25,.64,0,.44,1.28,.62)
wall=module('Terrace • vaulted niches')
wall.box(shadow,0,2.38,0,4.46,4.76,.23)
wall.box(stone,-2.25,2.4,.25,.46,4.8,.91)
wall.box(pale,0,4.76,.22,4.5,.38,1.06)
wall.arc(stone,0,2.51,.43,2.24,.28,.39)
wall.arc(pale,0,2.51,.66,2.26,.088,.12)
for j in range(11):
    a=(j+.5)*pi/11
    wall.rod(stone,(1.96*cos(a),2.51+1.96*sin(a),.69),(2.22*cos(a),2.51+2.22*sin(a),.69),.036,4)
for s in (-1,1):
    for i in range(20):
        x=s*(9.76+i*4.5)
        wall.put(x,2.42,8.18);bal.put(x,7.4,8.21)
    solid(s*52.75,7.85,8.18,90.5,1.08,.78)
    for i in range(15):
        x=s*(9.75+i*4.5)
        garden.box(stone,x,3.55,27.1,4.5,2.5,19.8)
        bal.put(x,4.8,36.66)
    solid(s*41.25,3.55,27.1,67.5,2.5,19.8)
    solid(s*41.25,5.29,36.66,67.5,1.03,.5)
    for x in (52,74):
        garden.box(path,s*x,2.495,47,3,.19,17)
# Fountain basins and large fluted jardinieres
urn=module('Garden urn')
urn.turn(pale,0,0,0,[(0,.65),(.2,.64),(.27,.48),(.47,.3),(.61,.49),(.68,.67),(1.1,.9),(1.16,.97),(1.23,.97),(1.28,.83)],14)
urn.turn(leaves[0],0,1.23,0,[(0,.8),(.32,.7),(.53,.41)],10)
for i in range(26):
    a=i*2.4;r=U(.15,.83)
    urn.orb(rng.choice(flowers),r*cos(a),1.8-.49*r+U(-.12,.12),r*sin(a),U(.064,.135),n=5)
for s in (-1,1):
    for x in (11,25,52,71,91):urn.put(x*s,7.4,5.83);solid(x*s,8,5.83,1.3,1.33,1.3)
    for x in (10,18,47,63):urn.put(x*s,4.8,34.3);solid(x*s,5.4,34.3,1.2,1.3,1.2)
basin=module('Tazza • carved lip')
basin.turn(pale,0,0,0,[(0,8.21),(.32,8.21),(.45,7.95),(.7,7.98),(.77,8.19),(.94,8.18),(.94,7.68),(.27,7.68)],64,False)
basin.turn(teal,0,0,0,[(.49,8.015),(.618,8.035)],64,False)
for h,r in [(.424,8.067),(.654,8.077),(.806,8.22)]:
    basin.turn(gold,0,h,0,[(0,r),(.042,r)],64,False)
for i in range(48):
    a=tau*i/48
    basin.orb(gold,8.012*cos(a),.545,8.012*sin(a),.095,.086,.095,5)
basin.turn(water,0,0,0,[(.41,7.68),(.77,7.68)],64)
basin.turn(stone,0,0,0,[(.75,2.71),(1.1,2.7),(1.24,2.37),(1.91,2.12),(2.14,2.64)],28)
basin.turn(teal,0,2.14,0,[(0,2.34),(.18,2.4),(.34,1.76),(1.96,1.24),(2.39,2.74),(2.48,3.2),(2.75,3.2),(2.81,1.21),(4.93,.71),(5.33,1.52),(5.48,1.62),(5.95,1.75),(6.16,1.39)],28)
for h,r in [(2.25,2.42),(4.85,3.27),(5,2.89),(6.83,.96),(8.21,1.66)]:
    basin.turn(gold,0,h,0,[(0,r),(.095,r)],28)
for j in range(22):
    a=tau*j/22
    basin.rod(gold,(.83*cos(a),5.11,.83*sin(a)),(.6*cos(a),6.89,.6*sin(a)),.092)
    basin.orb(gold,1.68*cos(a),7.94,1.68*sin(a),.108,.47,.108)
    basin.rod(teal,(1.44*cos(a),3.85,1.44*sin(a)),(3.12*cos(a),4.64,3.12*sin(a)),.139)
for s in (-1,1):
    for x,y,z,k in [(32,4.8,26.6,1),(44,7.4,-21,.61),(62,4.8,26.6,.61)]:
        basin.put(s*x,y,z,0,k)
        solid(s*x,y+k*.67,z,14.9*k,1.34*k,14.9*k)

# Bent pinnate leaves, randomly drooping leaflets and alternating crown tiers.
palm=module('Winter garden • Phoenix')
palm.turn(teal,0,0,0,[(0,.85),(.22,.92),(1.04,1.28),(1.18,1.32)],12)
palm.turn(bark,0,1.14,0,[(i*.33,.242+.038*(i%2)+.038*cos(i*.34)) for i in range(26)],9)
for j in range(21):
    a=j*2.4;r=U(2.7,4.6);lift=U(1.2,4.28);dy=U(1,4.5)
    def stem(t,side=0):
        h=9.32+lift*t*(2-t)-dy*t*t*t
        return (t*r*cos(a)-side*sin(a),h,t*r*sin(a)+side*cos(a))
    for i in range(8):palm.rod(leaves[2],stem(i/8),stem((i+1)/8),.055-i*.005,4)
    for i in range(16):
        t=.08+.055*i;w=sin(pi*t)**.55
        for s in (-1,1):
            q=stem(t+.075,s*w*U(.61,.86));end=stem(t+.19,s*w*U(.88,1.24))
            v=[stem(t-.026),stem(t+.026),(q[0],q[1]-.16,q[2]),(end[0],end[1]-w*U(.46,1.28),end[2])]
            # Crease each leaflet along its spine, curling down at the tip.
            mid=Vector(v[1]).lerp(Vector(v[2]),.52)+Vector((0,.084,0))
            palm.mesh(rng.choice(leaves),v+[mid],[(0,1,4),(1,2,4),(2,3,4),(3,0,4)])
for s in (-1,1):
    for z in (-7,-14,-22,-27):
        for x,k in [(5.4,.623),(12,.347)]:
            if z==-27 or (x==12 and z==-22):continue
            palm.put(x*s,7.4,z,U(0,tau),k);solid(x*s,8,z,1.42*k,2,1.42*k)
    for x in (20,27,35,51,57,65):
        for z in (-16.23,-23.36):
            k=U(.71,.91)
            palm.put(x*s,7.4,z,U(0,tau),k);solid(x*s,8,z,1.65,1.9,1.65)
# Cypress, fine foliage sprays, clipped borders.
pine=module('Italian cypress')
pine.rod(bark,(0,0,0),(0,8,0),.24,7,.06)
for i in range(106):
    a=2.4*i;t=(i+.5)/106
    y=1.36+t*7.32;r=(1-t**1.5)*U(.64,1.55)
    pine.rod(rng.choice(leaves[:4]),(.34*r*cos(a),y,.34*r*sin(a)),(r*cos(a),y+U(.44,1.32),r*sin(a)),.18+.34*r,5,.025)
tree=module('Plane tree • grove')
tree.rod(bark,(0,0,0),(0,6.21,0),.42,7,.16)
for j in range(15):
    a=j*2.4;x=U(1.14,3.54)*cos(a);z=U(1.23,3.32)*sin(a);h=U(5.6,9.72)
    tree.rod(bark,(0,h*.52,0),(x,h,z),.185,5,.06)
    tree.orb(rng.choice(leaves[:3]),x,h,z,1.61,1.94,1.46,n=6)
    for k in range(76):
        u=U(0,tau);v=U(-1.46,1.46);r=U(1.36,2.32)
        p=Vector((x+r*cos(v)*cos(u),h+1.16*r*sin(v),z+r*cos(v)*sin(u)))
        q=Vector((cos(u),.43,sin(u)))*U(.18,.52);w=Vector((-sin(u),U(-.91,.5),cos(u)))*.27
        tree.quad(rng.choice(leaves),p-q,p+w,p+q,p-w)
bed=module('Rose parterre')
bed.box(leaves[1],0,.34,0,3.99,.68,1.87)
for i in range(64):
    bed.rod(rng.choice(leaves),(U(-2,2),.52,U(-.92,.92)),(U(-2,2),U(.7,.92),U(-.92,.92)),.128,4,.02)
for i in range(26):
    x=U(-1.89,1.89);z=U(-.89,.89);y=U(.82,1.11)
    bed.orb(rng.choice(flowers),x,y,z,.11,.115,.14,n=4)
for s in (-1,1):
    for x in range(14,94,7):
        y=U(.68,1.28)
        pine.put(s*x,2.4,12,0,y)
        solid(s*x,4.4,12,.65,4,.65)
    for i in range(16):
        x=s*(10+i*4)
        if abs(x-52*s)>3:
            for z in (41,53):bed.put(x,2.4,z)
            for z in (41,53):solid(x,2.84,z,3.98,.87,1.82)
        if i%3==1:
            pine.put(x,2.4,56,0,U(.52,.98));solid(x,4,56,.69,3.2,.69)
    for x in (14,18,22,44,48,52):
        for z in (20,32):bed.put(s*x,4.8,z);solid(s*x,5.2,z,4,.8,1.86)
    for j in range(31):
        if j<10:x=s*(81+j%3*7);z=11+4.8*j
        elif j<21:x=s*(10+(j-10)*8);z=-58+U(-3,3)
        else:x=s*(40+(j-21)*6);z=U(55,61)
        k=U(.55,1.12)
        tree.put(x,2.4,z,U(0,tau),k)
        solid(x,4.4,z,.75*k,4,.75*k)
# Two paired sculptural sentinels in the eastern conservatory.
idol=module('Gallery • painted guardians')
idol.box(stone,0,.61,0,3.7,1.22,3.84)
idol.turn(cask,0,1.2,0,[(0,1.58),(3.2,1.02),(5.8,1.68),(6.6,1.72),(7.1,.67)],10)
idol.turn(gold,0,5.59,0,[(0,1.68),(.88,1.98),(1.6,.73)],14)
idol.orb(cask,0,8.05,0,1.1,1.63,1.04,16)
idol.turn(linen,0,8.19,0,[(0,1.39),(.27,1.47),(2.3,1.14),(3.29,.64),(3.6,.24)],16)
for s in (-1,1):
    idol.orb(pale,.44*s,7.96,.99,.26,.084,.065)
    idol.orb(black,.44*s,7.96,1.056,.068)
    idol.rod(linen,(1.02*s,8.42,0),(1.72*s,6.25,0),.52,8,.83)
    idol.rod(cask,(1.5*s,6.62,0),(1.62*s,2.81,1.12),.46,8,.33)
    idol.put(68,7.4,-21+4.63*s,-pi/2)
    solid(68,12,-21+4.63*s,4,10,4)
idol.orb(gold,0,8.79,1.36,.155,.52,.162)
idol.orb(cask,0,7.66,1,.128,.23,.2)
idol.orb(red,0,7.28,.962,.28,.067,.084)
# Period silhouettes with skirts, jackets and parasols. Keep the central route clear.
visitors=[]
for j in range(8):
    figure=module('Promenade '+str(j),1)
    coat=cloth[j%7] if j%2 else rail
    if j%2:
        figure.turn(coat,0,0,0,[(.035,.53),(.16,.54),(.66,.38),(.97,.14),(1.29,.202),(1.39,.105)],12)
        for h,r in [(.14,.557),(.23,.52),(.97,.16)]:figure.turn(linen,0,h,0,[(0,r),(.028,r)],12)
    else:
        figure.turn(coat,0,.64,0,[(0,.208),(.34,.154),(.64,.229),(.75,.095)],8)
        figure.box(pale,0,1.22,.202,.085,.26,.048)
    for s in (-1,1):
        figure.rod(black,(s*.103,.064,s*.115),(s*.094,.84,0),.077,6,.096)
        figure.orb(black,.11*s,.065,.115*s+.062,.081,.058,.159)
        figure.rod(coat,(s*.18,1.29,0),(s*.25,.96,.021),.081,6,.063)
        figure.rod(coat,(s*.25,.96,.02),(s*.24,.87,.18),.064,6,.048)
        figure.orb(skin,s*.24,.87,.19,.055)
    figure.orb(skin,0,1.52,0,.114,.157,.121,12)
    figure.orb(wood,0,1.56,-.059,.124,.14,.094)
    figure.turn(linen if j%2 else black,0,1.61,0,[(0,.21),(.032,.21),(.051,.133),(.154 if j%2 else .255,.124)],10)
    # Head, neck, hair, lapels, cuffs and footwear at pedestrian scale.
    figure.turn(skin,0,1.347,0,[(0,.072),(.098,.064)],8)
    figure.orb(skin,0,1.507,.116,.018,.028,.019,6)
    figure.orb(red,0,1.468,.111,.029,.006,.008,6)
    for side in (-1,1):
        figure.orb(wood,.043*side,1.553,.105,.028,.005,.009,6)
        figure.orb(black,.043*side,1.531,.112,.011,.012,.008,6)
        figure.orb(skin,.109*side,1.508,0,.022,.034,.018,6)
        figure.rod(linen,(side*.24,.89,.15),(side*.24,.87,.18),.059,7)
        figure.rod(linen if j%2 else iron,(side*.131,1.36,.1),(side*.014,1.113,.198),.032,5,.009)
    if j%2:
        figure.orb(wood,0,1.5,-.137,.106,.099,.072)
        figure.turn(coat,0,1.642,0,[(0,.142),(.036,.142)],12)
        figure.turn(brass,0,.922,0,[(0,.178),(.054,.159)],12)
        for side in (-1,1):
            figure.orb(coat,side*.185,1.238,0,.103,.13,.102)
            figure.orb(linen,side*.096,.944,-.169,.104,.068,.037)
        for i in range(14):
            a=tau*i/14
            figure.rod(coat,(.526*cos(a),.05,.526*sin(a)),(.375*cos(a),.66,.375*sin(a)),.024,4,.017)
    else:
        figure.turn(iron,0,1.645,0,[(0,.137),(.043,.137)],12)
        for side in (-1,1):figure.orb(red,.035*side,1.298,.221,.041,.029,.016)
        for i in range(4):figure.orb(brass,0,1.161-.056*i,.19-.008*i,.013,n=4)
    if j in (3,7):
        figure.rod(wood,(.23,.87,.22),(.53,2.06,-.11),.021)
        figure.turn(coat if j==3 else linen,.53,1.86,-.11,[(0,.69),(.19,.51),(.31,.035)],10)
    for k in range(12):
        if k<4:x=rng.choice([-1,1])*U(2.3,4.1);z=U(-23,3);y=7.4
        elif k<8:x=rng.choice([-1,1])*U(18,66);z=U(-24,-17);y=7.4
        elif k<10:x=rng.choice([-1,1])*U(12,23);z=U(22,30);y=4.8
        else:x=rng.choice([-1,1])*U(14,44);z=U(44,50);y=2.4
        if 37<abs(x)<51 or 26<abs(x)<34 and k>=10:continue
        if abs(z+21)<1.4 and abs(x)>15 or abs(z+26)<2 and abs(x)<5:continue
        if any((x-a)**2+(z-c)**2<1.9 for a,c in visitors):continue
        if any(abs(x-a)<w/2+.5 and abs(z-c)<d/2+.5 and h>y+.21 for a,h,c,w,_,d in colliders):continue
        visitors.append((x,z))
        figure.put(x,y,z,U(-pi,pi),U(.94,1.11))

exec(compile((root/'art/palace/finishing.py').read_text(encoding='utf8'),'finishing.py','exec'))

# Keep Blender linked meshes editable. Use Blender's tessellation and the same
# instance placements for the game, with one indexed stream per opaque/glass part.
def write():
    buf=bytearray()
    triangles=parts=0
    for mod in mods:
        if not mod.copies:continue
        # Keep editable plant proxies in Blender. The runtime supplies the leaf atlas and LODs.
        proxy=any(mod.copies is plant.copies for plant in (bed,pine,tree))
        col=bpy.data.collections.new(mod.name)
        scene.collection.children.link(col)
        if mod.level==3:col.hide_viewport=col.hide_render=True
        for glazed,(v,f,ms,attrs) in mod.parts.items():
            mesh=bpy.data.meshes.new(mod.name)
            mesh.from_pydata([(a,-c,b) for a,b,c in v],[],f)
            names=list(dict.fromkeys(ms))
            for m in names:mesh.materials.append(palette[m][0])
            mesh.polygons.foreach_set('material_index',[names.index(m) for m in ms])
            mesh.update()
            mesh.calc_loop_triangles()
            idx=[i for tri in mesh.loop_triangles for i in tri.vertices]
            if not proxy:
                buf.extend(struct.pack('<5I',len(v),len(idx),len(mod.copies),int(glazed),mod.level))
                buf.extend(struct.pack('<%df'%(len(v)*3),*(c for p in v for c in p)))
                buf.extend(attrs)
                buf.extend(struct.pack('<%dI'%len(idx),*idx))
                parts+=1
                triangles+=len(idx)//3*len(mod.copies)
            for x,y,z,rot,k in mod.copies:
                obj=bpy.data.objects.new(mod.name,mesh)
                col.objects.link(obj)
                obj.location=(x,-z,y)
                obj.rotation_euler.z=rot
                obj.scale=(k,k,k)
                if not proxy:buf.extend(struct.pack('<5f',x,y,z,rot,k))
    blob=gzip.compress(b'CP03'+struct.pack('<I',parts)+buf+ao,compresslevel=8,mtime=0)
    (dest/'palace.bin.gz').write_bytes(blob)
    (root/'src/home/islands/glass/layout.json').write_text(json.dumps(dict(boxes=colliders,stairs=steps,plants={name:[[round(t,4) for t in row] for row in obj.copies] for name,obj in [('grove',tree),('cypress',pine),('border',bed),('pots',floral),('urn',urn)]}),separators=(',',':'))+'\n')
    print('Palace groups',parts,'triangles',triangles,'gzip',len(blob),'colliders',len(colliders))
    scene.world=bpy.data.worlds.new('Bright sky')
    scene.world.color=(.52,.64,.77)
    bpy.ops.object.light_add(type='SUN',location=(46,-25,75))
    bpy.context.object.rotation_euler=(.78,-.43,-.42)
    bpy.context.object.data.energy=3
    bpy.ops.object.camera_add(location=(39,-82,14))
    scene.camera=bpy.context.object
    scene.camera.rotation_euler=(Vector((0,0,15))-scene.camera.location).to_track_quat('-Z','Y').to_euler()
    scene.camera.data.lens=32
    bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/palace/Crystal Palace.blend'),compress=True)
write()
