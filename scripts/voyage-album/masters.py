"""Master locally saved Sound takes, verify rolloff, duration and playback level."""
import concurrent.futures as futures
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parents[2]
SCORE = json.loads(Path(__file__).with_name('scorebook.json').read_text(encoding='utf8'))
SRC = ROOT/'.cache/voyage-album'
DEST = ROOT/'public/audio/voyage'
OUT = ROOT/'qa/evidence/voyage-album'
for folder in [DEST, OUT]:
    folder.mkdir(exist_ok=True,parents=True)

def sha(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()

def measure(file):
    res = subprocess.run(['ffmpeg','-nostats','-i',file,'-af','ebur128=peak=true','-f','null','-'],
                         capture_output=True,check=True).stderr.decode(errors='replace').split('Summary:')[-1]
    return [float(re.search(k+r':\s*([-\d.]+)',res)[1]) for k in ('I','Peak','LRA')]

def audit(file):
    data,sr=sf.read(file,dtype='float32',always_2d=True)
    assert sr==48000 and data.shape[1]==2 and np.isfinite(data).all(),file
    frames=len(data)//4800
    energy=np.sqrt(np.mean(data[:frames*4800].reshape(frames,-1)**2,axis=1))
    live=np.flatnonzero(energy>.0007)
    assert len(live)>0,file
    return dict(duration=round(len(data)/sr,3),peak=round(float(abs(data).max()),4),
                lead=float(live[0])/10,tail=float(frames-1-live[-1])/10,
                gap=round(max(0,float(np.diff(live).max())-1)/10,1))
    
def export(src,dest,*args):
    subprocess.run(['ffmpeg','-nostdin','-v','error','-n','-i',src,*args,dest],check=True)

catalog=OUT/'levels.json'
existing={r['file']:r for r in json.loads(catalog.read_text())} if catalog.exists() else {}

def master(pair):
    place,t=pair
    name=t['file']
    src=SRC/(name+'.wav')
    wav=OUT/src.name
    ogg=DEST/(name+'.ogg')
    cache=OUT/(name+'.json')
    if cache.exists() or name in existing:
        info=existing[name] if name in existing else json.loads(cache.read_text(encoding='utf8'))
        assert info['source']==sha(src) and info['ogg']==sha(ogg) and info['wav']==sha(wav)
        return info
    original=audit(src)
    assert original['duration']==t['seconds'] and original['tail']<5,(name,original)
    # Remove excess silence inside four rests, keeping natural decay on each side.
    rests={'palace-a':(59.2,64.1),'wheat-b':(60.2,64.9),
           'travertine-b':(58.9,61.4),'io-b':(59.4,61.4)}
    edits={'mercury-b':(7.1,0),'mars-a':(0,2),'shroom-a':(0,1.6)}
    take=src
    if name in rests or name in edits:
        data,rate=sf.read(src)
        if name in rests:
            a,b=rests[name]
            left,right=data[:round(a*rate)],data[round(b*rate):]
            cross=round(.04*rate)
            curve=np.linspace(0,1,cross)[:,None]
            data=np.concatenate((left[:-cross],left[-cross:]*(1-curve)+right[:cross]*curve,right[cross:]))
        else:
            a,b=edits[name]
            data=data[round(a*rate):len(data)-round(b*rate)]
        take=SRC/(name+'.edit.wav')
        sf.write(take,data,rate,subtype='PCM_24')
    before,peak,_=measure(take)
    # Journal plays at 0.79, the three large island variation channels at 0.89.
    target=-21 if place['id'] in ('cangque','atlantis','four-harbors') else -20
    end=sf.info(take).duration
    fade=max(1.6,original['tail']+1) if original['tail']>.35 else 3.6
    filters=[f'volume={target-before:.2f}dB','afade=t=in:d=0.14:curve=hsin',
             f'afade=t=out:st={end-fade}:d={fade}:curve=hsin']
    if peak+target-before>-2.4:
        filters.append('alimiter=limit=0.74:attack=5:release=100:level=false:latency=true')
    if not wav.exists():
        export(take,wav,'-af',','.join(filters),'-c:a','pcm_s16le','-metadata','title='+t['title'])
    if not ogg.exists():
        export(wav,ogg,'-c:a','libvorbis','-q:a','4.5')
    final=audit(ogg)
    level,tp,lra=measure(ogg)
    result=dict(file=name,source=sha(src),original=original,ogg=sha(ogg),wav=sha(wav),size=ogg.stat().st_size,
                lufs=level,truePeak=tp,range=lra,**final)
    assert abs(level-target)<.8 and tp<-.65 and abs(final['duration']-end)<.01 and final['peak']<.99,result
    assert final['gap']<3 and final['lead']<2.5 and final['tail']<3,result
    cache.write_text(json.dumps(result,indent=2),encoding='utf8')
    print(name,level,tp,lra,original['tail'],flush=True)
    return result

def mp3(row):
    name=row['file']
    dest=OUT/(name+'.mp3')
    if not dest.exists():
        export(OUT/(name+'.wav'),dest,'-codec:a','libmp3lame','-q:a','2')
    played=audit(dest)
    assert abs(played['duration']-row['duration'])<.055 and played['peak']<1,(name,played)

if __name__=='__main__':
    all_tracks=[(p,t) for p in SCORE for t in p['tracks']]
    ready=[(p,t) for p,t in all_tracks if (SRC/(t['file']+'.wav')).is_file() and (SRC/(t['file']+'.dat')).is_file()]
    print('ready',len(ready),'of',len(all_tracks),flush=True)
    with futures.ThreadPoolExecutor(max_workers=4) as pool:
        results=list(pool.map(master,ready))
        if '--finish' in sys.argv:
            assert len(results)==len(all_tracks)==70
            for key in ['ogg','wav','source']:
                assert len({r[key] for r in results})==len(results)
            list(pool.map(mp3,results))
            (OUT/'levels.json').write_text(json.dumps(results,indent=2),encoding='utf8')
            print('verified',len(results),sum(x['duration'] for x in results),sum(x['size'] for x in results))
