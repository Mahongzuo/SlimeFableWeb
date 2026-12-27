"""Exercise the real May entrypoints and controls in isolated, pointer-lock-free Chromium."""
import argparse,concurrent.futures,json
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence/may-six'
out.mkdir(parents=True,exist_ok=True)
parser=argparse.ArgumentParser()
parser.add_argument('--base',default='http://127.0.0.1:5180')
parser.add_argument('--threads',type=int,default=2)
parser.add_argument('--play',action='store_true')
parser.add_argument('--en',action='store_true')
parser.add_argument('--audit',action='store_true')
parser.add_argument('--resume',action='store_true')
parser.add_argument('--angles',action='store_true')
parser.add_argument('--practice',action='store_true')
parser.add_argument('ids',nargs='*')
args=parser.parse_args()
days=json.loads((root/'docs/level-catalog.json').read_text('utf8'))['days']
ids=[x['id'] for day,d in days.items() if day.startswith('05') for x in d['chapters']+d['dailyModes']]
assert len(ids)==186
ids=[i for i in ids if not args.ids or i in args.ids or i[:4] in args.ids]
def run(items):
 errors=[]
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader'])
  for level in items:
   name=level+('-en' if args.en else '')+('-practice' if args.practice else '')
   file=out/(name+'.json')
   if args.resume and file.exists() and (not args.play or json.loads(file.read_text('utf8')).get('won')):continue
   c=browser.new_context(viewport={'width':1080,'height':680},has_touch=True,locale='en-US' if args.en else 'zh-CN')
   c.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
   localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low'}))""")
   p=c.new_page()
   p.set_default_timeout(65000)
   issues=[]
   p.on('pageerror',lambda e:issues.append(str(e)))
   def shot(s):
    if not args.audit or s in ['play','error']:p.screenshot(path=out/(name+'-'+s+'.jpg'),quality=82)
   try:
    p.goto(args.base+'/level.html?id='+level+('&practice=mayplay' if args.practice else ''),wait_until='domcontentloaded')
    p.wait_for_function("window.__slime?.ready&&__slime.latest?.count>0&&document.querySelector('.gate-help-launch')")
    if args.audit:
     p.evaluate("""()=>{const s=__level.stage; if(s)s.time=Math.max(s.time,1.2)}""")
    else:
     p.wait_for_function("(__level.stage?.time??2)>1.12")
     p.wait_for_timeout(400)
    report=p.evaluate("""()=>({level:location.search,particles:__slime.latest.count,build:document.querySelector('script[type=module]').src,phase:__level.phase,classes:document.body.className,text:document.querySelector('main').innerText})""")
    assert 'may-journal' in report['classes']
    if args.angles:
     report['visibleFieldMeshes']=p.evaluate("""()=>{const root=__level.game?.diagnostics?.root
     if(!root?.traverseVisible)return null
     let n=0;root.traverseVisible(obj=>{if(obj.isMesh)n+=Array.isArray(obj.material)?obj.geometry.groups.length:1})
     return n}""")
    if p.locator('main.jan-chapter').count():assert p.locator('main aside').bounding_box()['height']<180
    shot('play')
    def help(key):
     state="()=>[__level.phase,__level.game?.diagnostics?.state?.index,__level.board?.turn,__level.game?.served]"
     if key:p.keyboard.press('F1')
     elif args.audit:p.locator('.gate-help-launch').evaluate('el=>el.click()')
     else:p.locator('.gate-help-launch').tap()
     before=p.evaluate(state)
     p.locator('#gate-help[open] summary').evaluate('el=>el.click()')
     assert p.locator('.gh-scroll').evaluate("e=>{e.scrollTop=e.scrollHeight;return e.querySelectorAll('li').length>=3&&e.scrollHeight-e.clientHeight-e.scrollTop<2}")
     assert p.evaluate(state)==before
     if args.angles:shot('help' if key else 'touch-help')
     if key:p.keyboard.press('F1')
     elif args.audit:p.locator('.gh-back').evaluate('el=>el.click()')
     else:p.locator('.gh-back').tap()
     assert not p.locator('#gate-help[open]').count()
    help(True)
    if args.angles:
     for view in ['low','far','play']:
      p.evaluate('v=>(__level.setView??__level.game.diagnostics.setView)(v)',view)
      p.wait_for_timeout(790)
      if view!='play':shot(view)
     p.set_viewport_size({'width':844,'height':390})
     p.wait_for_timeout(450)
     shot('wide')
    p.set_viewport_size({'width':390,'height':844})
    help(False)
    if p.locator('main.jan-chapter').count():assert p.locator('main aside').bounding_box()['height']<180
    shot('phone')
    if args.play:
     p.set_viewport_size({'width':1080,'height':680})
     if level.endswith('defense'):
      for wave in range(6):
       p.evaluate("""()=>{const b=document.querySelector('[data-suggest]');if(!b.hidden&&!b.disabled)b.click();
        document.querySelector('[data-action]').click();
        for(let i=0;i<320&&__level.phase==='wave';i++)__level.step(.12)}""")
       assert p.evaluate('__level.phase')==('interval' if wave<5 else 'finale')
      p.evaluate('()=>{for(let i=0;i<36;i++)__level.step(.12)}')
      help(True)
      p.locator('[data-action]').click()
      p.evaluate('()=>{for(let i=0;i<22;i++)__level.step(.12)}')
      p.locator('[data-action]').click()
     elif level.endswith('match'):
      for i in range(18):
       if p.evaluate('__level.phase')=='finale':break
       p.locator('[data-match-hint]').click()
       p.locator('[data-demo="1"]').click()
       p.locator('[data-demo="2"]').click()
       p.wait_for_function("__level.phase!=='resolving'")
      p.locator('[data-match-keep]').click()
     else:
      p.evaluate("""()=>{window.r=__level.game.diagnostics.state;window.distance=()=>Math.hypot(r.point[0]-__slime.position[0],r.point[1]-__slime.position[2]);
      window.peak=0;window.shots=0;window.high=0;window.attempts=[];
      function read(){peak=Math.max(peak,__slime.spread);shots=Math.max(shots,__slime.latest.shots.length);high=Math.max(high,__slime.position[1]);
      const a=attempts.at(-1);if(a&&a.index===r.index){if(r.busy)a.busy=r.busy;
      for(const s of __slime.latest.shots)if(s.phase==='active')a.closest=Math.min(a.closest??Infinity,Math.hypot(s.center[0]-r.beacon[0],s.center[2]-r.beacon[1]))}
      requestAnimationFrame(read)}read()}""")
      for i in range(p.evaluate('r.spec.actions.length')):
       if p.evaluate('distance()>.7'):
        p.locator('.dec-point').tap()
        p.wait_for_function("distance()<.5")
       if args.angles and i==2:shot('middle')
       for attempt in range(2):
        p.evaluate("()=>attempts.push({index:r.index,action:r.action,height:__slime.position[1]})")
        if p.evaluate('r.action')=='choose' and args.practice:p.locator('[data-keyc]').tap()
        else:p.locator('.dec-point').tap()
        p.wait_for_function("i=>r.index>i||r.end>=0||r.retry",arg=i)
        if not p.evaluate('r.retry'):break
        print('RETRY',name,p.evaluate('attempts.at(-1)'),flush=True)
       assert not p.evaluate('r.retry')
      if args.angles:
       p.wait_for_timeout(670)
       shot('finish')
      p.wait_for_function("__level.phase==='done'")
      report.update(p.evaluate('()=>({peak,shots,high,attempts,lane:r.lane,errors:r.errors})'))
     if level.split('-')[1].isalpha():
      p.wait_for_selector('dialog.mode-keepsake[open]')
      help(True)
     shot('done')
     data=p.evaluate("JSON.parse(localStorage.getItem('slimefable.web.save.v1'))")
     entry=next(x for x in days[level[:4]]['chapters']+days[level[:4]]['dailyModes'] if x['id']==level)
     key=entry.get('saveId',level)
     assert (key in data.get('completed',[]))!=args.practice and (key in data.get('souvenirs',[]))!=args.practice
     report['won']=True
    assert not issues,issues
    file.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
    (out/(name+'-error.jpg')).unlink(missing_ok=True)
    print('PASS',name,flush=True)
   except Exception as e:
    errors.append(name)
    try:
     shot('error')
     print('FAIL',name,str(e)[:240],issues[:3],p.evaluate("()=>[window.__level?.phase,document.querySelector('main')?.innerText?.slice(-220),window.r?.index,window.r?.busy,window.__slime?.position,window.distance?.()]"),flush=True)
    except Exception:print('FAIL',name,issues,flush=True)
   finally:c.close()
  browser.close()
 return errors
with concurrent.futures.ThreadPoolExecutor(args.threads) as pool:
 failed=sum(pool.map(run,[ids[i::args.threads] for i in range(args.threads)]),[])
print('TOTAL',len(ids),'FAILED',failed)
if failed:raise SystemExit(1)
