"""Production browser regression for the moat, local recovery and element controls."""
import argparse
import importlib.util
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('cangque_setup', ROOT / 'scripts/qa-cangque-interactions.py')
qa = importlib.util.module_from_spec(spec)
spec.loader.exec_module(qa)


def move(page, frames):
    page.keyboard.down('w')
    page.evaluate('frames=>islandQA.tick(frames)', frames)
    page.keyboard.up('w')


def shore(page):
    samples = page.evaluate("""()=>{
      const w=islandQA,s=w.s,z=w.offset+198,x=-14;
      const bank=s.world.cast([x,6,z+1],[x,6,z-1],0);
      const arch=s.world.moveCapsule([-10,5.98,w.offset+202.5],[20,0,0],.22,.52);
      const check=(q)=>({bed:s.world.terrain(...q),level:s.world.fluid(...q),map:w.i.inlandLevel(...q)});
      return {bank,arch,wet:check([x,z+.06]),dry:check([x,z-.06])};
    }""")
    assert abs(samples['wet']['bed']-2.62) < .001 and samples['wet']['level'] == samples['wet']['map'] == 6.12, samples
    assert abs(samples['dry']['bed']-9.62) < .001 and samples['dry'].get('map') is None, samples
    assert samples['bank'] and abs(samples['bank']['point'][2]-(qa.OFFSET+198)) < .03, samples
    assert not samples['arch']['squeezed'] and samples['arch']['position'][0] > 9.9, samples
    page.evaluate("""()=>{
      const w=islandQA;w.place(-14,w.offset+195,9.66);w.s.yaw=Math.PI;w.tick(15);
    }""")
    move(page, 155)
    entered = page.evaluate("()=>({p:__slime.position.slice(),safe:__slime.lastWalkable,swim:__slime.swimming})")
    assert entered['swim'] and abs(entered['p'][1]-5.98) < .04, entered
    assert entered['safe'][2] < qa.OFFSET+198-.15, entered
    page.evaluate('__slime.yaw=0')
    move(page, 160)
    blocked = page.evaluate("()=>({p:__slime.position.slice(),safe:__slime.lastWalkable,swim:__slime.swimming})")
    assert blocked['swim'] and blocked['p'][2] > qa.OFFSET+198.17, blocked
    assert blocked['safe'] == entered['safe'], (entered, blocked)
    x, y, z = blocked['p']
    qa.shot(page, 'water', [x-4.4,y+2.1,z+6.7], [x+3,y+1.1,z-.5], 'cangque-moat-rescue')
    restored = page.evaluate("""()=>{
      const w=islandQA,s=w.s,checkpoint=s.lastWalkable.slice();
      s.teleport([-14,0,w.offset+201]);s.grounded=false;const generation=s.generation;
      w.tick(1);
      return {checkpoint,p:s.position.slice(),generation:s.generation-generation,swim:s.swimming};
    }""")
    assert restored['generation'] == 1 and not restored['swim'], restored
    assert abs(restored['p'][1]-restored['checkpoint'][1]-.04) < .001, restored
    assert restored['p'][::2] == restored['checkpoint'][::2], restored
    x, y, z = restored['p']
    qa.shot(page, 'bank', [x-4,y+2.4,z+4], [x+4,y+.3,z+.2], 'cangque-moat-rescue')
    qa.shot(page, 'overview', [x-25,y+19,z+24], [0,y-1,z+8], 'cangque-moat-rescue')
    return {'samples': samples, 'entered': entered, 'wall': blocked, 'restored': restored}


def angled_bank(page):
    return page.evaluate("""async ()=>{
      const w=islandQA,s=w.s;
      // A render edge in the garden lake, oblique to both grid axes.
      const ax=204,az=-111,bx=230,bz=-132;
      const x=(ax+bx)/2,z=w.offset+(az+bz)/2,len=Math.hypot(bx-ax,bz-az);
      const nx=-(bz-az)/len,nz=(bx-ax)/len;
      await w.stream(x,z);
      const near=[x+nx*.08,z+nz*.08],far=[x-nx*.08,z-nz*.08];
      const wet=q=>w.i.inlandLevel(...q)===6.12;
      if(wet(near)===wet(far))throw Error('斜岸两侧水域相同');
      const water=wet(near)?near:far,dry=wet(near)?far:near;
      const wb=s.world.terrain(...water),db=s.world.terrain(...dry);
      const hit=s.world.cast([water[0],6,water[1]],[dry[0],6,dry[1]],0);
      if(Math.abs(wb-2.62)>.001||Math.abs(db-9.62)>.001||!hit||Math.abs(hit.point[1]-6)>.001)
        throw Error(JSON.stringify({water,dry,wb,db,hit}));
      return {wb,db,hit};
    }""")


