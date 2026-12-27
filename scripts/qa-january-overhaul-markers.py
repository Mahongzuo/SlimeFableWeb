"""Follow in-world action prompts without moving the avatar or advancing game state directly."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from concurrent.futures import ThreadPoolExecutor
import json,sys
root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence/january-overhaul'
days=json.loads((root/'docs/level-catalog.json').read_text(encoding='utf8'))['days']
ids=[e['id'] for d in sorted(days) if '0102'<=d<='0131' for e in days[d]['chapters']+days[d]['dailyModes'] if e.get('kind') in (None,'rpg') or e.get('kind')=='skirmish' and d>='0111']
if sys.argv[1:]:ids=sys.argv[1:]
else:assert len(ids)==113,len(ids)
def play(batch):
 failed=[]
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader'])
  for id in batch:
   c=b.new_context(viewport={'width':960,'height':600},has_touch=True,locale='zh-CN')
   c.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
   localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low'}));""")
   p=c.new_page()
   errors=[]
   p.on('pageerror',lambda e:errors.append(str(e)))
   p.set_default_timeout(17000)
   try:
    p.goto('http://127.0.0.1:5180/level.html?id='+id)
    p.wait_for_function('window.__slime?.ready && __level.phase==="play"')
    p.evaluate("""()=>{
      const game=__level.game,s=game.diagnostics.state,a=__slime;
      const press=code=>{dispatchEvent(new KeyboardEvent('keydown',{code}));dispatchEvent(new KeyboardEvent('keyup',{code}))};
      let last=-1, signature='',goal='',t=0;
      window.progress=()=>[s.index??s.step,s.action??s.story,s.mask,s.count,game.cue(a)?.key,a.position.map(v=>+v.toFixed(2)),s.goal,s.hint?.[0],s.flat,s.charge];
      function step(){
        if(__level.phase!=='play'||s.end>=0)return;
        requestAnimationFrame(step);
        const now=__level.stage.time,c=game.cue(a);
        if(!c||now-last<.13)return;
        last=now;
        const k=c.key,pt=c.point,d=Math.hypot(pt[0]-a.position[0],pt[1]-a.position[2]);
        const sig=JSON.stringify([s.index??s.step,pt,s.count,s.mask,k]);
        if(signature!==sig){signature=sig;t=now;}
        if(k==='G'&&!c.meter&&d<4.07||k==='Shift'&&d<3.08){
          document.querySelector('.dec-point').click();return;
        }
        if(d>.38){document.querySelector('.dec-point').click();return;}
        if(k==='➜'||k==='…')return;
        if(k==='↑'||k.startsWith('↑ ')){
          if(a.grounded&&a.spread<.27&&(!c.meter||c.ready))press('Space');return;
        }
        if(c.meter&&!c.ready&&k!=='C'){
          if(['slides','lever','classroom'].includes(s.story)){
            const [v,lo,hi]=c.meter;
            if((v<lo)!==(s.side===1&&s.story!=='slides')!==s.flat&&now-t>.28)press('KeyC');
          }
          return;
        }
        document.querySelector('.dec-point').click();
      }
      step()
    }""")
    p.wait_for_function('__level.phase==="done"',timeout=38000)
    p.keyboard.press('F1')
    p.locator('#gate-help[open] summary').click()
    p.keyboard.press('F1')
    assert not errors,errors
    print(id,'WON',flush=True)
   except Exception as e:
    print(id,'FAIL',str(e)[:125],p.evaluate('window.progress?.()'),errors[:1],flush=True)
    failed.append(id)
    p.screenshot(path=out/(id+'-cue-check.jpg'))
   finally:c.close()
  b.close()
 return failed
with ThreadPoolExecutor(max_workers=3) as pool:
 failed=sum(pool.map(play,[ids[i::3] for i in range(3)]),[])
if failed:raise SystemExit(', '.join(failed))
