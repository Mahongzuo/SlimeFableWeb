from playwright.sync_api import sync_playwright
from pathlib import Path
import runpy,json
out=Path("qa/evidence/fairy-audio")
regions=json.loads(Path('src/audio/fairy-clips.json').read_text())
base="http://127.0.0.1:5190/level.html?id="
probe=runpy.run_path('scripts/qa-element-audio.py')['PROBE']
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome",headless=True,args=['--ignore-gpu-blocklist','--enable-unsafe-webgpu'])
 page=b.new_page(viewport={'width':1280,'height':780})
 page.add_init_script(probe)
 errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.set_default_timeout(65000)
 def keys():
  return [k for file,t,d in page.evaluate('notes') for k,(bank,at,dur) in regions.items() if file==bank+'.ogg' and abs(at-t)<.0001 and abs(dur-d)<.0001]
 page.goto(base+'0101-match',wait_until='domcontentloaded')
 page.wait_for_function("window.__slime?.ready")
 page.keyboard.press("Shift")

 page.evaluate("document.querySelector('[data-match-start]')?.click()")
 page.wait_for_timeout(500)
 pair=page.evaluate("()=>__level.hint?.()||[]")
 assert len(pair)==2
 for i in pair:
  page.locator('.ml-cell').nth(i).click(force=True)
  page.wait_for_timeout(240)
 page.wait_for_timeout(1900)
 report={'match':keys()}
 print(report,flush=True)
 page.goto(base+'1116-defense',wait_until='domcontentloaded')
 page.wait_for_function('window.__slime?.latest?.count>0')
 page.keyboard.press("Shift")
 page.evaluate("document.querySelector('[data-start]:enabled')?.click()")
 page.wait_for_function('__level.phase==="wave"')

 page.click('[data-speed]')
 tool=page.evaluate("""()=>Array.from(document.querySelectorAll('[data-tool]')).find(b=>['water','wind','fire','thunder','dark','physical'].includes(b.dataset.tool)&&!b.classList.contains('df-short')).dataset.tool""")
 page.click('[data-tool="'+tool+'"]')
 x,y=page.evaluate("()=>{const {x,y}=__level.cellScreen(__level.game.upcoming?.lane??2,2);return [x,y]}")
 page.mouse.click(x,y)
 page.wait_for_function("notes.some(n=>n[0]==='tower.ogg'&&n[1]==="+str(regions['impact'][1])+")",timeout=30000)
 report.update(tower=keys(),errors=errors)
 print(report)
 (out/'games.json').write_text(json.dumps(report,indent=2))
 assert 'pick' in report['match'] and 'swap' in report['match'] and {'deploy','impact'}<=set(report['tower']) and not errors
 b.close()
