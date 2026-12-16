"""Replay hold, glide and lift on the production build in an isolated browser."""
import json
import subprocess
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path(__file__).resolve().parents[1] / 'qa/evidence/wind-lift'
out.mkdir(parents=True, exist_ok=True)
tag = sys.argv[1] if len(sys.argv) > 1 else 'breeze'
profile = tag.split('-')[-1]
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True, args=['--ignore-gpu-blocklist'])
    device = dict(pw.devices['iPhone 12'], device_scale_factor=1) if profile == 'mobile' else {
        'viewport': {'width': 1200, 'height': 800}}
    page = browser.new_page(**device, reduced_motion='reduce' if profile in ('mobile', 'reduced') else 'no-preference')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:1800]) if m.type == 'error' and '404' not in m.text else None)
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
        localStorage.setItem('slimefable.web.save.v1',JSON.stringify({
          v:2,quality:'high',homeWeather:'clear',homeClockMinute:1080,life:{home:{ranch:{starter:'later'}}}
        }))""")
    page.goto('http://127.0.0.1:5180/?date=0925', wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.ready && __game.state==='play'", timeout=150000)
    print("ready",errors,flush=True)
    later = page.get_by_text('暂时不养', exact=True)
    if later.is_visible():
        later.click()
    ev = page.evaluate
    build = ev(r"""async()=>{
        window.s=__slime;window.a=__app;await __game.sportsPark.ready;
        __game.ui.setImmersive(true,false);
        a.director.mode='clear';a.director.setTime(1080);__homeCalib.setInstantExposure(true);
        s.teleport([20,s.world.terrain(20,51)+.12,51]);s.yaw=Math.PI;s.pitch=.18;s.arm=3.25;s.setElement(1,true);
        window.stepFlight=async n=>{
          for(let i=0;i<n;i++){
            a.step(.025);
            for(let j=0;s.busy && j<50;j++)await new Promise(r=>setTimeout(r,3));
          }
        };
        return performance.getEntriesByType('resource').map(r=>r.name.split('/').pop()).filter(n=>/^(home|graphics)-.*\.js$/.test(n))
    }""")
    if profile == 'snow':
        ev("a.director.mode='snow';a.director.update(a.director.weather.time+180);a.director.mode='clear'")
    page.wait_for_timeout(2000)
    ev('a.renderer.setAnimationLoop(null);stepFlight(8)')
    result = dict(build=build, errors=errors)
    def shot(name, steps):
        ev('n=>stepFlight(n)', steps)
        state = ev("""()=>({pos:s.position,vy:s.velocity[1],element:s.element,open:s.umbrella.open,
            lift:s.umbrella.lifting,amount:s.umbrella.updraftAmount,visible:s.updraftVfx.root.visible,
            objects:s.updraftVfx.root.children.length,vertices:s.latest?.count,
            curls:s.updraftVfx.root.getObjectByName('updraft-curls').visible,
            points:s.updraftVfx.root.children.at(-1).geometry.instanceCount})""")
        print(name, state, errors[:1], flush=True)
        result[name] = state
        page.screenshot(path=out/f'{tag}-{name}.jpg', quality=96)
    page.keyboard.down('Space')
    shot('charge', 9)
    shot('unfurl', 7)
    shot('lift', 31)
    shot('windmill', 48)
    ev('s.pitch=-.24;s.yaw=1.1')
    shot('low', 12)
    ev('s.pitch=.36;s.yaw=3.4;s.arm=4.3')
    shot('far', 22)
    page.keyboard.up('Space')
    shot('fade', 6)
    shot('glide', 20)
    ev('a.director.setTime(790);s.arm=2.6;s.pitch=.26;s.yaw=2.6')
    page.keyboard.down('Space')
    shot('day', 38)
    ev('s.setElement(0,true)')
    shot('water', 26)
    page.keyboard.up('Space')
    if '--clip' in sys.argv:
        ev("""night=>{
          a.director.mode='clear';a.director.setTime(night?1140:1025);a.director.update(a.director.weather.time+480);
          s.teleport([20,s.world.terrain(20,51)+.1,51]);s.yaw=Math.PI+(night?.44:0);s.pitch=.18;s.arm=3.25;
          s.setElement(1,true);return stepFlight(25);
        }""", profile == 'night')
        with subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-framerate','40',
                               '-vcodec','mjpeg','-i','-','-pix_fmt','yuv420p','-c:v','libx264','-crf','15',
                               '-movflags','+faststart',str(out/f'{tag}.mp4')], stdin=subprocess.PIPE) as movie:
            for i in range(164):
                if i == 8:
                    page.keyboard.down('Space')
                if i == 125:
                    page.keyboard.up('Space')
                ev('stepFlight(1)')
                frame = page.screenshot(type='jpeg', quality=96)
                movie.stdin.write(frame)
                if i in (18, 23, 32, 46, 80, 110, 134):
                    (out/f'{tag}-clip-{i}.jpg').write_bytes(frame)
        assert movie.returncode == 0
    (out/f'{tag}.json').write_text(json.dumps(result, indent=2))
    browser.close()
    assert not errors and result['charge']['visible'] and not result['charge']['open']
    assert result['lift']['vy'] == 5.2 and result['lift']['vertices'] > 0
    assert result['unfurl']['curls'] and not result['lift']['curls']
    assert result['glide']['open'] and not result['glide']['visible']
    assert result['day']['lift'] and not result['water']['visible']
    if profile == 'mobile':
        assert result['day']['points'] == 10
