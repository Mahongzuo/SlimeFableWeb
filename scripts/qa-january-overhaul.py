"""Production-only headless QA. Never asks for pointer lock."""
import argparse,json,concurrent.futures
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence/january-overhaul'
out.mkdir(exist_ok=True)
parser=argparse.ArgumentParser()
parser.add_argument('ids',nargs='*')
parser.add_argument('--base',default='http://127.0.0.1:5180')
parser.add_argument('--en',action='store_true')
parser.add_argument('--threads',type=int,default=2)
parser.add_argument('--resume',action='store_true')
args=parser.parse_args()
catalog=json.loads((root/'docs/level-catalog.json').read_text(encoding='utf8'))['days']
ids=[e['id'] for day,row in catalog.items() if day.startswith('01') for e in row['chapters']+row['dailyModes']]
assert len(ids)==190
ids=[i for i in ids if not args.ids or i in args.ids or i[:4] in args.ids]
def run(items):
 failures=[]
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader'])
  for id in items:
   name=id+('-en' if args.en else '')
   if args.resume and (out/(name+'.json')).exists():continue
   c=browser.new_context(viewport={'width':1024,'height':660},has_touch=True,locale='en-US' if args.en else 'zh-CN')
   c.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
   localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low'}));""")
   if args.en:c.add_init_script("localStorage.setItem('slimefable.locale.v1','en')")
   p=c.new_page()
   p.set_default_timeout(17000)
   errors=[]
   p.on('pageerror',lambda e:errors.append(str(e)))
   try:
    p.goto(args.base+'/level.html?id='+id,wait_until='domcontentloaded')
    p.wait_for_function("window.__slime?.ready && __slime.latest?.count>0 && document.querySelector('.gate-help-launch')")
    def shot(s):p.screenshot(path=out/(name+'-'+s+'.jpg'),quality=83)
    p.wait_for_function('(__level.stage?.time??2)>1.2')
    p.wait_for_timeout(350)
    shot('play')
    state="""()=>[__level.phase,__level.game?.diagnostics?.state?.index,__level.board?.turn,__level.course?.done?.size,__level.battle?.round,__level.game?.served]"""
    report=p.evaluate("""()=>({particles:__slime.latest.count,phase:__level.phase,draws:__level.stage?.renderer.info.render.calls,model:__level.game?.diagnostics?.state?.spec?.model})""")
    def help(key):
     if key:p.keyboard.press('F1')
     else:p.locator('.gate-help-launch').tap()
     p.locator('#gate-help[open] summary').click()
     old=p.evaluate(state)
     ok=p.locator('#gate-help .gh-scroll').evaluate('e=>{e.scrollTop=e.scrollHeight;return e.querySelectorAll("li").length>=3&&e.scrollHeight-e.clientHeight-e.scrollTop<2}')
     assert ok and p.evaluate(state)==old
     if key:p.keyboard.press('F1')
     else:p.locator('.gh-back').tap()
     assert not p.locator('#gate-help[open]').count()
    help(True)
    if id.endswith('defense'):
     p.locator('[data-pad="0"]').click()
     a,b=[p.locator(f'[data-pad="{i}"]').bounding_box() for i in (0,1)]
     p.mouse.move(a['x']+12,a['y']+12);p.mouse.down();p.mouse.move(b['x']+12,b['y']+12,steps=6);p.mouse.up()
     assert p.evaluate('!__level.game.towers[0] && !!__level.game.towers[1]')
    if id.endswith('match'):
     p.wait_for_function('__level.phase==="play"')
     a,b=p.evaluate('__level.hint()')
     p.locator(f'[data-cell="{a}"]').click()
     assert p.locator(f'[data-cell="{b}"]').evaluate("n=>n.matches('.dec-swap,.dec-contact')")
     p.locator(f'[data-cell="{b}"]').click()
     p.wait_for_function('__level.board.turn===1 && __level.phase==="play"')
    if p.locator('[data-keyc]').count():
     p.keyboard.press('c')
     p.wait_for_function('__slime.spread>.5')
     report['flat']=p.evaluate('__slime.spread')
     p.keyboard.press('c')
    if report.get('model') or id[:4] in ['0101','0106','0114','0116','0130']:
     for view in ['low','far','play']:
      has=p.evaluate("""v=>{if(__level.setView)__level.setView(v);else if(__level.game?.diagnostics?.state&&'view' in __level.game.diagnostics.state)__level.game.diagnostics.state.view=v;else if(__level.stage){const s=__level.stage;window.orig??=s.render.bind(s);s.render=v==='play'?orig:(dt,a)=>{s.camera.position.fromArray(v==='low'?[4,1.4,7]:[7,11,17]);s.camera.lookAt(0,1,-2);orig(dt,a)}}else return false;return true}""",view)
      if has and view!='play':
       p.wait_for_timeout(550)
       shot(view)
    p.set_viewport_size({'width':390,'height':844})
    help(False)
    shot('phone')
    assert not errors,errors
    (out/(name+'.json')).write_text(json.dumps(report,ensure_ascii=False),encoding='utf8')
    print(name,'ok',flush=True)
   except Exception as e:
    failures.append(name)
    print(name,'FAIL',str(e)[:250],errors[:2],flush=True)
   finally:c.close()
  browser.close()
 return failures
with concurrent.futures.ThreadPoolExecutor(max_workers=args.threads) as pool:
 failed=sum(pool.map(run,[ids[i::args.threads] for i in range(args.threads)]),[])
if failed:raise SystemExit(', '.join(failed))
