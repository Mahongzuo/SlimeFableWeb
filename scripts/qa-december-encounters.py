"""Check the live December levels in a separate browser with pointer lock off."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence/december-encounters'
out.mkdir(exist_ok=True)
parser=argparse.ArgumentParser()
parser.add_argument('days',nargs='*',default=['1219','1231'])
parser.add_argument('--base',default='http://127.0.0.1:5180')
parser.add_argument('--english',action='store_true')
parser.add_argument('--chapters',action='store_true')
args=parser.parse_args()
failures=[]
catalog=json.loads((root/'docs/level-catalog.json').read_text(encoding='utf8'))['days']
with sync_playwright() as pw:
 browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader'])
 for day in args.days:
  row=catalog[day]
  for gate,item in enumerate(row['chapters']+row['dailyModes'],1):
   if args.chapters and gate>2:continue
   id=item['id']
   c=browser.new_context(viewport={'width':1024,'height':660},has_touch=True,locale='en-US' if args.english else 'zh-CN')
   c.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
    localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low'}));""")
   p=c.new_page()
   p.set_default_timeout(14000)
   errors=[]
   p.on('pageerror',lambda e:errors.append(str(e)))
   name=id+('-en' if args.english else '')
   try:
    p.goto(args.base+'/level.html?id='+id)
    p.wait_for_function("window.__slime?.ready && document.querySelector('.december-play') && document.querySelector('.gate-help-launch')")
    p.wait_for_function("(__level.stage?.time??__level.time??2)>1.3")
    if gate==4:p.wait_for_timeout(1600)
    def shot(s):p.screenshot(path=out/(name+'-'+s+'.jpg'),quality=88)
    shot('play')
    state="""()=>[__level.phase,__level.game?.diagnostics?.state.step,__level.board?.turn,__level.course?.done.size,__level.battle?.round,__level.game?.served]"""
    def help(key):
     old=p.evaluate(state)
     if key:p.keyboard.press('F1')
     else:p.locator('.gate-help-launch').tap()
     p.locator('#gate-help[open] summary').click()
     p.locator('#gate-help .gh-scroll').evaluate('e=>e.scrollTop=e.scrollHeight')
     if key:p.keyboard.press('F1')
     else:p.locator('.gh-back').tap()
     assert p.evaluate(state)==old
    help(True)
    if gate==3:
     p.locator('[data-pad="0"]').click()
     a,b=[p.locator(f'[data-pad="{i}"]').bounding_box() for i in (0,1)]
     p.mouse.move(a['x']+12,a['y']+12);p.mouse.down();p.mouse.move(b['x']+12,b['y']+12,steps=6);p.mouse.up()
     assert p.evaluate('!__level.game.towers[0] && !!__level.game.towers[1]')
    if gate==4:
     a,b=p.evaluate('__level.hint()')
     p.locator(f'[data-cell="{a}"]').click()
     assert p.locator(f'[data-cell="{b}"]').evaluate("n=>n.matches('.dec-swap,.dec-contact')")
     shot('swap')
     p.locator(f'[data-cell="{b}"]').click()
     p.wait_for_function('__level.board.turn===1 && __level.phase==="play"')
    if gate==5:
     p.keyboard.press('g')
     p.wait_for_function('__level.course.done.has(0)')
    if gate==6:
     z=p.evaluate('__slime.position[2]')
     p.keyboard.press('Shift')
     p.wait_for_function(f'__slime.position[2]<{z-.25}')
    if gate<3:
     p.keyboard.press('c')
     p.wait_for_function('__slime.spread>.5')
     assert p.evaluate('__slime.latest.count>0')
    if day in ('1219','1231'):
     for view in ['low','far','play']:
      p.evaluate("""v=>{if(__level.setView)__level.setView(v);else if(__level.battle){const s=__level.stage;window.orig??=s.render.bind(s);s.render=v==='play'?orig:(dt,a)=>{s.camera.position.fromArray(v==='low'?[3.6,1.75,5.85]:[7.8,10.8,16.6]);s.camera.lookAt(0,1,-4);orig(dt,a)}}else __level.game.diagnostics.state.view=v}""",view)
      p.wait_for_timeout(470)
      if view!='play':shot(view)
    p.set_viewport_size({'width':390,'height':844})
    p.wait_for_timeout(620)
    shot('phone')
    help(False)
    if gate<3:
     marker=p.locator('button.dec-point')
     st='__level.game.diagnostics.state'
     pin=p.evaluate('!!'+st+'.spec.pin')
     marker.tap()
     if pin:p.wait_for_function(st+'.pin')
     else:p.wait_for_function('''()=>{const [x,y,z]=__slime.position,s=__level.game.diagnostics.state;return [s.goal,s.alternative].some(q=>q&&Math.hypot(q[0]-x,q[1]-z)<.39)}''')
     if id in ('1219-2020','1231-1907'):
      p.wait_for_function("document.querySelector('.dec-point b').textContent==='F'")
      if id=='1219-2020':p.wait_for_function(st+'.zero')
      marker.tap()
      p.wait_for_function(st+'.step>0')
      shot('acted')
    assert not errors,errors
    print(name,'ok',flush=True)
   except Exception as e:
    failures.append(name)
    print(name,'FAIL',str(e)[:400],errors[:2],flush=True)
   finally:c.close()
 browser.close()
if failures:raise SystemExit(', '.join(failures))
