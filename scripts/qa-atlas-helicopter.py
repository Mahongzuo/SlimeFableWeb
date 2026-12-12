"""Exercise the real atlas frame loop, with pointer lock disabled before game startup."""
import argparse
import base64
import json
import mimetypes
import subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('--base',default='http://127.0.0.1:5180/')
parser.add_argument('--english',action='store_true')
parser.add_argument('--cross',action='store_true')
parser.add_argument('--clip',action='store_true')
parser.add_argument('--gates',action='store_true')
parser.add_argument('cities',nargs='*',default=['beijing','japan','france','united-kingdom','new-york'])
args = parser.parse_args()
out = Path('qa/evidence/atlas-helicopter')
if args.english:out=out/'en'
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    page = browser.new_page(viewport={'width':1344,'height':816},has_touch=True)
    # Pin hashed entry points for the run, even when another build replaces dist.
    if args.base=='http://127.0.0.1:5180/':
        files={args.base+item.relative_to('dist').as_posix():item.read_bytes()
               for folder in ['dist/assets','dist/atlas'] for item in Path(folder).glob('*')
               if item.is_file()}
        files[args.base]=Path('dist/index.html').read_bytes()
        def cached(route):
            url=route.request.url
            if url not in files:return route.continue_()
            kind='text/html; charset=utf-8' if url==args.base else mimetypes.guess_type(url)[0]
            route.fulfill(body=files[url],content_type=kind or 'application/octet-stream')
        page.route(args.base+'**',cached)
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium'}));
      localStorage.setItem('slimefable.locale.v1','zh-CN');""".replace('zh-CN','en' if args.english else 'zh-CN'))
    errors=[]
    missing=[]
    page.on('response',lambda r:missing.append(r.url) if r.status>=400 else None)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m: errors.append(m.location.get('url','')+' '+m.text[:400]) if m.type=='error' else None)
    page.set_default_timeout(40000)
    ev=page.evaluate
    wait=page.wait_for_function
    press=page.keyboard.press
    def snap(name):
        page.screenshot(path=out/(city+'-'+name+'.jpg'),quality=91)
    def clip():
        # Capture the game's own WebGL buffer before the compositor clears it.
        # Fixed simulation steps make this an animation preview, not a frame-rate measurement.
        ev("""()=>{ window.realFrame=a.ctx.atlasFrame; a.ctx.atlasFrame=()=>true; }""")
        press('9')
        assert ev('!!a.heli')
        with subprocess.Popen(['ffmpeg','-v','error','-y','-f','image2pipe','-framerate','30',
                             '-vcodec','mjpeg','-i','-','-vf','scale=1280:-2','-an','-c:v','libx264',
                             '-threads','3','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',
                             str(out/'dewdrop.mp4')],stdin=subprocess.PIPE) as encoder:
            for i in range(336):
                if i==8:snap('before')
                if i==186:page.keyboard.down('w')
                if i==199:page.keyboard.down('Space')
                if i==222:press('v')
                if i==252:page.keyboard.up('Space')
                if i==306:page.keyboard.up('w')
                data=ev("""()=>{realFrame(1/30);
                    return a.stage.renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1]}""")
                encoder.stdin.write(base64.b64decode(data))
                if i in [57,70,85,101,132,162,202,285]:snap('frame-'+str(i))
            encoder.stdin.close()
            assert encoder.wait()==0
        ev('a.ctx.atlasFrame=window.realFrame;void 0')
    def info():
        return ev("""()=>({region:a.region?.id,active:a.active,mode:s.mode,phase:a.heli?.phase,
        t:a.heli?.elapsed,p:s.position,vertices:s.renderer.mesh.geometry.drawRange.count,
        y:a.heli?.heading,board:a.stage?.boardSquash,ui:a.hud.innerText.slice(0,120)})""")
    page.goto(args.base,wait_until='domcontentloaded')
    wait("window.__slime?.ready && __game.state==='play'", timeout=240000)
    later=page.get_by_text('Not yet' if args.english else '暂时不养',exact=True)
    if later.is_visible():later.tap()
    ev('window.a=__game.atlas;window.s=a.s;void 0')
    for city in args.cities:
        row={'bundle':ev("document.querySelector('script[type=module]').src")}
        try:
            ev('city=>a.visitCity(city)',city)
            wait('a.active&&!a.loading&&a.region&&s.grounded&&s.mode==="play"',timeout=180000)
            page.wait_for_timeout(700)
            row['start']=info()
            print(city,row['start'],flush=True)
            if args.gates:
                # Exercise the authored terrain windows rather than a flat test fixture.
                # Stop after selecting each pad, before replaying the whole animation.
                row['pads']={}
                for i in range(8):
                    ev("""async i=>{
                      a.book.open();a.book.v=a.region.n;a.book.r=undefined;a.book.paint();
                      a.book.dialog.querySelectorAll('.wa-card--reg')[i].click();
                      const r=a.book.r;await a.go(r,r.points[0]);
                    }""",i)
                    wait('a.active && !a.loading && s.grounded && s.mode==="play"')
                    page.wait_for_timeout(250)
                    press('9')
                    name=ev('a.region.id')
                    row['pads'][name]=ev('a.heli?.pad.origin??null')
                    if not row['pads'][name]:snap('gate-'+str(i))
                    ev('a.flight(false)')
                print(row['pads'],flush=True)
                row['errors']=errors[:5]
                assert len(row['pads'])==8 and all(row['pads'].values()),row
                assert not [m for m in errors if 'favicon.ico' not in m],row
                continue
            if args.clip:
                clip()
                row['clip']=info()
                row['errors']=errors
                break
            if args.english:
                press('F2')
                page.locator('[data-travel]').filter(has_text='Call helicopter').tap()
            else:
                press('9')
            if not ev('!!a.heli'):
                snap('blocked')
                raise AssertionError('Call blocked')
            if city=='beijing':
                for t,label in [(1.84,'arrival'),(2.39,'hop'),(3.41,'aboard'),(4.68,'lift')]:
                    wait('()=>a.heli?.elapsed>='+str(t))
                    row[label]=info()
                    snap(label)
            wait("a.heli?.phase==='cruise'")
            page.wait_for_timeout(280)
            row['hover']=info()
            snap('hover')
            assert row['hover']['vertices']>0
            if city=='beijing':
                for w,h in [(390,844),(844,390)]:
                    page.set_viewport_size({'width':w,'height':h})
                    page.wait_for_timeout(360)
                    snap('touch'+str(w))
                    page.locator('#game-ui .hud-buttons [data-act=guide]').tap()
                    assert ev("a.book.dialog.open && a.book.help && /直升机|helicopter/.test(a.book.dialog.innerText)")
                    page.locator('.wa-help-card').last.scroll_into_view_if_needed()
                    page.locator('.wa-help-foot button').tap()
                    press('F1')
                    assert ev("a.book.dialog.open && a.book.help")
                    press('F1')
                    assert ev("!a.book.dialog.open && a.heli.phase==='cruise'")
                    if w==390:
                        y=ev('s.position[1]')
                        box=page.locator('.heli-pad button').nth(1).bounding_box()
                        page.mouse.move(box['x']+8,box['y']+8)
                        page.mouse.down()
                        wait('()=>s.position[1]>'+str(y+1.5))
                        page.mouse.up()
                        assert ev("a.heli.panel.pressed('Space')===0")
                page.set_viewport_size({'width':1344,'height':816})
                press('v')
                page.wait_for_timeout(1150)
                snap('side')
                press('v')
                page.wait_for_timeout(1250)
                snap('panorama')
                press('v')
            page.keyboard.down('w')
            page.keyboard.down('d')
            page.keyboard.down('Space')
            wait("a.heli.speed>18 && Math.abs(a.heli.steer)>.4")
            page.keyboard.up('w')
            page.keyboard.up('d')
            page.keyboard.up('Space')
            wait('Math.abs(a.heli.speed)<.25')
            row['moved']=info()
            print(city,row['moved'],flush=True)
            if args.english:page.locator('.heli-tools button').last.tap()
            else:press('9')
            if ev("a.heli.phase==='cruise'"):
                row['blocked']=True
                press('m')
                ev('a.go(a.region,a.region.points[0])')
            else:
                wait('!a.heli')
                page.wait_for_timeout(300)
                assert ev("!a.flying && !s.ridePlane && s.grounded && !document.querySelector('.heli')")
                row['land']=info()
                if city=='beijing':snap('land')
                if city=='beijing' and args.cross:
                    press('Numpad9')
                    wait("a.heli?.phase==='cruise'")
                    # Begin near the seam to isolate the real crossing and stream handoff.
                    ev("""()=>{const h=a.heli;h.position=[1050,525,431];
                       h.heading=s.yaw=Math.PI; a.move(h.position)}""")
                    page.keyboard.down('Shift')
                    page.keyboard.down('w')
                    wait("!a.region.id.endsWith('beijing')")
                    page.keyboard.up('w')
                    page.keyboard.up('Shift')
                    wait("a.heli && a.heli.speed < 1")
                    row['cross']=info()
                    assert ev("a.heli.model.root.parent===a.stage.world.wedges[a.region.i].group && a.stage.camera.near<=.45")
                    snap('cross')
                    ev('a.go(a.region,a.region.points[0])')
                    assert ev("!a.heli && !s.ridePlane && !document.querySelector('.heli') && !a.flying")
                    row['warp']=info()
            assert not ev('!!document.pointerLockElement')
            row['errors']=errors[:5]
            row['missing']=missing[:8]
            errors.clear()
            missing.clear()
            assert not row.get('blocked') and not [m for m in row['errors'] if 'favicon.ico' not in m],row
            print(city,'ok',row.get('blocked'),errors[:2],flush=True)
        except Exception:
            print(info(),errors[:6],flush=True)
            snap('error')
            raise
        finally:
            path='clip.json' if args.clip else ('pads-' if args.gates else '')+city+'.json'
            (out/path).write_text(json.dumps(row,ensure_ascii=False,indent=2),encoding='utf8')
    browser.close()

