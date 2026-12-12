from playwright.sync_api import sync_playwright
from pathlib import Path
import sys,base64,json
out=Path('qa/evidence/invasion').resolve()
with sync_playwright() as pw:
    b=pw.chromium.launch(headless=True,channel='chrome',args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
    p=b.new_page(viewport={'width':980,'height':640})
    p.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()')
    p.on('pageerror',lambda err:print('error',err,flush=True))
    p.goto((out/'world.html').as_uri())
    p.wait_for_function('!!window.scrub')
    onlyGuests='guests' in sys.argv
    ids=[x.split()[0] for x in Path('scripts/invasion/visitors.txt').read_text('utf8').splitlines() if x and not x.startswith('#')] if onlyGuests else sys.argv[1:] or p.locator('#species option').evaluate_all('list=>list.map(o=>o.value)')
    p.evaluate("""()=>{window.canvas=document.createElement('canvas');canvas.width=1440;canvas.height=1320;
     window.ctx=canvas.getContext('2d');window.draw=(i)=>{
       const c=document.querySelector('canvas'),x=i%4*360,y=Math.floor(i/4)*330;
       c.style.width='720px';c.style.height='572px';
       const g=ctx.createRadialGradient(x+175,y+131,3,x+180,y+131,248);
       g.addColorStop(0,'#fff7da');g.addColorStop(1,'#859fa2');
       ctx.fillStyle=g;ctx.fillRect(x,y,360,286);
       v.view.pitch=.28;v.view.zoom=actor.id==="whitehart"?1.14:actor.id==="mantis"?1:.82;
       scrub('Idle',.34,.72,false);ctx.drawImage(c,x,y,360,286);
       ctx.fillStyle='#19343d';ctx.fillRect(x,y+286,360,44);
       ctx.fillStyle='#ffebbe';ctx.font='bold 16px Microsoft YaHei';ctx.fillText(document.querySelector('#species').selectedOptions[0].text,x+16,y+314);
       c.style.width=c.style.height='192px';v.view.zoom=.82;scrub('Idle',.35,.52,true);
       return c.toDataURL('image/webp',.94).split(',')[1]
    }}""")
    for i,id in enumerate(ids):
        if not i%16:p.evaluate("ctx.clearRect(0,0,1440,1320)")
        p.select_option('#species',id)
        p.wait_for_function('v=>window.actor?.id===v&&!window.actor.dead',arg=id)
        if onlyGuests or not sys.argv[1:] and (9<=i<85 or i>=103):
            Path('public/models/invasion',id+'.webp').write_bytes(base64.b64decode(p.evaluate("i=>draw(i)",i%16)))
        else:p.evaluate('i=>{draw(i)}',i%16)
        print(i,id,p.evaluate('actor.motions.size'),flush=True)
        if i%16==15 or i==len(ids)-1:
            raw=p.evaluate("canvas.toDataURL('image/jpeg',.95).split(',')[1]")
            (out/('visitors.jpg' if onlyGuests else 'proof.jpg' if sys.argv[1:] else 'world-%d.jpg'%(1+i//16))).write_bytes(base64.b64decode(raw))
    b.close()
