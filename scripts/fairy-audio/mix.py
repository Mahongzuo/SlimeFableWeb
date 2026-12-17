"""Render from generate.py's local cache. Durations and offsets use seconds."""
import json, subprocess, sys
from pathlib import Path
import numpy as np
import scipy.signal as sig
import soundfile as sf

raw=Path(sys.argv[1])
out=Path('public/audio/fairy')
out.mkdir(exist_ok=True,parents=True)
R=44100
def n(sec):return round(R*sec)
def rms(a):return np.mean(a**2)**.5
def ogg(key,x):
    with sf.SoundFile(out/(key+'.ogg'),'w',R,1 if x.ndim==1 else 2,subtype='VORBIS') as f:
        for i in range(0,len(x),R):f.write(x[i:i+R])
def read(key):
    a,s=sf.read(raw/(key+'.flac'),always_2d=True)
    assert s==R
    return a
def edge(x,tail=.06):
    x[:88]*=np.linspace(0,1,88)
    k=n(tail)
    x[-k:]*=np.linspace(1,0,k)**2
    return x

# Cross the tail onto the opening. The file boundary then joins adjacent samples.
def loop(key,take,d,overlap,music):
    x=read(take)[:n(d)]
    k=n(overlap)
    w=np.linspace(0,np.pi/2,k)[:,None]
    x[:k]=x[:k]*np.sin(w)+x[-k:]*np.cos(w)
    x=x[:-k]
    x=.85*np.tanh(x*(.094 if music else .085)/rms(x))
    if music:
        subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(R),'-ac','2','-i','-',
                        '-b:a','160k',str(out/(key+'.mp3'))],input=x.astype('<f4').tobytes(),check=True)
    else:
        if key=='prop':
            # Keep the steady engine tone phase continuous across the Vorbis boundary.
            x=np.roll(x,-n(.32),axis=0)
            x[-320:]+=np.linspace(0,1,320)[:,None]**2*(x[0]-x[-1])
        ogg(key,x*(.84 if key=='wake' else 1))

if '--short' not in sys.argv:
    for key,take,d in [('palace','palace',109),('cliff','cliffB',110),('flight','flight',106)]:
        loop(key,take,d,4,True)
    for key in 'woods field garden night prop wake under'.split():loop(key,key,13.9,1.8,False)

