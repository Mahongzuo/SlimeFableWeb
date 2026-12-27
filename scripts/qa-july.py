"""Isolated Chrome, no foreground automation, no pointer lock."""
import argparse,json,time,traceback
from pathlib import Path
from playwright.sync_api import sync_playwright
parser=argparse.ArgumentParser()
parser.add_argument('ids',nargs='*')
parser.add_argument('--base',default='http://127.0.0.1:5278')
parser.add_argument('--mobile',action='store_true')
parser.add_argument('--alternate',action='store_true')
parser.add_argument('--en',action='store_true')
parser.add_argument('--all',action='store_true')
parser.add_argument('--fast',action='store_true')
parser.add_argument('--resume',action='store_true')
args=parser.parse_args()
out=Path('qa/evidence/july-overhaul')
out.mkdir(exist_ok=True,parents=True)
days=json.loads(Path('docs/level-catalog.json').read_text(encoding='utf8'))['days']
ids=[i['id'] for day,d in days.items() if day.startswith('07') for i in d['chapters']+d['dailyModes']]
assert len(ids)==186
sample=['0701-2006','0701-1951','0701-defense','0701-match','0701-skirmish','0701-rpg','0703-1750','0706-match','0716-1969','0720-1969','0731-rpg','0731-1776']
items=args.ids or (ids if args.all else sample)
with sync_playwright() as w:
 b=w.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader','--mute-audio'])
 for code in items:
  name=code+('-alternate' if args.alternate else '')+('-mobile' if args.mobile else '')+('-en' if args.en else '')+('-fast' if args.fast else '')
  dst=out/(name+'.json')
  if args.resume and dst.exists():continue
  device={'user_agent':w.devices['iPhone 13']['user_agent'],'is_mobile':True} if args.mobile else {}
  context=b.new_context(viewport={'width':900,'height':580} if args.fast else {'width':1140,'height':740},has_touch=True,locale='en-US' if args.en else 'zh-CN',**device)
  context.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low'}));""")
  p=context.new_page();p.set_default_timeout(45000)
  errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  try:
   p.goto(args.base+'/level.html?id='+code,wait_until='domcontentloaded')
   p.wait_for_function("window.__slime?.ready&&__slime.latest?.count>0&&document.querySelector('.gate-help-launch')&&__level.phase!=='intro'")
   if args.alternate:
    assert code.endswith(('-skirmish','-rpg'))
    p.keyboard.press('q')
    if code.endswith('-rpg'):assert p.evaluate("__level.game.diagnostics.state.guard")
   def shot(label):
    p.screenshot(path=out/(name+'-'+label+'.jpg'),quality=88)
   def help(key):
    state="()=>[__level.phase,__level.game?.diagnostics?.state.index,__level.board?.turn,__level.game?.served]"
    before=p.evaluate(state)
    if key:p.keyboard.press('F1')
    else:p.locator('.gate-help-launch').tap()
    p.locator('#gate-help[open] summary').click()
    assert p.locator('#gate-help .gh-scroll').evaluate('e=>{e.scrollTop=e.scrollHeight;return e.querySelectorAll("li").length>=3&&e.scrollHeight-e.clientHeight-e.scrollTop<2}')
    if key:p.keyboard.press('F1')
    else:p.locator('.gh-back').tap()
    assert p.evaluate(state)==before and not p.locator('#gate-help[open]').count()
   if not args.fast:
    p.wait_for_function('(__level.stage?.time??2)>1.1')
    shot('play')
   report=p.evaluate("""()=>({particles:__slime.latest.count,mobile:!!__slime.mobileBody,phase:__level.phase,model:__level.game?.diagnostics?.state.page.model,ui:document.body.innerText})""")
   help(True)
   if not args.fast:
    for view in ['low','far','play']:
     p.evaluate("v=>{if(__level.setView)__level.setView(v);else __level.game.diagnostics.state.view=v}",view)
     p.wait_for_timeout(630)
     if view!='play':shot(view)
   p.set_viewport_size({'width':390,'height':844})
   help(False)
   if not args.fast:shot('phone')
   if report.get('model'):
    if not args.fast:
     p.locator('.dec-point').tap()
    report['run']=p.evaluate("""async quick=>{
      const l=__level,s=l.game.diagnostics.state,btn=document.querySelector('.dec-point'),a=__slime;
      const progress=[],render=l.stage.render;
      let spread=0,old=-1,shots=0;
      // Retain real body physics, inputs and camera. Skip redundant drawing during accelerated traversal.
      l.stage.render=()=>{};
      try{
       for(let i=0;i<680&&l.phase==='play';i++){
        if(old!==s.index){progress.push(s.action);old=s.index;}
        if(s.end<0&&!s.busy&&s.open&&i%4===0)btn.click();
        l.step(.041);
        spread=Math.max(spread,a.spread);shots=Math.max(shots,a.latest?.shots?.length||0);
        if(s.action==='g'&&s.busy&&a.worker){for(let w=0;w<80&&a.busy;w++)await new Promise(r=>setTimeout(r,5));}
        else if(i%10===9)await new Promise(r=>setTimeout(r,8));
       }
      }finally{l.stage.render=render;l.step(.03);}
      return {progress,spread,shots,phase:l.phase,index:s.index,action:s.action,goal:s.goal,pos:a.position,errors:s.errors};
    }""",args.fast)
    assert report['run']['phase']=='done',report['run']
    if args.alternate and code.endswith('-rpg'):assert report['run']['progress']==list('chbsf')
    if not args.fast:
     shot('finish')
     help(False)
   elif code.endswith('defense'):
    report['run']=p.evaluate("""()=>{
     const l=__level,g=l.game,setup=document.querySelector('[data-suggest]'),action=document.querySelector('[data-action]');
     for(let i=0;i<6;i++){
       setup.click();action.click();
       for(let n=0;n<620&&g.phase==='wave';n++)l.step(.095);
     }
     for(let n=0;n<140&&action.disabled;n++)l.step(.05);
     action.click();
     for(let n=0;n<45;n++)l.step(.05);
     action.click();return {phase:l.phase,wave:g.wave,served:g.served};
    }""")
    assert report['run']['phase']=='won',report['run']
    help(False)
   elif code.endswith('match'):
    for turn in range(22 if not args.fast else 1):
     if p.evaluate("__level.phase==='finale'"):break
     p.locator('[data-match-hint]').click()
     p.locator('[data-demo="1"]').click()
     p.locator('[data-demo="2"]').click()
     p.wait_for_function("['play','finale','lost'].includes(__level.phase)")
    report['run']=p.evaluate("()=>[__level.phase,__level.board.stage,__level.board.turn]")
    if not args.fast:
     assert report['run'][0]=='finale',report['run']
     p.locator('[data-match-keep]').click();help(False)
   assert not errors,errors
   dst.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
   print('PASS',code,report['run'],flush=True)
  except Exception as e:
   print('FAIL',code,str(e)[:470],errors[:3],flush=True)
   try:shot('problem')
   except Exception:pass
  finally:context.close()
 b.close()
