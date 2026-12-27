"""Play the January relay via the on-screen tag alone, including short-range handoff."""
import os,sys,json
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path(__file__).resolve().parents[1]/'qa/evidence/january-overhaul/clarity'
base=os.getenv('JAN_BASE','http://127.0.0.1:5180')
failed=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(headless=True,channel='chrome',args=['--enable-unsafe-swiftshader'])
 for day in sys.argv[1:] or ['0103','0106','0109']:
  c=b.new_context(viewport={'width':960,'height':600},locale='zh-CN',has_touch=True)
  c.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
   localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low'}));""")
  p=c.new_page()
  p.set_default_timeout(90000)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  try:
   p.goto(base+'/level.html?id='+day+'-skirmish',wait_until='domcontentloaded')
   p.wait_for_function('window.__slime?.ready && __level.phase==="play"')
   p.evaluate("""()=>{
    window.tags=[];
    const tag=document.querySelector('.dec-point');
    let next=0;
    function act(){
     if(__level.phase!=='play')return;
     requestAnimationFrame(act);
     const now=__level.course.elapsed;
     if(tag.hidden||now<next)return;
     next=now+.19;
     const title=tag.textContent;
     if(tags.at(-1)!==title)tags.push(title);
     if(!/等|保持/.test(title))tag.click();
    }
    act();
   }""")
   p.wait_for_function('__level.phase==="finale"')
   p.locator('.mode-keepsake[open]').wait_for()
   rec=p.evaluate("""()=>{
    const key=__level.spec.saveId+'-daily-',s=JSON.parse(localStorage.getItem('slimefable.web.save.v1'));
    return {tags,wins:s.life.records[key+'wins'],count:__level.done.size,launches:__level.course.launches,worker:__slime.workerErrors};
   }""")
   assert rec.get('wins')==1 and rec['count']==4 and not errors and not rec['worker'],(rec,errors)
   (out/(day+'-relay.json')).write_text(json.dumps(rec,ensure_ascii=False),encoding='utf8')
   print(day+'-skirmish WON',rec,flush=True)
  except Exception as exc:
   failed.append(day)
   print(day,'FAIL',str(exc)[:120],p.evaluate('window.tags?.slice(-10)'),errors,flush=True)
   p.screenshot(path=out/(day+'-relay-fail.jpg'))
  finally:c.close()
 b.close()
if failed:raise SystemExit(', '.join(failed))
