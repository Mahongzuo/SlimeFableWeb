"""Isolated welcome tests. No desktop input or real player profile."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import sys,traceback,os,functools,threading,http.server
class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,'.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm'}
    def log_message(self,*args):pass
class Host(http.server.ThreadingHTTPServer):
    request_queue_size=192
directory=os.environ.get('WELCOME_DIST','dist')
server=Host(('127.0.0.1',0),functools.partial(Handler,directory=directory))
threading.Thread(target=server.serve_forever,daemon=True).start()
sys.stdout.reconfigure(encoding='utf-8')
out=Path(__file__).resolve().parents[1]/'qa/evidence/island-welcome'
out.mkdir(exist_ok=True,parents=True)
errors=[]
def log(*args):print(*args,flush=True)
def click(sel):
    item=p.locator(sel+':visible').first
    if touch:item.tap()
    else:item.click()
def shot(name):
    log('shot',name)
    p.wait_for_timeout(350)
    p.screenshot(path=out/(mode+'-'+name+'.jpg'),quality=88)
def load():
    wait("window.__slime?.ready&&window.__game?.state==='play'&&!document.querySelector('#sf-entry')",timeout=150000)
    log(mode,ev("""()=>{window.g=__game;window.s=g.save;window.l=s.data.life;window.b=g.builder;
    return [document.querySelector('script[type=module]').src,l.coins,l.earnedShells,l.wallet?.todayGranted,l.home.creative,l.bag['seed-radish'],Object.keys(l.records).filter(k=>k.startsWith('welcome/'))]}"""))
def letter(n):
    key('b');wait("g.life.dexOpen")
    if not ev("document.querySelector('details[data-group=\"0\"]').open"):click('details[data-group="0"] summary')
    click('[data-dextab=journey]')
    click('[data-journal-page=welcome]')
    wait("document.querySelector('[data-welcome-total]')?.dataset.welcomeTotal==='"+str(n)+"'")
    assert ev("document.querySelector('.welcome-letter').scrollWidth<=document.querySelector('.welcome-letter').clientWidth+1")
    shot('letter-'+str(n))
    p.locator('.welcome-items').evaluate("e=>e.scrollIntoView({block:'nearest'})")
    shot('gifts')
    if touch:assert ev("document.querySelector('.welcome-letter').textContent.includes('Dew Harbor')")
    key('b');wait("!g.life.dexOpen")
def run():
    if mode=='legacy':
        p.add_init_script("""if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,life:{coins:17,earnedShells:3,records:{'home-starter-grant':1,'gift-seeds':2},cropHarvestRevision:1,home:{creative:true}},journey:{marks:['first/island','first/build'],levels:{},choices:{}}}))""")
    p.goto(f'http://127.0.0.1:{server.server_port}/'+('?lang=en' if touch else ''),wait_until='commit')
    load()
    if mode=='legacy':
        assert ev("l.coins===765&&l.earnedShells===3&&!l.home.creative")
        letter(788);p.reload(wait_until='commit');load()
        assert ev('l.coins===765')
        return
    assert ev("l.coins===288&&l.earnedShells===0&&l.bag['seed-radish']===5")
    wait("!!document.querySelector('[data-entry-adopt]')")
    if touch:click('[data-entry-later]')
    else:
        click('[data-entry-adopt]');click('[data-action=claim]')
        wait('l.home.ranch.animals.length===1')
        assert ev('l.coins')==388
    letter(288 if touch else 388)
    if touch:click('.hud-buttons [data-act=guide]')
    else:key('F1')
    click('[data-guide-sec=island-life]')
    wait("document.querySelector('.guide-modal')?.innerText.includes('288')")
    shot('help');key('F1')
    wait("g.state==='play'")
    key('b');wait('g.life.dexOpen')
    if not ev("document.querySelector('details[data-group=\"4\"]').open"):click('details[data-group="4"] summary')
    click('[data-appearance]');click('[data-ks=sunhat]');click('[data-ks=wear]');shot('sunhat')
    key('Escape');wait("g.state==='play'&&!document.querySelector('[data-ks=wear]')")
    if touch:return
    key('v');wait("g.state==='build'")
    assert ev('l.coins')==388
    shot('yard');click('[data-item=bench]')
    log('bench',ev("""()=>{for(let z=35;z<75;z+=2)for(let x=-18;x<26;x+=2){
        b.ghostPos=[x,b.host.ground(x,z)??0,z];b.pointerHit=true;
        const plan=b.propPlan();if(plan.reason)continue;
        if(plan.cost!==0)throw Error('preview charged');b.clickGround();return [x,z,l.coins,l.home.placed.at(-1)?.paidShells]
      }throw Error('no site')}"""))
    assert ev("l.coins===588&&l.home.placed.at(-1).paidShells===0&&l.home.welcomeUsed.includes('bench')")
    ev('b.restore(false)');assert ev("l.coins===588&&!l.home.welcomeUsed?.includes('bench')")
    ev('b.restore(true)');assert ev("l.coins===588&&l.home.welcomeUsed.includes('bench')")
    key('v');wait("g.state==='play'")
    ev("""()=>{l.cropHarvestRevision=1;s.write();l.records['island-secret-harbor-arch']=1;s.write();s.write()}""")
    assert ev("l.coins===888&&l.wallet.todayGranted===888&&l.earnedShells===0")
    letter(888)
    p.reload(wait_until='commit');load()
    assert ev("l.coins===888&&l.bag['seed-radish']===5&&l.home.welcomeUsed.includes('bench')&&s.data.journey.choices['show/keepsake'].value==='sunhat'")
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist','--disable-pointer-lock'])
    for mode in sys.argv[1:] or ['desktop','mobile','legacy']:
        touch=mode=='mobile'
        p=browser.new_page(viewport=dict(width=390,height=844) if touch else dict(width=1366,height=768),has_touch=touch,locale='en-US' if touch else 'zh-CN')
        p.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()')
        p.on('pageerror',lambda e:(log('ERROR',e.stack),errors.append(str(e))))
        p.set_default_timeout(14000)
        ev=p.evaluate;wait=p.wait_for_function;key=p.keyboard.press
        try:run();log('PASS',mode)
        except Exception:
            traceback.print_exc(limit=3);errors.append(mode)
            log(ev("()=>[window.l?.coins,window.g?.state,document.body.innerText.slice(-240)]"))
            shot('fail')
        finally:p.close()
    browser.close()
server.shutdown()
assert not errors,errors
