"""Secondary craft, distant substitutes, baked contact occlusion."""
import numpy as np
# Scrollwork, medal discs, and valances above the choir.
for i in range(-4,5):
    x=2.8*i
    organ.frame(brass,x,13.61,-41.24,2.58,2,.129)
    organ.arc(gold,x,13.61,-41.08,.64,.069,.14,16,0,tau)
    organ.orb(brass,x,13.61,-41.09,.36,.36,.112)
    for j in range(10):
        organ.box(gold,x+j*.27-1.2,15.09,-40.92,.084,.21,.13)
for i in range(-2,3):
    x=i*4.48;top=24.55+1.43*cos(i*2.69)
    for j in range(16):
        a=j*pi/16
        organ.orb(brass,x+2.32*cos(a),top+2.32*sin(a),-41.075,.103)
    organ.arc(brass,x,top,-41.12,2.51,.082,.11)
for s in (-1,1):
    for j in range(3):
        organ.box(wood,s*(2.16+j*.18),9.03,-28.13,.174,3.26,2.65)
        organ.box(gold,s*(2.16+j*.18),10.72,-28.13,.181,.18,2.65)
    for j in range(4):
        z=-30.66-j*3.56
        column(organ,s*12.72,10.64,z,13.65,.19)
        organ.box(wood,s*12.82,16.82,z,.23,12.55,3.55)
        organ.rod(brass,(s*12.64,16,z-1.63),(s*12.64,21.6,z+1.63),.079)
    organ.rod(gold,(s*2.41,11.62,-29.65),(s*2.41,15.13,-40.01),.079)
    for j in range(8):
        organ.turn(brass,s*2.41,10.65+.47*j,-29.9-j*1.36,[(0,.08),(.9,.079),(1.11,.121)],7)
    for j in range(4):
        x=s*(1.7+j*3.4)
        organ.rod(gold,(x,7.73,-26.92),(x,10.42,-29.16),.065) if j==0 else None
    # One symmetrical fan of fabric on either side of the organ.
    for j in range(11):
        a=(j-5)*.195
        def fan(t):return (s*11.8+t*sin(a),23.18+t*cos(a),-40.67+abs(t)*.062)
        organ.rod((red,pale,iron,pale)[j%4],fan(.05),fan(3.3),.03,5,.301)
    organ.orb(gold,s*11.8,23.12,-40.5,.47)
    for j in range(5):
        x=(3.52+j*2.04)*s
        organ.box(wood,x,9,-28.96,1.95,2.65,.22)
        organ.frame(brass,x,9,-28.81,1.79,2.37,.082)
        organ.arc(gold,x,9,-28.72,.61,.06,.11,16,0,tau)
        organ.orb(brass,x,9,-28.69,.19,.28,.072)
for j in range(30):
    x=j*.1-1.45
    organ.box(pale,x,11.65,-30,.092,.08,.38)
    if j%7 not in (2,6):organ.box(black,x+.046,11.72,-30.06,.052,.056,.254)
organ.box(cask,0,11.125,-30,3.12,.96,.7)
organ.box(wood,0,11.94,-30.3,3.15,.59,.177)
organ.frame(gold,0,11.95,-30.17,2.8,.43,.065)
# Fine leaves at hand height, stone plinths and sculpture groups.
floral=module('Fern baskets',1)
floral.turn(brass,0,0,0,[(0,.5),(.12,.59),(.2,.44),(.76,.71),(.89,.74)],12)
floral.turn(gold,0,.76,0,[(0,.751),(.075,.751)],12)
for j in range(44):
    a=j*2.4;r=U(.51,1.61);h=U(.21,.87);bend=U(.04,.69)
    def leaf(t,q):return (r*t*cos(a)+q*sin(a),.81+h*t*(2.-t)-bend*t*t*t,r*t*sin(a)-q*cos(a))
    for k in range(5):
        u=k/5;v=u+.2
        w=.126*sin(.16+pi*.92*u);f=.126*sin(.16+pi*.92*v)
        floral.quad(leaves[j%6],leaf(u,w),leaf(u,-w),leaf(v,-f),leaf(v,f))
for j in range(14):
    a=j*2.4
    floral.orb(flowers[j%5],.46*sin(a),U(1.29,1.53),.46*cos(a),.079,n=5)
for y,r in [(.13,.97),(.42,1.02),(.93,1.24),(1.18,1.36)]:
    palm.turn(gold,0,y,0,[(0,r),(.046,r)],16)
