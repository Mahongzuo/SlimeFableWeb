"""Trim generated silence, normalise loudness and verify every encoded music stream."""
import json,re,runpy,subprocess,sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import soundfile as sf
import numpy as np
root=Path(__file__).resolve().parents[2]
bank=root/'public/audio/variations'
out=root/'qa/evidence/map-radio'
bank.mkdir(exist_ok=True,parents=True)
out.mkdir(exist_ok=True,parents=True)
def ff(*args):
    return subprocess.run(['ffmpeg','-hide_banner','-nostats','-threads','1',*map(str,args)],check=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE).stderr.decode(errors='ignore')
def meter(path):
    log=ff('-i',path,'-af','ebur128=peak=true','-f','null','-').split('Summary:')[-1]
    return [float(re.search(k+r':\s*(-?[.\d]+)',log).group(1)) for k in ('I','Peak')]
def produce(name):
    src=Path(sys.argv[1])/(name+'.flac')
    file=bank/(name+'.ogg')
    x,r=sf.read(src,dtype='float32',always_2d=True)
    n=r//10
    volumes=np.mean(x[:len(x)//n*n].reshape(-1,n*x.shape[1])**2,axis=1)
    loud=np.where(volumes>np.percentile(volumes,85)*.003)[0]
    start=max(0,loud[0]/10-.15);dur=min(len(x)/r,loud[-1]/10+.45)-start
    lufs,peak=meter(src)
    gain=min(-21-lufs,-2.2-peak)
    fx=f'highpass=f=35,volume={gain}dB,afade=t=in:d=1.2,afade=t=out:st={dur-3.4}:d=3.35'
    ff('-y','-ss',start,'-i',src,'-t',dur,'-af',fx,'-c:a','libopus','-b:a','48k','-vbr','constrained','-map_metadata','-1',file)
    loudness,peak=meter(file)
    print(name,round(dur,1),loudness,peak,flush=True)
    return dict(file=name,seconds=round(dur,2),lufs=loudness,peak=peak,bytes=file.stat().st_size)
with ThreadPoolExecutor(3) as pool:
    rows=list(pool.map(produce,runpy.run_path(str(Path(__file__).with_name('generate.py')))['styles']))
(out/'levels.json').write_text(json.dumps(rows,indent=2))
print(len(rows),sum(r['bytes'] for r in rows))
assert all(r['seconds']>45 and -27<=r['lufs']<=-18 and r['peak']<-.6 for r in rows)
