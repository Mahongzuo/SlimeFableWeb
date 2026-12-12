"""Check the invite against the projected, skinned silhouettes in a private browser."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parents[1] / 'qa' / 'evidence'
MEASURE = """id=>{
  const a=f.npcs.get(id).actor,c=g.app.camera,v=a.root.position.clone();
  const el=document.querySelector('#game-ui .prompt'),r=el.getBoundingClientRect();
  const head=v.fromArray(g.focus.spot.promptAnchor());
  const x=(1+head.project(c).x)*innerWidth/2;
  let top=Infinity;
  a.rig.model.traverseVisible(o=>{
    if(!o.isMesh||o.name.endsWith('_ink'))return;
    for(let i=0;i<o.geometry.attributes.position.count;i++){
      o.getVertexPosition(i,v);
      top=Math.min(top,(1-o.localToWorld(v).project(c).y)*innerHeight/2);
    }
  });
  const hit=[r.left+12,r.right-12].every(x=>el.contains(document.elementFromPoint(x,r.top+r.height/2)));
  return {gap:top-r.bottom-11,drift:Math.abs(x-r.left-r.width/2),top:r.top,hit,
    visible:r.width>0&&r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,
    cropped:el.classList.contains('prompt-cropped'),height:innerHeight};
}"""


def inspect(page, actor, name, width, height, arm, pitch, distance, cropped=False):
    page.set_viewport_size(dict(width=width, height=height))
    page.evaluate("""([id,arm,pitch,d])=>{
      const [x,y,z]=f.locations.get(id);
      s.arm=arm;s.yaw=0;s.pitch=pitch;s.teleport([x,y,z+d]);
    }""", [actor, arm, pitch, distance])
    page.wait_for_function("id=>g.focus?.spot?.id==='invite-'+id", arg=actor)
    page.wait_for_function("Number(getComputedStyle(document.querySelector('#game-ui .toast')).opacity)<.02")
    page.wait_for_timeout(700)
    stats = page.evaluate(MEASURE, actor)
    # A daily clearing can shorten the camera arm against terrain. Pull back
    # until the full label fits, without changing the angle under test.
    if name in ('detail', 'low'):
        for step in range(1, 7):
            if not stats['cropped']:
                break
            page.evaluate("arm=>{s.arm=arm}", arm + step * .25)
            page.wait_for_timeout(550)
            stats = page.evaluate(MEASURE, actor)
    print(actor, name, stats, flush=True)
    page.screenshot(path=OUT / f'island-invite-{actor}-{name}.jpg', quality=91)
    assert stats['visible'] and stats['hit'] and stats['top'] >= 0 and stats['drift'] < 2
    assert stats['cropped'] == cropped
    assert stats['top'] > height / 2 if cropped else stats['gap'] > 0


def compare_night(page, actor, tag=''):
    page.evaluate("""id=>{
      const a=f.npcs.get(id).actor;
      window.materials=[];
      a.rig.model.traverseVisible(o=>{
        if(o.isMesh&&!o.name.endsWith('_ink'))materials.push(o.material.uniforms);
      });
      const sun=g.app.ctx.U.uDaylight;
      if(!materials.length||sun.value!==1||materials.some(u=>u.daylight!==sun))throw Error('daylight link');
      g.app.director.setTime(22*60);
    }""", actor)
    page.wait_for_function('materials.every(u=>u.daylight.value===0)')
    page.wait_for_timeout(600)
    # Recreate the old constant gain on the characters only, leaving the sky at night.
    for name, link in [('unclamped', '{value:1}'), ('night', 'g.app.ctx.U.uDaylight')]:
        page.evaluate('for(const u of materials)u.daylight='+link)
        page.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
        page.screenshot(path=OUT / f'island-invite-{actor}-{tag}{name}.jpg', quality=94)
    page.evaluate('g.app.director.setTime(930)')
    page.wait_for_function('materials.every(u=>u.daylight.value===1)')


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True, args=['--ignore-gpu-blocklist'])
    detail = '--detail' in sys.argv
    page = browser.new_page(has_touch=not detail)
    page.set_default_timeout(90000)
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium',
        homeWeather:'clear',homeClockMinute:930,meta:{createdAt:1777777777700},selectedDay:'0101'}));""")
    errors = []
    page.on('pageerror', lambda e: (errors.append(str(e)), print(str(e)[:200], flush=True)) if len(errors)<5 else None)
    page.on('console', lambda m: errors.append(m.text[:500]) if 'Shader Error' in m.text else None)
    base = next((arg for arg in sys.argv if arg.startswith('http')), 'http://127.0.0.1:5180')
    page.goto(base.rstrip('/') + '/?date=0101', wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.ready&&__game.state==='play'", timeout=120000)
    page.evaluate("""window.g=__game;window.s=__slime;window.f=g.forms;
        document.querySelector('dialog[open] [data-action=close]')?.click()""")
    print(page.evaluate("Array.from(document.scripts,s=>s.src).find(u=>u.includes('/home-'))"), flush=True)
    page.wait_for_function('f.locations.size===3')
    if detail:
        page.evaluate("g.graphics.set('high')")
    for actor in ['guardian', 'phoebe', 'florolo']:
        if detail:
            inspect(page, actor, 'detail', 1587, 1040, 2.3, -.09, 1.85)
            compare_night(page, actor, 'detail-')
            inspect(page, actor, 'low', 1587, 1040, 1.5, -.26 if actor=='phoebe' else -.18, 1.95)
            continue
        inspect(page, actor, 'normal', 1280, 800, 4.8, .10, 2.7)
        inspect(page, actor, 'near', 1280, 800, 3.1, .05, 1.6)
        compare_night(page, actor)
        page.keyboard.press('f')
        page.locator('.form-tiers').wait_for()
        page.keyboard.press('Escape')
        page.locator('.form-tiers').wait_for(state='hidden')
    if not detail:
        inspect(page, 'guardian', 'portrait', 390, 844, 4.8, .10, 2)
        inspect(page, 'guardian', 'landscape', 844, 390, 4.8, .10, 2)
        inspect(page, 'guardian', 'close', 1280, 800, 2.1, .17, 2, True)
        # A moving head never guarantees two consecutive identical DOM rectangles.
        box = page.locator('#game-ui .prompt').bounding_box()
        page.touchscreen.tap(box['x'] + box['width']/2, box['y'] + box['height']/2)
        page.locator('.form-tiers').wait_for()
    assert not errors, errors
    browser.close()
