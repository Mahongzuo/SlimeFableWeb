"""Bake the visible upper envelope of the shipped island meshes (metres, island-local).
Run with numpy, numba, scipy and pymeshlab. No source DCC scenes or online assets required.
"""
import base64
import gzip
import json
import math
import struct
from pathlib import Path

import numpy as np
import pymeshlab
from scipy.ndimage import maximum_filter
from numba import njit

ROOT = Path(__file__).resolve().parents[1]
OCEAN = ROOT / 'public/ocean'
OUTPUT = ROOT / 'src/home/islands/horizon.generated.json'
STEP = 8
EXTENT = 7168
def read(p):
    return gzip.decompress(p.read_bytes())

def pack(raw):
    n = struct.unpack_from('<I',raw)[0]
    index = json.loads(raw[4:4+n])
    return {k:gzip.decompress(raw[4+n+i:4+n+i+l]) for k,(i,l) in index.items()}

@njit
def stamp(height, points, faces):
    # Topmost real triangle at each sample wins, independent of instance order.
    for a,b,c in faces:
        x,y,z=points[a]
        ux,uy,uz=points[b]-points[a]
        vx,vy,vz=points[c]-points[a]
        det=ux*vz-vx*uz
        if abs(det)<1e-6 or max(y,y+uy,y+vy)<-3: continue
        xmin=math.ceil((min(x,x+ux,x+vx)+EXTENT)/STEP)
        xmax=math.floor((max(x,x+ux,x+vx)+EXTENT)/STEP)
        zmin=math.ceil((min(z,z+uz,z+vz)+EXTENT)/STEP)
        zmax=math.floor((max(z,z+uz,z+vz)+EXTENT)/STEP)
        for j in range(max(0,zmin),min(len(height)-1,zmax)+1):
            dz=j*STEP-EXTENT-z
            for i in range(max(0,xmin),min(len(height)-1,xmax)+1):
                dx=i*STEP-EXTENT-x
                p=(dx*vz-vx*dz)/det
                q=(ux*dz-dx*uz)/det
                if p<0 or q<0 or p+q>1.00001: continue
                h=y+p*uy+q*vy
                if h>height[j,i]:
                    height[j,i]=h

@njit
def instances(height,pos,faces,rows):
    for row in rows:
        x,y,z,s,qx,qy,qz,qw,stretch,packed=row
        points=np.empty_like(pos)
        for i,(a,b,c) in enumerate(pos):
            a*=s;b*=s*stretch;c*=s
            tx=2*(qy*c-qz*b);ty=2*(qz*a-qx*c);tz=2*(qx*b-qy*a)
            points[i,0]=x+a+qw*tx+qy*tz-qz*ty
            points[i,1]=y+b+qw*ty+qz*tx-qx*tz
            points[i,2]=z+c+qw*tz+qx*ty-qy*tx
        stamp(height,points,faces)

