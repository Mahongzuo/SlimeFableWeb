"""Isolated local Chrome smoke checks. Do not attach to a desktop session."""
import sys,json,argparse
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence/april-overhaul'
out.mkdir(exist_ok=True,parents=True)
args=argparse.ArgumentParser()
args.add_argument('dates',nargs='*')
args.add_argument('--base',default='http://127.0.0.1:5245')
args.add_argument('--en',action='store_true')
args.add_argument('--quick',action='store_true')
args.add_argument('--resume',action='store_true')
opt=args.parse_args()
days=json.loads((root/'docs/level-catalog.json').read_text(encoding='utf-8'))['days']
levels=[e['id'] for k,v in days.items() if k.startswith('04') for e in v['chapters']+v['dailyModes']]
assert len(levels)==180
failed=[]
with sync_playwright() as pw:
 browser=pw.chromium.launch(headless=True,channel='chrome',args=['--enable-unsafe-swiftshader'])
 for id in levels:
  if opt.dates and id not in opt.dates and id[:4] not in opt.dates:continue
  name=id+('-en' if opt.en else '')
  if opt.resume and (out/(name+'.json')).exists():continue
  c=browser.new_context(viewport={'width':900,'height':580} if opt.quick else {'width':1100,'height':690},has_touch=True,locale='en-US' if opt.en else 'zh-CN')
  c.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
   localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low'}));""")
  if opt.en:c.add_init_script("localStorage.setItem('slimefable.locale.v1','en')")
  p=c.new_page();errors=[]
  p.on('requestfailed',lambda r:print(name,r.url,r.failure,flush=True) if '.js' in r.url else None)
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.set_default_timeout(65000)
  def shot(view):p.screenshot(path=out/(name+'-'+view+'.jpg'),quality=82)
  def help(key):
   if key:p.keyboard.press('F1')
   else:
    button=p.locator('.gate-help-launch')
    assert button.evaluate('b=>{const r=b.getBoundingClientRect();return r.x>=0 && r.right<=innerWidth+1 && r.bottom<=innerHeight+1}'), 'Help button outside viewport'
    button.tap(timeout=15000)
   p.locator('#gate-help[open] summary').click(timeout=15000)
   if not opt.quick and id.endswith(('skirmish','match','1776')):shot('help' if key else 'phone-help')
   state='()=>[__level.phase,__level.run?.distance,__level.puzzle?.step,__level.game?.clock,__level.board?.turn,__level.done?.size,__level.battle?.clock]'
   before=p.evaluate(state)
   assert p.locator('#gate-help .gh-scroll').evaluate('e=>{e.scrollTop=e.scrollHeight;return e.querySelectorAll("li").length>=3&&e.scrollHeight-e.clientHeight-e.scrollTop<2}')
   assert before==p.evaluate(state)
   if key:p.keyboard.press('F1')
   else:p.locator('.gh-back').tap()
   assert not p.locator('#gate-help[open]').count()
  try:
   p.goto(opt.base+'/level.html?id='+id,wait_until='domcontentloaded')
   p.wait_for_function("window.__slime?.ready && __slime.latest?.count>0 && document.querySelector('.gate-help-launch')")
   p.wait_for_function('__level.stage.time>.24' if opt.quick else '__level.stage.time>1.3')
   report=p.evaluate("""()=>({particles:__slime.latest.count,phase:__level.phase,
     model:__level.stage.scene.children.find(o=>o.name.startsWith('fx-april-')&&o.name!=='fx-april-scenery')?.name,
     lang:document.documentElement.lang,text:document.querySelector('main').innerText})""")
   assert report.get('model'),report
   if not opt.quick:shot('play')
   help(True)
   if id.endswith('defense'):
    p.locator('[data-plan]').click()
    assert p.evaluate('__level.game.charges===0')
   if id.endswith('match'):
    p.locator('[data-match-hint]').click()
    p.locator('[data-demo="1"]').click()
    p.locator('[data-demo="2"]').click()
    p.wait_for_function('__level.board.turn===1 && __level.phase==="play"')
   if id.endswith('skirmish'):
    p.keyboard.press('g')
    p.wait_for_function('__level.done.size===1',timeout=30000)
   if id=='0401-1776':
    p.keyboard.press('c');p.wait_for_function('__slime.spread>.5')
    report['spread']=p.evaluate('__slime.spread');p.keyboard.press('c')
   if not opt.quick:
    for view in ['low','far','play']:
     p.evaluate("""v=>{if(__level.setView)__level.setView(v);else{const s=__level.stage;window.orig??=s.render.bind(s);s.render=v==='play'?orig:(dt,a)=>{s.camera.position.fromArray(v==='low'?[4,1.4,7]:[7,11,17]);s.camera.lookAt(0,1,-2);orig(dt,a)}}}""",view)
     if view!='play':p.wait_for_timeout(250);shot(view)
   p.set_viewport_size({'width':390,'height':844})
   p.wait_for_function("innerWidth===390 && innerHeight===844")
   help(False)
   if not opt.quick:shot('phone')
   assert not errors,errors
   (out/(name+'.json')).write_text(json.dumps(report,ensure_ascii=False),encoding='utf-8')
   print(name,'ok',flush=True)
  except Exception as exc:
   print(name,'FAIL',str(exc)[:320],errors[:3],flush=True)
   failed.append(id)
   try:shot('error')
   except Exception:pass
  finally:c.close()
 browser.close()
if failed:sys.exit(', '.join(failed))
