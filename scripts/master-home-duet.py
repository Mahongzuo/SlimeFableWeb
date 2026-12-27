"""Make the two home rotation masters from the archived Sound recordings."""
from pathlib import Path
import json,re,subprocess as sp,hashlib
from math import log10
import soundfile as sf

root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence/home-duet'
out.mkdir(exist_ok=True,parents=True)
source=root/'.cache/home-duet'
songs=root/'src/audio'

def encode(src,dest,*args):
    sp.run(['ffmpeg','-v','error','-n','-i',src,*args,dest],check=True)

def measured(path):
    run=sp.run(['ffmpeg','-nostats','-i',path,'-af','ebur128=peak=true','-f','null','-'],capture_output=True,check=True)
    summary=run.stderr.decode(errors='replace').split('Summary:')[-1]
    return [float(re.search(key+r':\s*([-\d.]+)',summary)[1]) for key in ('I','Peak')]

def record(path,gain):
    level,peak=measured(path)
    seconds=float(sp.check_output(['ffprobe','-v','error','-of','csv=p=0','-show_entries','format=duration',path]))
    trim=round(20*log10(gain),2)
    assert abs(level+trim+22)<.55 and peak+trim<-1.5,(path,level,peak)
    return dict(file=path.name,seconds=seconds,lufs=level,trim=trim,peak=peak,
                sha256=hashlib.sha256(path.read_bytes()).hexdigest())

report=[record(songs/'凝露.m4a',.295)]
for name,title,tail in [('veranda','廊下晴光',4.7),('lamplight','归港灯火',1.35)]:
    src=source/(name+'.wav')
    info=sf.info(src)
    assert info.channels==2 and info.samplerate==48000
    seconds=info.duration
    level,peak=measured(src)
    gain=min(-22-level,-2-peak)
    wav=out/(name+'.wav')
    encode(src,wav,'-af',f'volume={gain}dB,afade=t=in:d=0.025,afade=t=out:st={seconds-tail}:d={tail}:curve=hsin',
           '-c:a','pcm_s16le','-metadata','title='+title)
    track=songs/('凝露-'+title+'.m4a')
    encode(wav,track,'-c:a','aac','-b:a','224k','-movflags','+faststart')
    report.append(record(track,1))
    assert abs(report[-1]['seconds']-seconds)<.05
    print(report[-1],flush=True)
(out/'masters.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
