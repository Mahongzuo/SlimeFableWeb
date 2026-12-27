"""Independent headless browser. No desktop or pointer lock. Run against a built preview."""
import argparse,json,time
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence/december-journal'
out.mkdir(parents=True,exist_ok=True)
args=argparse.ArgumentParser()
args.add_argument('--base',default='http://127.0.0.1:5180')
args.add_argument('--sweep',action='store_true')
args.add_argument('--mobile',action='store_true')
args.add_argument('--english',action='store_true')
args.add_argument('--play',action='store_true')
args.add_argument('--views',action='store_true')
args.add_argument('--all',action='store_true')
args.add_argument('ids',nargs='*')
opt=args.parse_args()
days=json.loads((root/'docs/level-catalog.json').read_text('utf8'))['days']
cases=[(r['id'],gate) for day,data in days.items() if day.startswith('12') for gate,r in enumerate(data['chapters']+data['dailyModes'],1)
       if opt.all or day in opt.ids or r['id'] in opt.ids]
assert cases
failed=[]
with sync_playwright() as pw:
 browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader'])
 for id,gate in cases:
  t=time.time()
  c=browser.new_context(user_agent=pw.devices['iPhone 13']['user_agent'] if opt.mobile else None,locale='en-US' if opt.english else 'zh-CN',viewport={'width':1100,'height':690},has_touch=True)
  c.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
  localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low'}));""")
  p=c.new_page()
  p.set_default_timeout(55000)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e.stack or e)[:350]))
  p.on('requestfailed',lambda req: print(req.url,req.failure,flush=True) if req.url.endswith('.js') else None)
  name=id+('-en' if opt.english else '')+('' if opt.mobile else '-desktop')
  stat={'id':id}
  def snap(tag):
   if opt.sweep:return
   p.screenshot(path=out/(name+'-'+tag+'.jpg'),quality=86)
  def help(key):
   state="""()=>[__level.phase,__level.game?.diagnostics?.state?.step,__level.board?.turn,__level.course?.done.size,__level.battle?.round,__level.game?.served]"""
   old=p.evaluate(state)
   if key:p.keyboard.press('F1')
   else:p.locator('.gate-help-launch').tap()
   p.locator('#gate-help[open] summary').click()
   p.locator('#gate-help .gh-scroll').evaluate('e=>e.scrollTop=e.scrollHeight')
   if opt.views and not key:snap('help')
   if key:p.keyboard.press('F1')
   else:p.locator('.gh-back').tap()
   assert old==p.evaluate(state)
  try:
   p.goto(opt.base+'/level.html?id='+id,wait_until='domcontentloaded')
   p.wait_for_function("window.__slime?.ready && window.__level && __slime.latest?.count>0 && document.querySelector('.december-journal.december-play .gate-help-launch')")
   if gate in (1,2,5,6):p.wait_for_selector('button.dec-point:visible')
   if gate==4:p.wait_for_selector('[data-demo="1"]')
   if not opt.sweep:p.wait_for_timeout(500)
   stat['surface']=p.evaluate('__slime.latest.count')
   stat['text']=p.locator('main').inner_text()[:350]
   snap('play')
   if not opt.sweep:help(True)
   if opt.views:
    for v in ['low','far','play']:
     p.evaluate("""v=>{if(__level.setView)__level.setView(v);else if(__level.battle||__level.spec.id==='1201-1948'){const s=__level.stage;window.orig??=s.render.bind(s);s.render=v==='play'?orig:(dt,a)=>{s.camera.position.fromArray(v==='low'?[3.6,1.75,5.85]:[7.8,10.8,16.6]);s.camera.lookAt(0,1,-4);orig(dt,a)}}else __level.game.diagnostics.state.view=v}""",v)
     p.wait_for_timeout(700)
     if v!='play':snap(v)
   if not opt.sweep:p.set_viewport_size({'width':390,'height':844})
   if not opt.sweep:p.wait_for_timeout(380)
   snap('phone')
   if not opt.sweep:help(False);stat['help']=True
   if gate==3:
    p.locator('[data-arrange]').tap()
    assert p.evaluate('__level.game.towers.slice(0,2).every(Boolean)')
   elif gate==4:
    p.locator('[data-demo="1"]').tap()
    p.locator('[data-demo="2"]').tap()
    p.wait_for_function('__level.board.turn>0')
   else:
    p.locator('button.dec-point').evaluate("""e=>{const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;if(!e.contains(document.elementFromPoint(x,y)))throw Error('covered '+document.elementFromPoint(x,y)?.outerHTML.slice(0,100));e.click()}""")
    if opt.play:
     stat['path']=p.evaluate("""async()=>{const l=__level,s=l.stage, a=__slime,btn=document.querySelector('button.dec-point'),trace=[];
      if(!s)return null;
      s.renderer.setAnimationLoop(null);
      const render=s.render.bind(s);s.render=()=>{};
      let spread=0;
      try{
       for(let i=0;i<230;i++){
         if(!a.mobileBody&&(i%2===0||l.course||l.game?.diagnostics?.state?.spec?.pin||l.spec?.id?.startsWith('1201-'))){
           await new Promise(r=>setTimeout(r,12));
         }
         for(let j=0;j<7;j++){l.step(.04);if(a.busy){for(let n=0;n<100&&a.busy;n++)await new Promise(r=>setTimeout(r,5))}spread=Math.max(spread,a.spread)}
         if(['done','lost'].includes(l.phase)||l.phase==='curtain'&&i>210||document.querySelector('dialog.season-plate[open]'))break;
         const k=btn.dataset.action;
         if(!btn.hidden&&btn.dataset.ready==='true'&&k!=='…'){btn.click();if(trace.at(-1)!==k)trace.push(k)}
       }
       const st=l.game?.diagnostics?.state;
       return {mobile:!!a.mobileBody,phase:l.phase,step:st?.step,round:l.battle?.round,hits:l.course?.done.size,pos:a.position,spread,trace:trace.slice(-24),hint:document.querySelector('aside')?.innerText};
      }finally{s.render=render;s.render(.016,a)}
     }""")
     p.wait_for_timeout(150 if opt.sweep else 750)
     snap('path')
     if p.locator('dialog.season-plate[open]').count():
      stat['plate']=True
      if not opt.sweep:help(False);stat['endingHelp']=True
      if id=='1201-1959':
       plate=p.locator('dialog.season-plate[open]')
       for symbol in ['←','←','↑','↑']:
        plate.get_by_role('button',name=symbol,exact=True).tap()
       plate.locator('button.season-main').tap()
       p.wait_for_function("document.querySelectorAll('dialog.season-plate[open] footer button').length===1")
       snap('joined')
       plate.locator('button.season-main').tap()
       p.wait_for_function("!document.querySelector('dialog.season-plate[open]')")
       stat['joined']=True
     assert stat.get('plate') or stat['path']['phase'] in ('done','curtain'),stat['path']
   assert not errors,errors
  except Exception as e:
   stat['error']=str(e)[:290]+str(errors[:2])
   failed.append(id)
   try:snap('issue')
   except Exception:pass
  finally:
   print(id,round(time.time()-t),stat.get('error') or stat.get('path','ok'),flush=True)
   (out/(('sweep-' if opt.sweep else '')+name+'.json')).write_text(json.dumps(stat,ensure_ascii=False,indent=2),'utf8')
   c.close()
 browser.close()
if failed:raise SystemExit(str(failed))
