"""Edit the nine original Sound takes into seamless scene beds and short action cues."""
from pathlib import Path
from jump import bounce,landing
from glide import glide
import numpy as np, soundfile as sf, scipy.signal as sg
import shutil,subprocess as sp,hashlib,json
R=48000
src=Path('.cache/steam/rights/sound')
master=Path('release/steam/masters/audio')
master.mkdir(parents=True,exist_ok=True)
out=Path('public/audio')
records={}
rng=np.random.default_rng(7352)
def size(t):return round(t*R)
def unit(a):
 return a/max(.0001,np.max(abs(a)))
def filt(a,hz,kind='lowpass'):
 return sg.sosfilt(sg.butter(2,hz,kind,fs=R,output='sos'),a,axis=0)
def take(key,start=0,duration=30,pitch=1):
 a,s=sf.read(master/(key+'.wav'),always_2d=True)
 assert s==R and a.shape[1]==2
 a=a[size(start):size(start+duration)]
 if pitch!=1:a=sg.resample_poly(a,100,round(pitch*100),axis=0)
 return unit(filt(a,40,'highpass'))
def tail(a,amount=.08):
 b=a.copy();n=min(len(b)//2,size(amount))
 b[-n:]*=np.cos(np.linspace(0,np.pi/2,n))[:,None]**2
 return b
def loop(a,w=1.45):
 n=size(w);theta=np.linspace(0,np.pi/2,n)[:,None]
 return np.vstack((a[n:-n],a[-n:]*np.cos(theta)+a[:n]*np.sin(theta)))
def trim(a):
 t=np.flatnonzero(abs(a).max(axis=1)>.072)[0];return a[max(0,t-288):]
def put(y,x,t,gain):
 i=size(t);n=min(len(x),len(y)-i)
 y[i:i+n]+=x[:n]*gain
def bell(a,b,t,decay):
 x=np.arange(size(t))/R
 phase=2*np.pi*(b*x+(a-b)*.08*(1-np.exp(-x/.08)))
 return ((np.sin(phase)+.18*np.sin(phase*2.012))*np.exp(-decay*x)*np.minimum(1,x*420))[:,None]
def wind(t,lo,hi):
 x=rng.standard_normal((size(t),2));v=filt(filt(x,lo,'highpass'),hi)
 return unit(v*np.sin(np.linspace(0,np.pi,len(x)))[:,None]**1.5)
auditions=[]
def save(name,x,keys,bed=False):
 folder='slime' if name in ['attack','dodge','hit','jump-jelly','landing','magic','shot','smash','ue-crawl','water-in','water-loop'] else 'environment'
 ext='mp3' if name in ['magic','hit'] else 'ogg'
 path=out/folder/(name+'.'+ext)
 if name in ('jump-jelly','landing'):
  x=(bounce if name=='jump-jelly' else landing)(R)
  keys='original synthesis / scripts/steam/jump.py'
 x=unit(x)
 if not bed:
  x=tail(x,.085);x[:120]*=np.linspace(0,1,120)[:,None]
 target=.056 if name=='ue-crawl' else .094 if bed else .121
 x*=min({'jump-jelly':.43,'landing':.295}.get(name,.811),target/np.sqrt(np.mean(x*x)))
 wav=master/('edit-'+name+'.wav')
 sf.write(wav,x,R,subtype='PCM_24')
 # Preserve Ogg container IDs of unchanged material for the per-file release audit.
 tmp=src/('encoded-'+name+'.'+ext)
 sp.run(['ffmpeg','-loglevel','error','-y','-i',str(wav),'-map_metadata','-1','-c:a','libmp3lame' if ext=='mp3' else 'libvorbis','-q:a','6' if ext=='ogg' else '1',str(tmp)],check=True)
 if not path.exists() or sf.info(path).samplerate!=R or not np.array_equal(sf.read(tmp)[0],sf.read(path)[0]):
  shutil.copyfile(tmp,path)
 v,s=sf.read(path,always_2d=True)
 assert s==R and len(v)>4800 and abs(v).max()<.999
 records[str(path.relative_to('public')).replace(chr(92),'/')]=dict(source=keys,seconds=round(len(v)/R,3),loop=bed,peak=round(20*np.log10(abs(v).max()),2),rms=round(10*np.log10(np.mean(v*v)),2),edge=round(float(abs(v[0]-v[-1]).max()),5),sha256=hashlib.sha256(path.read_bytes()).hexdigest())
 z=v[:size(1.55)] if not bed else np.vstack((v[-size(.76):],v[:size(.76)]))
 auditions.extend([tail(z,.06),np.zeros((4800,2))])
for k in json.loads(Path('scripts/steam/sound-directions.json').read_text('utf8')):
 for suffix in ['.wav','.dat']:
  if (src/(k+suffix)).exists():shutil.copyfile(src/(k+suffix),master/(k+suffix))
for name,k,pitch,hz in [('rain-light','rain',.93,9800),('rain-medium','rain',1.15,13400),('rain-close','rain',.79,16800),('river','brook',.82,11000),('surf','surf',.96,14000),('wind-light','wind',1.0,7800),('wind-gust','wind',.73,4000),('water-loop','brook',1.08,3000)]:
 a=take(k,.18,15.55,pitch)
 if 'rain' in name:
  t=np.arange(len(a))/R
  rain=filt(rng.normal(0,1,a.shape),4200 if name=='rain-close' else 1900)
  rain+=filt(rng.normal(0,.17,a.shape),8400)
  a+=unit(rain)*(.22 if name=='rain-light' else .57 if name=='rain-medium' else .19)*(.83+.16*np.sin(1.72*t[:,None]))
  if name=='rain-close':a+=np.roll(a,152948,axis=0)*.45
 if 'wind-gust'==name:a+=wind(len(a)/R,100,900)*.52
 if k=='surf':a+=np.roll(a,333222,axis=0)*.21
 save(name,loop(filt(a,hz)),k,True)
save('thunder',take('thunder',.55,8.2),'thunder')
for key,starts in [('sand',[.41,1.95,5.36]),('snow',[.36,2.29,6.16]),('puddle',[.81,8.8])]:
 for i,start in enumerate(starts):
  k=key if key!='puddle' else 'splash'
  a=trim(take(k,start,.56+.02*i,[1.08,.9,1.01][i]))
  save(key+'-'+str(i+1),tail(a,.19),k)
save('water-in',trim(take('splash',.74,1.86,.92)),'splash')
save('ue-crawl',loop(glide(R),1),'original synthesis / scripts/steam/glide.py',True)
for name,t,pitch,a,b,w,d in [
 ('jump-jelly',4.6,1.24,231,620,.11,.57),('landing',6.75,.79,176,62,.071,.62),
 ('shot',5.5,1.52,745,185,.12,.46),('smash',1.25,.62,130,41,.24,.79),
 ('hit',2.55,1.05,226,73,.13,.44),('attack',3.7,1.1,560,109,.19,.47),
 ('magic',9.45,1.28,455,890,.07,.86),('dodge',11.9,.99,211,363,.28,.51)]:
 x=np.zeros((size(d),2))
 put(x,tail(trim(take('jelly',t-.093,.52,pitch))),.065 if name in ['attack','smash'] else .004,.27 if name in ['magic','dodge'] else .86)
 put(x,bell(a,b,d,9 if name!='magic' else 5),.018,.17 if name=='dodge' else .38)
 put(x,wind(w,71,1444 if w>.15 else 4800),.003,.64 if w>.15 else .16)
 if name=='magic':
  for i,hz in enumerate([660,988,1320,1760]):put(x,bell(hz*1.01,hz,.55,8),.037+.057*i,.19)
 if name=='smash':put(x,tail(take('thunder',.92,.61,1.5),.18),.068,.56)
 save(name,x,'jelly + thunder' if name=='smash' else 'jelly')
assert len(records)==27
(master/'edits.json').write_text(json.dumps(records,indent=2))
sf.write(master/'audition.wav',np.vstack(auditions),R)
for folder in ['environment','slime']:
 (out/folder/'CREDITS.txt').write_text('SlimeFable | Dewdrop Harbor. 2026.\nOriginal Sound AI-assisted recordings, offline editing and procedural synthesis.\nMaster directions: scripts/steam/sound-directions.json. Production: scripts/steam/revoice.py.\n'+'\n'.join(k.split('/')[-1]+' : '+r['source'] for k,r in records.items() if k.startswith('audio/'+folder+'/'))+'\n',encoding='utf8')
print('Verified',len(records),'cues')
