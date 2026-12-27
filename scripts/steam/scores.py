from pathlib import Path
import subprocess as sp,json,re,shutil,hashlib
import numpy as np
import soundfile as sf
p=Path('release/steam/masters/audio')
src=Path('.cache/steam/rights/sound')
log={}
def stats(f):
 s=sp.run(['ffmpeg','-nostats','-i',f,'-filter:a','ebur128=peak=true','-f','null','-'],capture_output=True,check=True).stderr.decode(errors='replace').split('Summary:')[-1]
 return [float(re.search(x+r':\s*([-\d.]+)',s)[1]) for x in ('I','Peak')]
for id,name in zip(['harbor','cangque','atlantis','fourharbors'],['凝露','仓','亚特兰蒂斯','四津']):
 for ext in ['.dat','.wav']:shutil.copyfile(src/(id+ext),p/(id+ext))
 f=p/(id+'.wav')
 x,s=sf.read(f)
 lufs,peak=stats(f)
 sec=len(x)/s
 gain=min(-22-lufs,-1.9-peak)
 to=Path('src/audio')/(name+'.m4a')
 sp.run(['ffmpeg','-v','error','-y','-i',f,'-af',f'volume={gain}dB,afade=t=in:d=0.07,afade=t=out:st={sec-1.8}:d=1.8','-c:a','aac','-b:a','224k','-movflags','faststart',to],check=True)
 final,pk=stats(to)
 log[name]=dict(master=id,sha256=hashlib.sha256(to.read_bytes()).hexdigest(),seconds=sec,lufs=final,truePeak=pk)
 print(name,sec,final,pk)
 assert to.stat().st_size>1000000 and pk<-.5 and -26<final<-19
(p/'islands.json').write_text(json.dumps(log,ensure_ascii=False,indent=2),encoding='utf8')
f=Path('src/audio/island-tracks.ts')
f.write_text(f.read_text('utf8').split('// Playback')[0]+"// New island recordings are normalized to -22 LUFS at export.\nexport const trackGain:Record<Island,number>={home:1,cangque:1,atlantis:1,'four-harbors':1};\n",encoding='utf8')
