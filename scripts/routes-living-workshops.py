"""Freeze sampled walking routes, simplifying consecutive straight portions only."""
import json,math
from pathlib import Path
root=Path(__file__).resolve().parents[1];out=root/"content/workshops/routes.json"
routes={}
for f in sorted((root/"qa/evidence/living-workshops").glob("trace-*.json")):
    r=json.loads(f.read_text("utf-8"));stops=r["sites"]
    if not stops:continue
    # In a confined settlement, connect the staffed street to the first open-air site.
    indices=[0,1,2,3] if len(stops)>=4 else [0,None,1,2] if len(stops)==3 else [0,None,1,None] if len(stops)==2 else [0,None,None,None]
    if r["area"]=="chongqing" and len(stops)==4:indices=[0,2,1,3]
    if r["area"] in ["atlantis","cangque","four-harbors"]:indices=[None,None,None,None,1 if len(stops)>1 else 0,None,None,None]
    stations=[None if j is None else [round(v,2) for v in stops[j]["pos"]] for j in indices]
    if r["area"]=="usa":
        # Put the field table onto the measured dry approach, clear of the rock lip.
        stations[2]=[1625.99,-181.57,83.36]
    points=[[round(x,2),round(z,2)] for x,y,z in r["samples"][:max(s["sample"] for s in stops)+1]]
    routes[r["area"]]={"stations":stations,"path":points}
out.write_text(json.dumps(routes,ensure_ascii=False,separators=(",",":"))+"\n","utf-8")
print(len(routes),"regions with walked routes")
