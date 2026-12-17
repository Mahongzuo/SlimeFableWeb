"""Exercise the production duel handoffs in a private, pointer-lock-free browser."""
import json
import subprocess
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parents[1] / 'qa/evidence/duel-scenes'
OUT.mkdir(parents=True, exist_ok=True)
base = next((s for s in sys.argv if s.startswith('http')), 'http://127.0.0.1:5180')


def run(browser, fighter, w, h, lang, reel=None):
    page = browser.new_page(viewport=dict(width=w, height=h), locale=lang, has_touch=w < 1000)
    page.set_default_timeout(90000)
    errors = []
    page.on('pageerror', lambda e: (errors.append(str(e)), print(e, flush=True)))
    page.on('console', lambda m: errors.append(m.text[:300]) if 'Shader Error' in m.text else None)
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium',
        homeWeather:'clear',homeClockMinute:930,meta:{createdAt:1777777777700},selectedDay:'0101'}));""")
    page.goto(base+'/?date=0101', wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.ready&&__game.state==='play'&&__game.forms.locations.size===3")
    page.evaluate("""id=>{
      window.id=id;window.g=__game;window.s=__slime;window.f=g.forms;window.a=g.app;
      document.querySelector('dialog[open] [data-action=close]')?.click();
      const [x,y,z]=f.locations.get(id);s.arm=4.8;s.yaw=0;s.pitch=.16;
      s.teleport([x,y,z+2.25]);s.forward=[0,0,-1];
      window.steps=n=>{for(let i=0;i<n;i++){const dt=f.prepare(.04);if(dt)s.update(s.elapsed+.04,dt);f.update(dt)}a.step(.025)};
      window.sample=()=>({scene:f.scene?.progress,seconds:f.combat.elapsed,
        eye:a.camera.position.toArray(),foe:f.npcs.get(id).actor.root.position.toArray(),
        player:s.position,win:f.book.wins[id],best:f.book.fastest[id],hp:f.combat.foeHp});
    }""", fighter)
    page.wait_for_function("g.focus?.spot?.id==='invite-'+id&&s.latest?.count>0")
    if '--planet' in sys.argv:
        page.evaluate("""async()=>{window.v=g.stars;await v.pad.ready;v.open();v.atlasUI.open('io');
          const planet=v.atlasUI.g.p;v.atlasUI.action('close');await v.land(planet);v.elapsed=5.99}""")
        page.wait_for_function("v.phase==='walk'&&v.field?.fight")
        page.evaluate("window.pf=v.field.fight.forms;v.field.fight.invite(id)")
        page.locator('.form-dialog[open] .form-dialog-foot button').first.click()
        page.wait_for_function("pf.scene?.progress>.33")
        page.screenshot(path=OUT/'io-intro.jpg',quality=91)
        page.locator('.duel-scene button').last.click()
        page.wait_for_function('!pf.presenting&&pf.combat.elapsed>0')
        page.evaluate("pf.combat.opponent.hp=0")
        page.wait_for_function("pf.scene?.result&&pf.scene.progress>.35")
        page.screenshot(path=OUT/'io-victory.jpg',quality=91)
        page.wait_for_function('pf.controls.panel?.won')
        assert not errors, errors
        print('Io OK', flush=True)
        page.close()
        return
    if '--human' in sys.argv:
        page.evaluate("f.choose('guardian')")
        page.wait_for_function("f.combat.form==='guardian'&&!f.changing")
    page.wait_for_timeout(1100)
    page.evaluate("a.renderer.setAnimationLoop(null);a.step(.03)")
    log = {'build': page.evaluate("Array.from(document.scripts,s=>s.src).find(u=>u.includes('/home-'))")}
    print(fighter, log, flush=True)
    panel = page.locator('.form-dialog[open]')

    def screenshot(tag):
        log[tag] = page.evaluate("sample()")
        print(tag, log[tag], flush=True)
        page.screenshot(path=OUT / f'{fighter}-{tag}.jpg', quality=93)

    def help_check(click):
        before = page.evaluate("sample()")
        if click:
            page.locator('.duel-scene button').first.click()
        else:
            page.keyboard.press('F1')
        body = panel.locator('.form-dialog-body')
        text = body.inner_text()
        assert ('Opening and victory' if lang == 'en' else '开场与胜利') in text, text[:250]
        assert body.evaluate("e=>{e.scrollTop=e.scrollHeight;return e.scrollTop+e.clientHeight>=e.scrollHeight-1}")
        page.evaluate("steps(5)")
        page.keyboard.press('F1')
        assert page.evaluate("sample()") == before

    page.keyboard.press('f')
    panel.locator('.form-dialog-foot button').first.click()
    if '--human' in sys.argv:
        page.evaluate('steps(28)')
        screenshot('human-intro')
        page.evaluate('steps(34);f.combat.opponent.hp=1;f.combat.proxy.health=1')
        page.keyboard.press('q')
        assert page.evaluate('f.combat.frozen')
        page.evaluate("""()=>{for(let i=0;i<230&&!f.presenting;i++){
            const dt=f.prepare(.04);s.update(s.elapsed+.04,dt);f.update(dt)}
            a.step(.025)}""")
        assert page.evaluate('!!f.scene?.result')
        page.evaluate('steps(30)')
        screenshot('human-victory')
        page.evaluate('steps(39)')
        assert page.evaluate('f.controls.panel?.won') and not errors
        print('Human OK', flush=True)
        page.close()
        return
    if reel:
        for i in range(180):
            done = page.evaluate("""i=>{
              if(i===68){f.combat.opponent.hp=1;f.combat.proxy.health=1;s.setElement(0,true)}
              if(i>=68&&i%9===5&&f.combat.active)s.attack();
              a.step(1/24);
              return f.controls.panel?.won;
            }""", i)
            frame = page.screenshot(type='jpeg',quality=91)
            reel.stdin.write(frame)
            if done:
                for _ in range(12):
                    reel.stdin.write(page.screenshot(type='jpeg',quality=91))
                break
        assert done and not errors, errors
        page.close()
        return
    page.evaluate("steps(27)")
    screenshot('intro')
    assert log['intro']['seconds'] == 0
    help_check(True)
    page.evaluate("steps(34)")
    assert page.evaluate("!f.presenting&&f.combat.active&&f.combat.elapsed<.12")
    # Shorten the health bar so a real attack can finish each match promptly.
    page.evaluate("""()=>{f.combat.opponent.hp=1;f.combat.proxy.health=1;s.setElement(0,true);
      for(let i=0;i<160&&f.combat.active;i++){
        if(i%9===0)s.attack();
        const dt=f.prepare(.04);s.update(s.elapsed+.04,dt);f.update(dt);
      }a.step(.025)}""")
    print('after combat', page.evaluate('sample()'), flush=True)
    assert page.evaluate("!!f.scene?.result&&f.book.wins[id]===1")
    page.evaluate('steps(29)')
    screenshot('victory')
    help_check(False)
    if w < 1000:
        page.locator('.duel-scene button').last.tap()
        page.evaluate('steps(8)')
    else:
        page.evaluate('steps(40)')
    assert page.evaluate("f.controls.panel?.won&&f.book.wins[id]===1&&f.book.fastest[id]===f.combat.elapsed")
    panel.locator('header button').click()
    page.keyboard.press('F1')
    panel.locator('.form-dialog-foot button').last.click()
    page.keyboard.press('Space')
    page.evaluate('steps(8)')
    assert page.evaluate("!f.presenting&&f.combat.active&&f.combat.elapsed<.15")
    page.keyboard.press('Escape')
    panel.locator('.form-dialog-foot button').last.click()
    assert page.evaluate("!f.presenting&&f.controls.panel?.won===false&&f.book.wins[id]===1")
    assert not errors, errors
    (OUT / f'{fighter}.json').write_text(json.dumps(log, indent=2), encoding='utf8')
    page.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True, args=['--ignore-gpu-blocklist'])
    cases = [('florolo', 1280, 720, 'zh-CN'), ('guardian', 412, 880, 'en'), ('phoebe', 920, 414, 'zh-CN')]
    if '--reel' in sys.argv:
        with subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', '24',
                               '-vcodec', 'mjpeg', '-i', '-', '-an', '-c:v', 'libx264', '-crf', '17',
                               '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(OUT/'duels.mp4')],
                              stdin=subprocess.PIPE) as video:
            for actor, *_ in cases:
                run(browser, actor, 1120, 630, 'zh-CN', video)
        assert video.returncode == 0
    else:
        for args in cases:
            if len(sys.argv) == 1 or args[0] in sys.argv or sys.argv[1].startswith('http'):
                run(browser, *args)
    browser.close()
