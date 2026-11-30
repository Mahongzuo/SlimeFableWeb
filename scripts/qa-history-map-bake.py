"""Bake walkable decks and cartography from the same exported cells used by the game.

Run from repository root with Python, NumPy, Pillow and SciPy. Outputs are loaded
per island. Structural floors and water are separate so arches remain dry paths.
"""
import gzip
import json
import math
import struct
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, label

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'src/home/people'
CELL = 2
HALF = 640
COUNT = 2 * HALF // CELL + 1
SEA = -.38
STATIONS = {
    'cangque': [(3,473),(3,445),(5,405),(8,335),(-5,265),(8,173),(-35,142),(23,164)],
    'atlantis': [(8,450),(1,434),(0,424),(-4,355),(2,287),(3,176),(0,131),(0,55)],
    'four-harbors': [(471,-4),(425,-4),(371,12),(312,7),(254,0),(184,-4),(147,0),(119,1)],
}

def decode_cells(folder, cangque):
    for pack in sorted(folder.glob('r*.pack')):
        rx, rz = map(int, pack.stem[1:].split('_'))
        if abs(rx)>3 or abs(rz)>3:
            continue
        raw = pack.read_bytes()
        length, = struct.unpack_from('<I', raw)
        start = length+4
        for name, (offset, size) in json.loads(raw[4:start]).items():
            if name[0] not in ('gd' if cangque else 'gb'):
                continue
            ix, iz = map(int, name[1:].split('_'))
            if max(abs(ix), abs(iz))>6:
                continue
            yield name[0], ix, iz, gzip.decompress(raw[start+offset:start+offset+size])

