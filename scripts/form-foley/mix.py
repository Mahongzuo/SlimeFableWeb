"""Arrange generated foley takes in a single seekable Vorbis bank."""
from pathlib import Path
import json,sys,subprocess
import numpy as np
from scipy.signal import butter,sosfilt,resample_poly
import soundfile as sf
from functools import lru_cache
root=Path(__file__).resolve().parents[2]
raw=Path(sys.argv[1])
R=32000
@lru_cache(None)
def read(id):
    x,s=sf.read(raw/(id+'.flac'),always_2d=True)
    return resample_poly(x.mean(1),R,s)
def take(id,t=0,d=1,p=1):
    x=read(id)[round(t*R):round((t+d)*R)]
    x=sosfilt(butter(2,[74,8800],fs=R,btype='bandpass',output='sos'),x)
    x=x[np.argmax(abs(x)>max(abs(x))*.065):]
    x=np.interp(np.arange(0,len(x),p),np.arange(len(x)),x)
    x*=np.minimum(1,np.arange(len(x))/45)*np.minimum(1,np.arange(len(x))[::-1]/min(.072*R,len(x)*.32))
    return x/max(abs(x))
regions={};data=[np.zeros(3200)];demo=[]
def add(name,d,*layers,level=.6):
    x=np.zeros(round(d*R))
    for at,g,v in layers:
        pos=round(at*R);n=min(len(x)-pos,len(v));x[pos:pos+n]+=g*v[:n]
    x*=np.minimum(1,np.arange(len(x))[::-1]/min(.095*R,len(x)*.25))
    x=sosfilt(butter(2,6800,fs=R,output='sos'),x)
    x*=min(level/max(abs(x)),level*.154/np.sqrt(np.mean(x*x)))
    x[-100:]*=np.linspace(1,0,100)
    regions[name]=[sum(map(len,data))/R,len(x)/R]
    data.extend([x,np.zeros(2880)])
    demo.extend([x,np.zeros(4600)])
for hero,sole,starts,pitch in [('phoebe','heel',[0,1,.67],1.04),('florolo','flat',[.43,.85,1.29],1.11),('guardian','boot',[.45,.75,.85],.84)]:
    for i,start in enumerate(starts):
        shoe=take(sole+str(i),start,.22,pitch)
        # Heel and toe, a soft fabric sole, or a heavier two-part boot fall.
        detail={'heel':(.048,.62,take('heel1',1,.2,.81)),
                'flat':(.018,.26,take('pluck0',0,.115,1.68+i*.12)),
                'boot':(.01,.77,take('land0',.72,.25,1.16))}[sole]
        add(hero+str(i),.24,(0,1,shoe),detail,(.028,.094,take('lift0',.11,.12,1.33+i*.1)),level=.54)
        add(hero+'Snow'+str(i),.34,(0,.55,shoe),detail,(.004,1,take('snow'+str(i),[.48,.15,.46][i],.31,pitch*.91)),level=.66)
    add(hero+'Jump',.4,(0,.72,shoe),detail,(.016,1,take('lift0',.02,.32,pitch)),(.07,.45,take('baton1',0,.18,pitch)),level=.56)
    add(hero+'Land',.43,(0,.86,take('land1',.68,.37,pitch)),(.009,1,shoe),(.061,.68,take(sole+'0',0,.22,pitch*.9)),level=.74)
    add(hero+'SnowLand',.49,(0,.5,shoe),(0,.56,take('land2',.7,.35,pitch)),(.012,1,take('snow0',.46,.42,pitch*.82)),level=.76)
for i,factor in enumerate([1,1.26,1.498]):
    add('flick'+str(i),.15,(0,.9,take('baton'+str(i),0,.18,.96+(.12*i))),(.022,.21,take('flat1',0,.09)),level=.45)
    add('pluck'+str(i),.34,(0,.96,take('pluck1',0,.45,factor)),(.019,.32,take('glass0',0,.33,.93*factor)),level=.61)
add('gather',.38,(0,1,take('lift0',0,.32,.8)),(.018,.66,take('harp0',.22,.38,.94)))
for i in range(4):
    add(['note','chord1','chord2','chord3'][i],.75,(0,.43,take('land1',.72,.28,1.3)),*[(j*.043,.87,take('pluck2',0,.64,p)) for j,p in enumerate([.75,1,1.26,1.498][:i+1])],(.03,.22+i*.06,take('glass0',0,.58,.7)),level=.77)
add('bloom',.84,(0,.9,take('harp1',.06,.93)),(0,.35,take('petal1',.21,.68)))
for i,p in enumerate([.62,.78,.93]):
    add('dew'+str(i),.44,(0,1,take('glass2',0,.4,p)),(.05,.53,take('glass1',0,.24,p*1.5)),level=.68)
add('whirl',.53,(0,.76,take('petal0',.24,.54)),(0,.7,take('flute2',.18,.4,.65)))
add('outward',.56,(0,.87,take('flute0',.11,.53,.78)),(.02,.52,take('baton2')))
add('answer',.66,(0,.86,take('flute1',.44,.55,.74)),(.07,.55,take('harp2',.12,.59)))
add('return',.63,(0,1,take('harp1',.16,.64,.84)),level=.48)
add('overture',1.09,(0,.95,take('orch1',0,1.13,.82)),(.14,.61,take('harp2',0,1.14)),level=.76)
for i,p in enumerate([.88,1,1.19,1.32]):
    add('pulse'+str(i),.52,(0,.68,take('land2',.7,.38,1.23)),(.01,.78,take('orch2',0,.52,p)),(.05,.61,take('glass0',0,.41,p)),level=.71)
add('coda',1.6,(0,.62,take('land1',.69,.42,1.1)),(0,.95,take('orch0',0,1.65)),(.04,.6,take('harp2',0,1.5)),(.43,.35,take('glass2',0,.56,1.05)),level=.83)
file=root/'public/audio/elements/performers.ogg'
subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(R),'-ac','1','-i','-','-c:a','libvorbis','-q:a','6',str(file)],input=np.concatenate(data).astype('<f4').tobytes(),check=True)
(root/'src/audio/performers.json').write_text(json.dumps(regions,indent=1)+'\n')
out=root/'qa/evidence/form-foley';out.mkdir(parents=True,exist_ok=True)
sf.write(out/'performers.wav',np.concatenate(demo),R)
y,_=sf.read(file)
print(len(regions),file.stat().st_size,max(abs(y)))
for k,(t,d) in regions.items():
    x=abs(y[round(t*R):round((t+d)*R)])
    assert x.max()<1 and x.max()>.09 and np.argmax(x>x.max()*.08)/R<.055,k
