"""Purchase, load, undo and redo each source layout through the production build dock."""
import argparse
import json
import re
import subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser()
parser.add_argument('--base',default='http://127.0.0.1:5180')
args=parser.parse_args()
source=json.loads(subprocess.check_output(['node','--input-type=module','-e',"""
import {gardenLayouts,villageLayouts,coastLayouts} from './src/world/linqi/scene-designs.js';
console.log(JSON.stringify({...gardenLayouts,...villageLayouts,...coastLayouts}));
"""],cwd=root,encoding='utf-8'))
snap="""()=>{const l=__game.save.data.life,h=l.home;
return {coins:l.coins,earned:l.earnedShells,placed:h.placed,strokes:h.strokes,land:h.expansions,live:__game.builder.props.size,xp:h.xp,level:h.level};}"""

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-webgpu','--ignore-gpu-blocklist'])
    page=browser.new_page(viewport={'width':1150,'height':760})
    page.route_web_socket('**/*',lambda ws:None)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
     localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,homeClockMinute:840,quality:'low'}));""")
    page.goto(args.base,wait_until='domcontentloaded',timeout=90000)
    page.wait_for_function("window.__slime?.ready && window.__game?.state==='play'",timeout=180000)
    page.get_by_text('暂时不养',exact=True).click()
    page.keyboard.press('v')
    dock=page.locator('#build-ui .studio-dock')
    dock.wait_for()
    page.evaluate("""()=>{__app.renderer.setAnimationLoop(null);
      __game.save.data.life.coins=10000; __game.save.write();
      window.qqFrame=async()=>{for(let i=0;i<3;i++){__app.step(.025);await new Promise(r=>setTimeout(r,20));}};}""")
    page.evaluate('qqFrame()')
    evidence={'artifact':page.locator('script[type="module"][src]').first.get_attribute('src'),'seededWallet':10000,'paid':[]}
    dock.locator('[data-cat="expand"]').click()
    dock.locator('[data-slot="tile_-2_2"]').click()
    dock.locator('[data-studio-field="layout"]').select_option('canal')
    assert dock.locator('canvas[data-preview-layout="canal"]').is_visible()
    buy=dock.locator('[data-act="confirm-expand"]')
    assert buy.is_disabled() and '解锁整景' in buy.inner_text()
    wallet=page.evaluate(snap)
    assert page.evaluate('__game.builder.confirmExpand()') is False
    assert page.evaluate(snap)==wallet
    evidence['lockedAtLevelOne']={'preview':True,'button':buy.inner_text(),'backendRejected':True}
    dock.locator('[data-studio="cancelExpand"]').click()
    page.evaluate('__game.save.data.life.home.xp=1200; __game.save.data.life.home.level=10; __game.save.write()')
    evidence['unlockedFixtureLevel']=10
    for layout,raw in source.items():
        before=page.evaluate(snap)
        dock.locator('[data-cat="expand"]').click()
        dock.locator('[data-slot="tile_-2_2"]').click()
        dock.locator('[data-slot="tile_-2_3"]').click()
        dock.locator('[data-studio-field="layout"]').select_option(layout)
        assert dock.locator('canvas[data-preview-layout="'+layout+'"]').is_visible()
        total=int(re.search(r'(\d+) 贝壳',dock.locator('.studio-quote').inner_text()).group(1))
        dock.locator('[data-act="confirm-expand"]').click()
        page.evaluate('qqFrame()')
        after=page.evaluate(snap)
        assert len(after['land'])-len(before['land'])==2 and all(t.get('blank') for t in after['land'])
        actual=after['placed'][len(before['placed']):]; strokes=after['strokes'][len(before['strokes']):]
        assert len(actual)==len(raw['objects']) and after['live']==len(after['placed']),layout
        types=sorted(s['type'] for s in strokes)
        expected=sorted([s[0] for s in raw['strokes']]+(['sea-area'] if layout in ('beacon','tidepool') else []))
        assert types==expected,(layout,types,expected)
        assert len({e['id'] for e in actual+strokes})==len(actual)+len(strokes)
        assert all(-106<=p['x']<=-66 and 182<=p['z']<=222 for p in actual)
        spend=before['coins']-after['coins']
        reward=after['earned']-before['earned']
        assert spend+reward==total and sum(p['paidShells'] for p in actual)+20==total,(layout,spend,reward,total)
        dock.locator('[data-act="undo"]').click()
        undone=page.evaluate(snap)
        assert undone==before,(layout,'undo',{k:(before[k],undone.get(k)) for k in before if before[k]!=undone.get(k)})
        dock.locator('[data-act="redo"]').click()
        assert page.evaluate(snap)==after,layout+' redo'
        dock.locator('[data-act="undo"]').click()
        assert page.evaluate(snap)==before,layout+' undo after redo'
        evidence['paid'].append({'layout':layout,'objects':len(actual),'strokes':len(strokes),'terrainTypes':types,
            'landShells':20,'itemsPaid':total-20,'previewAndActualShells':total,'dailyReward':reward,'netDebit':spend,'atomicUndoAndRedo':True})
        print(layout,len(actual),len(strokes),total,flush=True)
    assert not errors,errors
    evidence['pageErrors']=errors
    out=root/'qa'/'evidence'/'home-studio-layouts.json'
    out.parent.mkdir(exist_ok=True,parents=True)
    out.write_text(json.dumps(evidence,indent=2,ensure_ascii=False),encoding='utf-8')
    browser.close()

