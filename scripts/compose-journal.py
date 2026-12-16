"""Original Slime Fable score. Render with numpy, scipy and ffmpeg. No external samples."""
from pathlib import Path
from functools import lru_cache
import subprocess, sys
import numpy as np
from scipy import signal

OUT=Path(__file__).resolve().parents[1]/'public/audio/journal'
OUT.mkdir(parents=True,exist_ok=True)
SR=32000
tau=2*np.pi
def clock(d):
    return np.arange(round(d*SR))/SR
def noise(t,lo,hi):
    x=signal.sosfilt(signal.butter(2,[lo,hi],fs=SR,btype='bandpass',output='sos'),rng.normal(size=len(t)))
    return x/x.std()
def master(name,x,peak=None):
    x=signal.sosfilt(signal.butter(2,33,fs=SR,btype='highpass',output='sos'),x,axis=0)
    if peak:
        x*=peak/np.max(abs(x))
    else:
        x=.68*np.tanh(x*.084/(.68*np.sqrt(np.mean(x*x))))
    proc=['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(SR),'-ac',str(1 if x.ndim==1 else 2),'-i','-',
          '-b:a','96k' if x.ndim==2 else '80k',str(OUT/(name+'.mp3'))]
    subprocess.run(proc,input=x.astype('<f4').tobytes(),check=True)
    print(name,round(len(x)/SR,2),round(20*np.log10(np.mean(x*x)**.5),1),flush=True)
def sounds():
    global rng
    rng=np.random.default_rng(867)
    for i in range(3):
        t=clock(.34)
        # Two counter-moving air bands and a small elastic displacement, no metallic onset.
        u=t*(1+.055*(i-1))
        x=noise(t,130,700)*np.exp(-((u-.068)/.046)**2)*.23
        x+=noise(t,700,2900)*np.exp(-((u-.044)/.033)**2)*.13
        x+=noise(t,85,320)*np.exp(-((u-.106)/.062)**2)*.24
        x+=.39*np.sin(tau*(86*u+5.5*(1-np.exp(-29*u))))*np.exp(-14*u)
        x+=.085*np.sin(tau*(245*u+780*u*u))*np.exp(-((u-.12)/.031)**2)
        master('dash'+str(i),x*(1-np.exp(-130*t)),.59)
    for i,name in enumerate(['tap','crush','hurt','guard','shatter']):
        t=clock(.53)
        k=[1.32,.85,.7,1.62,.96][i]
        x=np.sin(tau*(83*t+3.4*(1-np.exp(-94*t)))*k)*np.exp(-t*(17 if i else 28))
        x+=.36*noise(t,450,3400)*np.exp(-68*t)+.45*noise(t,145,750)*np.exp(-32*t)
        if i>=3:
            for j in range(9):
                u=np.maximum(t-rng.uniform(0,.08 if i==4 else .009),0)
                x+=.14*np.sin(tau*u*rng.uniform(740,3560))*np.exp(-u*rng.uniform(10,25))
            if i==4:x+=.38*noise(t,1400,5200)*np.exp(-11*t)
        master(name,x*(1-np.exp(-1700*t)),[.62,.82,.67,.52,.72][i])
    for name,notes in dict(select=[784],paper=[494,659],shift=[587,880,1175],prize=[659,988,1319,1479],
                           place=[330,494],recall=[1046,784,523],ink=[392,587],wake=[440,660,880]).items():
        t=clock(.66)
        x=.2*noise(t,480,3400)*np.exp(-t*62)
        if name=='paper':
            x+=.25*noise(t,700,4300)*np.exp(-((t-.07)/.05)**2)
        for j,h in enumerate(notes):
            u=np.maximum(t-.058*j,0)
            x+=np.sin(tau*h*u+.24*np.sin(tau*h*2.01*u))*np.exp(-u*(37 if name=='select' else 14))*(1-np.exp(-u*300))*.65
        master(name,x*(1-np.exp(-500*t)),.23 if name=='select' else .31)