for x,y,z,a,k in palm.copies:
    floral.put(x,y+.84*k,z,a,k*.93)
for s in (-1,1):
    for x in (19,24,32,39,50,55,64):
        for z in (-13.85,-26.32):
            floral.put(x*s,7.4,z,U(0,tau),U(.74,1.28))
            solid(x*s,8,z,1.23,1.37,1.23)
    for z in (-4,-10,-18,-25):
        floral.put(5.83*s,7.4,z,U(0,tau),.92)
        solid(5.83*s,8,z,1.3,1.21,1.3)
    for x in (17,29,47,60):
        for z in (-9,-31):
            floral.put(x*s,13.245,z,U(0,tau),1.44)
    for i in range(6):
        z=-4-4*i
        for j in range(3):
            shell.box(iron,s*(7.12+j*.24),12.5,z,.179,.68,.19)
    for z in (-8,-31):
        for j in range(7):
            x=(20+8*j)*s
            shell.rod(iron,(x,10.53,z),(x,12.84,z+(-3 if z==-8 else 3)),.085)
            column(shell,x,7.4,z,5.47,.16)
            solid(x,10,z,.53,5,.53)
statue=module('Gallery • Caryatid')
statue.box(stone,0,.38,0,1.26,.76,1.32)
statue.turn(pale,0,.76,0,[(0,.73),(.14,.71),(.26,.43),(.48,.38),(1.37,.26),(1.62,.32),(1.99,.22),(2.43,.36),(2.66,.147),(2.81,.119)],11)
statue.orb(pale,.046,3.75,.02,.181,.264,.192)
statue.orb(stone,-.046,3.87,-.081,.223,.174,.184)
for s in (-1,1):
    statue.rod(pale,(s*.3,3.22,0),(s*.39,3.55,.054),.112,7,.082)
    statue.rod(pale,(s*.39,3.55,.054),(s*.231,4,.056),.081,7,.052)
statue.turn(pale,0,4.04,0,[(0,.36),(.22,.66),(.3,.67)],12)
for s in (-1,1):
    for x,z,y in [(8.62,6,7.4),(11.7,30,4.8),(54,5,7.4),(24,-26,7.4),(35,-26.1,7.4),(53,-26,7.4),(28,-13.9,7.4),(41,-13.85,7.4)]:
        statue.put(s*x,y,z,-s*.46)
        solid(s*x,y+2,z,1.26,4,1.32)
for i in range(6):
    a=tau*i/6
    basin.rod(brass,(1.92*cos(a),2.08,1.92*sin(a)),(1.56*cos(a),3.68,1.56*sin(a)),.28,10,.166)
    basin.orb(gold,1.76*cos(a),3.65,1.76*sin(a),.245,.26,.24)
    for s in (-1,1):basin.rod(gold,(1.76*cos(a),3.35,1.76*sin(a)),(2.22*cos(a+s*.19),4.23,2.22*sin(a+s*.19)),.083)
# Reuse coarse shapes at sailing distances. The complete detail stays in the .blend.
def substitute(src):
    src.level=2
    low=module(src.name+' • distance',3)
    low.copies=src.copies
    return low
b=substitute(bay)
b.arc(iv,0,2.52,.18,1.99,.15,.21,8)
b.box(iv,-2,2.46,.12,.21,4.92,.29)
b.box(iv,0,4.91,.08,4,.23,.38)
b.box(zinc,0,2.42,0,.089,4.85,.1)
b=substitute(tree)
b.rod(bark,(0,0,0),(0,6,0),.37,6)
for j in range(9):
    a=j*2.4
    b.orb(leaves[j%5],2.24*cos(a),7.22+1.38*sin(2*a),2.37*sin(a),2.48,2.81,2.02,6)
b=substitute(pine)
b.turn(leaves[1],0,0,0,[(.43,.44),(1.86,1.67),(6,.91),(9.26,.064)],7)
b=substitute(palm)
b.rod(bark,(0,0,0),(0,9,0),.27,5)
for i in range(14):
    a=i*2.4
    b.rod(leaves[i%6],(0,9,0),(3.91*cos(a),10+1.89*sin(2*a),3.91*sin(a)),.63,4,.109)
b=substitute(bed)
b.box(leaves[1],0,.39,0,4,.78,1.91)
for j in range(7):b.orb(flowers[j%4],j*.55-1.65,.85,.25*sin(j),.24,.16,.24,n=4)

