"""Exercise waves and swaps against real UI. Advance the wave clock via the official frame hook."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import sys,json
out=Path(__file__).resolve().parents[1]/'qa/evidence/january-overhaul'
failed=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader'])
 for query in sys.argv[1:]:
  id=query.split('&')[0]
  c=b.new_context(viewport={'width':1100,'height':720},reduced_motion='reduce',has_touch=True)
  c.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
  localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low'}))""")
  p=c.new_page()
  p.set_default_timeout(16000)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  try:
   p.goto('http://127.0.0.1:5180/level.html?id='+query)
   p.wait_for_function("window.__slime?.latest?.count>0")
   def click(css):p.locator(css).click()
   def help():
    p.keyboard.press('F1')
    p.locator('#gate-help[open] summary').click()
    p.keyboard.press('F1')
    assert not p.locator('#gate-help[open]').count()
   def shot(s):p.screenshot(path=out/(id+'-'+s+'.jpg'),quality=86)
   if id.endswith('defense'):
    p.wait_for_function('__level.phase==="setup"')
    for w in range(6):
     sec=w//2
     if w%2==0:
      for i,tool in enumerate(['water','wind']):
       if sec:
        click('[data-tool=remove]');click(f'[data-pad="{(sec-1)*2+i}"]')
       click('[data-tool='+tool+']');click(f'[data-pad="{2*sec+i}"]')
      if sec and id=='0101-defense':
       click('[data-tool=water]');click(f'[data-pad="{w-1}"]')
     if w==2 and p.locator('[data-machine]').count() and not p.evaluate('__level.game.control.count'):click('[data-machine]')
     click('[data-action]')
     p.wait_for_function('__level.phase==="wave"')
     if w==0:
      p.wait_for_function("!document.querySelector('[data-boost]').disabled")
      p.keyboard.press('f')
      assert p.evaluate('__level.game.boost>0')
      shot('boost')
     p.evaluate("""()=>{for(let j=0;j<330&&__level.game.phase==='wave';j++){
       __level.step(.11);
       const m=document.querySelector('[data-machine].opportunity');
       if(m&&!m.disabled)m.click();
     }}""")
     assert p.evaluate('__level.phase')==('finale' if w==5 else 'interval')
    p.wait_for_function("!document.querySelector('[data-action]').disabled")
    help()
    if id=='0101-defense':
     p.keyboard.press('g')
     p.wait_for_function('__level.game.wheel==="held"')
     p.keyboard.press('d')
     p.wait_for_function("__slime.position[0]>5.57")
     assert p.evaluate('__level.phase')=='finale'
    shot('last')
    p.keyboard.press('f')
    if '0102'<=id[:4]<='0110' and id!='0107-defense':
     p.wait_for_selector('.season-plate[open]')
     help()
     if id=='0103-defense':
      p.wait_for_function('''()=>{const el=document.querySelector(".season-plate .season-main");
      if(!el||el.innerText==='继续')return !!el;el.click();return false}''',polling=75)
     else:
      for i in range(4 if id[:4] in ('0109','0110') else 3):p.locator('.season-plate footer button').nth(i).click()
     click('.season-plate .season-main')
    p.wait_for_function('__level.phase==="won"')
    click('[data-action]')
   else:
    for turn in range(18):
     p.wait_for_function('["play","finale","lost"].includes(__level.phase)||document.querySelector(".season-plate[open]")')
     if p.locator('.season-plate[open]').count():
      help()
      if id[:4] in ['0103','0105','0106','0108']:
       for i in ([1,1,2] if id[:4] in ['0103','0108'] else [0,0,3]):p.locator('.season-plate footer button').nth(i).click()
       click('.season-plate .season-main')
      else:
       for i in range(4):p.locator('.season-plate footer button').nth(i).click()
      click('.season-plate .season-main')
      p.wait_for_function('__level.phase==="finale"')
     if p.evaluate('__level.phase')=='finale':break
     a,b1=p.evaluate('__level.hint()')
     click(f'[data-cell="{a}"]')
     if turn==1:shot('swap')
     click(f'[data-cell="{b1}"]')
    click('[data-match-keep]')
   p.wait_for_selector('.mode-keepsake[open]')
   help()
   shot('won')
   state=p.evaluate("""()=>{let s=JSON.parse(localStorage.getItem('slimefable.web.save.v1'));return {keys:Object.keys(s.life.records).filter(k=>k.startsWith(location.search.slice(4,8))),done:s.completed,got:s.souvenirs}}""")
   print(query,state,flush=True)
   assert any(k.endswith(('-practice' if '&practice' in query else '-daily')+'-wins') for k in state['keys'])
   assert not errors,errors
  except Exception as e:
   failed.append(query)
   print(query,'FAIL',str(e)[:370],errors[:3],flush=True)
   p.screenshot(path=out/(id+'-debug.jpg'))
  finally:c.close()
 b.close()
if failed:raise SystemExit(', '.join(failed))