def keys(page):
    buttons = page.locator('.slime-hud:not([hidden]) .el')
    labels = buttons.evaluate_all("nodes=>nodes.map(n=>[n.querySelector('kbd').textContent,n.querySelector('span').textContent])")
    assert labels == [[str(i+1), name] for i,name in enumerate('风火水雷物暗')], labels
    for i, element in enumerate([1,2,0,3,5,4], 1):
        page.evaluate('__slime.skills.step(1.1)')
        page.keyboard.press(str(i))
        assert page.evaluate('__slime.element') == element, (i, element)
    page.set_viewport_size({'width': 436, 'height': 820})
    page.evaluate('__slime.skills.step(1.1)')
    buttons.filter(has_text='风').tap()
    assert page.evaluate('__slime.element') == 1
    page.set_viewport_size({'width': 1080, 'height': 660})
    return labels


def chapter_keys(page, base):
    page.goto(base.rstrip('/')+'/level.html?id=0102-1963',wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.ready && (window.__level?.phase==='play' || document.querySelector('[data-start]:enabled'))",timeout=45000)
    if page.evaluate("__level.phase!=='play'"):
        page.locator('[data-start]:enabled').click()
    assert page.evaluate('__slime.element')==1
    page.keyboard.press('3')
    assert page.evaluate('__slime.element')==0
    page.keyboard.press('F1')
    help_panel=page.locator('#gate-help[open]')
    help_panel.wait_for()
    help_panel.locator('summary').click()
    assert '水（3）' in help_panel.inner_text() and '风（1）' in help_panel.inner_text()
    page.keyboard.press('Escape')
    help_panel.wait_for(state='hidden')
    page.set_viewport_size({'width':436,'height':820})
    page.locator('[data-digit1]:visible').tap()
    assert page.evaluate('__level.phase==="play" && __slime.element===1')
    return '0102-1963 keyboard, F1 and portrait button passed'


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--base', default='http://127.0.0.1:5180/')
    parser.add_argument('--baseline', action='store_true')
    args = parser.parse_args()
    report, errors = {}, []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True, args=['--ignore-gpu-blocklist'])
        page = browser.new_page(viewport={'width':1080,'height':660}, has_touch=True)
        page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
          localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium',homeWeather:'clear',homeClockMinute:840}));""")
        page.route('**/favicon.ico', lambda route: route.fulfill(status=204, body=''))
        page.on('pageerror', lambda e:errors.append(str(e)))
        page.on('console', lambda m:errors.append(m.text[:2200]) if m.type=='error' else None)
        page.goto(args.base,wait_until='domcontentloaded')
        page.wait_for_function("window.__slime?.ready && __game.state==='play'",timeout=150000)
        decline = page.get_by_text('暂时不养', exact=True)
        if decline.is_visible():
            decline.click()
        assert page.evaluate('__slime.element') == 1
        page.evaluate(qa.SETUP,qa.OFFSET)
        page.evaluate('islandQA.stream(-14,islandQA.offset+202)')
        if args.baseline:
            page.evaluate("()=>{const w=islandQA;w.place(-14,w.offset+204,5.98);w.s.yaw=0;w.tick(6)}")
            move(page,360)
            print(page.evaluate("()=>({p:__slime.position.slice(),safe:__slime.lastSafe.slice(),worldMin:__slime.world.definition.bounds.min[1]})"))
            return
        page.evaluate("()=>{const w=islandQA;w.place(-14,w.offset+193,9.64);w.tick(4)}")
        qa.help_round_trip(page)
        for name, check in [('keys',keys),('shore',shore),('angled',angled_bank)]:
            report[name] = check(page)
            print(name, json.dumps(report[name],ensure_ascii=False),flush=True)
        report['chapter']=chapter_keys(page,args.base)
        browser.close()
    assert not errors, errors
    (qa.OUT/'cangque-moat-rescue-check.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')


if __name__=='__main__':
    main()