# Opal gas lamps on the gallery brackets and approach. Grouping the bulbs
# with the static structure keeps the number of real shadow lights constant.
opal=paint('Opal globe','ffe6b6',12)
lantern=module('Courtyard • triple light')
lantern.turn(iron,0,0,0,[(0,.22),(.26,.23),(.46,.13),(.96,.13),(1.12,.07),(3.32,.067)],8)
for y,r in [(.28,.24),(1.11,.139),(2.7,.12),(3.18,.13)]:
    lantern.turn(gold,0,y,0,[(0,r),(.071,r)],10)
for i in (-1,0,1):
    x=i*.45;y=3.44-.32*abs(i)
    lantern.rod(brass,(0,2.66,0),(x,y-.11,0),.047,6)
    lantern.turn(iron,x,y-.14,0,[(0,.081),(.12,.17)],8)
    lantern.orb(opal,x,y+.19,0,.20,.268,.2,10)
    lantern.turn(iron,x,y+.396,0,[(0,.168),(.061,.16),(.21,.029)],8)
for s in (-1,1):
    for x,y,z in [(5.48,2.57,57),(6.79,4.8,34),(6.79,4.8,22),(6.65,7.4,6)]:
        lantern.put(x*s,y,z)
        solid(x*s,y+1.6,z,.34,3.2,.34)
    for x in (14,24,44,54,71):
        lantern.put(x*s,4.8,35.6)
        solid(x*s,6.4,35.6,.32,3.2,.32)
    for j in range(11):lantern.put(s*(9+j*8),7.4,1.56,0,1.1)
    for z in (-5,-11,-17,-29,-35,-41):
        lantern.put(7.28*s,13.26,z,-s*pi*.5,.74)
    for x in (19,27,35,43,51,59,67):
        for z in (-9.66,-28):lantern.put(x*s,13.26,z,0,.81)
for i in range(52):
    x=i*.476-12.14
    organ.orb(opal,x,10.66,-28.65,.068,n=6)
for i in range(14):
    a=tau*i/14
    basin.orb(opal,2.32*cos(a),2.26,2.32*sin(a),.106,n=6)
    basin.orb(opal,3.18*cos(a),4.73,3.18*sin(a),.068,n=6)

# Hanging baskets below the gallery fascia, draping fronds modelled by the leaf pass.
basket=module('Hanging conservatory baskets',1)
basket.turn(teal,0,0,0,[(0,.23),(.41,.75),(.49,.75)],12)
basket.turn(gold,0,.49,0,[(0,.76),(.064,.76)],12)
for i in range(3):
    t=tau*i/3
    basket.rod(brass,(.74*cos(t),.51,.74*sin(t)),(0,2.75,0),.021)
for s in (-1,1):
    for x in (18,26,34,42,50,58,66):
        for z in (-10,-28):basket.put(s*x,10.42,z)
# Bake an occlusion field in the horizontal footprint of the walkable surfaces.
density=10
occlusion=np.ones((1280,2200),dtype=np.float32)
def occlude(x,z,w,d,power,blur):
    x=(110+x)*density;z=(56+z)*density
    a=w*density*.5;b=d*density*.5;blur*=density
    i=max(0,int(x-a-3*blur));j=max(0,int(z-b-3*blur))
    crop=occlusion[j:int(z+b+3*blur)+1,i:int(x+a+3*blur)+1]
    yy,xx=np.ogrid[:crop.shape[0],:crop.shape[1]]
    dist=np.maximum(abs(xx+i-x)-a,0)**2+np.maximum(abs(yy+j-z)-b,0)**2
    crop*=1-power*np.exp(-dist/(blur*blur))
for x,h,z,w,dy,d in colliders:
    if w*d>540 or (w>90 and z>0):continue
    occlude(x,z,w*.77,d*.77,.51,.52)
    occlude(x,z,w*.48,d*.48,.23,1.6)
for x,z in visitors:
    occlude(x,z,.28,.24,.67,.31)
    occlude(x+.21,z-.17,.62,.49,.28,.61)
for obj in [tree,pine,palm,basin]:
    for x,y,z,ang,k in obj.copies:
        r=(4 if obj==tree else 2.5 if obj==palm else 7 if obj==basin else 1.6)*k
        occlude(x,z,r,r,.46,r*.86)
ao=(occlusion*255).round().astype('uint8').tobytes()
