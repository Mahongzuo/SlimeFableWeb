"""Reuse the January first-day drivers, routing all evidence into this run's directory."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from playwright.sync_api import sync_playwright
import sys,subprocess,re
root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence/january-overhaul'
base='http://127.0.0.1:5180'
def archives():
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader'])
  p=b.new_page(viewport={'width':720,'height':590},locale='zh-CN')
  p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
   if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low'}));""")
  for id in ('0101-shot','0101-trial'):
   p.goto(base+'/level.html?id='+id)
   p.wait_for_function('window.__slime?.ready&&window.__level')
   r=p.evaluate((root/'scripts/qa-world-drive.js').read_text(encoding='utf8'),id)
   assert r['realBody']>100
   assert p.evaluate("""()=>{const s=JSON.parse(localStorage.getItem('slimefable.web.save.v1')),k=__level.spec.saveId;
    return s.completed.includes(k)&&s.souvenirs.includes(k)&&s.life.records[k+'-daily-wins']===1}""")
   p.screenshot(path=out/(id+'-won.jpg'))
   print(id,'WON',flush=True)
  b.close()
 return 0
def drive(name):
 if name=='archives':return archives()
 path=root/('scripts/qa-jan01-'+name+'.py')
 source=path.read_text(encoding='utf-8-sig')
 source=re.sub(r"'qa'\s*/\s*'evidence'","'qa'/'evidence'/'january-overhaul'",source)
 source=source.replace('qa/evidence/jan01-','qa/evidence/january-overhaul/jan01-')
 # The launcher now enters play when the fluid becomes ready.
 for button in ['.jan-chapter [data-start]:enabled','[data-start]','[data-do=start]']:
  needle="page.locator('"+button+"').click()"
  source=source.replace(needle,"page.wait_for_function('window.__slime?.ready'); "+needle+" if page.locator('"+button+"').is_visible() else None")
 code='__file__='+repr(str(path))+'\n'+source
 with (out/('jan01-'+name+'.log')).open('w',encoding='utf8') as log:
  rc=subprocess.run([sys.executable,'-X','utf8','-c',code,'--base',base],stdout=log,stderr=log).returncode
 print(name,rc,flush=True)
 return rc
with ThreadPoolExecutor(max_workers=2) as pool:
 result=list(pool.map(drive,sys.argv[1:] or ['archives','seal','book','skirmish','rpg']))
 if any(result):raise SystemExit(1)
