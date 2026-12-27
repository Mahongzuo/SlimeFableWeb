"""Isolated production smoke and route checks. No desktop input or pointer lock."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import argparse,json,threading,http.server,functools,runpy
root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence/october-journal'
out.mkdir(parents=True,exist_ok=True)
parser=argparse.ArgumentParser()
parser.add_argument('ids',nargs='*')
parser.add_argument('--dist',default='.cache/october-production')
parser.add_argument('--en',action='store_true')
parser.add_argument('--modes',action='store_true')
parser.add_argument('--walk',action='store_true')
parser.add_argument('--fleet',action='store_true')
parser.add_argument('--angles',action='store_true')
args=parser.parse_args()
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
http.server.ThreadingHTTPServer.request_queue_size=128
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(root/args.dist)))
if server.server_port==10080:
 previous=server
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(root/args.dist)))
 previous.server_close()
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/level.html?id='
assert (root/args.dist/'level.html').exists()
days=json.loads((root/'docs/level-catalog.json').read_text('utf8'))['days']
ids=[x['id'] for k,row in days.items() if k.startswith('10') for x in row['chapters']+row['dailyModes'] if x.get('playPath')]
assert len(ids)==187
failed=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader'])
 for id in (args.ids or ids):
  c=b.new_context(viewport={'width':1024,'height':650},has_touch=True,locale='en-US' if args.en else 'zh-CN')
  c.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
    localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low'}));""")
  p=c.new_page()
  p.set_default_timeout(95000)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  name=id+('-en' if args.en else '')
  def shot(label):
   p.screenshot(path=out/(name+'-'+label+'.jpg'),quality=84,timeout=30000)
  try:
   p.goto(url+id,wait_until='domcontentloaded')
   if not p.evaluate("document.querySelector('.gate-help-launch')"):
    try:p.wait_for_function("document.querySelector('.gate-help-launch')",timeout=20000)
    except Exception:
     if not any('Failed to fetch' in e for e in errors):raise
     errors.clear()
     p.reload(wait_until='domcontentloaded')
   p.wait_for_function("window.__slime?.ready && __slime.latest?.count>0 && document.querySelector('.gate-help-launch')")
   p.wait_for_function('(__level.stage?.time??2)>.63')
   meta=p.evaluate("""()=>({particles:__slime.latest.count,phase:__level.phase,art:!!__level.stage.scene.getObjectByName('october-mobile-fx'),build:document.querySelector('script[type=module]').src.split('/').pop()})""")
   assert meta['art'] or id=='1021-rpg',meta
   if args.ids:shot('play')
   state="""()=>[__level.phase,__level.game?.served,__level.board?.turn,__level.done?.size,__level.battle?.round,__level.view?.active,__level.state?.collected.filter(Boolean).length]"""
   def help(key):
    if key:p.keyboard.press('F1')
    else:p.locator('.gate-help-launch').tap()
    p.locator('#gate-help[open] summary').click()
    old=p.evaluate(state)
    ok=p.locator('#gate-help .gh-scroll').evaluate('e=>{e.scrollTop=e.scrollHeight;return e.querySelectorAll("li").length>=3&&e.scrollHeight-e.clientHeight-e.scrollTop<2}')
    assert ok and p.evaluate(state)==old,(old,p.evaluate(state))
    if not key and args.ids:shot('help')
    if key:p.keyboard.press('F1')
    else:p.locator('.gh-back').tap()
    assert not p.locator('#gate-help[open]').count()
   help(True)
   p.set_viewport_size({'width':390,'height':844})
   p.wait_for_timeout(280)
   if args.ids:shot('portrait')
   help(False)
   p.set_viewport_size({'width':1024,'height':650})
   if args.fleet and id=='1021-skirmish':
    p.evaluate('()=>{__slime.ctx.renderer.setPixelRatio(.48);__slime.ctx.renderer.shadowMap.enabled=false}')
    driver=runpy.run_path(str(root/'scripts/qa-january-legacy-fleet.py'))['DRIVER']
    p.evaluate(driver.replace("25000","60000"))
    def at(step):
     p.wait_for_function("v=>__level.progress.step===v",arg=step)
     print('ship',step,flush=True)
    def walk(path):
     p.evaluate('v=>followDeck(v)',path)
    def use():
     p.locator('[data-interact]').wait_for(state='visible')
     p.keyboard.press('f')
    def bell(idx):
     for n in range(12):
      if not p.evaluate("i=>__level.enemies[i].living",idx):return
      p.wait_for_function("()=>!!document.querySelector('.oct-bell:not([hidden]):enabled')||__level.phase!=='play'",timeout=16000)
      assert p.evaluate('__level.phase')=='play'
      if n%2:p.keyboard.press('g')
      else:p.locator('.oct-bell').tap()
      p.wait_for_timeout(120)
     raise AssertionError(idx)
    def station(label):
     p.locator(f'[data-station="{label}"]').wait_for()
     help(True)
     p.set_viewport_size({'width':390,'height':844})
     help(False)
     assert p.evaluate('__level.phase')=='station'
     shot(label)
     p.set_viewport_size({'width':1024,'height':650})
    at('orders')
    use()
    at('firstDeck')
    walk([[.24,.22],[.25,-.93]])
    bell(0)
    bell(4)
    at('winch')
    walk([[.20,.38],[4.18,.38],[4.18,7.45],[3.27,7.47]])
    use()
    station('signals')
    for n in range(2):p.locator('[data-station-next]').tap()
    p.wait_for_timeout(350)
    shot('signals-right')
    p.locator('[data-station-confirm]').tap()
    at('crossing')
    walk([[4.18,7.52],[15.45,7.50]])
    at('search')
    bell(1)
    walk([[16.12,7.05],[16.12,2.05],[18.72,1.60]])
    bell(5)
    use()
    at('guardian')
    walk([[17.47,.02],[16.94,-2.27],[16.93,-5.77]])
    bell(3)
    at('return')
    walk([[16.20,-2.5],[16.12,2.08],[16.14,7.44],[4.19,7.49],[4.2,.55],[3.38,.55],[3.38,4.2],[2.53,4.20]])
    use()
    station('chart')
    for piece,slot in [('nelson','north'),('collingwood','south')]:
     p.locator(f'[data-route-piece="{piece}"]').tap()
     if piece=='nelson':shot('match-piece')
     p.locator(f'[data-route-slot="{slot}"]').tap()
    at('complete')
    p.wait_for_function('__level.phase==="won"')
    meta['ship']=p.evaluate('__level.progress')
    shot('end')
   if args.angles:
    for view in ('low','far'):
     p.evaluate("""v=>{let s=__level.stage;if(__level.setView){__level.setView(v);return}
      if(!s.baseDraw)s.baseDraw=s.render.bind(s);
      s.render=(dt,a)=>{const [x,y,z]=a.position;const run=__level.spec.template==='runner';
        const d=v==='low'?4:14,h=v==='low'?1.19:11;
        s.camera.position.set(x+(run?-d:d*.49),y+h,z+(run?d*.42:d));
        s.camera.lookAt(x+(run?6:0),y+.68,z-(run?0:6));s.baseDraw(dt,a)}}""",view)
     p.wait_for_timeout(380)
     shot(view)
    p.evaluate("()=>{if(__level.setView)__level.setView('play');let s=__level.stage;if(s.baseDraw)s.render=s.baseDraw}")
   if args.modes:
    if id.endswith('match'):
     for turn in range(25):
      if p.evaluate('__level.phase')=='finale':break
      p.wait_for_function('__level.phase==="play" || __level.phase==="finale"')
      pair=p.evaluate('__level.hint()')
      if not pair:break
      for cell in pair:p.locator(f'[data-cell="{cell}"]').tap()
      p.wait_for_function('__level.phase!=="resolving"')
     p.locator('[data-match-keep]').wait_for()
     p.locator('[data-match-keep]').click()
    else:
     meta['actions']=p.evaluate("""async()=>{
       const l=__level,a=__slime,s=l.stage,events=[],wait=()=>new Promise(r=>setTimeout(r,20));
       const click=q=>{let b=document.querySelector(q);if(b&&!b.hidden&&!b.disabled){b.click();return true}return false};
       for(let i=0;i<200;i++){
         let n=l.done?3:10;
         if(l.game){
           if(l.phase==='wave')n=90;
           else if(['setup','interval'].includes(l.phase)){click('[data-suggest]');click('[data-action]');}
           else if(l.phase==='finale'||l.phase==='won')click('[data-action]');
           else break;
         }else if(l.battle){
           const b=l.battle;
           if(b.phase==='curtain')break;
           if(!click('.oct-follow')){
             if(b.phase==='warmup'&&!l.warmed)click('[data-guard]');
             else if(b.phase!=='duel')click('[data-act]');
             else if(b.cue==='open'){
               if(b.arena==='stage'&&b.route<0&&a.spread<.35)click('[data-guard]');
               else if(b.arena==='field'&&b.route<0)click('[data-dash]');
               else click('[data-hit]');
             }
           }
         }else{
           if(l.phase==='finale'||l.phase==='done')break;
           if(a.latest.shots.some(x=>x.phase==='separating'||x.phase==='flying'))n=3;
           else if(a.latest.shots.length>=4)click('[data-do=recall]');
           else click('.oct-follow');
         }
         const r=s.render;s.render=()=>{};
         try {for(let j=0;j<n;j++)l.step(.047);}finally{s.render=r}
         await wait();
         if(l.done)for(let tries=0;a.busy&&tries<35;tries++)await wait();
         if(i%6===0)events.push([l.phase,l.done?.size??l.battle?.round??l.game?.served,...a.position.map(v=>v.toFixed(1))]);
         if(l.game?.phase==='won'&&document.querySelector('.mode-keepsake[open]'))break;
       }
       return [l.phase,events.slice(-5)];
      }""")
     print(id,meta['actions'],flush=True)
     assert meta['actions'][0] in ('won','done','finale','curtain')
    shot('end')
   if args.walk:
    meta['walk']=p.evaluate("""async()=>{
     const l=__level,a=__slime,s=l.stage;
     let stamps=[],key='',k=0;
     for(let j=0;j<290;j++){
       const el=document.querySelector('.oct-note button'),text=el?.innerText;
       if(!el||l.phase!=='play')break;
       if(text!==key){key=text;stamps.push([key,...a.position.map(n=>n.toFixed(1))]);}
       if(!/停下|Stop/.test(text)&&k++%3===0&&!a.latest?.shots.some(x=>x.phase==='separating'||x.phase==='flying'))el.click();
       const render=s.render;s.render=()=>{};
       for(let i=0;i<6;i++)l.step(.04);
       s.render=render;await new Promise(r=>setTimeout(r,14));
       if(l.spec.mode==='relay')for(let tries=0;a.busy&&tries<25;tries++)await new Promise(r=>setTimeout(r,12));
     }
     return [l.phase,a.position,stamps.slice(-12),a.latest.count];
    }""")
    print(id,meta['walk'],flush=True)
    if id=='1001-1949' and meta['walk'][0]=='done':
     p.evaluate("()=>{const l=__level,s=l.stage,r=s.render;s.render=()=>{};for(let i=0;i<82;i++)l.step(.05);s.render=r;l.step(.02)}")
    shot('end')
    assert meta['walk'][0] in ['done','finale']
   assert not errors,errors
   (out/(name+'.json')).write_text(json.dumps(meta,ensure_ascii=False),'utf8')
   print(id,'ok',meta,flush=True)
  except Exception as e:
   failed.append(id);print(id,'FAIL',repr(e),errors,flush=True)
   try:print(p.evaluate('()=>[__level.phase,__level.progress,__slime.position,__level.done?.size,__level.life]'),flush=True)
   except Exception:pass
   try:shot('error')
   except Exception:pass
  finally:c.close()
 b.close()
server.shutdown()
assert not failed,failed
