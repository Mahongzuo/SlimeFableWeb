"""Slow flow, acceleration, stop, and a second start, without the music bus."""
from pathlib import Path
import numpy as np,soundfile as sf,subprocess
from scipy.signal import lfilter
base=Path('qa/evidence/steam/angling')
samples,rate=sf.read('public/audio/slime/ue-crawl.ogg')
def pass_by(seconds,slow,fast):
 t=np.arange(int(seconds*rate))/rate
 speed=np.interp(t,[0,.22,seconds*.44,seconds*.83,seconds-.12,seconds],[0,slow,slow,fast,fast,0])
 flow=np.clip((speed-.55)/5.5,0,1)
 def follow(arr,dt):
  k=np.exp(-1/(dt*rate))
  return lfilter([1-k],[1,-k],arr)
 pos=np.cumsum(.83+follow(.25*flow,.18))
 gain=follow(np.where(speed>.55,.12+.25*flow,0),.025)
 return np.stack([np.interp(pos,np.arange(len(c)),c)*gain for c in samples.T],axis=1)
sound=np.vstack([pass_by(4.9,2,5.9),np.zeros((rate//2,2)),pass_by(2.75,3.3,3.3)])
sf.write(base/'glide.wav',sound,rate,subtype='PCM_24')
subprocess.run(['ffmpeg','-v','error','-y','-i',str(base/'glide.wav'),'-b:a','256k',str(base/'glide.mp3')],check=True)