def build(name):
    folder = ROOT / 'public/ocean' / name
    place = json.loads((ROOT / 'src/home/islands' / name / 'placement.json').read_text())
    cangque = name == 'cangque'
    manifest = json.loads(gzip.decompress((folder/'manifest.gz').read_bytes()))
    axis = np.arange(COUNT)*CELL-HALF
    X,Z = np.meshgrid(axis,axis)
    ground = np.full((COUNT,COUNT), -40., dtype=np.float32)
    water = np.zeros_like(ground)
    cover = np.zeros_like(ground)
    boxes = []
    for prefix, ix, iz, raw in decode_cells(folder,cangque):
        if prefix != 'g':
            data = json.loads(raw)
            boxes.extend(data['boxes'] if cangque else data)
            continue
        n = round(math.sqrt(len(raw)/(10 if cangque else 7)))
        xmin, zmin = max(0,ix*128+HALF), max(0,iz*128+HALF)
        xmax, zmax = min(2*HALF+2,ix*128+128+HALF), min(2*HALF+2,iz*128+128+HALF)
        if xmin>=xmax or zmin>=zmax:
            continue
        sx, sz = slice(xmin//CELL, xmax//CELL), slice(zmin//CELL,zmax//CELL)
        u = (X[sz,sx]-ix*128)*(n-1)/128
        v = (Z[sz,sx]-iz*128)*(n-1)/128
        i,j = u.astype(int),v.astype(int)
        a,b = u-i,v-j
        layer = np.frombuffer(raw,'<f4',n*n).reshape(n,n)
        ground[sz,sx] = (1-b)*((1-a)*layer[j,i]+a*layer[j,i+1])+b*((1-a)*layer[j+1,i]+a*layer[j+1,i+1])
        levels = np.frombuffer(raw,'<i2',n*n,4*n*n).reshape(n,n)[j,i] / (10 if cangque else 100)
        water[sz,sx] = levels
        cover[sz,sx] = np.frombuffer(raw,'u1',n*n,6*n*n).reshape(n,n)[j,i]
    if cangque:
        urban=manifest['urban']
        ground[(abs(X)<=urban['x'])&(abs(Z)<=urban['z'])] = urban['land']
        for a,b,l0,l1,r0,r1 in urban['bands']:
            t=(Z-a)/(b-a)
            wet=(t>=0)&(t<=1)&(X>=l0+(l1-l0)*t)&(X<=r0+(r1-r0)*t)
            ground[wet]=urban['bed']
            water[wet]=urban['water']
    yaw=place.get('yaw',0.)
    cos,sin=math.cos(yaw),math.sin(yaw)
    lx,lz=X*cos-Z*sin,X*sin+Z*cos
    # Pick the street/bridge deck, while retaining overhead storeys for indoor navigation.
    surface = ground.copy()
    ceiling = np.maximum(11.4,ground+1.1)
    if name=='four-harbors':
        radius = np.hypot(X,Z)
        ceiling=np.where(radius<154,19.4,ceiling)
        ramp=(X>=435)&(X<=478)&(abs(Z+4.3)<5.2)
        ceiling[ramp]=2.1+8.37*np.clip((465-X[ramp])/30,0,1)
    if name=='atlantis':
        radius = np.hypot(lx,lz)
        angle=np.arctan2(lz,lx)
        spoke=radius*np.abs(np.sin((angle-np.pi/2+np.pi/6)%(np.pi/3)-np.pi/6))
        ceiling=np.where((radius<431)&(spoke<8),np.maximum(ceiling,17.),ceiling)
        ceiling=np.where((radius<99)&(spoke<6.3),15+26*np.clip((92-radius)/34,0,1),ceiling)
        ceiling=np.where(radius<58,41.,ceiling)
        quay=(radius>444)&(radius<487)&(np.abs(np.arctan2(lx,lz))<.75)
        ceiling[quay]=1.7+4.32*np.clip((479.2-radius[quay])/7.2,0,1)+4.32*np.clip((461.2-radius[quay])/7.2,0,1)
    if cangque:
        ceiling=np.where((abs(X)<17)&(Z>=422)&(Z<=554),10.45,ceiling)
        ceiling=np.where((water>0)&(abs(X)<22),15.,ceiling)
    items=[]
    for x,z,hx,hz,lo,hi,angle in boxes:
        if hi<-1 or lo>90:
            continue
        c,s=math.cos(angle),math.sin(angle)
        dx,dz=abs(c)*hx+abs(s)*hz+1.1,abs(s)*hx+abs(c)*hz+1.1
        i0,i1=max(0,math.ceil((x-dx+HALF)/CELL)),min(COUNT,math.floor((x+dx+HALF)/CELL)+1)
        j0,j1=max(0,math.ceil((z-dz+HALF)/CELL)),min(COUNT,math.floor((z+dz+HALF)/CELL)+1)
        if i0>=i1 or j0>=j1:
            continue
        sl=(slice(j0,j1),slice(i0,i1))
        U,V=X[sl]-x,Z[sl]-z
        u,v=np.abs(U*c-V*s),np.abs(U*s+V*c)
        on=(u<=hx+.015)&(v<=hz+.015)
        np.maximum(surface[sl],hi,out=surface[sl],where=on&(hi<=ceiling[sl]))
        # A narrow tread is a floor only under its actual footprint. Widen
        # side obstacles for body clearance; do not widen adjoining treads.
        near=(u<=hx+.34)&(v<=hz+.34)
        items.append((sl,near,lo,hi))
    blocked=np.zeros_like(surface,dtype=bool)
    for sl,near,lo,hi in items:
        blocked[sl]|=near&(lo<surface[sl]+.72)&(hi>surface[sl]+.38)
    wet=(surface<np.maximum(water,0)+.05)
    free=~(blocked|wet)
    # Choose clear, reachable positions nearest each authored attraction.
    centre=place.get('center',[0,place.get('z',0)])
    arrival=place.get('arrival',[0,10.12,476])
    def pixel(x,z):
        return round((x*cos+z*sin+HALF)/CELL),round((-x*sin+z*cos+HALF)/CELL)
    components,_=label(free)
    def nearest(mask,x,z):
        j,i=np.nonzero(mask)
        index=np.argmin((i-x)**2+(j-z)**2)
        return int(i[index]),int(j[index])
    start=nearest(free,*pixel(arrival[0],arrival[2]))
    connect=components==components[start[1],start[0]]
    clear=connect&(distance_transform_edt(free)>1.15)
    slots=[]
    for x,z in STATIONS[name]:
        ii,jj=nearest(clear,*pixel(x,z))
        if math.hypot(ii-pixel(x,z)[0],jj-pixel(x,z)[1])*CELL>13:
            raise ValueError(f'{name} slot {x},{z} unreachable: nearest {ii},{jj}')
        slots.append([round(centre[0]+axis[ii],4),round(float(surface[jj,ii])+SEA,4),round(centre[1]+axis[jj],4)])
    # Height is quantised in decimetres. Two negative codes retain wall/water distinction.
    nav=np.clip(np.round((surface+SEA)*10),-300,32766).astype('<i2')
    nav[wet]=-32768
    nav[blocked&~wet]=-32767
    with (OUTPUT/f'map-{name}.bin.gz').open('wb') as f:
        f.write(gzip.compress(nav.tobytes(),compresslevel=9,mtime=0))
    colors=np.zeros((*ground.shape,3),dtype=np.float32)
    base=np.array([190,201,167]); paving=np.array([218,202,165]); foliage=np.array([152,178,146])
    green=np.clip(cover/255,0,1)[:,:,None]
    colors[:]=base*(1-green)+foliage*green
    colors[surface>ground+.16]=paving
    colors[wet]=[103,157,158]
    colors[blocked&~wet]=[169,143,115]
    contours=(surface>18)&(np.abs((surface%6)-3)<.28)
    colors[contours]*=.91
    inner=np.clip((HALF-np.maximum(abs(X),abs(Z)))/65,0,1)
    alpha=np.where(wet&(water<=0),0,inner*255)
    Image.fromarray(np.dstack([colors,alpha]).astype('uint8')).save(OUTPUT/f'map-{name}.webp',quality=88)
    print(name, 'slots',slots, 'area',int(connect.sum()), 'collision shapes',len(items))
    return slots

def overview(name):
    folder=ROOT/'public/ocean'/name
    meta=json.loads(gzip.decompress((folder/'manifest.gz').read_bytes()))
    tiles=meta.get('terrains') or meta['landTiles']
    left=min(t[0] for t in tiles)*128
    north=min(t[1] for t in tiles)*128
    width=(1+max(t[0] for t in tiles))*128-left
    depth=(1+max(t[1] for t in tiles))*128-north
    hm=np.full((depth//8,width//8),-55.,dtype='float32')
    for pack in folder.glob('r*.pack'):
        raw=pack.read_bytes()
        size,=struct.unpack_from('<I',raw)
        for key,(off,length) in json.loads(raw[4:4+size]).items():
            if key[0]!='g':continue
            ix,iz=map(int,key[1:].split('_'))
            chunk=gzip.decompress(raw[4+size+off:4+size+off+length])
            n=round(math.sqrt(len(chunk)/(10 if name=='cangque' else 7)))
            heights=np.frombuffer(chunk,'<f4',n*n).reshape(n,n)
            x,z=(ix*128-left)//8,(iz*128-north)//8
            hm[z:z+16,x:x+16]=heights[:-1:(n-1)//16,:-1:(n-1)//16]
    dz,dx=np.gradient(hm)
    shade=np.clip(1.-.023*dx-.035*dz,.71,1.23)
    high=np.clip((hm-14.)/215.,0.,1.)
    colors=np.empty((*hm.shape,4),dtype='uint8')
    for channel,(low,mountain) in enumerate(zip([187,200,162],[143,153,129])):
        colors[:,:,channel]=np.clip(shade*(low+(mountain-low)*high),0,255)
    colors[:,:,3]=np.clip((hm+.3)/.8,0,1)*255
    img=Image.fromarray(colors)
    img.save(OUTPUT/f'map-{name}-coast.webp',quality=86)
    return [left,north,width,depth]

if __name__=='__main__':
    result={key:build(key) for key in STATIONS}
    previous=json.loads((OUTPUT/'map-slots.json').read_text()) if (OUTPUT/'map-slots.json').exists() else {}
    for key,slots in result.items():
        for extra in previous.get(key,[])[len(STATIONS[key]):]:
            if not any(abs(extra[0]-p[0])<1 and abs(extra[2]-p[2])<1 for p in slots):
                slots.append(extra)
    bounds={key:overview(key) for key in STATIONS}
    (OUTPUT/'map-bounds.json').write_text(json.dumps(bounds)+'\n')
    (OUTPUT/'map-slots.json').write_text(json.dumps(result,indent=2,default=float)+'\n')


