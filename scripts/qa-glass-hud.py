"""Production HUD comparisons. Isolated saves and pointer lock always disabled."""
from pathlib import Path
import sys,json,subprocess,base64
from playwright.sync_api import sync_playwright
out=Path(__file__).resolve().parents[1]/'qa/evidence/glass-hud'
out.mkdir(parents=True,exist_ok=True)
key=sys.argv[1]
base='http://127.0.0.1:5180/'
sizes={'desktop':(1440,810),'portrait':(390,844),'landscape':(844,390),'wide':(1920,780)}
mobile=key in ('portrait','landscape')
w,h=sizes.get(key,sizes['desktop'])
if key=='wide' and 'movie' in sys.argv:h=864
def run(browser,scene):
    page=browser.new_page(viewport={'width':w,'height':h},is_mobile=mobile,has_touch=key not in ('desktop','before'),locale='en-US' if key in ['wide','landscape'] else 'zh-CN')
    page.set_default_timeout(145000)
    page.on('pageerror',lambda e: print('ERROR',str(e)[:220],flush=True))
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,quality:'low',life:{home:{ranch:{starter:'later'}}}}))""")
    e=page.evaluate;wait=page.wait_for_function
    def shot(name):
        page.wait_for_timeout(250)
        page.screenshot(path=out/f'{key}-{name}.jpg',quality=91)
        print(name,e("""()=>[...document.querySelectorAll('.form-party,.skills-dock,.voyage-controls,.mist-action,.history-map-hud,.bp-rpg-dock')].flatMap(b=>{let r=b.getBoundingClientRect();return r.width?[[b.dataset.hudSlot||b.className,...[r.x,r.y,r.width,r.height].map(Math.round)]]:[]})"""),flush=True)
    def clip(name):
        if key!='desktop':return
        capture=page.context.new_cdp_session(page)
        video=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate','12','-i','pipe:0','-vcodec','libx264','-pix_fmt','yuv420p','-crf','18','-movflags','+faststart',str(out/(key+'-'+name+'.mp4'))],stdin=subprocess.PIPE)
        try:
            for i in range(60):
                action={3:'2',9:'e',22:'r',36:'3',45:'e'}.get(i)
                if action:page.keyboard.press(action)
                video.stdin.write(base64.b64decode(capture.send('Page.captureScreenshot',{'format':'jpeg','quality':88})['data']))
        finally:
            video.stdin.close()
            assert video.wait()==0
    if scene=='tools':
        for route,launch in [('0804-2007','[data-action=start]'),('1123-shot','[data-w=start]'),('0102-skirmish',''),('0109-skirmish',''),('0103-rpg','')]:
            page.goto(base+'level.html?id='+route,wait_until='domcontentloaded')
            wait('window.__slime?.ready',timeout=45000)
            if launch and page.locator(launch+':enabled').is_visible():page.locator(launch).click(timeout=7000)
            page.wait_for_timeout(600)
            shot(route)
            blocked=e('''()=>[...document.querySelectorAll('button.mist-action')].filter(b=>{
              const r=b.getBoundingClientRect();return r.width && !b.disabled &&
              (!b.querySelector('svg') || r.left<0 || r.right>innerWidth || b.querySelector('kbd')?.getBoundingClientRect().bottom>innerHeight || !b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))
            }).map(b=>b.dataset.hudSlot)''')
            assert not blocked,(route,blocked)
            if 'skirmish' in route:
                assert e("document.querySelector('main header').getBoundingClientRect().bottom<=document.querySelector('main aside').getBoundingClientRect().top"),route
            page.keyboard.press('F1')
            page.locator('#gate-help[open]').wait_for(timeout=5000)
            page.locator('#gate-help .gh-steps summary').click(timeout=3000)
            page.locator('#gate-help .gh-scroll').evaluate('b=>b.scrollTop=b.scrollHeight')
            page.locator('#gate-help .gh-back').click(timeout=3000)
            page.locator('.gate-help-launch').click(timeout=3000)
            assert page.locator('#gate-help[open]').is_visible()
            page.keyboard.press('F1')
        page.close()
        return
    page.goto(base+('level.html?id=1021-rpg' if scene=='rpg' else '?date=0925'),wait_until='domcontentloaded')
    wait('window.__slime?.ready && (window.__game?.state==="play"||window.__level?.phase==="play")')
    e("()=>{window.s=__slime}")
    print(scene,e("document.querySelector('script[type=module]').src"),flush=True)
    if scene=='rpg':
        shot('battle')
        page.close()
        return
    e("""()=>{window.g=__game;window.a=__app;window.v=g.stars;window.f=g.forms;window.o=__ocean;
        a.director.setTime(810);a.director.mode='clear';document.querySelector('dialog[open] [data-action=close]')?.click()}""")
    if scene=='inputs':
        wait("f.available() && s.magicInputAvailable")
        for i,el in enumerate([1,2,0,3,5,4]):
            wait("s.skills.switchCd<.001")
            page.keyboard.press(str(i+1))
            wait("id=>s.element===id",arg=el,timeout=4000)
            page.wait_for_timeout(140)
            print('element',el,e("[...document.querySelectorAll('[data-skill]')].map(b=>b.dataset.art)"),flush=True)
        wait('s.skills.switchCd<.001')
        page.keyboard.press('1')
        page.keyboard.down('Space')
        wait("s.jumpHeld",timeout=3000)
        page.keyboard.up('Space')
        page.keyboard.down('Tab')
        wait('f.controls.wheelOpen',timeout=5000)
        page.keyboard.press('Escape')
        page.keyboard.up('Tab')
        wait('!f.controls.wheelOpen',timeout=3000)
        b=page.locator('.form-dash')
        b.click(timeout=5000)
        print('dash',e("s.homeDashCooldown"),flush=True)
        page.locator('.channel-btn').click(timeout=5000)
        page.keyboard.press('F1')
        page.wait_for_timeout(400)
        shot('help')
        page.keyboard.press('F1')
    elif scene=='movie':
        page.wait_for_timeout(600)
        e("""()=>{a.renderer.setAnimationLoop(null);
          window.stable=()=>[...document.querySelectorAll('.form-party button,.skills-dock .mist-action,.history-map-hud')].map(b=>{
            const r=b.getBoundingClientRect();return [r.x,r.y,r.width,r.height]});
          window.place=wet=>{s.teleport(wet?[5,a.ctx.ocean.sampleWave(5,-58).height-.38,-58]:[1.5,0,17]);s.velocity=[0,0,0]};
          window.tickHud=async()=>{for(let k=0;k<2;k++){a.step(.0333);for(let i=0;s.busy&&i<50;i++)await new Promise(r=>setTimeout(r,2))}
            return {rects:stable(),swim:s.swimming,mode:o.mode,legacy:!!document.querySelector('.hud-party')?.offsetWidth}}
        }""")
        cdp=page.context.new_cdp_session(page)
        video=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate','15','-i','pipe:0','-vcodec','libx264','-pix_fmt','yuv420p','-crf','18','-movflags','+faststart',str(out/(key+'-water.mp4'))],stdin=subprocess.PIPE)
        frames=[]
        try:
            for i in range(96):
                if i in (15,70):e('place(true)')
                if i in (57,83):e('place(false)')
                if i in (22,31):e("document.querySelector('.water-summary').click()")
                if i==35:page.keyboard.press('c')
                if i==41:page.keyboard.down('Space')
                if i==50:
                    page.keyboard.up('Space')
                    e("()=>{if(o.mode==='diving')o.exitDiving(false)}")
                if i%8==2:e("i=>{s.setElement([1,2,0,3,5,4][i%6],true)}",i//8)
                frames.append(e('tickHud()'))
                video.stdin.write(base64.b64decode(cdp.send('Page.captureScreenshot',{'format':'jpeg','quality':88})['data']))
        finally:
            video.stdin.close()
            assert video.wait()==0
        (out/(key+'-frames.json')).write_text(json.dumps(frames))
        delta=max(abs(a-b) for f in frames for u,v in zip(frames[0]['rects'],f['rects']) for a,b in zip(u,v))
        print('max displacement',delta,'modes',set(x['mode'] for x in frames),flush=True)
        assert len(frames[0]['rects'])==11 and not any(f['legacy'] for f in frames)
        assert delta<=1 and any(f['swim'] for f in frames) and any(f['mode']=='diving' for f in frames)
    elif scene=='planet':
        e("""async()=>{await v.pad.ready;v.open();v.atlasUI.open('io');const planet=v.atlasUI.g.p;
           v.atlasUI.action('close');await v.land(planet);v.elapsed=5.99}""")
        wait("v.phase==='walk'&&!!v.field?.wildSite")
        page.wait_for_timeout(1500)
        shot('planet')
        clip('planet')
    elif scene=='boss':
        wait("f.locations.has('guardian')")
        e("""()=>{let q=f.locations.get('guardian');s.teleport([q[0],s.world.support(q[0],q[2]+2,q[1]+2,true),q[2]+2]);s.yaw=0;s.pitch=.25}""")
        e("f.load('guardian',f.npcs).then(()=>true)")
        e("f.start('guardian',false,'medium')")
        wait('f.combat.active')
        shot('boss')
        clip('boss')
    else:
        page.wait_for_timeout(900)
        shot('land')
        e("""()=>{window.moveWater=()=>{let y=a.ctx.ocean.sampleWave(5,-58).height-.38;s.teleport([5,y,-58])};moveWater()}""")
        wait('s.swimming && o.canDiveFree')
        shot('swim')
        page.locator('.water-summary').click(timeout=5000)
        shot('routes')
        page.locator('.water-routes button').nth(1).click(timeout=5000)
        page.locator('[data-voyage=help]').click(timeout=5000)
        assert page.locator('.voyage-guide').is_visible()
        page.keyboard.press('F1')
        assert not page.locator('.voyage-guide').is_visible()
        if mobile:page.locator('[data-voyage=dive]').tap(timeout=5000)
        else:page.keyboard.press('c')
        wait("o.mode==='diving'",timeout=9000)
        shot('dive')
    page.close()
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    failures=[]
    for scene in sys.argv[2:] or ['rpg','home','boss','planet']:
        try:run(browser,scene)
        except Exception as ex:failures.append(scene);print('FAIL',scene,ex,flush=True)
    browser.close()
    assert not failures,failures
