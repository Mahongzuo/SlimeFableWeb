"""Periodic material synthesis. No external pixel or geometry inputs."""
from pathlib import Path
from PIL import Image
from scipy.ndimage import map_coordinates,gaussian_filter
from scipy.spatial import cKDTree
import numpy as np
rng=np.random.default_rng(7414)
root=Path('public/ocean')
def norm(x):return (x-x.mean())/x.std()
def write(f,a):
 img=Image.fromarray(np.clip(a,0,255).astype('uint8'))
 img.save(root/f,quality=96,subsampling=0)
def noise(n,f,dim=2):
 return norm(map_coordinates(rng.standard_normal([f]*dim),np.indices([n]*dim)*(f/n),mode='grid-wrap',order=3))
def cells(n,f):
 y,x=np.indices((n,n))/n
 p=np.stack([x+.017*noise(n,5),y+.016*noise(n,5)],axis=-1)
 d=cKDTree(rng.random((f*f,2)),boxsize=1.).query(p%1,2)[0]
 return (d[:,:,1]-d[:,:,0])*f
for n in [1024,512]:
 edge=cells(n,19 if n==1024 else 7)
 if n==1024:
  foam=.7*noise(n,9)+noise(n,32)*.3+.19*noise(n,116)+.08*noise(n,410)+.85*np.exp(-edge*21)+.46*np.exp(-cells(n,70)*16)
  write('foam.jpg',180+35*norm(foam))
 else:
  ridge=gaussian_filter(np.exp(-edge*11),1.7,mode='wrap')
  write('caustics.png',np.stack([105+48*norm(ridge+.081*noise(n,8)),189-49*norm(ridge+.063*noise(n,6)),np.zeros_like(edge)],-1))
n=1024
y,x=np.indices((n,n))/n
grit=rng.normal(size=(n,n))
ripples=np.sin(np.pi*2*(16*y+3*x+.24*noise(n,4)))
pebbles=np.maximum(0,noise(n,216)-2.2)
h=norm(.25*ripples+.23*grit+noise(n,155)*.24+pebbles+.28*noise(n,29))
tone=norm(.31*ripples+.34*grit+.42*noise(n,200)+noise(n,8)*.36+noise(n,32)*.32-.48*pebbles)
write('sand-color.jpg',[155,139,110]+tone[:,:,None]*[9,9,9]+noise(n,55)[:,:,None]*[2,0,-2])
normal=np.stack([.17*(np.roll(h,1,1)-np.roll(h,-1,1)),.17*(np.roll(h,-1,0)-np.roll(h,1,0)),np.ones_like(h)],-1)
write('sand-normal.jpg',127.5+127.5*normal/np.linalg.norm(normal,axis=-1,keepdims=True))
cloud=[122+30*norm(noise(32,k,3)+.45*noise(32,k*2,3)) for k in (4,7,11)]
np.clip(np.stack(cloud+[np.full((32,32,32),255)],-1),0,255).astype('uint8').tofile(root/'base-shape.rgba')
