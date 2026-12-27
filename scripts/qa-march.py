"""Isolated Playwright, built files only. No pointer lock. Simulated input, no state jumps."""
import argparse,json,concurrent.futures,sys
sys.stdout.reconfigure(encoding='utf-8')
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence/march-stages'
out.mkdir(exist_ok=True)
parser=argparse.ArgumentParser()
parser.add_argument('ids',nargs='*')
parser.add_argument('--base',default='http://127.0.0.1:5180')
parser.add_argument('--en',action='store_true')
parser.add_argument('--days',action='store_true')
parser.add_argument('--miss',action='store_true',help='Try one deliberately early beat, then follow the wider green zone')
parser.add_argument('--fast',action='store_true')
parser.add_argument('--shots',action='store_true')
parser.add_argument('--threads',type=int,default=1)
parser.add_argument('--build')
args=parser.parse_args()
failed=[]
days=json.loads((root/'docs/level-catalog.json').read_text(encoding='utf8'))['days']
ids=[e['id'] for d,v in days.items() if d.startswith('03') for e in v['chapters']+v['dailyModes']]
assert len(ids)==187
ids=[i for i in ids if not args.ids or i in args.ids or i[:4] in args.ids]
if args.days:
 ids=[]
 for d,v in days.items():
  if d.startswith('03'):
   ids.append((v['chapters'][:2]+v['dailyModes'])[(int(d)-301)%6]['id'])
def serve(route):
 path=route.request.url.split('5180/')[-1].split('?')[0]
 if '..' in path or ':' in path:return route.abort()
 f=root/args.build/path
 if not f.is_file():f=root/'public'/path
 if f.is_file():route.fulfill(path=f)
 else:route.fulfill(status=404)
