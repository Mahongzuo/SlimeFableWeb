"""Decoded-file QC and local sampler export. Run from the repository root."""
import json
from pathlib import Path
import soundfile as sf
import numpy as np

base=Path('public/audio/fairy')
qa=Path('qa/evidence/fairy-audio')
qa.mkdir(parents=True,exist_ok=True)
regions=json.loads(Path('src/audio/fairy-clips.json').read_text())
bank={}
report={'regions':{},'loops':{}}
R=44100
def read(name):
    if name not in bank:
        path=base/(name+('.mp3' if name in ['flight','palace','cliff'] else '.ogg'))
        x,s=sf.read(path,always_2d=True)
        assert s==R
        bank[name]=x
    return bank[name]
def clip(key):
    b,at,d=regions[key]
    return read(b)[round(at*R):round((at+d)*R)]
def peak(x):return round(float(abs(x).max()),5)
def rms(x):return round(float(np.mean(x*x)**.5),6)
for k in regions:
    x=clip(k)
    onset=round(float(np.argmax(abs(x).max(axis=1)>.035*peak(x))/44.1),1)
    report['regions'][k]=dict(peak=peak(x),rms=rms(x),onsetMs=onset,edge=peak(x[[0,-1]]))
    if onset>30 or peak(x)>.97 or rms(x)<.012 or peak(x[[0,-1]])>.05:print(k,report['regions'][k])
for name in 'palace cliff flight prop wake woods field garden night under'.split():
    x=read(name)
    row=dict(seconds=round(len(x)/R,4),peak=peak(x),rms=rms(x),seam=peak(x[-1]-x[0]),p99=round(float(np.percentile(abs(np.diff(x,axis=0)),99)),5))
    report['loops'][name]=row
    print(name,row)
report['bytes']=sum(p.stat().st_size for p in base.glob('*'))
(qa/'levels.json').write_text(json.dumps(report,indent=2))
