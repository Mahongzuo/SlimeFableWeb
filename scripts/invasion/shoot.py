from pathlib import Path
from playwright.sync_api import sync_playwright
import subprocess,sys,base64
root=Path('qa/evidence/invasion').resolve()
with sync_playwright() as p:
 b=p.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':960,'height':640})
 page.add_init_script('Element.prototype.requestPointerLock=()=>{}')
 page.on('pageerror',lambda e:print(e))
 page.goto((root/'index.html').as_uri())
 page.wait_for_function('!!window.scrub')
 for id in sys.argv[1:]:
    if id=='check':
        for j,(c,t) in enumerate([('Slash',.57),('Cross',.69),('Q',.88),('Down',1.71),('Walk',.23),('E',.87)]):
            page.evaluate("([c,t])=>scrub(c,t,.84,false)",[c,t])
            page.screenshot(path=root/f'stance-{j}.jpg')
        continue
    if id=='video':
        proc=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-framerate','30','-i','-','-vcodec','libx264','-preset','fast','-pix_fmt','yuv420p','-movflags','+faststart',str(root/'motion.mp4')],stdin=subprocess.PIPE)
        for clip,d,angle,h in [('Idle',2,.65,False),('Patrol',3,.25,True),('Walk',2,1.45,False),('Run',1.8,.6,False),('Slash',1,.5,False),('Cross',1.2,.96,False),('E',1.6,.5,False),('Q',2.4,.64,False),('Hit',.45,.6,False),('Down',1.8,.83,False)]:
            for j in range(round(30*d)):
                r=page.evaluate("([c,t,a,h])=>{scrub(c,t,a,h);return document.querySelector('canvas').toDataURL('image/jpeg',.97).split(',')[1]}",[clip,j/30,angle+j*.001,h])
                proc.stdin.write(base64.b64decode(r))
        proc.stdin.close();proc.wait();continue
    page.select_option('#species',id)
    page.wait_for_function("id=>window.actor.id===id&&!window.actor.dead",arg=id)
    for k,angle in enumerate([.65,1.57,0,3.14,.2] if id=='mantis' else [.65]):
        page.evaluate("([k,a])=>scrub('Idle',0.4,a,k===4)",[k,angle])
        page.screenshot(path=root/f'{id}-{k}.jpg',quality=94)
 b.close()
