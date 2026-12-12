"""Cut the two quay tracking shots together with the four live wildlife shots."""
from pathlib import Path
import subprocess
out=Path(__file__).resolve().parents[2]/'qa/evidence/living-world'
cuts=[(0,0,1.58),(1,0,4.48),(0,6.20,7.95),(1,4.48,8.96)]
filters=[f'[{source}:v]trim=start={a}:end={b},setpts=PTS-STARTPTS,fps=25,scale=1280:720,setsar=1[v{i}]' for i,(source,a,b) in enumerate(cuts)]
filters.append('[v0][v1][v2][v3]concat=n=4:v=1:a=0,fade=in:d=0.25,fade=out:st=11.96:d=0.32')
subprocess.run(['ffmpeg','-loglevel','error','-y','-i','route.mp4','-i','holiday/wildlife.mp4','-filter_complex',';'.join(filters),'-pix_fmt','yuv420p','-vcodec','libx264','-preset','fast','-crf','17','-movflags','+faststart','journey.mp4'],cwd=out,check=True)
