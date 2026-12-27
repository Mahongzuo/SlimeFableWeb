"""Play through field missions using the visible waypoint and actual key bindings."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,sys
root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence/january-overhaul'
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader'])
 for id in sys.argv[1:]:
  c=b.new_context(viewport={'width':1000,'height':620},has_touch=True)
  c.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
  localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low'}))""")
  p=c.new_page()
  p.on('pageerror',lambda e:print('ERROR',str(e),flush=True))
  p.set_default_timeout(18000)
  p.goto('http://127.0.0.1:5180/level.html?id='+id)
  try:
   p.wait_for_function('window.__slime?.ready&&__level.stage.time>1.25')
   p.screenshot(path=out/(id+'-play.jpg'))
   p.evaluate("""()=>{
    window.r=__level.game.diagnostics.state;
    window.stats=()=>[r.index,r.action,r.end,__slime.position,r.goal,r.hold,__slime.spread,__slime.latest.shots.map(m=>[m.phase,m.center]),document.querySelector('.dec-point b').innerText]
   }""")
   count=p.evaluate('r.spec.steps.length')
   for i in range(count):
    step=p.evaluate('r.action')
    print(id,i,step,flush=True)
    if i==2:p.screenshot(path=out/(id+'-middle.jpg'))
    marker=p.locator('.dec-point')
    if step=='pin':
     p.evaluate("""()=>{if(document.querySelector('.dec-point b').innerText!=='G')document.querySelector('.dec-point').click()}""")
     p.wait_for_function("document.querySelector('.dec-point b').innerText==='G'")
     p.keyboard.press('g')
    else:
     p.evaluate("""()=>{if(Math.hypot(r.goal[0]-__slime.position[0],r.goal[1]-__slime.position[2])>.4)document.querySelector('.dec-point').click()}""")
     p.wait_for_function('i=>r.index!==i||Math.hypot(r.goal[0]-__slime.position[0],r.goal[1]-__slime.position[2])<.38',arg=i)
     if p.evaluate('r.index')!=i:continue
     if step in ('flat','shield','slide'):
      p.keyboard.press('c')
      if step=='slide':
       p.wait_for_function('r.sliding')
       marker.click()
     elif step=='dash':p.keyboard.press('Shift')
     elif step=='charge':
      p.keyboard.press('4')
      p.keyboard.press('f')
     elif step in ('jump','glide'):
      p.wait_for_function('__slime.grounded && __slime.spread<.4')
      p.keyboard.press('Space')
      p.wait_for_function('!__slime.grounded && __slime.position[1]>.39')
      p.keyboard.press('j')
     elif step in ('time','shot','beat','cast'):
      p.wait_for_function('r.pulse>.5&&r.pulse<.65')
      p.keyboard.press('f' if step=='time' else 'g' if step=='cast' else 'j')
     elif step=='recall':p.keyboard.press('x')
     elif step=='climb':
      p.wait_for_function('__slime.position[1]>.47')
      p.keyboard.press('f')
     elif step=='finish':p.keyboard.press('f')
    p.wait_for_function("i=>r.index>i||r.end>=0",arg=i,timeout=8500)
   p.wait_for_function('r.end>1.6')
   p.screenshot(path=out/(id+'-finish.jpg'))
   p.wait_for_function('__level.phase==="done"')
   p.keyboard.press('F1')
   p.wait_for_selector('#gate-help[open]')
   p.keyboard.press('F1')
   print(id,'WON',p.evaluate("""()=>{let d=JSON.parse(localStorage.getItem('slimefable.web.save.v1'));return Object.keys(d.life.records).filter(k=>k.startsWith(location.search.slice(4,8))).slice(-6)}"""),flush=True)
  except Exception as e:
   print(id,'FAIL',str(e)[:170],p.evaluate('window.stats?.()'),flush=True)
   p.screenshot(path=out/(id+'-debug.jpg'))
  finally:c.close()
 b.close()
