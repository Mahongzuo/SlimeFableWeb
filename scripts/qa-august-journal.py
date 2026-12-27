"""Isolated headless QA. Shared desktop input and pointer lock are never used."""
from pathlib import Path
import argparse,json,concurrent.futures
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence/august-journal'
ap=argparse.ArgumentParser()
ap.add_argument('ids',nargs='*')
ap.add_argument('--en',action='store_true')
ap.add_argument('--play',action='store_true')
ap.add_argument('--shots',action='store_true')
ap.add_argument('--base',default='http://127.0.0.1:5386')
ap.add_argument('--threads',default=2,type=int)
args=ap.parse_args()
days=json.loads((root/'docs/level-catalog.json').read_text(encoding='utf8'))['days']
ids=[c['id'] for day,d in days.items() if day.startswith('08') for c in d['chapters'][:2]+[m for m in d['dailyModes'] if m['kind'] in ('match','defense','skirmish','rpg')]]
assert len(ids)==186
ids=args.ids or ids
def run(group):
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader'])
  for id in group:
   name=id+('-en' if args.en else '')
   c=browser.new_context(viewport={'width':1056,'height':674},locale='en-US' if args.en else 'zh-CN',has_touch=True)
   c.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low'}));""")
   if args.en:c.add_init_script("localStorage.setItem('slimefable.locale.v1','en')")
   p=c.new_page();p.set_default_timeout(100000)
   errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
   try:
    p.goto(args.base+'/level.html?id='+id,wait_until='domcontentloaded')
    p.wait_for_function('window.__slime?.ready&&__slime.latest?.count>0&&document.querySelector(".gate-help-launch")')
    p.wait_for_timeout(2250 if args.shots else 550)
    def shot(s):
     if args.shots:p.screenshot(path=out/(name+'-'+s+'.jpg'),quality=87)
    state="()=>[__level.phase,__level.game?.diagnostics?.state?.index,__level.board?.turn,__level.game?.served,__level.quest?.view().index]"
    report=p.evaluate("()=>({vertices:__slime.latest.count,phase:__level.phase,title:document.title,model:__level.game?.diagnostics?.state?.page.model})")
    def help(key):
     st=p.evaluate(state)
     if key:p.keyboard.press('F1')
     else:p.locator('.gate-help-launch').tap()
     p.locator('#gate-help[open] summary').click()
     assert p.locator('#gate-help .gh-scroll').evaluate('e=>{e.scrollTop=e.scrollHeight;return e.querySelectorAll("li").length>=3&&e.scrollHeight-e.clientHeight-e.scrollTop<2}')
     assert p.evaluate(state)==st
     if key:p.keyboard.press('F1')
     else:p.locator('.gh-back').tap()
     assert not p.locator('#gate-help[open]').count()
     assert p.evaluate(state)==st
    shot('play')
    help(True)
    p.set_viewport_size({'width':390,'height':844})
    p.wait_for_timeout(360)
    shot('portrait');help(False)
    p.set_viewport_size({'width':1056,'height':674})
    if args.shots and id!='0815-1920':
     for view in ('low','far','play'):
      p.evaluate("v=>{if(__level.setView)__level.setView(v);else __level.game.diagnostics.state.view=v}",view)
      p.wait_for_timeout(560)
      shot(view)
    if args.play:
     if id.endswith('defense'):
      if p.locator('[data-speed]').inner_text()=='1×':p.locator('[data-speed]').click()
      for i in range(6):
       p.evaluate("document.querySelector('[data-suggest]').click()")
       p.locator('[data-action]').click()
       p.wait_for_function("__level.phase!=='wave'",timeout=90000)
       assert p.evaluate("__level.phase") in ['interval','finale']
      help(False)
      report['endHelp']=True
      p.locator('[data-action]').click()
      p.wait_for_function("__level.phase==='won'")
      shot('end');p.locator('[data-action]').click()
     elif id.endswith('match'):
      if p.locator('[data-match-start]').count():p.locator('[data-match-start]').click()
      for _ in range(20):
       p.wait_for_function("['play','finale','lost'].includes(__level.phase)")
       if p.evaluate("__level.phase==='finale'"):break
       a,b=p.evaluate("__level.hint()")
       for i in (a,b):p.locator('.ml-cell').nth(i).tap()
      p.locator('[data-match-keep]').wait_for()
      help(True)
      report['endHelp']=True
      shot('end');p.locator('[data-match-keep]').click()
     elif id=='0815-1920':
      report['actions']=[]
      for _ in range(45):
       if p.evaluate('__level.quest.complete'):break
       tab=p.locator('.august-street')
       label=tab.inner_text()
       report['actions'].append(label)
       p.locator('.august-street button').tap()
       p.wait_for_function("""([label,start])=>__level.quest.complete||
          document.querySelector('.august-street').innerText!==label||
          performance.now()-start>13000""",arg=[label,p.evaluate("performance.now()")])
      assert p.evaluate('__level.quest.complete'),report['actions']
      p.wait_for_timeout(1800)
      assert not p.locator('.toast.show').count()
      shot('end')
     else:
      report['actions']=[]
      p.evaluate("""()=>{window.surfaceRange=[Infinity,-Infinity];const sample=()=>{
         const spread=__slime.spread;
         if(__slime.latest.count>0)surfaceRange=[Math.min(surfaceRange[0],spread),Math.max(surfaceRange[1],spread)];
         if(__level.phase!=='done')requestAnimationFrame(sample)
        }; sample()}""")
      for _ in range(24):
       p.wait_for_function("__level.phase==='done'||!document.querySelector('.dec-point').hidden||__level.game.diagnostics.state.end>=0")
       if p.evaluate('__level.game.diagnostics.state.end>=0'):break
       a=p.locator('.dec-point')
       report['actions'].append(a.inner_text())
       before=p.evaluate('()=>{const r=__level.game.diagnostics.state;return [r.index,r.elapsed]}')
       a.tap()
       p.wait_for_function('b=>{let r=__level.game.diagnostics.state;return r.index!==b[0]||r.end>=0||r.elapsed-b[1]>2.7||r.elapsed-b[1]>.28&&!document.querySelector(".dec-point").hidden&&document.querySelector(".dec-point").classList.contains("lit")}',arg=before)
      p.wait_for_function('__level.phase==="done"')
      report['spread']=p.evaluate('surfaceRange')
      shot('end')
     if id.endswith(('match','defense','skirmish','rpg')):p.locator('.mode-keepsake[open]').wait_for()
     report['cleared']=True
    assert not errors,errors
    report['help']=True
    (out/(name+'.json')).write_text(json.dumps(report,ensure_ascii=False),encoding='utf8')
    print(id,'OK',report,flush=True)
   except Exception as e:
    print(id,'FAIL',str(e)[:520],errors[:2],flush=True)
    try:
     print(p.locator('body').inner_text(timeout=4500)[:530],flush=True)
     p.screenshot(path=out/(name+'-fail.jpg'),timeout=10000)
    except Exception:pass
   finally:c.close()
  browser.close()
with concurrent.futures.ThreadPoolExecutor(args.threads) as pool:
 list(pool.map(run,[ids[i::args.threads] for i in range(args.threads)]))
