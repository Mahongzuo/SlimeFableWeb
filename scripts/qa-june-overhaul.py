"""Chrome headless only. Click actual controls. Advance game time without editing state."""
from pathlib import Path
import json, argparse, re
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence/june-overhaul'
out.mkdir(exist_ok=True,parents=True)
parser=argparse.ArgumentParser()
parser.add_argument('ids',nargs='*')
parser.add_argument('--base',default='http://127.0.0.1:5268')
parser.add_argument('--play',action='store_true')
parser.add_argument('--en',action='store_true')
parser.add_argument('--views',action='store_true')
parser.add_argument('--resume',action='store_true')
args=parser.parse_args()
catalog=json.loads((root/'docs/level-catalog.json').read_text(encoding='utf8'))['days']
ids=[e['id'] for k,d in catalog.items() if k.startswith('06') for e in d['chapters']+d['dailyModes'] if e.get('playPath')]
assert len(set(ids))==len(ids)==180
failed=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader','--disable-background-timer-throttling'])
 for id in ids:
  if args.ids and id not in args.ids and id[:4] not in args.ids:continue
  name=id+('-en' if args.en else '')
  path=out/(name+'.json')
  if args.resume and path.exists() and (not args.play or json.loads(path.read_text(encoding='utf8')).get('complete')):continue
  errors=[]
  c=b.new_context(viewport=dict(width=1080,height=680),has_touch=True,locale='en-US' if args.en else 'zh-CN',reduced_motion='reduce')
  c.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
   localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low'}))""")
  p=c.new_page()
  p.set_default_timeout(45000)
  p.on('pageerror',lambda e: errors.append(str(e)))
  def shot(s):p.screenshot(path=out/(name+'-'+s+'.jpg'),quality=87)
  def help(key):
   if key:p.keyboard.press('F1')
   else:p.locator('.gate-help-launch').tap()
   p.locator('#gate-help[open] summary').click()
   state='()=>[__level.phase,__level.game?.diagnostics?.state?.index,__level.game?.served,__level.board?.turn]'
   before=p.evaluate(state)
   assert p.locator('#gate-help .gh-scroll').evaluate('e=>{e.scrollTop=e.scrollHeight;return e.querySelectorAll("li").length>=3&&e.scrollHeight-e.clientHeight-e.scrollTop<2}')
   assert before==p.evaluate(state)
   if key:p.keyboard.press('F1')
   else:p.locator('#gate-help .gh-back').tap()
   assert p.locator('#gate-help[open]').count()==0
  def step(n):p.evaluate('n=>{for(let i=0;i<n;i++)__level.step(.05)}',n)
  def click(selector):
   p.locator(selector).first.tap(timeout=25000)
  try:
   p.goto(args.base+'/level.html?id='+id,wait_until='domcontentloaded')
   p.wait_for_function('window.__slime?.ready&&__slime.latest?.count>0&&document.querySelector(".gate-help-launch")&&__level.phase!=="intro"')
   p.wait_for_function('(__level.stage?.time??2)>1.3||__level.time>1.3')
   data=p.evaluate("""()=>({phase:__level.phase,mesh:__slime.latest.count,model:__level.stage.scene.children.find(x=>x.name.startsWith('june-'))?.userData.model,draws:__level.stage.renderer.info.render.calls,text:document.querySelector('main').innerText})""")
   assert data.get('model'),data
   if not id.endswith(('match','defense')):
    p.wait_for_function("__slime.grounded && __slime.position[1]>=-.05",timeout=20000)
    assert p.evaluate('!!__level.game.world.height')
   shot('play')
   help(True)
   p.set_viewport_size(dict(width=390,height=844));p.wait_for_timeout(330)
   shot('phone');help(False)
   if p.locator('.jan-chapter aside').count():
    assert p.locator('.jan-chapter aside').evaluate('e=>e.offsetHeight<innerHeight*.28'), 'Guide covers the field'
    assert p.locator('.jan-chapter aside').evaluate("""e=>{
      const bottom=e.getBoundingClientRect().bottom;
      return [...document.querySelectorAll('.jan-chapter footer button')].every(b=>{
        const r=b.getBoundingClientRect();
        return r.top>=bottom&&r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight
      })
    }"""), 'Guide overlaps an action'
   if args.play and args.en and p.locator('[data-keyq]').count():
    click('[data-keyq]')
   p.set_viewport_size(dict(width=1080,height=680));p.wait_for_timeout(240)
   if args.views:
    for view in ['low','far','play']:
     p.evaluate("v=>{if(__level.setView)__level.setView(v);else __level.game.diagnostics.state.view=v}",view)
     p.wait_for_timeout(920)
     if view!='play':shot(view)
   if args.play:
    if id.endswith('defense'):
     for w in range(6):
      click('[data-suggest]');click('[data-action]')
      p.evaluate("()=>{for(let i=0;i<420&&__level.phase==='wave';i++)__level.step(.11)}")
      assert p.evaluate('__level.phase') in ['interval','finale']
     p.wait_for_function("!document.querySelector('[data-action]').disabled")
     help(True);click('[data-action]');step(44);click('[data-action]')
    elif id.endswith('match'):
     for move in range(16):
      p.wait_for_function("['play','finale','lost'].includes(__level.phase)")
      if p.evaluate('__level.phase')=='finale':break
      click('[data-match-hint]');click('[data-demo="1"]');click('[data-demo="2"]')
     p.wait_for_selector('[data-match-keep]');click('[data-match-keep]')
    else:
     data['steps']=[]
     for i in range(10):
      p.wait_for_function("!__level.game.diagnostics.state.busy||__level.game.diagnostics.state.end>=0")
      if p.evaluate('__level.game.diagnostics.state.end>=0'):break
      p.wait_for_selector('.dec-point:visible')
      if not p.locator('.dec-point.lit').count():click('.dec-point')
      p.wait_for_selector('.dec-point.lit',timeout=25000)
      info=p.evaluate('()=>[__level.game.diagnostics.state.action,...__slime.position,__slime.latest.count]')
      if info[0]=='F':help(True)
      if args.en and info[0]=='F':p.keyboard.press('f')
      else:click('.dec-point')
      p.wait_for_timeout(190)
      info+=p.evaluate('()=>[__slime.latest.count,__slime.latest.shots.length,__slime.spread]')
      data['steps'].append(info)
      p.wait_for_function('i=>__level.game.diagnostics.state.index>i||__level.game.diagnostics.state.end>=0',arg=i,timeout=20000)
     p.wait_for_function("__level.phase==='done'")
    if id.split('-')[1].isalpha():
     p.wait_for_selector('.mode-keepsake[open]');help(False)
    shot('finish');data['complete']=True
   assert not errors,errors
   path.write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf8')
   print('PASS',name,flush=True)
  except Exception as e:
   failed.append(name);print('FAIL',name,str(e)[:450],errors[:3],flush=True)
   try:shot('fail');print(p.locator('body').inner_text(timeout=1000)[:280],flush=True)
   except Exception:pass
  finally:c.close()
  if len(failed)>=3:break
 b.close()
if failed:raise SystemExit('failed '+str(failed))