def check(items):
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader'])
  for id in items:
   name=id+('-en' if args.en else '')
   c=browser.new_context(viewport={'width':1080,'height':680},has_touch=True,locale='en-US' if args.en else 'zh-CN',reduced_motion='reduce')
   if args.build:c.route('**/*',serve)
   c.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
    localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low'}));""")
   p=c.new_page();p.set_default_timeout(60000)
   errors=[]
   p.on('pageerror',lambda e:errors.append(e.stack or str(e)))
   def shot(s):
    if args.shots:p.screenshot(path=out/(name+'-'+s+'.jpg'),quality=88)
   try:
    p.goto(args.base+'/level.html?id='+id,wait_until='domcontentloaded')
    p.wait_for_function("window.__slime?.ready && __slime.latest?.count>0 && document.querySelector('.gate-help-launch') && (__level.stage?.time??2)>1.25")
    p.wait_for_timeout(170)
    shot('play')
    state="""()=>[__level.phase,__level.game?.diagnostics?.state?.index,__level.board?.turn,__level.game?.served]"""
    report=p.evaluate("""()=>({particles:__slime.latest.count,phase:__level.phase,model:__level.game?.diagnostics?.state?.spec?.model,title:document.querySelector('main h1').innerText})""")
    def help(key,final=False):
     if key:p.keyboard.press('F1')
     else:p.locator('.gate-help-launch').tap()
     p.locator('#gate-help[open] summary').click()
     old=p.evaluate(state)
     shot('finish-help' if final else 'wide-help' if key else 'phone-help')
     assert p.locator('#gate-help .gh-scroll').evaluate('e=>{e.scrollTop=e.scrollHeight;return e.querySelectorAll("li").length>=3&&e.scrollHeight-e.clientHeight-e.scrollTop<2}')
     assert old==p.evaluate(state)
     p.locator('.gh-back').click()
     assert p.locator('#gate-help[open]').count()==0
    help(True)
    p.set_viewport_size({'width':390,'height':844})
    p.wait_for_timeout(200);shot('phone')
    if report.get('model'):
     assert p.locator('.jan-chapter aside').evaluate('e=>e.clientHeight<innerHeight*.25'), 'Hint covers the playfield'
    help(False)
    p.set_viewport_size({'width':1080,'height':680})
    if args.shots:
     for view in ['low','far','play']:
      p.evaluate("""v=>{let r=__level.game?.diagnostics?.state;if(r)r.view=v;else __level.setView(v)}""",view)
      p.wait_for_timeout(550)
      if view!='play':shot(view)
    if not args.fast and report.get('model'):
     p.evaluate("""()=>{window.r=__level.game.diagnostics.state;window.maxSpread=0;
      window.events=[];let old='';
      const sample=()=>{maxSpread=Math.max(maxSpread,__slime.spread);let ss=__slime.latest.shots.map(s=>[s.phase,s.center.map(x=>x.toFixed(2))]);let key=ss.map(s=>s[0]).join('/');
       if(key!==old){events.push([r.index,r.flight,ss]);old=key;}requestAnimationFrame(sample)};sample()}""")
     count=p.evaluate('r.steps.length')
     for i in range(count):
      p.wait_for_function('r.age>.28')
      if i==2:shot('middle')
      if p.evaluate("document.querySelector('.dec-point b').textContent.match(/前往|Go/)!=null"):
       p.locator('button[data-go]').tap()
       p.wait_for_function("!/前往|Go/.test(document.querySelector('.dec-point b').textContent)")
      if args.miss and p.evaluate('r.timed && !r.missed'):
       p.wait_for_function("""()=>{if(r.ready)return false;
        document.querySelector('.dec-point').click();return r.missed}""")
       assert p.evaluate('i=>r.index===i&&r.band<.1',i)
       report['early']=report.get('early',0)+1
      # A delayed tap can land after the green band. Follow the visible retry hint.
      for attempt in range(4):
       p.wait_for_function('!r.timed||r.ready')
       if args.en and i%2:p.keyboard.press(p.evaluate("r.key==='↑'?'Space':r.key.toLowerCase()"))
       else:p.locator('.dec-point').tap()
       p.wait_for_function('i=>r.index>i||r.end>=0||r.missed',arg=i,timeout=45000)
       if p.evaluate('i=>r.index>i||r.end>=0',i):break
       report['retry']=report.get('retry',0)+1
       p.wait_for_timeout(400)
      else:raise AssertionError('Retry failed at step '+str(i+1))
     p.wait_for_function('__level.phase==="done"')
     report['end']=p.evaluate('r.end');report['spread']=p.evaluate('maxSpread');shot('finish')
    elif not args.fast and id.endswith('defense'):
     for i in range(6):
      p.locator('[data-suggest]').click()
      p.locator('[data-action]').click()
      p.evaluate("""()=>{for(let i=0;i<400&&__level.phase==='wave';i++)__level.step(.12)}""")
     p.wait_for_function('__level.phase==="finale"')
     p.locator('[data-action]').click()
     p.wait_for_function('__level.phase==="won"')
     p.locator('[data-action]').click()
     p.wait_for_selector('.mode-keepsake[open]');report['end']='won';shot('finish')
    elif not args.fast:
     for turn in range(20):
      p.wait_for_function("['play','finale','lost'].includes(__level.phase)")
      if p.evaluate('__level.phase')!='play':break
      a,b=p.evaluate('__level.hint()')
      if turn==1:shot('middle')
      p.locator('.ml-cell').nth(a).click();p.locator('.ml-cell').nth(b).click()
     p.locator('[data-match-keep]').click()
     p.wait_for_selector('.mode-keepsake[open]');report['end']='won';shot('finish')
    if not args.fast and id.endswith(('match','defense','skirmish','rpg')):help(True,True)
    assert not errors,errors
    print(name,'PASS',report,flush=True)
   except Exception as e:
    failed.append(name)
    try:
     print(name,'FAIL',str(e)[:320],errors[:2],p.evaluate("()=>[document.body.innerText.slice(0,320),window.__slime?.position,window.r?.move,window.r?.hold,window.__slime?.spread,window.events?.slice(-7)]"),flush=True)
     shot('fail')
    except Exception:print(name,'ERROR',errors,flush=True)
   finally:c.close()
  browser.close()
with concurrent.futures.ThreadPoolExecutor(max_workers=args.threads) as pool:
 list(pool.map(check,[ids[j::args.threads] for j in range(args.threads)]))
if failed or not ids:sys.exit('Failed: '+', '.join(failed or ['no matching levels']))
