"""Short audition reel, rendered from the shipping Ogg assets with default sliders."""
from pathlib import Path
import json,subprocess
import numpy as np
import soundfile as sf

out=Path('qa/evidence/close-audio')
out.mkdir(parents=True,exist_ok=True)
if any((out/('soft-motion.'+ext)).exists() for ext in ('wav','mp3')):
    raise FileExistsError('Archive the previous audition before making a new one.')
sr=48000
def read(name):
    x,rate=sf.read('public/audio/'+name+'.ogg',always_2d=True)
    x=x.mean(axis=1)
    if rate==sr:return x
    return np.interp(np.arange(round(len(x)*sr/rate),dtype=float)*rate/sr,np.arange(len(x)),x)
def db(x):
    return 20*np.log10(np.sqrt(np.mean(x**2)))

gel=read('close/adhesion')
dry=read('slime/ue-crawl')
peel=read('close/release')
calls=read('close/wildlife')
index=json.loads(Path('src/audio/close-clips.json').read_text())
for key,(_,t,d) in index.items():
    clip=calls[round(t*sr):round((t+d)*sr)]
    assert len(clip)==round(d*sr) and -32<db(clip)<-14 and abs(clip).max()<.95,key

mix=np.zeros((round(sr*18.2),2))
def put(t,x,gain,pitch=1,pan=None):
    y=np.interp(np.arange(0,len(x),pitch),np.arange(len(x)),x)*gain
    angle=(1+(pan or 0))*np.pi/4
    stereo=np.array([1,1]) if pan is None else np.array([np.cos(angle),np.sin(angle)])
    a=round(t*sr)
    mix[a:a+len(y)]+=y[:,None]*stereo

t=np.arange(sr*5)/sr
glide=np.interp(t,[0,1.35,3.45,5],[.22,.22,.97,.97])
pos=np.cumsum(.79+.31*glide)
bed=sum(k*np.interp(pos%len(x),np.arange(len(x)),x) for k,x in [(1,gel),(.052,dry)])
put(.15,bed*(.48+.34*glide)*np.minimum(1,np.minimum(t,5-t)/.07),.7*10**(-6/20))
for i,(at,variant) in enumerate([(.15,1),(1.3,0),(2.38,2),(3.29,1),(4.38,2)]):
    start=round(sr*.5*variant)
    u=glide[round((at-.15)*sr)]
    put(at,peel[start:start+round(.49*sr)],.7*10**(-9/20)*(.32+.18*u)*(.8 if i else 1),(.79+.31*u)*.93)
for at,key,level,pitch,pan in [
    (5.55,'tit2',.73,1,-.44),(6.6,'wings',.84,1.1,.39),
    (7.83,'frog',.88,.93,.27),(9.23,'wade',.77,1,-.38),
    (10.3,'crab2',.72,1,.49),(11.61,'goose',.87,.94,-.26),
    (13.21,'hooves',.88,1,.37),(14.37,'chirrs',.59,1,-.35),
    (16.19,'owl',.75,.97,.25)]:
    _,offset,d=index[key]
    put(at,calls[round(offset*sr):round((offset+d)*sr)],level*.48,pitch,pan)
# Retain the original reel's gain so the level change is audible in A/B playback.
mix*=2.742299481295388
sf.write(out/'soft-motion.wav',mix,sr,subtype='PCM_16')
subprocess.run(['ffmpeg','-v','error','-n','-i',str(out/'soft-motion.wav'),'-codec:a','libmp3lame','-q:a','2',str(out/'soft-motion.mp3')],check=True)
decoded,sample_rate=sf.read(out/'soft-motion.mp3')
assert sample_rate==sr and abs(len(decoded)-len(mix))<=2304 and np.max(abs(decoded))<1
print('dBFS, dry / gel / stereo reel',db(dry),db(gel),db(mix))
