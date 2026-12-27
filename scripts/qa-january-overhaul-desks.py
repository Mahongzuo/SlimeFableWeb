from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(__file__).resolve().parents[1]/'qa/evidence/january-overhaul'
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader'])
 for id in ['0102-1963','0104-1951','0106-1903']:
  c=b.new_context(viewport={'width':1024,'height':660},has_touch=True)
  c.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
  localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low'}))""")
  p=c.new_page()
  p.set_default_timeout(14500)
  try:
   p.goto('http://127.0.0.1:5180/level.html?id='+id)
   p.wait_for_function('window.__slime?.ready&&__level.phase==="play"')
   p.evaluate("window.s=__level.game.diagnostics.state")
   def go():
    p.evaluate("document.querySelector('.dec-point').click()")
    p.wait_for_function("Math.hypot(__slime.position[0]-s.goal[0],__slime.position[2]-s.goal[1])<.33")
   def key(k):p.keyboard.press(k)
   def flat():
    key('c')
    p.wait_for_function('s.flat')
   key('g')
   p.wait_for_function('s.step===1&&s.pin')
   if id=='0104-1951':
    go();flat();key('f')
    p.wait_for_function('s.step===2')
    p.evaluate("document.querySelector('.dec-point').click()")
    p.wait_for_function('s.count>0')
    go();key('f')
   else:
    if id=='0102-1963':flat()
    go();key('f');p.wait_for_function('s.mask===1')
    go();key('f');p.wait_for_function('s.step===2')
    go()
    if id=='0106-1903':flat()
    else:
     if p.evaluate('s.focus>s.focusGoal'):key('c')
     p.wait_for_function('s.inFocus')
    key('f')
   p.wait_for_function('s.ready')
   p.screenshot(path=out/(id+'-middle.jpg'))
   go();key('f')
   p.wait_for_function('s.end>1.5')
   p.screenshot(path=out/(id+'-finish.jpg'))
   p.wait_for_function('__level.phase==="done"')
   assert p.evaluate("id=>JSON.parse(localStorage.getItem('slimefable.web.save.v1')).completed.includes(id)",id)
   print(id,'WON',flush=True)
  except Exception as e:
   print(id,'FAIL',str(e)[:150],p.evaluate('[s.step,s.goal,s.mask,s.count,s.flat,s.pin,__slime.position]'),flush=True)
   p.screenshot(path=out/(id+'-debug.jpg'))
  finally:c.close()
 b.close()
