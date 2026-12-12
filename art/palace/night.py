"""Bake RGB diffuse probes and emitter coordinates from the shipped Blender instances."""
import gzip, struct
from pathlib import Path
import numpy as np

assets = Path(__file__).resolve().parents[2] / 'public/ocean/glass'
data = gzip.decompress((assets/'palace.bin.gz').read_bytes())
magic, count = struct.unpack_from('<4sI', data)
assert magic == b'CP03'
offset = 8
# Two metre voxels, x-fastest. Bin surface samples for attenuation and colour bleeding.
origin = np.array([-112.,-4.,-60.])
nz,ny,nx = 88,24,112
shape = nz,ny,nx,3
density = np.zeros(shape[:-1],np.float32)
pigment = np.zeros(shape,np.float32)
energy = np.zeros(shape,np.float32)
lamps = []
casters = []

def emit(x,y,z,rgb,spread,power,halo=0):
    if halo: lamps.append((x,y,z,halo))
    i,j,k = (np.array([x,y,z])-origin-1)*.5
    sections = tuple(slice(max(0,int(v-2*spread)),min(limit,int(v+2*spread+2))) for v,limit in zip((k,j,i),shape))
    zz,yy,xx = np.ogrid[sections]
    d = ((xx-i)**2+(yy-j)**2+(zz-k)**2)*4
    energy[sections] += np.exp(-d[...,None]/spread**2)*power*np.array(rgb)

warm = [1,.56,.235]
for _ in range(count):
    nv,ni,n,pane,lod = struct.unpack_from('<5I',data,offset)
    offset += 20
    vertices = np.frombuffer(data,'<f4',nv*3,offset).reshape(-1,3)
    offset += nv*12
    colors = np.frombuffer(data,'u1',nv*4,offset).reshape(-1,4)
    tris = np.frombuffer(data,'<u4',ni,offset+nv*4).reshape(-1,3)
    offset += nv*4+ni*4
    poses = np.frombuffer(data,'<f4',n*5,offset).reshape(-1,5)
    offset += n*20
    if pane or lod==3:continue
    bulbs = colors[:,3]==12
    for x,y,z,a,s in poses:
        c,t = np.cos(a),np.sin(a)
        pos = vertices @ np.array([[c,0,-t],[0,1,0],[t,0,c]])*s + (x,y,z)
        # Sample opaque props and their triangle interiors for projecting local shadows.
        if not bulbs.any() and np.ptp(pos[:,1])<18:
            points = pos[tris].mean(axis=1)
            casters.append(np.vstack((pos,points)))
        i,j,k = np.floor((pos-origin)*.5).astype(int).T
        valid=(i>=0)&(i<nx)&(j>=0)&(j<ny)&(k>=0)&(k<nz)
        cells = k[valid],j[valid],i[valid]
        np.add.at(density,cells,1)
        np.add.at(pigment,cells,colors[valid,:3]/255.)
        if not bulbs.any():continue
        if (colors[:,3]==10).any():
            for angle in np.arange(14)*np.pi/7:
                emit(x+2.32*s*np.cos(angle),y+2.26*s,z+2.32*s*np.sin(angle),warm,1.65*s,.64,.43*s)
            emit(x,y+1*s,z,[.09,.71,1],5*s,1.8)
            emit(x,y+6*s,z,warm,2.5*s,1.36)
        elif np.ptp(pos[bulbs,0])>14:
            for xx in np.linspace(-12.14,12.136,52):
                emit(xx,10.66,-28.65,warm,2.7,.16,.36)
        else:
            center = pos[bulbs].mean(0)
            emit(*center,warm,3.62*s,2.7,2.95*s)

for side in (-1,1):
    for z in [70,85,104]:
        emit(5.58*side,5.98 if z==70 else 4.76,z,warm,4,2.6,2.8)
    for x in range(0,94,12):
        emit((x+3)*side,10,-3,[1,.6,.34],6.4,.63)
    for z in [-6,-18,-27]:
        emit(5.2*side,9.6,z,[1,.65,.34],4,.87)
    emit(7*side,15,-37,warm,8,1.63)
    emit(4*side,23,-34,[.29,.45,1],8,.88)
# Six-direction propagation through open air, with loss and tinted reflection at surface cells.
albedo = pigment/np.maximum(1,density[...,None])
amount = (1-np.exp(-density[...,None]/135))
transfer = .964*(1-amount)+amount*(.39+.46*albedo)
field = energy.copy()
for _ in range(22):
    neighbors = np.zeros_like(field)
    for axis in range(3):
        dst=neighbors.swapaxes(0,axis)
        src=field.swapaxes(0,axis)
        dst[1:]+=src[:-1]
        dst[:-1]+=src[1:]
    field = energy + transfer * neighbors/6
rgb = .52*energy + .111*(field-energy)
probes = np.clip(np.sqrt(rgb)*127,0,255).astype('u1')
# Project onto three terrace levels. Blend visibility from neighbouring luminaires
# in irradiance space so there is no hard boundary halfway between posts.
points=np.concatenate(casters)
levels=np.where(points[:,2]<8,7.4,np.where(points[:,2]<37,4.8,2.4))
points=points[(points[:,1]>levels+.12)&(points[:,1]<levels+6.8)]
sums=np.zeros((1280,2200),np.float32)
visible=sums.copy()
sources=[(x,y,z) for x,y,z,r in lamps if r>1 and z<66]
sources += [(side*5.2,11.2,z) for side in [-1,1] for z in [-6,-18,-27]]
for x,y,z in sources:
    floor=7.4 if z<8 else 4.8 if z<37 else 2.4
    # Crop to the useful radius of each light.
    l=max(0,int((x+99)*10));r=min(2200,l+220)
    t=max(0,int((z+45)*10));b=min(1280,t+220)
    zz,xx=np.ogrid[t:b,l:r]
    dist=((xx+.5)*.1-x-110)**2+((zz+.5)*.1-z-56)**2
    weight=np.exp(-dist/32.)
    mask=np.zeros_like(weight)
    u,h,v=(points-(x,y,z)).T
    sel=(abs(u)<11)&(abs(v)<11)&(h<-.3)&(h>floor-y+.12)
    scale=(floor-y)/h[sel]
    px=((u[sel]*scale+x+110)*10).astype(int)-l
    pz=((v[sel]*scale+z+56)*10).astype(int)-t
    inside=(px>=0)&(px<r-l)&(pz>=0)&(pz<b-t)
    mask[pz[inside],px[inside]]=1
    for axis in (0,1):
        mask=np.maximum(mask,np.maximum(np.roll(mask,1,axis),np.roll(mask,-1,axis)))
    for axis in (0,1)*4:
        mask=(np.roll(mask,1,axis)+2*mask+np.roll(mask,-1,axis))*.25
    sums[t:b,l:r]+=weight
    visible[t:b,l:r]+=weight*(1-mask)
shadow=np.round(255*(visible+.018)/(sums+.018)).astype('u1')
payload = shadow.tobytes()+probes.tobytes()+np.asarray(lamps,dtype='<f4').tobytes()
(assets/'palace-light.gz').write_bytes(gzip.compress(payload,mtime=0))
print(len(lamps),'lights',probes.shape,np.max(rgb))
