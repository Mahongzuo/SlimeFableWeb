"""Inspect the shipped scenes and bilingual launcher. Count actual draws for scene nodes in a beauty pass."""
import json,sys,re
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(__file__).resolve().parents[1]/'qa/evidence/january-overhaul'
report={}
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader'])
 c=b.new_context(viewport={'width':1200,'height':740},locale='en-US')
 c.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
 localStorage.setItem('slimefable.locale.v1','en');
 localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low'}))""")
 for id in sys.argv[1:]:
  p=c.new_page()
  p.set_default_timeout(18000)
  p.goto('http://127.0.0.1:5180/level.html?id='+id)
  p.wait_for_function('window.__slime?.latest?.count>0&&document.querySelector(".gate-help-launch")')
  p.evaluate("""()=>{
    window.roots=new Set()
    const scene=__slime.ctx.scene;
    scene.children.filter(m=>['winter-harbor','polar-ice','observatory-night','victorian-street','classic-hall','atelier-studio','railway-arch','alpine-ridge','red-wall-court','desert-canyon','stadium-snow','coastal-pier','bronze-night'].includes(m.name)).forEach(m=>roots.add(m))
    const extra=__level.game?.diagnostics?.root;
    if(extra)roots.add(extra);
    window.draws=0;window.peak=0;window.frame=-1;
    for(const obj of roots)obj.traverse(m=>{
     const orig=m.onBeforeRender
     m.onBeforeRender=function(...args){
      const renderer=args[0]
      if(args[1]===scene&&!scene.overrideMaterial){
       if(frame!==renderer.info.render.frame){draws=0;frame=renderer.info.render.frame}
       peak=Math.max(peak,++draws)
      }
      orig.apply(this,args)
     }
    })
  }""")
  p.wait_for_timeout(520)
  p.keyboard.press('F1')
  p.locator('#gate-help summary').click()
  p.wait_for_timeout(250)
  text=p.locator('#gate-help').inner_text()
  pending=[v for v in text.splitlines() if re.search('[一-龥]',v)]
  p.screenshot(path=out/(id+'-en-guide.jpg'),quality=84)
  p.keyboard.press('F1')
  p.screenshot(path=out/(id+'-en.jpg'),quality=84)
  live=[v for v in p.locator('main').first.inner_text().splitlines() if re.search('[一-龥]',v)]
  result=p.evaluate("()=>({peak,roots:roots.size,particles:__slime.latest.count})")
  result['help']=pending
  result['live']=live
  report[id]=result
  print(id,result['peak'],len(pending),len(live),flush=True)
  p.close()
 b.close()
(out/'audit.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
