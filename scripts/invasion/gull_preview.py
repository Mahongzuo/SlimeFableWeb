from playwright.sync_api import sync_playwright
from pathlib import Path
import base64,subprocess,sys
out=Path('qa/evidence/invasion').resolve()
with sync_playwright() as pw:
    b=pw.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader'])
    p=b.new_page(viewport={'width':1320,'height':820})
    p.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()')
    p.goto((out/'gull.html').as_uri())
    p.wait_for_function('!!window.scrub')
    for i,(c,t,a,pitch,zoom) in enumerate([('Glide',.66,.91,.43,.92),('Idle',.12,.41,.24,.97),('Look',0,1.05,.11,1),('Glide',0,3.49,1.18,.96),('Idle',.37,.52,.05,.97)]):
        p.evaluate('([c,t,a,pitch,zoom,head])=>{v.view.pitch=pitch;v.view.zoom=zoom;scrub(c,t,a,head)}',[c,t,a,pitch,zoom,i==2])
        p.screenshot(path=out/f'gull-{i}.jpg',quality=95)
    if 'video' in sys.argv:
        proc=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-framerate','30','-i','-','-vcodec','libx264','-preset','fast','-pix_fmt','yuv420p','-crf','16','-movflags','+faststart',str(out/'harbour-gull.mp4')],stdin=subprocess.PIPE)
        p.evaluate("""()=>{const c=document.querySelector('canvas');c.style.width='1280px';c.style.height='800px';
            const output=document.createElement('canvas');output.width=1280;output.height=800;
            const r=output.getContext('2d');
            window.renderShot=([name,t,a,pitch,head])=>{
              v.view.zoom=.96;v.view.pitch=pitch;scrub(name,t,a,head);
              const g=r.createLinearGradient(0,0,0,800);g.addColorStop(0,'#375b76');g.addColorStop(1,'#b4d0d2');r.fillStyle=g;r.fillRect(0,0,1280,800);
              r.drawImage(c,0,0);r.fillStyle='#fffbef';r.font='600 21px Microsoft YaHei';r.fillText('引路海鸥    /    HARBOUR GULL',36,50);
              r.fillText(name+'    '+t.toFixed(2)+' s',1060,50);return output.toDataURL('image/jpeg',.975).split(',')[1]}}""")
        for name,dur,a0,a1,pitch,head in [('Idle',3.2,.26,1.25,.22,False),('Glide',2.4,1.24,2.85,.69,False),('Bank',2.4,3.22,4.51,.31,False),('Look',2.4,.73,.98,.08,True),('Brake',1.6,.82,.43,.28,False)]:
            for i in range(round(dur*30)):
                proc.stdin.write(base64.b64decode(p.evaluate('args=>renderShot(args)',[name,i/30,a0+(a1-a0)*i/(dur*30),pitch,head])))
        proc.stdin.close();assert proc.wait()==0
    b.close()
