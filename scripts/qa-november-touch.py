"""Follow only on-screen prompts on the isolated November preview."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json
root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence/november-overhaul'
base="http://127.0.0.1:5411/"
report={}
with sync_playwright() as pw:
 browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader'])
 for route,lang in [('1105-2007','zh-CN'),('1130-skirmish','en')]:
  ctx=browser.new_context(has_touch=True,viewport=dict(width=390,height=844),locale=lang)
  ctx.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
  localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low'}))""")
  p=ctx.new_page()
  p.set_default_timeout(100000)
  p.goto(base+'november.html')
  assert p.locator('section a').count()==180
  p.locator('nav button').nth(1 if route.startswith('1105') else 6).tap()
  assert p.locator('section:visible a').count()==30
  p.locator('a[href$="'+route+'"]').tap()
  p.wait_for_function("window.__level?.phase==='play'&&__level.stage.time>1.25")
  p.screenshot(path=out/(route+'-touch.jpg'))
  p.evaluate("""()=>{window.r=__level.game.diagnostics.state;window.f=__level.stage.render;
    __level.stage.renderer.setAnimationLoop(null);
    window.advance=async(n)=>{__level.stage.render=()=>{};
      for(let i=0;i<n;i++){__level.step(.05);if(__slime.busy)await new Promise(go=>__slime.worker.addEventListener('message',go,{once:true}));}
      __level.stage.render=f; __level.step(.05);
    }}""")
  labels=[]
  for k in range(p.evaluate('r.page.actions.length')):
   if k==1:
    p.locator('.gate-help-launch').tap()
    p.locator('#gate-help summary').tap()
    p.locator('#gate-help .gh-back').tap()
    assert p.evaluate('r.index===1')
   if p.locator('[data-go]').count():
    p.locator('[data-go]').tap()
    p.evaluate('advance(44)')
   tag=p.locator('.dec-point')
   labels.append(tag.inner_text())
   tag.tap()
   p.evaluate('advance(25)')
   assert p.evaluate('(i)=>r.index>i||r.end>=0',k), labels
  p.evaluate('advance(25)')
  assert p.evaluate('__level.phase==="done"')
  report[route]=labels
  print(route,labels,flush=True)
  ctx.close()
 browser.close()
(out/'touch.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
