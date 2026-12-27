"""Headless play by pressing the same markers and buttons shown to the player."""
import json,sys,re,os
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence/february-overhaul'
base=os.environ.get('FEB_BASE','http://127.0.0.1:5273')
days=json.loads((root/'docs/level-catalog.json').read_text(encoding='utf8'))['days']
ids=[c['id'] for d in sorted(days) if d.startswith('02') for c in days[d]['chapters']+days[d]['dailyModes']]
assert len(ids)==176
sample=['0201-1944','0201-1960','0201-defense','0201-match','0201-skirmish','0201-rpg','0203-1899','0204-1913','0207-1923','0208-2010','0217-rpg','0226-1915','0229-2008','0229-rpg']
if sys.argv[1:]:ids=sys.argv[1:]
failed=[]
sample+=['0221-1885','0204-rpg','0222-rpg']
fast=os.environ.get("FEB_FAST")=="1"
def test(batch):
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader'])
  for query in batch:
   id=query.split('&')[0]
   english='&en' in query or id not in sample and int(id[2:4])%2==0
   name=id+('-en' if english else '')+('-practice' if '&practice' in query else '')
   c=b.new_context(viewport={'width':1080,'height':668},reduced_motion='reduce',has_touch=True,locale='en-US' if english else 'zh-CN')
   c.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
    localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low'}));""")
   p=c.new_page()
   errors=[]
   p.on('pageerror',lambda e:errors.append(str(e)[:260]))
   p.set_default_timeout(60000)
   p.on('requestfailed',lambda req: print(id,req.failure,req.url,flush=True) if '/assets/' in req.url else None)
   def click(s):
    if fast and id not in sample:
     p.evaluate('s=>{const b=document.querySelector(s);if(!b||b.disabled||!b.getClientRects().length)throw Error(s);b.click()}',s)
    else:p.locator(s).first.click(timeout=8500)
   def shot(label):p.screenshot(path=out/(name+'-'+label+'.jpg'),quality=86,timeout=6500)
   def help(key):
    before=p.evaluate('()=>[__level.phase,__level.game?.diagnostics?.state.index,__level.board?.stage]')
    if key:p.keyboard.press('F1')
    else:click('.gate-help-launch')
    p.wait_for_selector('#gate-help[open]',timeout=3000)
    click('#gate-help summary')
    lines=p.evaluate("""()=>{const s=document.querySelector('.gh-scroll');s.scrollTop=s.scrollHeight;return [s.clientHeight,s.scrollHeight-s.scrollTop-s.clientHeight,document.querySelectorAll('#gate-help li').length]}""")
    assert lines[0]>0 and lines[1]<3 and lines[2]>=3,lines
    if id in sample and key and not p.locator('.mode-keepsake[open]').count():shot('help')
    if english:
     text=p.locator('#gate-help').inner_text()
     cn=[line for line in text.splitlines() if line.strip()!='彡' and re.search('[一-龥]',line)]
     if cn:print(name,'HAN',cn[:4],flush=True)
    if key:p.keyboard.press('F1')
    else:click('.gh-back')
    assert before==p.evaluate('()=>[__level.phase,__level.game?.diagnostics?.state.index,__level.board?.stage]')
   try:
    p.goto(base+'/level.html?id='+query,wait_until='domcontentloaded')
    p.wait_for_function("window.__slime?.latest?.count>0&&document.querySelector('.gate-help-launch')&&__level.phase!=='intro'")
    p.wait_for_timeout(40 if fast else 150)
    if id in sample:shot('play')
    if id=='0201-1944' and not fast:
     p.wait_for_timeout(720)
     h=p.evaluate('__slime.latest.radii[0][1]')
     p.keyboard.down('c')
     p.wait_for_function("h=>__slime.spread>.8&&__slime.latest.radii[0][1]<.87*h",arg=h,timeout=9000)
     print(name,'FLUID',h,p.evaluate('__slime.latest.radii[0][1]'),flush=True)
     shot('flat')
     p.keyboard.up('c')
     p.keyboard.press('c')
     p.wait_for_function("__slime.spread<.12",timeout=6500)
    if english:
     cn=[line for line in p.locator('main').first.inner_text().splitlines() if line.strip()!='彡' and re.search('[一-龥]',line)]
     if cn:print(name,'LIVE',cn[:4],flush=True)
    help(True)
    p.set_viewport_size({'width':390,'height':844})
    p.wait_for_timeout(60 if fast else 160)
    if id in sample:shot('phone')
    help(False)
    if id in sample and not fast:
     p.set_viewport_size({'width':1080,'height':668})
     for view in ['low','far','play']:
      p.evaluate("v=>{if(__level.setView)__level.setView(v);else __level.game.diagnostics.state.view=v}",view)
      p.wait_for_timeout(520)
      if view!='play':shot(view)
    elif int(id[2:4])%3:p.set_viewport_size({'width':910,'height':600})
    if id.endswith('defense'):
     for wave in range(6):
      if wave%2==0:click('[data-suggest]')
      click('[data-action]')
      assert p.evaluate('__level.phase')=='wave'
      p.evaluate("""()=>{for(let i=0;i<340&&__level.phase==='wave';i++)__level.step(.11)}""")
      assert p.evaluate('__level.phase')==('finale' if wave==5 else 'interval')
     p.wait_for_function("!document.querySelector('[data-action]').disabled")
     if id in sample:shot('finish')
     p.keyboard.press('f')
     p.wait_for_function("__level.phase==='won'")
     p.wait_for_function("!document.querySelector('[data-action]').disabled")
     click('[data-action]')
    elif id.endswith('match'):
     for turn in range(20):
      p.wait_for_function("['play','finale','lost'].includes(__level.phase)")
      if p.evaluate('__level.phase')=='finale':break
      if turn==0:click('[data-match-hint]')
      a,d=p.evaluate('__level.hint()')
      click('[data-cell="'+str(a)+'"]')
      if turn==0 and id in sample:shot('hint')
      click('[data-cell="'+str(d)+'"]')
     click('[data-match-keep]')
    else:
     if fast:
      p.evaluate("""async()=>{
       const g=__level.game,a=__slime,s=g.diagnostics.state;
       window.snap=()=>[s.index,s.action,a.position,s.goal,g.cue(a)?.key,a.spread,s.end];
       const stage=__level.stage,render=stage.render;
       // Skip intermediate GPU passes only. Input, clock, solver and hit tests remain active.
       stage.render=()=>{};
       try{
        for(let frame=0;frame<1100&&__level.phase==='play';frame++){
         if(frame%7===0&&s.end<0){
          const cue=g.cue(a);
          if(cue&&cue.key!=='…')document.querySelector('.dec-point').click();
         }
         __level.step(1/30)
         if((s.action==='pin'||s.action==='cast')&&a.worker&&a.busy)
           await new Promise(resolve=>a.worker.addEventListener('message',resolve,{once:true}));
        }
       }finally{stage.render=render;}
       __level.step(1/30)
      }""")
      assert p.evaluate('__level.phase')=='done',p.evaluate('snap()')
     else:
      p.evaluate("""()=>{
       const a=__slime,g=__level.game,s=g.diagnostics.state;
       window.snap=()=>[s.index,s.action,a.position,s.goal,g.cue(a)?.key,a.spread,s.end];
       let last=-1;
       function go(){
         if(__level.phase!=='play'||s.end>=0)return;
         requestAnimationFrame(go);
         const cue=g.cue(a),now=__level.stage.time;
         if(!cue||now-last<.19||cue.key==='…')return;
         const btn=document.querySelector('.dec-point');
         if(!btn||btn.hidden)return;
         last=now;btn.click();
       }
       go();
     }""")
     p.wait_for_function("__level.phase==='done'",timeout=37000)
    if not id.split('-')[1].isdigit():
     p.wait_for_selector('.mode-keepsake[open]')
     help(False)
    if id in sample:shot('won')
    save=p.evaluate("""()=>{const d=JSON.parse(localStorage.getItem('slimefable.web.save.v1'));return [d.completed,d.souvenirs,Object.keys(d.life.records)]}""")
    if 'practice' not in query:assert all(any(k.startswith(id) for k in row) for row in save[:2]),save
    else:assert not any(k.startswith(id) for k in save[0]) and any('practice' in k for k in save[2])
    assert not errors,errors
    print(name,'WON',flush=True)
   except Exception as e:
    failed.append(name)
    print(name,'FAIL',str(e)[:240],errors[:2],p.evaluate('window.snap?.()??window.__level?.phase'),flush=True)
    try:shot('failed')
    except Exception:pass
   finally:c.close()
  b.close()
workers=min(len(ids),int(os.environ.get('FEB_WORKERS',3)))
with ThreadPoolExecutor(max_workers=workers) as pool:list(pool.map(test,[ids[i::workers] for i in range(workers)]))
if failed:raise SystemExit('Failed '+', '.join(failed))
