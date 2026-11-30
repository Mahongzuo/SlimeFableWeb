"""Check whole-body framing in the real adoption panel in isolated headless Chrome."""
import argparse
import base64
import io
import json
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'qa/evidence'
FOUR = ('orange-tabby', 'lop-eared-rabbit', 'chick', 'duckling')
CANVAS = '.companion-book[open] .pet-preview'

def capture_bounds(page, species):
    canvas = page.locator(CANVAS)
    screenshot = canvas.evaluate("el=>el.toDataURL().split(',')[1]")
    image = Image.open(io.BytesIO(base64.b64decode(screenshot))).convert('RGBA')
    box = image.getchannel('A').point(lambda channel: 255 if channel >= 28 else 0).getbbox()
    assert box, f'{species} never rendered'
    width, height = image.size
    left, top, right, bottom = box
    margins = [left, top, width-right, height-bottom]
    assert min(margins) >= 3, (species, image.size, box, margins)
    assert max((right-left)/width, (bottom-top)/height) >= .33, (species, image.size, box)
    return {'canvas': image.size, 'model': box, 'margins': margins}

def wait_model(page, species):
    page.wait_for_function("""slug => {
      const p=window.__game?.companions, group=p?.model?.group;
      return group?.name==='dw-ranch-'+slug && group.children.some(child=>child.isGroup) &&
        p.root.querySelector('.pet-preview')?.height > 0;
    }""", arg=species)
    page.evaluate("()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))")

def run(browser, base, viewport, label):
    context = browser.new_context(viewport=viewport, device_scale_factor=1 if label=='portrait' else 1.5, has_touch=label=='portrait',
                                  is_mobile=label=='portrait')
    context.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      const canvasContext=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type, options){
        if(this.classList.contains('pet-preview')&&/^webgl/.test(type))
          return canvasContext.call(this,type,{...options,preserveDrawingBuffer:true});
        return canvasContext.call(this,type,options);
      };
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low',homeWeather:'clear',homeClockMinute:830}));""")
    page = context.new_page()
    errors = []
    page.on('pageerror',lambda error: errors.append(str(error)))
    page.goto(base,wait_until='domcontentloaded')
    page.wait_for_selector(CANVAS,timeout=160000)
    if label=='portrait':
        assert page.locator('.companion-book h2').evaluate("""el=>{
          const dialog=el.closest('dialog'), line=parseFloat(getComputedStyle(el).lineHeight);
          return el.getBoundingClientRect().height<=line+1 && dialog.scrollWidth<=dialog.clientWidth+1;
        }"""), 'portrait title or panel overflow'
    starters = page.locator('.species-list [data-action=select]').evaluate_all("els=>els.map(el=>el.value.slice(6))")
    assert len(starters)==10
    report = {}
    for name in starters:
        if label=='portrait' and name not in FOUR:
            continue
        page.locator(f'.species-list button[value=ranch-{name}]').click()
        wait_model(page,name)
        if name in FOUR:
            page.locator('.companion-book').screenshot(
                path=OUT/f'home-companions-starter-{label}-{name}.jpg',type='jpeg',quality=91)
        report[name] = [capture_bounds(page,name)]
        if name in ('chick','duckling') and label=='desktop':
            # Check the later preview actions, after the camera's first fit.
            page.wait_for_timeout(4350)
            report[name].append(capture_bounds(page,name))
            page.wait_for_timeout(3000)
            report[name].append(capture_bounds(page,name))
    if label=='desktop':
        page.locator('.species-list button[value=ranch-chick]').click()
        wait_model(page,'chick')
        page.set_viewport_size({'width':535,'height':590})
        page.evaluate("()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))")
        report['chick-resized'] = capture_bounds(page,'chick')
    assert not errors, errors
    context.close()
    return report

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--base',default='http://127.0.0.1:5180/')
    args=parser.parse_args()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        report={
            'desktop':run(browser,args.base,{'width':1060,'height':690},'desktop'),
            'portrait':run(browser,args.base,{'width':390,'height':765},'portrait'),
        }
        (OUT/'home-companions-starter-framing.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
        print(json.dumps(report,separators=(',',':')),flush=True)
        browser.close()