# Tonic, mode, tempo, metre, eight harmonic roots, two answering phrases, lead instrument.
scores={
 'ocean':(50,0,69,3,[0,4,5,2,3,0,1,4],[[9,8,6,4,5,8,9,11],[12,11,9,8,6,5,4,7]],'flute'),
 'deep':(48,1,55,4,[0,5,2,3,0,6,5,4],[[11,9,8,4,6,7,4,2],[8,11,12,9,7,6,4,6]],'glass'),
 'atlas':(53,0,82,4,[3,4,2,5,1,0,3,4],[[4,7,8,9,11,9,7,5],[8,9,7,5,4,5,8,6]],'lute'),
 'stars':(52,1,61,4,[5,2,6,0,3,5,6,4],[[7,11,14,13,11,9,8,7],[9,12,11,7,6,8,9,11]],'glass'),
 'story':(51,0,66,3,[0,2,3,0,5,1,4,0],[[9,7,4,2,3,5,4,7],[5,8,9,10,8,6,7,4]],'felt'),
 'grove':(55,0,87,3,[0,3,1,4,2,5,3,4],[[7,9,11,9,8,5,4,6],[9,8,4,5,7,10,9,8]],'bell'),
 'pursuit':(50,1,122,4,[0,0,5,6,0,2,3,4],[[7,8,9,11,12,11,8,6],[4,7,9,7,5,6,8,11]],'bow'),
 'tempest':(45,1,138,4,[0,5,3,4,0,6,5,4],[[11,14,13,9,12,10,8,11],[7,9,11,14,13,12,11,8]],'bow'),
}
@lru_cache(None)
def note(kind,pitch,d):
    t=clock(d)
    f=440*2**((pitch-69)/12)
    p=tau*f*t
    if kind in ('bow','pad','flute','pluck'):
        a={'bow':.115,'pad':.66,'flute':.09,'pluck':.016}[kind]
        release=min(d*.33,a*1.8+.084)
        z=p+.002*f*np.sin(31*t)*np.minimum(t*3,1)
        x=0
        partials={'bow':[1,.72,.52,.11,.17,.11,.11,.09,.06,.035],'flute':[1,.24,.08,.06],
                  'pad':[1,.36,.18,.11,.05,.04],'pluck':[1,.7,.45,.4,.32,.14,.05]}[kind]
        for h,w in enumerate(partials,1):
            for det in ([-.004,-.001,.002,.005] if kind!='flute' else [0]):
                x+=w*np.sin(z*h*(1+det)+rng.uniform(0,tau))*(.42 if kind!='flute' else 1)
        if kind=='flute':x+=.072*noise(t,790,3600)
        if kind=='pluck':x*=np.exp(-6*t)
        return x*np.minimum(1,t/a)*np.clip((d-t)/release,0,1)**1.4
    x=0
    for h,vol in enumerate([1,.53,.21,.12,.17,.065,.04],1):
        r={'glass':1.497,'bell':1.502,'felt':1.00022,'lute':1.00007,'bass':1.0}[kind]
        ratio=(1+(h-1)*r if r>1.1 else h*r**(h*h*.1))
        z=p*ratio
        x+=vol*(.74*np.sin(z)+.26*np.sin(z*1.0017))*np.exp(-t*(1.25+.58*h)*(1.9 if kind=='lute' else .58 if kind=='glass' else 1))
    if kind in ('felt','lute'):x+=.09*noise(t,330,3500)*np.exp(-65*t)
    return x*(1-np.exp(-t*(70 if kind=='glass' else 330)))*np.clip((d-t)/.2,0,1)
