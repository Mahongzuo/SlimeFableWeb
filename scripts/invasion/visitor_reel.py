"""Capture an actual rotation and attacks from the presentation rig. No frame interpolation."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from subprocess import Popen,PIPE
import base64,shutil
out=Path('qa/evidence/invasion').resolve()
rows=[line.split() for line in Path('scripts/invasion/visitors.txt').read_text('utf8').splitlines() if line and not line.startswith('#')]
ff=shutil.which('ffmpeg')
if not ff:
    from imageio_ffmpeg import get_ffmpeg_exe
    ff=get_ffmpeg_exe()
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
    p=b.new_page(viewport={'width':1100,'height':720})
    p.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()')
    p.goto((out/'world.html').as_uri())
    p.wait_for_function('!!window.scrub')
    p.evaluate("""()=>{
        window.film=document.createElement('canvas');film.width=960;film.height=640;
        window.renderFrame=([i,k,zh,en])=>{
          const c=document.querySelector('canvas'),ctx=film.getContext('2d');
          c.style.width='960px';c.style.height='640px';
          const gradient=ctx.createRadialGradient(470,237,6,488,272,566);
          gradient.addColorStop(0,'#fff7da');gradient.addColorStop(1,'#789599');
          ctx.fillStyle=gradient;ctx.fillRect(0,0,960,640);
          const t=i/72;
          v.view.pitch=.19+.115*Math.sin(t*3.14159);
          v.view.zoom=actor.id==='whitehart'?1.22:actor.id==='tidalhydra'?1.05:actor.id==='nightstar'||actor.id==='riftjaw'?.97:.86;
          const clip=i<24?'Idle':k%4===1?'Heavy':'E';
          const duration=actor.motions.get(clip).getClip().duration;
          scrub(clip,i<24?i/24:duration*(i-24)/48,1.27-1.81*t,false);
          ctx.drawImage(c,0,0,960,640);
          ctx.fillStyle='#132d36';ctx.fillRect(0,579,960,61);
          ctx.fillStyle='#f3d697';ctx.font='bold 23px Microsoft YaHei';ctx.fillText(zh,30,617);
          ctx.fillStyle='#daedec';ctx.font='19px Segoe UI';ctx.fillText(en,190,617);
          ctx.textAlign='right';ctx.fillStyle='#ebd79d';ctx.fillText(('0'+(k+1)).slice(-2)+'   /   16',930,617);
          ctx.textAlign='left';
          return film.toDataURL('image/jpeg',.94).split(',')[1]
        }
    }""")
    vid=Popen([ff,'-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','24','-vcodec','mjpeg','-i','-','-c:v','libx264','-threads','3','-crf','17','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart',str(out/'visitors.mp4')],stdin=PIPE)
    try:
        for k,row in enumerate(rows):
            p.select_option('#species',row[0])
            p.wait_for_function("id=>window.actor?.id===id&&!actor.dead",arg=row[0])
            for i in range(72):
                data=p.evaluate('params=>renderFrame(params)',[i,k,row[9],' '.join(row[13:]).split('/')[0]])
                vid.stdin.write(base64.b64decode(data))
            print('captured',row[0],flush=True)
    finally:
        vid.stdin.close()
        assert vid.wait()==0
        b.close()