def bake(name):
    folder=OCEAN/name
    manifest=json.loads(read(folder/'manifest.gz'))
    dim=2*EXTENT//STEP+1
    heights=np.full((dim,dim),-3.,np.float32)
    north=name=='cangque'
    def model(t,rows):
        item=manifest['models'][int(t)]
        kind=item['kind']
        if kind==4:return  # the common sea pass supplies open water
        if north:
            lod=folder/('lod'+t+'.gz')
            raw=read(lod if lod.exists() else folder/('m'+t+'.gz'))
        else:
            group=int(t)//6
            if group not in archives:archives[group]=pack((folder/f'models{group}.pack').read_bytes())
            raw=archives[group][('f' if item['far'] else 'm')+t]
        n,ni=struct.unpack_from('<II',raw)
        if not ni:return
        pos=np.frombuffer(raw,'<f4',5*n,8).reshape(-1,5)[:,:3].copy()
        faces=np.frombuffer(raw,'<u4',ni,8+20*n).reshape(-1,3)
        instances(heights,pos,faces,np.array(rows,np.float64).reshape(-1,10))
    archives={}
    if north:
        raw=read(folder/'horizon.gz')
        n,ni=struct.unpack_from('<II',raw)
        pos=np.frombuffer(raw,'<f4',3*n,8).reshape(-1,3)
        faces=np.frombuffer(raw,'<u4',ni,8+n*12).reshape(-1,3)
        stamp(heights,pos,faces)
        batches={}
        for path in sorted(folder.glob('r*.pack')):
            # Central d-cells also own the city platform and palace assemblies.
            raw=path.read_bytes();length=struct.unpack_from('<I',raw)[0]
            for key,(off,size) in json.loads(raw[4:4+length]).items():
                if key[0] not in ('d','l'):continue
                ix,iz=map(int,key[1:].split('_'))
                center=max(abs(ix),abs(iz))<=4
                if key[0]!=('d' if center else 'l'):continue
                cell=json.loads(gzip.decompress(raw[4+length+off:4+length+off+size]))
                for t,rows in cell['batches'].items():
                    if manifest['models'][int(t)]['r']>5:batches.setdefault(t,[]).extend(rows)
        for t,rows in json.loads(read(folder/'forest.gz')).items():
            batches.setdefault(t,[]).extend(np.asarray(rows).reshape(-1,11)[:,:10].ravel().tolist())
    else:
        batches={t:[v for rows in cells.values() for v in rows]
                 for t,cells in json.loads(read(folder/'horizon.gz')).items()}
    for t,rows in batches.items():model(t,rows)
    # Give the simplifier a submerged collar all the way around each shoreline.
    # A second, vertical strip keeps the open boundary below water even on cliffs.
    collar=maximum_filter(heights>-.2,size=9)
    heights[heights<=-3]=-36
    j,i=np.where(collar[:-1,:-1]|collar[1:,:-1]|collar[:-1,1:]|collar[1:,1:])
    a=j*dim+i
    faces=np.concatenate([np.column_stack((a,a+dim,a+1)),np.column_stack((a+1,a+dim,a+dim+1))])
    used,inv=np.unique(faces,return_inverse=True)
    j,i=np.divmod(used,dim)
    vertices=np.column_stack((i*STEP-EXTENT,heights[j,i],j*STEP-EXTENT))
    ridge_weight=np.clip(vertices[:,1]/vertices[:,1].max(),0,1)**4
    ms=pymeshlab.MeshSet()
    ms.add_mesh(pymeshlab.Mesh(vertices,inv.reshape(-1,3),v_scalar_array=ridge_weight))
    ms.meshing_decimation_quadric_edge_collapse(targetfacenum=6470,preservenormal=True,
        optimalplacement=False,boundaryweight=60,qualityweight=True)
    mesh=ms.current_mesh();verts=mesh.vertex_matrix();idx=mesh.face_matrix()
    edges=np.concatenate([idx[:,[0,1]],idx[:,[1,2]],idx[:,[2,0]]])
    _,first,counts=np.unique(np.sort(edges,axis=1),axis=0,return_index=True,return_counts=True)
    boundary=edges[first[counts==1]]
    # Both ends of each exposed edge continue down into the sea. At already
    # submerged vertices reuse the existing point to avoid gaps or coplanar faces.
    elevated=np.unique(boundary[verts[boundary,1]>-.2])
    lower=np.arange(len(verts));lower[elevated]=np.arange(len(verts),len(verts)+len(elevated))
    base=verts[elevated].copy();base[:,1]=-36
    verts=np.vstack((verts,base))
    a,b=boundary.T
    walls=np.vstack((np.column_stack((b,a,lower[a])),np.column_stack((b,lower[a],lower[b]))))
    walls=walls[(walls[:,0]!=walls[:,1])&(walls[:,1]!=walls[:,2])&(walls[:,2]!=walls[:,0])]
    idx=np.vstack((idx,walls)).astype('<u2')
    assert len(verts)<65536 and np.max(np.abs(verts))<8191
    body=struct.pack('<II',len(verts),idx.size)+np.rint(verts*4).astype('<i2').tobytes()+idx.tobytes()
    print(name,len(verts),len(idx),'triangles, peak',round(verts[:,1].max(),1),'m, bytes',len(body),flush=True)
    return base64.b64encode(body).decode()

if __name__=='__main__':
    OUTPUT.write_text(json.dumps({s:bake(s) for s in ('cangque','atlantis','four-harbors')},separators=(',',':'))+'\n',encoding='utf8')
