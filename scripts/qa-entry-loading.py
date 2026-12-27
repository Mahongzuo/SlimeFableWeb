"""Run against the production preview, in an isolated headless profile."""
from pathlib import Path
import subprocess
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
shots = root / 'qa/evidence/entry-loading'
shots.mkdir(parents=True, exist_ok=True)
base = 'http://127.0.0.1:5180/'

def session(browser, width, height, lang, reduce=False, **options):
    p = browser.new_page(viewport={'width': width, 'height': height}, locale=lang,
                         has_touch=width < height, reduced_motion='reduce' if reduce else 'no-preference', **options)
    p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
        window.steps=[];
        new MutationObserver(records=>{
          for (const r of records) if(r.target.matches('#sf-entry progress'))
            steps.push(r.target.value)
        }).observe(document,{subtree:true,attributes:true,attributeFilter:['value']});""")
    return p

def frame(p, name, art, title):
    p.wait_for_function("""art=>document.querySelector('#sf-entry h1.illustrated') &&
       [...document.querySelectorAll('#sf-entry img')].every(i=>i.naturalWidth) &&
       document.querySelector('#sf-entry picture img').currentSrc.endsWith(art+'.webp')""", arg=art)
    p.wait_for_timeout(800)
    assert p.locator('#sf-entry h1').inner_text().strip() == title
    assert p.evaluate("""()=>{
      const box=s=>document.querySelector('#sf-entry '+s).getBoundingClientRect();
      return box('header').bottom < innerHeight*.36 && box('section').top>innerHeight*.7 &&
        box('section').bottom<=innerHeight && box('section').left>0;
    }""")
    p.screenshot(path=shots/(name+'.jpg'), quality=92)

def playable(p):
    p.wait_for_function("""window.__slime?.ready && window.__game?.state==='play' &&
        !document.querySelector('#sf-entry')""", timeout=150000)
    print('started',p.evaluate("""()=>[document.querySelector('script[type=module]').src,
          steps,performance.getEntriesByType('mark').filter(m=>m.name.startsWith('sf-')).map(m=>m.name)]"""))
    assert p.evaluate('[2,3,4].every(x=>steps.includes(x))')

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True, args=[
        '--disable-pointer-lock','--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
    # Hold the entry page at the first milestone without modifying its HTML or CSS.
    home = '**/assets/home-*.js'
    p = session(browser,1440,900,'zh-CN')
    p.route(home,lambda r:r.fulfill(body='',content_type='application/javascript'))
    p.goto(base)
    frame(p,'desktop','wide','史莱姆寓言')
    assert p.evaluate("document.querySelector('#sf-entry svg').getAnimations().length===1")
    for w,h in [(2560,1080),(1024,768),(820,900),(844,390),(360,800)]:
        p.set_viewport_size({'width':w,'height':h})
        p.wait_for_timeout(120)
        assert p.locator('#sf-entry header').bounding_box()['y'] > 0
        if w==2560:
            frame(p,'ultrawide','wide','史莱姆寓言')
        if w==360:
            frame(p,'phone-zh','portrait','史莱姆寓言')
    p.close()

    p = session(browser,390,844,'en-US',True)
    p.clock.install()
    p.route(home,lambda r:r.fulfill(body='',content_type='application/javascript'))
    p.goto(base)
    frame(p,'phone','portrait','Slime Fable')
    assert p.evaluate("!document.querySelector('#sf-entry').getAnimations({subtree:true}).length")
    assert p.locator('#sf-entry button').is_hidden()
    p.clock.fast_forward(21000)
    p.locator('#sf-entry button').wait_for()
    p.unroute(home)
    game = '**/assets/game-*.js'
    p.route(game,lambda r:r.abort())
    p.get_by_role('button',name='Reload').click()
    p.get_by_text('Could not enter Dew Harbor. Please reload.').wait_for()
    frame(p,'retry','portrait','Slime Fable')
    p.unroute(game)
    p.get_by_role('button',name='Reload').click()
    playable(p)
    p.close()

    p = session(browser,1280,720,'zh-CN',record_video_dir=root/'.cache/entry-loading',
                record_video_size={'width':1280,'height':720})
    p.goto(base.replace('5180','5190'),wait_until='commit')
    playable(p)
    video = p.video
    p.close()
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',str(video.path()),'-an',
                    '-c:v','libx264','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',
                    str(shots/'opening.mp4')],check=True)
    video.delete()
    browser.close()
