"""Inspect pixel occupancy, border contact and disconnected islands in the actual offline files."""
import cv2, numpy as np, json, sys
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
base=Path(__file__).resolve().parents[2]/'qa/evidence/living-world'
def measure(im):
 mask=(cv2.inRange(im,(211,221,212),(241,243,235))==0).astype('uint8')
 n,labels,stats,_=cv2.connectedComponentsWithStats(mask)
 st=stats[1:]
 st=st[st[:,4]>14]
 if len(st)==0:return [0,0,0,0]
 x,y=st[:,:2].min(axis=0)
 a,b=(st[:,:2]+st[:,2:4]).max(axis=0)
 return [int(min(x,y,len(im)-a,len(im)-b)),round(max(a-x,b-y)/len(im),3),int(st[:,4].sum()),len(st[st[:,4]>max(28,st[:,4].max()*.003)])]
def check(item):
 phase,i=item
 results=[measure(cv2.imread(str(base/phase/f'{i}-{j}.webp'))) for j in range(5)]
 if phase=='after':
  sheet=cv2.imread(str(base/phase/f'{i}-motion.webp'))
  h=sheet.shape[0]//4
  results.extend(measure(sheet[y:y+h,x:x+h]) for y in range(0,h*4,h) for x in range(0,h*4,h))
 return results
cv2.setNumThreads(1)
out={}
failed=0
for phase in ['before','after']:
 with ThreadPoolExecutor(6) as pool:
  items=list(pool.map(check,[(phase,i) for i in range(444)]))
 out[phase]=items
 for j in [0,1,2,3,4,5]:
  if j==5 and phase=='before':break
  bad=[i for i,views in enumerate(items) if any(m[0]<3 or m[1]<.46 for m in views[j:None if j==5 else j+1])]
  failed+=len(bad)
  print(phase,j,'failed',len(bad),bad[:35],flush=True)
 print('multiple components',[(i,m[4][3]) for i,m in enumerate(items) if m[4][3]>1][:60])
(base/(sys.argv[1]+'.json')).write_text(json.dumps(out),'utf8')
if '--strict' in sys.argv and failed:raise SystemExit(1)
