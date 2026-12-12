"""Full-body portraits for the offline guide, separate from tiny minimap headshots."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import base64,json
folder=Path('qa/evidence/invasion').resolve()
broods=json.loads(Path('src/invasion/catalogue.ts').read_text('utf8').split('broods=')[1].split(' as const')[0])
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
    p=b.new_page(viewport={'width':1040,'height':660})
    p.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()')
    p.goto((folder/'world.html').as_uri())
    p.wait_for_function('!!window.scrub')
    for key in broods:
        p.select_option('#species',key)
        p.wait_for_function("k=>window.actor?.id===k&&!actor.dead",arg=key)
        data=p.evaluate("""k=>{
          const c=document.querySelector('canvas');
          c.style.width='560px';c.style.height='344px';
          v.view.zoom=['whitehart','mantis','jinan'].includes(k)?1.13:['crystal-palace','dream','sunhood','sun','tidalhydra','nightstar','riftjaw'].includes(k)?.96:.794;
          v.view.pitch=.28;
          scrub('Idle',.36,.81,false);
          return c.toDataURL('image/webp',.94).split(',')[1]
        }""",key)
        (folder/'library'/(key+'.webp')).write_bytes(base64.b64decode(data))
    print('Generated',len(broods),'full body portraits')
    b.close()