def render(name):
    global rng
    rng=np.random.default_rng(103+list(scores).index(name))
    tonic,minor,bpm,beats,chords,melody,lead=scores[name]
    battle=lead=='bow'
    deep=name in ('deep','stars')
    scale=[0,2,3 if minor else 4,5,7,8 if minor else 9,10 if minor else 11]
    beat=60/bpm
    bars=40 if battle else 32
    n=round(bars*beats*beat*SR)
    dry=np.zeros((n,2))
    def add(at,x,level,pan):
        start=round((at*beat+rng.uniform(-.009,.009))*SR)%n
        frames=x[:,None]*(level*rng.uniform(.91,1.07)*np.sqrt([.5-.5*pan,.5+.5*pan]))
        cut=min(n-start,len(x))
        dry[start:start+cut]+=frames[:cut]
        dry[:len(x)-cut]+=frames[cut:]
    def play(at,key,kind,gain,lenbeats,pan=0):
        pitch=tonic+12*(key//7)+scale[key%7]
        add(at,note(kind,pitch,round(lenbeats*beat,3)),gain,pan)
    for bar in range(bars):
        s=bar*beats
        j=bar%8
        verse=bar//8
        root=chords[j]
        lo=root-7 if root<4 else root-14
        if not battle:
            play(s,lo,'bass',.59,beats+.4,-.1)
            for h in [0,2,4]:
                play(s+.035*h,root+h,'pad',.126 if not deep else .21,beats+.93,(h-2)*.31)
            pattern={'ocean':[0,4,8,9,8,4],'deep':[0,4,9,8],'atlas':[0,4,7,9,11,9,8,4],
                     'stars':[0,7,4,9,11,14],'story':[0,4,9,7],'grove':[0,4,9,7,11,9]}[name]
            for i,k in enumerate(pattern):
                if (i and rng.random()<(.39 if deep else .17)) or (verse==2 and i%2):continue
                play(s+i*beats/len(pattern),root+k,'lute' if name in ('ocean','grove') else 'felt',.28 if i else .39,2.5,.28*np.cos(i))
            if verse in [1,3] and j%2==0:
                play(s+1,root+11,'glass' if not deep else 'felt',.18,3,-.48)
        else:
            quiet=verse==2 and j<4
            play(s,lo,'bow',.33,4.3,-.28)
            play(s,lo,'bass',.8,3.1)
            for i,k in enumerate([0,0,4,0,7,4,0,4]):
                if quiet and i%2:continue
                play(s+i*.5,root+k-7,'pluck',.69 if i%3==0 else .41,.49,.36)
                if (verse in (1,3,4) or name=='tempest') and not quiet:
                    play(s+i*.5+.02,root+(2 if i%2 else 4),'pluck',.24,.42,-.44)
            for pos in ([0] if quiet else [0,1.5,2,3.5] if j%2 else [0,2.5]):
                t=clock(.73)
                drum=(np.sin(tau*(58*t+2.7*(1-np.exp(-60*t))))+.37*noise(t,73,280)+.27*noise(t,460,2700)*np.exp(-50*t))*np.exp(-7*t)
                add(s+pos,drum*(1-np.exp(-720*t)),1.26 if pos==0 else .72,0)
            if not quiet:
                for pos in ([1,3,3.5,3.75] if j in [3,7] else [1,3]):
                    t=clock(.4)
                    add(s+pos,noise(t,750,5400)*np.exp(-18*t),.20 if pos<=3 else .14,-.24)
            for h in (2,4):play(s,root+h,'pad',.22,4.5,.27)
        if j==7 and verse in (0,2):continue
        a,b=melody[(verse+j//4)%2][2*(j%4):2*(j%4)+2]
        if verse==2 and not battle:
            play(s,root+4,'flute' if not deep else 'pad',.38,beats+.2,.09)
            continue
        delay=[0,.5,0,0,0,0,.5,0][j]
        if name=='stars':delay+=.5
        play(s+delay,a,lead,.55 if not battle else .48,2.5 if j%2==0 else 1.58,-.12)
        if j%2 or verse in [1,3]:
            play(s+beats-(1.5 if j%2 else 1),b,lead,.45,1.7,-.11)
        if j in (1,5) and verse!=2:
            play(s+beats-.5,b+(1 if a>b else -1),'felt' if not battle else 'pluck',.27,1.4,.34)
    # Circular stereo room convolution carries every tail across the loop boundary.
    wet=dry.copy()
    for c in range(2):
        t=clock(3.4)
        ir=noise(t,170,4800)*np.exp(-(2 if deep else 3 if not battle else 4.5)*t)*np.minimum(1,t*15)
        ir[:700]=0
        ir*= (.57 if deep else .36)/np.linalg.norm(ir)
        room=signal.oaconvolve(dry[:,c]*.78+dry[:,1-c]*.22,ir)
        wet[:,c]+=room[:n]
        wet[:len(room)-n,c]+=room[n:]
    master(name,wet)
    note.cache_clear()
if __name__=='__main__':
    for key in sys.argv[1:] or ['sounds',*scores]:
        sounds() if key=='sounds' else render(key)
