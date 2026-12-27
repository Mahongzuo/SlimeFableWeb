"""Verify flight, reduced motion, the help overlay and short landscape screens."""
import json,os
from pathlib import Path
from playwright.sync_api import sync_playwright
base=os.getenv('JAN_BASE','http://127.0.0.1:5180')
out=Path(__file__).resolve().parents[1]/'qa/evidence/january-overhaul/clarity'
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 browser=pw.chromium.launch(headless=True,channel='chrome',args=['--enable-unsafe-swiftshader'])
 errors=[]
 for id,reduce in [('0116-1605',False),('0116-1605',True),('0101-rpg',False),('0107-defense',False),('0114-match',False),('0129-skirmish',False)]:
  large=id=='0116-1605'
  c=browser.new_context(viewport={'width':1160,'height':690} if large else {'width':844,'height':390},has_touch=True,locale='en-US' if reduce else 'zh-CN',reduced_motion='reduce' if reduce else 'no-preference')
  c.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
   localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low'}));""")
  if reduce:c.add_init_script("localStorage.setItem('slimefable.locale.v1','en')")
  p=c.new_page()
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.set_default_timeout(80000)
  p.goto(base+'/level.html?id='+id,wait_until='domcontentloaded')
  p.wait_for_function("window.__slime?.latest?.count>100 && (__level.stage?.time??3)>1.6")
  if id.endswith('match'):p.wait_for_selector('[data-demo="1"]')
  def shot(name):p.screenshot(path=out/(name+'.jpg'),quality=89)
  if large:
   p.evaluate("""()=>{
    const bird=__level.stage.scene.getObjectByName('fx-paper-swallow');
    if(!bird)throw Error('no messenger');
    window.track={visible:false,complete:false};
    function check(){
     if(bird.visible)track.visible=true;
     if(__level.game.diagnostics.state.index===1){
      if(bird.scale.x>.95&&bird.visible&&bird.position.y>1.65){
       __level.stage.renderer.setAnimationLoop(null);track.complete=true;return;
      }
      if(matchMedia('(prefers-reduced-motion: reduce)').matches){track.complete=true;return;}
     }
     requestAnimationFrame(check);
    }
    requestAnimationFrame(check)
   }""")
   p.keyboard.press('g')
   p.wait_for_function('track.complete')
   assert p.evaluate('track.visible')!=reduce
   shot('paper-en' if reduce else 'paper')
  else:shot(id+'-landscape')
  p.locator('.gate-help-launch').tap()
  p.locator('#gate-help[open] summary').click()
  p.locator('#gate-help .gh-scroll').evaluate('e=>e.scrollTop=e.scrollHeight')
  if large:shot('help-en' if reduce else 'help')
  p.keyboard.press('F1')
  assert not p.locator('#gate-help[open]').count()
  if large:assert p.evaluate('__level.game.diagnostics.state.index')==1
  print(id,reduce,'ok',flush=True)
  c.close()
 browser.close()
 assert not errors,errors
