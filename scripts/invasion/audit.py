"""Validate release payload and collect per-species geometry and live QA evidence."""
from pathlib import Path
from statistics import median
import json,re
root=Path(__file__).resolve().parents[2]
out=root/'qa/evidence/invasion'
broods=json.loads((root/'src/invasion/catalogue.ts').read_text('utf8').split('broods=')[1].split(' as const')[0])
ids=list(broods)+sorted(set(k for pair in broods.values() for k in pair))
assert len(ids)==119 and len(broods)==95
results={}
for k in ids:
    major=k in broods
    folder=root/'public/models/invasion'
    assert (root/'art/invasion'/(k+'.blend')).is_file()
    if major:assert (folder/(k+'.webp')).stat().st_size>200
    obj=results[k]={'lod':[],'size':[]}
    for suffix in (['','-mid','-far'] if major else ['','-far']):
        file=folder/(k+suffix+'.glb')
        with file.open('rb') as f:
            header=f.read(20)
            g=json.loads(f.read(int.from_bytes(header[12:16],'little')))
        t=sum(g['accessors'][primitive['indices']]['count']//3 for mesh in g['meshes'] for primitive in mesh['primitives'])
        if obj['lod']:assert t<obj['lod'][-1]
        obj['lod'].append(t);obj['size'].append(file.stat().st_size)
        if not suffix:
            obj.update(bones=len(g['skins'][0]['joints']),clips=len(g['animations']))
            assert obj['bones']>=(24 if major else 12) and obj['clips']>=(16 if major else 9)
for pack in [ids[:95],ids[95:]]:
    for prop in ['bones','clips','lod','size']:
        values=[results[k][prop] if prop in ('bones','clips') else results[k][prop][0] for k in pack]
        print(len(pack),prop,min(values),median(values),max(values))
for log in sorted((root/'.cache').glob('surv-*.log'),key=lambda f:f.stat().st_mtime):
    for line in log.read_text('utf8',errors='ignore').splitlines():
        if line.startswith('PASS '):
            k=line.split()[1];id='mantis' if k=='home' else k
            if id in broods and (out/('survey-'+k+'.jpg')).is_file():
                results[id]['qa']=line
missing=[k for k in broods if 'qa' not in results[k]]
print('GLBs',sum(len(v['lod']) for v in results.values()),'MB',round(sum(sum(v['size']) for v in results.values())/1e6,1))
print('live',95-len(missing),'open',missing)
(out/'world-audit.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),'utf8')

