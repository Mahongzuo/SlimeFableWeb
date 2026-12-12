"""Build and inspect the offline model viewer without using the desktop."""
import subprocess,sys,shutil,zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[2]
out=root/'qa/evidence/reef-animals'
out.mkdir(parents=True,exist_ok=True)
shutil.copyfile(Path(__file__).with_name('index.html'),out/'index.html')
subprocess.run(['node','node_modules/esbuild/bin/esbuild','scripts/reef-animals/studio.ts','--bundle','--minify','--outfile='+str(out/'studio.js')],cwd=root,check=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True)
 p=b.new_page(viewport={'width':1260,'height':924})
 p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text[:1200]) if 'Shader Error' in m.text else None)
 p.goto((out/'index.html').as_uri())
 p.wait_for_selector('nav button')
 for i in range(9):
  p.locator('nav button').nth(i).click()
  p.wait_for_timeout(120)
  p.locator('#stage').screenshot(path=out/('study-'+str(i)+'.jpg'),quality=95)
  assert not errors,errors
 if '--draft' not in sys.argv:
  p.wait_for_function("document.querySelector('video').duration>9")
  p.evaluate('Promise.all([...document.images].map(i=>i.decode()))')
  assert p.locator('img').count()==16
  p.locator('#play').click()
  p.locator('#phase').fill('1.75')
  p.wait_for_timeout(120)
  assert p.locator('#elapsed').text_content() == '1.75 s'
  p.locator('#reset').click()
  assert p.locator('#phase').input_value() == '0'
  p.locator('#play').click()
  p.locator('nav button').nth(1).click()
  p.screenshot(path=out/'studio.jpg',quality=93)
  p.set_viewport_size({'width':390,'height':844})
  assert p.evaluate('document.body.scrollWidth<=innerWidth')
  p.locator('nav button').nth(2).click()
  p.wait_for_timeout(280)
  p.screenshot(path=out/'narrow.jpg',quality=88)
  assert not errors,errors
 b.close()
if '--draft' not in sys.argv:
 with zipfile.ZipFile(out/'reef-animals.zip','w',compression=zipfile.ZIP_DEFLATED) as z:
  for f in [out/'index.html',out/'studio.js',out/'swim.mp4',*out.glob('before-*.jpg'),*out.glob('after-*.jpg')]:z.write(f,f.name)
 with zipfile.ZipFile(out/'reef-animals.zip') as z:assert z.testzip() is None and len(z.namelist())==19
print('OK',flush=True)

