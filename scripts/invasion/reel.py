"""Render the actual GLB with one clock and three calibrated views. No live browser or pointer lock."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import subprocess,base64,sys
out=Path('qa/evidence/invasion').resolve()
shots=[('Idle','待机',2.4),('Patrol','巡视',3),('Alert','警戒',1),('Walk','行走',2),('Run','疾行',1.8),('Slash','单镰突袭',1),('Cross','双镰合击',1.2),('Heavy','重击',1.5),('E','翠风裂',1.6),('R','芦影潜行',1.8),('Q','千叶风域',2.4),('Hit','受击',.45),('Down','伏地',1.8)]
with sync_playwright() as pw:
    b=pw.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader'])
    p=b.new_page(viewport={'width':1440,'height':900})
    p.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()')
    p.on('pageerror',lambda e:print(e,flush=True))
    p.goto((out/'index.html').as_uri())
    p.wait_for_function('!!window.scrub')
    p.evaluate("""()=>{
      const c=document.createElement('canvas');c.width=1440;c.height=900;
      const ctx=c.getContext('2d',{alpha:false});const subject=document.querySelector('canvas');
      subject.style.width='932px';subject.style.height='746px'
      function type(text,x,y,size=19,col='#e9eee3',weight=600){
        ctx.fillStyle=col;ctx.font=weight+' '+size+'px "Microsoft YaHei",sans-serif';ctx.fillText(text,x,y)
      }
      function pane(x,y,w,h,d,angle,head=false){
        const gr=ctx.createRadialGradient(x+w*.51,y+h*.47,1,x+w*.5,y+h*.5,w*.75)
        gr.addColorStop(0,'#f0eadb');gr.addColorStop(.63,'#b9bab1');gr.addColorStop(1,'#849c97')
        ctx.fillStyle=gr;ctx.fillRect(x,y,w,h)
        Object.assign(v.view,{angle,head,zoom:d,pitch:head?.08:.14});v.draw()
        ctx.drawImage(subject,x,y,w,h)
      }
      let tris=0;actor.model.traverse(mesh=>{if(mesh.isMesh)tris+=mesh.geometry.index.count/3})
      window.shot=([i,n,cn,t,dur])=>{
        scrub(n,t,.62,false)
        ctx.fillStyle='#122426';ctx.fillRect(0,0,1440,900)
        ctx.fillStyle='#edad61';ctx.fillRect(22,18,4,33)
        type('翡翠镰螳',42,46,28);type('JADE MANTIS    /    NINGLU MARSH',200,43,17,'#91cabc')
        type(tris.toLocaleString('en-US')+'  三角面     /     51  骨骼     /     30  FPS',1048,45,17,'#ccdad3')
        let broad=['Cross','Slash','Heavy','Q','R','E','Jump','Alert'].includes(n);
        pane(18,70,932,746,broad?1.23:.956,.62)
        pane(962,70,460,368,broad?1.34:1.1,Math.PI*.5)
        pane(962,448,460,368,1.02,.4,true)
        for(const [y,s] of [[70,'侧视    90°'],[448,'头部特写']]){
          ctx.fillStyle='#142827d2';ctx.fillRect(962,y,122,37);type(s,976,y+25,17)
        }
        type(String(i+1).padStart(2,'0'),26,867,22,'#edb878')
        type(cn+'    /    '+n,89,867,21)
        ctx.fillStyle='#3b5551';ctx.fillRect(354,856,833,5);ctx.fillStyle='#8edfc1';ctx.fillRect(354,856,833*t/dur,5)
        type(t.toFixed(2)+'    /    '+dur.toFixed(2)+' s',1260,867,17)
        return c.toDataURL('image/jpeg',.972).split(',')[1]
      }
    }""")
    probe='probe' in sys.argv
    if not probe:
        proc=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-framerate','30','-f','image2pipe','-i','-','-vcodec','libx264','-threads','5','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',str(out/'jade-mantis.mp4')],stdin=subprocess.PIPE)
    for i,(n,cn,d) in enumerate(shots):
        print(n,flush=True)
        for f in ([round(d*17)] if probe else range(round(d*30))):
            data=base64.b64decode(p.evaluate('v=>shot(v)',[i,n,cn,f/30,d]))
            if not probe:proc.stdin.write(data)
            if f==round(d*17):(out/('study-'+n+'.jpg')).write_bytes(data)
    if not probe:proc.stdin.close();assert proc.wait()==0
    b.close()
