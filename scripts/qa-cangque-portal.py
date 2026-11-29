"""Visit all three island quays through the single home chart and return via the HUD."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright
parser=argparse.ArgumentParser()
parser.add_argument('--base',default='http://127.0.0.1:5180/')
args=parser.parse_args()
out=Path(__file__).resolve().parents[1]/'qa/evidence'
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    p=b.new_page(viewport={'width':1120,'height':700})
    p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium',homeWeather:'clear',homeClockMinute:780}));""")
    p.route('**/favicon.ico',lambda route:route.fulfill(status=204,body=''))
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.location.get("url","")+" "+m.text[:500]) if m.type=='error' else None)
    p.goto(args.base,wait_until='domcontentloaded')
    p.wait_for_function("window.__slime?.ready && __game.state==='play'",timeout=150000)
    decline=p.get_by_text('暂时不养',exact=True)
    if decline.is_visible():decline.click()
    p.evaluate("""()=>{const a=__app,s=__slime,o=__ocean;
      window.info=()=>({pos:s.position.slice(),gate:__game.focus?.spot?.id,grounded:s.grounded,locked:s.inputLock,mode:o.mode});
      window.gateById=id=>o.gates.spots.find(g=>g.id===id);
      s.teleport([6.1,.1,11.1]);s.yaw=0;s.pitch=.18;
      window.outboundStarted=performance.now();
    }""")
    assert p.evaluate("""()=>{const gates=__ocean.gates.spots;
        return gates.filter(g=>Math.hypot(g.position[0],g.position[2])<100).length===1 &&
          __app.scene.children.filter(m=>m.name.endsWith('·海路传送门')&&Math.hypot(m.position.x,m.position.z)<100).length===1;
    }""")
    p.wait_for_function("info().gate==='outer-chart'",timeout=20000)
    print('start',p.evaluate('info()'),flush=True)
    p.screenshot(path=out/'outer-chart-home.jpg',quality=92)
    for view,yaw,pitch,arm in [('low',-.48,-.10,3.4),('wide',.37,.50,8.0)]:
        p.evaluate("""async settings=>{[__slime.yaw,__slime.pitch,__slime.arm]=settings;
          for(let i=0;i<15;i++)await new Promise(requestAnimationFrame);}""",[yaw,pitch,arm])
        p.screenshot(path=out/f'outer-chart-{view}.jpg',quality=89)
    p.evaluate("__slime.yaw=0;__slime.pitch=.18;__slime.arm=3.6")
    p.keyboard.press('f')
    chart=p.get_by_role('dialog',name='外海航图')
    assert chart.get_by_role('button').all_text_contents()==['沧阙岛 · 南港','亚特兰蒂斯 · 南港','四津岛 · 东钟港','收起航图']
    p.screenshot(path=out/'outer-chart-ports.jpg',quality=92)
    chart.get_by_role('button',name='沧阙岛 · 南港').click()
    p.wait_for_function("__slime.position[2]<-1500 && !__slime.inputLock",timeout=55000)
    landed=p.evaluate("""()=>({...info(),ms:performance.now()-outboundStarted,floor:__slime.world.support(__slime.position[0],__slime.position[2],10.1,true)})""")
    assert abs(landed['floor']-9.74)<.12 and landed['mode']=='idle',landed
    p.wait_for_function('__slime.grounded',timeout=12000)
    p.keyboard.down('w')
    p.wait_for_function('Math.abs(__slime.position[2]-(-2273.003+476))>1',timeout=12000)
    p.keyboard.up('w')
    print('landed',landed,'walk',p.evaluate('info()'),flush=True)
    p.screenshot(path=out/'cangque-portal-arrival.jpg',quality=92)
    # Walk to the return ring by orienting the ordinary player controller, then click the HUD button.
    p.evaluate("""()=>{let s=__slime,g=gateById('cangque-homeward').position;
      s.yaw=Math.atan2(-(g[0]-s.position[0]),-(g[2]-s.position[2]));}""")
    p.keyboard.down('w')
    p.wait_for_function("info().gate==='cangque-homeward'",timeout=16000)
    p.keyboard.up('w')
    btn=p.locator('[data-act=interact]').filter(has_text='返回凝露港')
    btn.click(timeout=12000)
    p.wait_for_function("Math.abs(__slime.position[2]-12.4)<1.2 && !__slime.inputLock",timeout=15000)
    p.wait_for_function("__ocean.islands.cangque.ground.size===0",timeout=12000)
    other_ports=[]
    p.set_viewport_size({'width':430,'height':820})
    for island,label in [('atlantis','亚特兰蒂斯 · 南港'),('four-harbors','四津岛 · 东钟港')]:
        p.evaluate("__slime.teleport([6.1,.1,11.1])")
        p.wait_for_function("info().gate==='outer-chart'",timeout=20000)
        p.locator('[data-act=interact]').filter(has_text='查看外海航图').click()
        chart.get_by_role('button',name=label).click()
        p.wait_for_function("""id=>{const q=gateById(id+'-homeward').position,s=__slime;
          return !s.inputLock && Math.hypot(s.position[0]-q[0],s.position[2]-q[2])<5;}""",arg=island,timeout=55000)
        p.wait_for_function("__slime.grounded",timeout=12000)
        other_ports.append({'id':island,'landing':p.evaluate('info().pos')})
        p.evaluate("id=>{const [x,y,z]=gateById(id+'-homeward').position;__slime.teleport([x,y+.1,z]);}",island)
        p.wait_for_function("id=>info().gate===id+'-homeward'",arg=island,timeout=16000)
        p.locator('[data-act=interact]').filter(has_text='返回凝露港').click()
        p.wait_for_function("Math.abs(__slime.position[2]-12.4)<1.2 && !__slime.inputLock",timeout=15000)
    help_panel=p.locator('.guide-modal')
    for width,height in [(1120,700),(430,820)]:
        p.set_viewport_size({'width':width,'height':height})
        if width>500:p.keyboard.press('F1')
        else:p.locator('[data-act=guide]').click()
        help_panel.locator('[data-guide-sec=ecology]').click()
        help_panel.get_by_role('heading',name='外海航图 · 三岛自由探索').wait_for(state='visible')
        assert '沧阙岛南港、亚特兰蒂斯南港或四津岛东钟港' in help_panel.inner_text()
        help_panel.locator('.g-scroll').evaluate('el=>el.scrollTop=el.scrollHeight')
        if width>500:p.keyboard.press('F1')
        else:help_panel.locator('.g-close').click()
        help_panel.wait_for(state='hidden')
    assert not errors,errors
    saved={'landed':landed,'otherPorts':other_ports,'returned':p.evaluate('info()'),'errors':errors}
    (out/'cangque-portal-check.json').write_text(json.dumps(saved,ensure_ascii=False,indent=2),encoding='utf8')
    print('PASS',saved)
    b.close()

