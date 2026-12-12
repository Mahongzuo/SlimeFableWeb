"""Confirm local file access, all five poses and filters with the network disabled."""
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(__file__).resolve().parents[2]/'qa/evidence/living-world'
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True)
 p=b.new_page(viewport={'width':1300,'height':810})
 p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
 p.route("https://**/*",lambda r:r.abort())
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto((out/'index.html').as_uri())
 p.wait_for_function('document.querySelectorAll("#pair img").length===2')
 p.evaluate('()=>Promise.all([...document.querySelectorAll("#pair img")].map(i=>i.decode()))')
 p.screenshot(path=out/'album.jpg',quality=90)
 p.click('#changed')
 assert p.locator('#count').inner_text()=='198 / 444'
 p.click('#clear')
 for key in ['grade','family','work','area']:
  p.locator('#'+key).select_option(index=1)
  assert p.locator('aside button').count()>0
  p.click('#clear')
 for i in range(5):
  p.locator('#views button').nth(i).click()
  p.evaluate('()=>Promise.all([...document.querySelectorAll("#pair img")].map(i=>i.decode()))')
 p.locator('#views button').nth(5).click()
 p.wait_for_function("document.querySelector('canvas')?.width===320")
 p.wait_for_timeout(300)
 first=p.locator('#pair canvas').screenshot()
 p.wait_for_timeout(375)
 assert first!=p.locator('#pair canvas').screenshot()
 p.locator('#views button').nth(4).click()
 p.click('#flat')
 assert p.locator('#grid button').count()==48
 p.click('#pgnext')
 p.locator('#grid button[data-i="60"]').click()
 assert p.locator('#title').inner_text()=='胡蜂'
 p.click('#colour')
 p.select_option('#pose','1')
 p.locator('#grid button[data-i="66"]').click()
 assert p.locator('#title').inner_text()=='蝉'
 p.fill('#query','116')
 assert p.locator('#title').inner_text()=='路氏双髻鲨'
 p.fill('#query','squirrel')
 p.keyboard.press('Tab')
 p.click('#next')
 p.set_viewport_size({'width':390,'height':844})
 p.screenshot(path=out/'album-narrow.jpg',quality=89)
 assert p.evaluate('document.body.scrollWidth<=innerWidth')
 for i in range(0,444,12):
  p.evaluate("""async start=>{
    const jobs=[]
    for(let i=start;i<Math.min(start+12,444);i++)for(let v=0;v<5;v++)for(const side of ['before','after']){
      const img=new Image();img.src=side+'/'+i+'-'+v+'.webp';jobs.push(img.decode())
    }
    for(let i=start;i<Math.min(start+12,444);i++){
      const img=new Image();img.src='after/'+i+'-motion.webp';jobs.push(img.decode())
    }
    await Promise.all(jobs)
  }""",i)
 assert not errors,errors
 print("All 4440 fixed views + 444 animation sheets decode, desktop and mobile filters checked.")
 b.close()