samples={}
def voice(key,rate=1,start=None):
    if key not in samples:
        a=read(key).mean(1)
        a=sig.sosfilt(sig.butter(2,[55,7200],btype='bandpass',fs=R,output='sos'),a)
        e=np.mean(a[:len(a)//220*220].reshape(-1,220)**2,axis=1)**.5
        samples[key]=(a,max(0,np.argmax(e>.14*e.max())*220-250))
    a,i=samples[key]
    a=a[i if start is None else n(start):]
    a=np.interp(np.arange(0,len(a)-1,rate),np.arange(len(a)),a)
    return a/max(.000001,max(rms(b) for b in np.array_split(a,30)))

def add(x,y,delay,g=1):
    i=n(delay)
    if i<len(x):x[i:i+len(y)]+=g*y[:len(x)-i]
def note(hz,d=.56,kind='bell'):
    t=np.arange(n(d))/R
    spec={'bell':[1,.18,0,.15],'harp':[1,.36,.16,.07,.04],
          'organ':[1,.52,.19,.23,.09,.03,.04],'bow':[1,.46,.33,.23,.15,.12,.1,.08]}[kind]
    phase=t*hz+(np.sin(32*t)*.014 if kind=='bow' else 0)
    y=sum(g*np.sin(2*np.pi*phase*(i+1+(0.12 if kind=='bell' and i==3 else 0))) for i,g in enumerate(spec))
    y*=1-np.exp(-t/({'bow':.11,'organ':.016}.get(kind,.002)))
    return edge(y*np.exp(-t*({'bow':.25,'organ':.45}.get(kind,5))/d),min(d*.28,.18))

clips={}
banks={}
def put(bank,key,x):
    b=banks.setdefault(bank,[np.zeros((n(.065),)+x.shape[1:])])
    clips[key]=[bank,round(sum(map(len,b))/R,6),round(len(x)/R,6)]
    b.extend([x,np.zeros_like(b[0])])
def s(bank,key,d,layers,tones=''):
    # Each layer is source:delay:pitch:gain:trim. Short tails keep repeated inputs clear.
    x=np.zeros(n(d))
    for layer in layers.split():
        name,*args=layer.split(':')
        dt,rate,g,at=(list(map(float,args))+[0,1,1,None][len(args):])
        add(x,voice(name,rate,at),dt,g)
    for i,h in enumerate(tones.split()):add(x,note(float(h)),.078*i,.56)
    if bank.startswith('pets'):x=sig.sosfilt(sig.butter(2,4750,fs=R,output='sos'),x)
    if bank=='care':
        x=sig.sosfilt(sig.butter(2,2350 if key.startswith('pet') else 4250,fs=R,output='sos'),x)
    edge(x,min(.115,d*.25))
    a=max(rms(b) for b in np.array_split(x,max(1,round(d/.07))))
    trim=.66 if key in ('pet','pet2','feed','feed2','paws','run','run2','sniff') else .83 if bank.startswith('pets') else 1
    put(bank,key,trim*.68*np.tanh(x*.23/a))
for i,(k,t,p) in enumerate([('capy',.48,.95),('pup',.74,1.08),('kit',.21,1),('chick',.93,.92),
        ('duck',.51,1.12),('ham',.30,.91),('pig',.14,1),('rabbit',.14,.93),('hedge',.64,.97),('budgie',.48,.93)]):
    b='pets'+str(i//5)
    s(b,k,.84 if k in ('kit','rabbit','pig') else .54,f'{k}:0:{p}')
    s(b,k+'Joy',.79,f'{k}:0:{p*1.12}:1:{t} {k}:.22:{p*1.22}:.49','784 988')

recipes={
'care':"""
pet .6 fur:0:.85:.42 purr:0:.91:.53 |523 659
pet2 .68 purr:0:.9:.63 fur:.02:1.1:.27 |587 784
feed .75 bite nibble:.19:1:.7
feed2 .77 nibble bite:.27:1.12:.7
sleep 1.15 snore purr:.08:.95:.33
sniff .98 sniff
stretch .94 stretch
run .6 paws
run2 .56 paws:0:1.2 grass:.06:1:.35
petSwim .72 water:0:1.32 plop:.09:1.4:.4
call .82 bell:0:1.21:.52 |659 880
search .93 bell bell:.23:1.24:.53
found 1.13 bell coin:.16:1:.52 |659 988 1318
""",
'wild':"""
bird 1.35 finch
bird2 1.51 coo
wings 1.15 flap water:.22:1:.49
rustle .88 bush paws:.16:1:.48
settle .67 grass paws:.1:1:.7 |523 659
grain .68 seed dish:.12:1.4:.58
collect .74 pluck coin:.08:1:.55 |660 880
""",
'farm':"""
dig .61 soil
plant .71 soil:0:1.18:.66 seed:.08 pop:.18:1.3:.4
plant2 .62 seed soil:.08:1.3:.75 |392
water .97 water
water2 .88 water:0:1.18 plop:.15:1.3:.55
pollen .77 bush magic:.05:1.35:.62 |988 1319
warm .81 flame
weed .57 bush flame:.035:1.18:.7
ripe .89 pop celesta:.05:1:.52 |523 784 1047
harvest .66 pluck bush:.05:1.2:.45 |523 659
harvest2 .68 bush pluck:.08:1.21 |659 784
""",
'fish':"""
cast .69 cast reel:.05:1.3:.36
float .44 plop
bite .74 plop:0:1.55 |880 1175 1175
reel .4 reel
reel2 .4 reel:0:1.15:1:.46
struggle .81 fish water:.05:1:.66
escape .74 splash reel:0:1.4:.5 |523 392
caught 1 fish coin:.13:1.1:.64 |523 659 784 1047
""",
'cook':"""
chop .35 chop:0:1:1:.87
chop2 .38 chop:0:1:1:1.47
fry .69 fry
boil .86 boil
dish .58 dish
cook .85 dish harp:.08 |659 784 988
stir .59 fry:0:1.23 tool:.06:1.37:.45
""",
'work':"""
wood .45 wood
wood2 .48 wood:0:.84 tool:.054:1.18:.58
brick .57 brick grit:.065:1:.6
place .49 wood:0:.92 click:.048:1.13
rotate .32 slide:0:1.27 click:.08:1.27
remove .57 slide paper:.06:1.22:.53
tool .54 tool
tool2 .46 tool:0:1.18:1:.745
lock .43 click tool:.09:1.33:.5
camera .78 camera
craft .86 click glass:.074:1:.6 |392 587 784
unlock .73 paper bell:.08:1.12:.55 |523 784
step .42 paper pop:.04:1.23:.56 |659
reward .71 coin |784 988 1175
""",
'sea':"""
board .73 wood creak:.07:1.2:.62
depart .95 rope wake:.07:1:.66 |392 523
hull .85 creak
hull2 .93 creak:0:.78 wood:.18:.72:.27
dock .76 rope wood:.12:.65:.77
enemy 1.13 creak:0:.72 |330 247 196
cannon 1.28 cannon
cannon2 1.04 cannon:0:1.13 hit:.08:.85:.39
miss .82 splash water:.04:.74:.72
damage .83 hit wood:.04:.66:.68
navalWin 1.37 cheer harp:.045 |392 523 659 784
""",
'sky':"""
start 1.19 start prop:.12:.75:.56
accelerate 1.16 zoom prop:.07:1.2:.72
lift 1.09 air water:.08:1:.72 |392 587
land .9 air:0:.75
skid 1.21 splash wake:.06:1.31:.86
dive .93 splash under:.09:1.21
bubble .72 under
bubble2 .75 under:0:1.25:1:2
surface .85 water air:.065:1.35:.64
""",
'move':"""
open .61 umbrella air:.04:1.2:.42
close .47 flap:0:1.27 click:.06:1.16:.57
ladder .38 wood:0:1.28 paws:.03:1:.51
ladder2 .36 tool:0:.81 wood:.02:1.15
cling .41 sticky
grass .42 grass
grass2 .45 grass:0:.84 paws:.06:1:.54
stone .39 grit
stone2 .36 grit:0:1.17 brick:.015:1.3:.5
updraft .92 air |440 660
""",
'travel':"""
star .65 star |784
travel 1.4 portal air:.08:.9:.48
arrive 1.2 magic star:.1:1.2:.56 |392 494 587 784
portal .94 magic |392 523
through 1.41 portal:0:.78
exit 1.13 star harp:.03:1.3:.69 |523 784 1047
shell .61 glass |523 659
friend .75 harp |330 415 494
""",
'sport':"""
football .42 football
football2 .39 football:0:1.14 grit:.02:1:.26
basketball .43 basketball
basketball2 .42 basketball:0:.88
tennis .39 tennis
tennis2 .37 tennis:0:1.16 cast:.012:1.4:.2
badminton .44 badminton
badminton2 .39 badminton:0:1.23
rim .45 rim
net .51 net
wall .37 hit:0:1.21
whistle .83 whistle
point .88 cheer |659 988
perfect .48 glass:0:1.34 |1047 1318
turn .61 splash fish:.03:1.25:.5
result .9 whistle:0:.87 |587 494
""",
'match':"""
pick .21 pop:0:1.5
swap .3 slide:0:1.51 pop:.04
reject .36 wood:0:.81 |330 247
burst .41 pop |523
combo .51 pop:0:1.2 glass:.05:1.18:.56 |659 784
cascade .62 glass |784 988 1175
fall .25 seed:0:1.38
clone .46 pop pop:.08:1.31
sweep .52 cast glass:.08
blast .55 shatter pop:.03:.87
rainbow .94 magic |659 784 988 1175
objective .62 coin |659 988
finish 1.11 harp cheer:.08:1:.6 |523 659 784 1047 1319
""",
'tower':"""
deploy .48 brick click:.04
upgrade .65 tool glass:.045 |523 784
salvage .54 slide coin:.05
dew .35 plop star:.025:1.41:.6
fire .45 flame hit:.01:1.47:.5
wind .39 cast air:.009:1.43
waterShot .38 splash plop:.025:1.14
thunder .45 zap:0:1.38
dark .52 portal:0:.62 hit:.02:.7
physical .32 wood:0:1.21 cast:.01:1.25:.64
impact .35 hit shatter:.02:1.34:.42
destroy .65 shatter brick:.06:.89
"""}
for bank,lines in recipes.items():
    for line in lines.strip().splitlines():
        left,_,tones=line.partition('|')
        k,d,layers=left.split(maxsplit=2)
        s(bank,k,float(d),layers,tones)

def phrase(key,melody,roots,beat,d):
    x=np.zeros(n(d))
    organ=key=='nocturne'
    for i,f in enumerate(melody):
        t=i*beat
        add(x,note(f,beat*1.16 if organ else .96,'organ' if organ else 'harp'),t,.78)
        add(x,note(2*f,.83),t,.13 if organ else .22)
    measure=beat*len(melody)/len(roots)
    for i,root in enumerate(roots):
        t=i*measure
        for j,ratio in enumerate([1,1.5,2,2.5 if root!=220 else 2.4,3]):
            add(x,note(root*ratio,1.04,'harp'),t+.077*j,.27)
            if j<3:
                for cents in [-.003,.003]:
                    add(x,note(root*ratio*(1+cents),measure+.43,'bow'),t,.132)
        add(x,note(root/2,measure+.29,'organ'),t,.23)
    stereo=[]
    for i in range(2):
        t=np.arange(R)/R
        room=np.random.default_rng(101+i).normal(size=R)*np.exp(-t*6)*.0036
        room[:800]=0
        room[n(.039+i*.021)]=.15
        stereo.append(edge(x+sig.fftconvolve(room,x)[:len(x)],.27))
    y=np.stack(stereo,axis=1)
    put(('nocturne' if organ else 'moments'),key,.76*np.tanh(y*.164/rms(y)))
phrase('nocturne',[392,330,440,392,440,494,660,440,330]*2,[196,220,165,196,220,165],.5,9)
phrase('adopt',[392,494,587,494,659,784],[196,220,196],.26,2.63)
phrase('task',[523,659,784,988,880,1047],[131,196,131],.176,2.09)
phrase('victory',[392,523,659,784,659,784,1047,1047],[131,196,165,131],.15,2.16)
phrase('discover',[440,659,880,1109],[220,147],.29,2.39)
phrase('build',[294,440,587,740,880,1175],[147,196,147],.21,2.41)
for bank,b in banks.items():ogg(bank,np.concatenate(b))
Path('src/audio/fairy-clips.json').write_text(json.dumps(clips,indent=2)+'\n')
print(len(clips)-6,'effects plus six musical phrases',sum(p.stat().st_size for p in out.iterdir()))
