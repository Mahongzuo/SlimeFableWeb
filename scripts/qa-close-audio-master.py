"""Cut and level the original Sound recordings. Build one wildlife sprite and a seamless contact loop."""
from pathlib import Path
import numpy as np
import soundfile as sf
import scipy.signal as sig
import subprocess,json

source=Path('.cache/close-wildlife-audio')
dest=Path('public/audio/close')
rate=48000
def cut(name,a,b,low=85,high=12500):
    data,s=sf.read(source/(name+'.wav'),always_2d=True)
    assert s==rate
    x=data[round(a*s):round(b*s)].mean(axis=1)
    return sig.sosfilt(sig.butter(2,(low,high),btype='bandpass',fs=s,output='sos'),x)
def rms(x):return np.sqrt(np.mean(x*x))
def master(x,target,peak=.69):
    # Round off isolated mic ticks before matching broad loudness.
    x=x/rms(x)
    for _ in range(3):
        x=peak*np.tanh(x/rms(x)*10**(target/20)/peak)
    return x
def edge(x,n=.014):
    m=round(n*rate)
    fade=np.sin(np.linspace(0,np.pi/2,m))**2
    x[:m]*=fade
    x[-m:]*=fade[::-1]
    return x
def write(name,x):
    sf.write(source/(name+'-master.wav'),x,rate,subtype='PCM_24')
    subprocess.run(['ffmpeg','-v','error','-y','-i',str(source/(name+'-master.wav')),'-c:a','libvorbis','-q:a','6',str(dest/(name+'.ogg'))],check=True)
    y,s=sf.read(dest/(name+'.ogg'))
    print(name,len(y)/s,20*np.log10(rms(y)),abs(y).max())
    assert abs(y).max()<.99 and s==rate

# Cross the boundary inside a continuous roll and remove the long pause.
def overlap(x,y,d):
    n=round(d*rate)
    phase=np.linspace(0,np.pi/2,n)
    return np.r_[x[:-n],x[-n:]*np.cos(phase)+y[:n]*np.sin(phase),y[n:]]
roll=overlap(cut('jelly',.22,4.74,58,8800),cut('jelly',5.12,7.61,58,8800),.28)
roll=overlap(roll,roll[:round(.34*rate)],.34)[round(.34*rate):]
write('adhesion',master(roll,-21,.59))

clips={}
parts=[np.zeros(4800)]
def add(key,name,a,b,db=-21,low=85):
    x=edge(master(cut(name,a,b,low),db))
    clips[key]=['wildlife',round(sum(map(len,parts))/rate,6),round(len(x)/rate,6)]
    parts.extend([x,np.zeros(4800)])

add('song','song',.36,1.55,-23,650)
add('song2','song',.61,1.04,-23,650)
add('tit','tit',.95,1.595,-23,550)
add('tit2','tit',1.59,2.41,-23,550)
add('jay','jay',.25,1.87,-23,400)
add('owl','owl',.18,1.8,-20)
add('owl2','owl',2.46,4.69,-21)
add('gull','gull',.09,1.32,-24,330)
add('gull2','gull',2.35,3.74,-24,330)
add('goose','goose',.045,1.32,-21)
add('goose2','goose',1.92,3.36,-21)
add('frog','frog',2.43,3.61,-20)
add('wings','wings',.11,1.26,-21,150)
add('wings2','wings',2.51,3.64,-22,220)
add('brush','brush',.66,2.12,-22,200)
add('brush2','brush',3.72,4.96,-22,210)
add('leaf','brush',2.84,3.57,-23,250)
add('water','water',3.75,5.16)
add('wade','water',2.77,3.68)
add('dew','water',.0,.35,-23)
add('buzz','buzz',.17,1.19,-23)
add('buzz2','buzz',1.36,2.16,-23)
add('chirrs','chirrs',.42,1.94,-24,800)
add('chirrs2','chirrs',2.37,3.96,-24,800)
add('crab','crab',.34,1.98,-20,230)
add('crab2','crab',2.92,3.99,-20,230)
add('hooves','hooves',.31,1.31,-20)
add('hooves2','hooves',1.72,2.66,-20)
add('chuff','cat',.13,1.24,-20,58)
add('chuff2','cat',1.34,2.36,-20,58)
add('whale','whale',.51,4.95,-23,42)
write('wildlife',np.concatenate(parts))
Path('src/audio/close-clips.json').write_text(json.dumps(clips,indent=2)+'\n')
# Short independently triggered detachments do not restart the rolling texture.
bits=[edge(master(cut('peel',a,a+.46,70,9000),-20,.62),.006) for a in (.46,1.94,3.14)]
write('release',np.concatenate([np.r_[np.zeros(960),x,np.zeros(960)] for x in bits]))
