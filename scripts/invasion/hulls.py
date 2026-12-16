# Preserve extrema by keeping each rigid bone's convex hull and all blended vertices.
import json, struct
from pathlib import Path
import numpy as np
from scipy.spatial import ConvexHull, QhullError
out=Path('qa/evidence/encounter/hulls')
out.mkdir(parents=True,exist_ok=True)
for f in sorted(Path('public/models/invasion').glob('*.glb')):
    if f.stem.endswith(('-mid','-far')) or f.stem=='gull': continue
    b=f.read_bytes()
    n=struct.unpack_from('<I',b,12)[0]
    model=json.loads(b[20:20+n])
    def read(i):
        a=model['accessors'][i]
        view=model['bufferViews'][a['bufferView']]
        dt={5126:'<f4',5123:'<u2',5121:'u1'}[a['componentType']]
        cols={'VEC3':3,'VEC4':4}[a['type']]
        return np.frombuffer(b,dt,count=a['count']*cols,offset=n+28+view.get('byteOffset',0)+a.get('byteOffset',0)).reshape((-1,cols))
    result=[]
    for mesh in model['meshes']:
        for prim in mesh['primitives']:
            a=prim['attributes']
            p,j,w=[read(a[key]) for key in ['POSITION','JOINTS_0','WEIGHTS_0']]
            rigid=(w[:,0]==1)&(w[:,1:]==0).all(1)
            keep=list(np.flatnonzero(~rigid))
            for joint in np.unique(j[rigid,0]):
                ix=np.flatnonzero(rigid&(j[:,0]==joint))
                try: keep.extend(ix[ConvexHull(p[ix]).vertices])
                except QhullError: keep.extend(ix)
            result.append([len(p),list(map(int,keep))])
    (out/(f.stem+'.json')).write_text(json.dumps(result))
    print(f.stem,sum(i[0] for i in result),sum(len(i[1]) for i in result))
