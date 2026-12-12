"""Join probe logs, retaining the latest success per fixed region."""
import json,math
from pathlib import Path
root=Path(__file__).resolve().parents[2]
data=(root/'src/invasion/catalogue.ts').read_text('utf8')
expected=list(json.loads(data.split('broods=')[1].split(' as const')[0]))[:76]
expected[0]='home'
points={}
for file in sorted((root/'.cache').glob('rotate-*.log'),key=lambda f:f.stat().st_mtime):
    for line in file.read_text('utf8',errors='ignore').splitlines():
        if not line.startswith('ROTATION '):continue
        _,name,coords=line.split(' ',2)
        pts=json.loads(coords)
        if name in expected and len(pts)==3 and all(len(p)==3 and all(math.isfinite(x) for x in p) for p in pts):
            points[name]=pts
missing=[k for k in expected if k not in points]
dupes=[k for k,v in points.items() if any(math.dist(a,b)<.001 for a,b in zip(v,v[1:]+v[:1]))]
report={'dates':['2026-12-12','2026-12-13','2026-12-14'],'planetsUseSurfaceNormals':expected[6:36],'sites':points,'missing':missing,'repeated':dupes}
(root/'qa/evidence/invasion/daily-sites.json').write_text(json.dumps(report,indent=2),'utf8')
print(len(points),'regions, missing',missing,'repeated',dupes)

