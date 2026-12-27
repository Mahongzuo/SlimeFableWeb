"""September production smoke tests. No desktop input or pointer lock."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import argparse,json
root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence/september-overhaul'
out.mkdir(exist_ok=True,parents=True)
parser=argparse.ArgumentParser()
parser.add_argument('--base',default='http://127.0.0.1:29779')
parser.add_argument('--ids',nargs='*')
parser.add_argument('--play',action='store_true')
parser.add_argument('--en',action='store_true')
parser.add_argument('--resume',action='store_true')
args=parser.parse_args()
catalog=json.loads((root/'docs/level-catalog.json').read_text(encoding='utf8'))['days']
ids=[e['id'] for day,row in catalog.items() if day.startswith('09') for e in row['chapters']+row['dailyModes']]
assert len(ids)==len(set(ids))==180
failed=[]
with sync_playwright() as pw:
 browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader'])
 for id in ids:
  if args.ids and id not in args.ids and id[:4] not in args.ids: continue
  tag=id+('-en' if args.en else '')
  dest=out/(tag+'.json')
  if args.resume and dest.exists():continue
  c=browser.new_context(viewport={'width':1120,'height':688},has_touch=True,locale='en-US' if args.en else 'zh-CN')
  c.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
  localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low'}));""")
  p=c.new_page()
  p.set_default_timeout(90000)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  try:
   p.goto(args.base+'/level.html?id='+id,wait_until='domcontentloaded')
   p.wait_for_function("window.__slime?.ready && __slime.latest?.count>0 && document.querySelector('.gate-help-launch') && __level.phase!=='intro'")
   def shot(s):p.screenshot(path=out/(tag+'-'+s+'.jpg'),quality=86)
   field=not id.endswith(('defense','match'))
   if field:p.wait_for_selector('.dec-point:visible')
   state="()=>[__level.phase,__level.game?.diagnostics?.state?.index,__level.board?.turn,__level.game?.served]"
   report=p.evaluate("""()=>({vertices:__slime.latest.count,phase:__level.phase,draws:__level.stage?.renderer.info.render.calls,
     model:__level.game?.diagnostics?.state?.route?.model,labels:document.querySelector('main').innerText.slice(0,420)})""")
   p.wait_for_timeout(1250)
   if field:p.wait_for_function('__level.stage.time>1.2 || !("time" in __level.stage)')
   if field:assert p.locator('.jan-chapter aside').bounding_box()['height']<180
   shot('play')
   def help(key):
    if key:p.keyboard.press('F1')
    else:p.locator('.gate-help-launch').tap()
    p.locator('#gate-help[open] summary').click()
    old=p.evaluate(state)
    ok=p.locator('#gate-help .gh-scroll').evaluate('e=>{e.scrollTop=e.scrollHeight;return e.querySelectorAll("li").length>=3&&Math.abs(e.scrollHeight-e.clientHeight-e.scrollTop)<2}')
    assert ok and old==p.evaluate(state)
    if key:p.keyboard.press('F1')
    else:p.locator('.gh-back').tap()
    assert not p.locator('#gate-help[open]').count()
   help(True)
   if args.play:
    for v in ['low','far','play']:
     p.evaluate("v=>{if(__level.setView)__level.setView(v);else __level.game.diagnostics.state.view=v}",v)
     p.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
     if v!='play':
      p.wait_for_timeout(850)
      shot(v)
   p.set_viewport_size({'width':390,'height':844})
   help(False)
   p.wait_for_timeout(650)
   if field:assert p.locator('.jan-chapter aside').bounding_box()['height']<180
   shot('portrait')
   if args.play:
    if field:
     p.evaluate("""()=>{window.maxSpread=0;window.watch=setInterval(()=>maxSpread=Math.max(maxSpread,__slime.spread||0),20)}""")
     count=p.evaluate('__level.game.diagnostics.state.points.length')
     for i in range(count):
      marker=p.locator('.dec-point')
      p.wait_for_function("i=>__level.game.diagnostics.state.index===i&&!__level.game.diagnostics.state.busy",arg=i)
      if not p.locator('.dec-point.lit').count():marker.tap()
      p.wait_for_selector('.dec-point.lit')
      marker.tap()
      if i==0:shot('action')
      p.wait_for_function("i=>{let s=__level.game.diagnostics.state;return s.retry||s.index>i||s.end>=0}",arg=i)
      if p.evaluate('__level.game.diagnostics.state.retry'):marker.tap()
     p.wait_for_function('__level.phase==="done"')
     report['spread']=p.evaluate('maxSpread')
    elif id.endswith('defense'):
     for wave in range(6):
      if not p.locator('[data-suggest]').is_disabled():p.locator('[data-suggest]').tap()
      p.locator('[data-action]').tap()
      p.evaluate("()=>{for(let j=0;j<400&&__level.phase==='wave';j++)__level.step(.12)}")
      assert p.evaluate('__level.phase') in ('interval','finale')
     p.locator('[data-action]').tap()
     p.wait_for_function('__level.phase==="won"')
     p.locator('[data-action]').tap()
    else:
     for j in range(30):
      p.wait_for_function("['play','lost','finale'].includes(__level.phase)")
      if p.evaluate('__level.phase')=='finale':break
      if p.evaluate('__level.phase')=='lost':p.locator('[data-match-retry]').tap()
      p.locator('[data-match-hint]').tap()
      p.locator('[data-demo="1"]').tap()
      p.locator('[data-demo="2"]').tap()
     p.locator('[data-match-keep]').tap()
    help(True)
    shot('done')
    report['completed']=True
   assert not errors,errors
   dest.write_text(json.dumps(report,ensure_ascii=False),encoding='utf8')
   print(tag,'ok',flush=True)
  except Exception as e:
   failed.append(id)
   print(tag,'FAIL',str(e)[:400],errors[:3],flush=True)
   try:shot('failure')
   except Exception:pass
  finally:c.close()
 browser.close()
if failed:raise SystemExit(', '.join(failed))
