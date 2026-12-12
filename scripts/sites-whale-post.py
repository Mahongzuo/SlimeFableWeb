"""Design clearings from walk map and actual collision cells. Positions in world metres."""
import json, gzip, math, runpy, struct, re
from pathlib import Path
import numpy as np
from scipy.ndimage import distance_transform_edt as distance, label
from PIL import Image, ImageDraw
root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence/whale-post'
out.mkdir(parents=True,exist_ok=True)
def read(f):return json.loads((root/f).read_text('utf8'))
decode=runpy.run_path(str(root/'scripts/qa-history-map-bake.py'),run_name='whale_probe')['decode_cells']
zones=[
 [('kite',-290,90),('firefly',-100,-367),('tea',311,-54),('ball',180,330)],
 [('ray',275,56),('chess',-503,12),('bloom',-12,-477),('tide',-250,341)],
 [('bell',292,239),('dock',465,-157),('cook',-300,230),('flock',-273,-255)]]
sites=[]
for island,name in enumerate(['cangque','atlantis','four-harbors']):
 place=read('src/home/islands/'+name+'/placement.json')
 cx,cz=place.get('center',[0,place.get('z',0)])
 c=math.cos(place.get('yaw',0)); s=math.sin(place.get('yaw',0))
 h=np.frombuffer(gzip.decompress((root/f'src/home/people/map-{name}.bin.gz').read_bytes()),'<i2').reshape(641,641)/10
 Z,X=np.indices(h.shape)*2-640
 U=X*c-Z*s; V=X*s+Z*c
 free=(h>9.1)&(h<10.25)
 components,_=label(h>-300)
 slots=read('src/home/people/map-slots.json')[name]
 def cell(x,z):return round(320+(z-cz)/2),round(320+(x-cx)/2)
 free&=components==components[cell(slots[0][0],slots[0][2])]
 for t,_,_,data in decode(root/'public/ocean'/name,island==0):
  if t=='g':continue
  b=json.loads(data)
  for x,z,w,d,lo,hi,a in b['boxes'] if island==0 else b:
   if hi<10.4 or lo>23:continue
   r=math.ceil((math.hypot(w,d)+.7)/2)
   j,i=cell(x+cx,z+cz)
   if 0<=i<=640 and 0<=j<=640: free[max(0,j-r):j+r+1,max(0,i-r):i+r+1]=False
 works=read('content/workshops/outer-sites.json')[name]
 for x,y,z in slots+[p for g in works.values() for p in g.values()]+[a['land'] for a in read('src/home/anchors.placed.json') if a['id'].startswith(name)]:
  free&=(X-x+cx)**2+(Z-z+cz)**2>8**2
 # Vegetation instances are separate from the exported architectural boxes.
 folder=root/'public/ocean'/name
 models=json.loads(gzip.decompress((folder/'manifest.gz').read_bytes()))['models']
 trees=np.zeros_like(free)
 for path in folder.glob('r*_*.pack'):
  with path.open('rb') as file:
   size=struct.unpack('<I',file.read(4))[0]
   for key,(off,size2) in json.loads(file.read(size)).items():
    m=re.fullmatch(r'd(-?\d+)_(-?\d+)',key)
    if not m or max(abs(int(n)) for n in m.groups())>6:continue
    file.seek(4+size+off);data=json.loads(gzip.decompress(file.read(size2)))
    for t,rows in data.get('batches',data).items():
     model=models[int(t)] if isinstance(models,list) else models[t]
     if model['kind']!=1:continue
     for n in range(0,len(rows),10):
      x,y,z,r=rows[n:n+4]
      if model.get('r',7)*r<2:continue
      j,i=cell(cx+x*c+z*s,cz+z*c-x*s)
      if 0<=i<=640 and 0<=j<=640:trees[j,i]=True
 foliage=distance(~trees)*2
 clear=distance(free)*2
 water=h==-3276.8
 deep=distance(water)*2
 canvas=np.zeros((641,641,3),dtype='uint8'); canvas[:]=[46,54,61];canvas[water]=[53,116,159];canvas[free]=[91,144,108];canvas[clear>18]=[170,203,123]
 img=Image.fromarray(canvas);draw=ImageDraw.Draw(img)
 mains=[]
 for k,u,v in zones[island]:
  cost=np.hypot(U-u,V-v)+np.maximum(0,24-clear)*6+np.maximum(0,19-foliage)*7
  valid=clear>=10
  direction=0
  if k=='firefly':cost+=np.maximum(0,-V-325)*2
  if k=='chess':cost+=np.maximum(0,535+U)*1.15
  if k in ('ray','tide','dock'):
   # Find bank with enough dry space and an unobstructed 20m swim.
   opts=[]
   for a,(dx,dz) in enumerate([(0,-1),(1,0),(0,1),(-1,0)]):
    def offset(arr,n):return np.roll(arr,(-dz*n,-dx*n),axis=(0,1))
    mask=(clear>=4)&(offset(clear,-4)>=6)&(offset(deep,6)>=4)&(offset(deep,10)>=6)&(offset(deep,13)>=4)
    score=np.where(mask,np.hypot(U-u,V-v)+np.maximum(0,11-clear)*4,1e6)
    if k=='dock':score[Z>-15]=1e6
    if k=='ray':score[U>277]=1e6
    opts.append((score.min(),a,score.argmin()))
   score,direction,index=min(opts)
   assert score<1e6
  else:index=np.where(valid,cost,1e6).argmin()
  j,i=np.unravel_index(index,h.shape)
  def pos(j,i):return [round(float(X[j,i]+cx),3),round(float(h[j,i])+.02,2),round(float(Z[j,i]+cz),3)]
  print(k,pos(j,i),'local',round(U[j,i]),round(V[j,i]),'dir',direction,'radius',clear[j,i],'trees',foliage[j,i])
  p=dict(id=k,island=name,at=pos(j,i),dir=direction,stops=[])
  mains.append((p,j,i));sites.append(p)
  draw.ellipse((i-10,j-10,i+10,j+10),'#ffad32');draw.text((i+10,j-6),k,'white')
  free&=(X-X[j,i])**2+(Z-Z[j,i])**2>43**2
 for n,(p,j,i) in enumerate(mains):
  start=slots[0]
  for q in range(6):
   k=(q+2*n)%6
   if q<3:
    r=(q+1)/4
    x=X[j,i]*r+(start[0]-cx)*(1-r);z=Z[j,i]*r+(start[2]-cz)*(1-r)
   else:
    a=math.atan2(Z[j,i],X[j,i])+(q-4)*1.38
    x=X[j,i]+math.cos(a)*170;z=Z[j,i]+math.sin(a)*170
   score=np.where(free&(clear>=6)&(foliage>=3.2),np.hypot(X-x,Z-z)+np.maximum(0,12-clear)*2,1e6)
   assert score.min()<1e6
   b,a=np.unravel_index(score.argmin(),h.shape)
   p['stops'].append(dict(type=k,at=pos(b,a)))
   free&=(X-X[b,a])**2+(Z-Z[b,a])**2>54**2
   draw.ellipse((a-3,b-3,a+3,b+3),'#ffd6ca')
 img.save(out/(name+'-sites.png'))
(root/'src/whale-post').mkdir(exist_ok=True)
(root/'src/whale-post/sites.json').write_text(json.dumps(sites,indent=2)+'\n','utf8')
