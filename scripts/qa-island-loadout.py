"""Production UI regression. Only the isolated test save and encounter setup are accelerated."""
from pathlib import Path
import json,sys
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
out=Path(__file__).resolve().parents[1]/'qa/evidence'
base=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:5278/'
results=[]
# A separate production output keeps another local build from replacing lazy chunks mid-run.
if base.startswith('--dist='):
    folder=Path(base[7:]).resolve(strict=True)
    class Static(SimpleHTTPRequestHandler):
        def log_message(self,*args):pass
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Static,directory=str(folder)))
    Thread(target=server.serve_forever,daemon=True).start()
    base='http://127.0.0.1:'+str(server.server_port)+'/'
    print('Production',next((folder/'assets').glob('home-*.js')).name,flush=True)
def run(browser,w,h):
    mobile=w!=1280
    ctx=browser.new_context(viewport={'width':w,'height':h},has_touch=mobile,is_mobile=mobile)
    ctx.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
    if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',
    JSON.stringify({v:1,quality:'low',meta:{createdAt:1777777777700},life:{coins:0,forms:{wins:{phoebe:1}}}}))""")
    p=ctx.new_page();p.set_default_timeout(60000);errors=[]
    def err(m):
        errors.append(str(m));print('ERROR',m,flush=True)
    p.on('pageerror',err)
    p.on('console',lambda m:err(m.text) if any(x in m.text for x in ['Shader Error','挑战特效加载失败','幻形资源读取失败']) else None)
    p.clock.set_fixed_time('2026-12-03T12:00:00+08:00')
    js=p.evaluate
    def click(b):
        if mobile:b.tap()
        else:b.click()
    def btn(t):return p.get_by_role('button',name=t,exact=True).last
    def tap(sel):click(p.locator(sel).last)
    def shot(name):p.screenshot(path=out/f'island-loadout-{name}-{w}.jpg',quality=90)
    def boot():
        p.goto(base,wait_until='domcontentloaded')
        p.wait_for_function("window.__game?.state==='play' && __slime.ready",timeout=120000)
        starter=p.locator('dialog[open] [data-action=close]')
        if starter.count():starter.first.evaluate('b=>b.click()')
        js("""()=>{window.g=__game;window.s=__slime;window.f=g.forms;window.c=f.combat;
        g.graphics.set('low');g.app.director.setTime(800);g.app.director.mode='clear';
        const update=f.update.bind(f);window.hold=false;f.update=dt=>update(hold?0:dt);
        window.tick=n=>{for(let i=0;i<n;i++)update(1/30)};
        window.near=id=>{const q=f.locations.get(id);s.teleport([q[0],s.world.support(q[0],q[2]+2.6,q[1]+2,true),q[2]+2.6]);s.yaw=0;s.pitch=.29;s.arm=6};
        }""")
        p.wait_for_function('f.locations.size===3')
    def help_check():
        before=js('c.elapsed')
        if mobile:tap('dialog[open] .form-dialog-head button' if js('f.controls.paused') else '.form-board button:first-child')
        else:p.keyboard.press('F1')
        assert p.locator('.form-dialog-body').evaluate("e=>{e.scrollTop=e.scrollHeight;return e.innerText.includes('越级')&&e.scrollTop+e.clientHeight>=e.scrollHeight-1}")
        click(btn('返回'));assert js('c.elapsed')==before
    boot();print(w,'start',flush=True)
    js("near('guardian')")
    p.wait_for_function("g.focus?.spot?.id==='invite-guardian'")
    if mobile:tap('[data-act=interact]')
    else:p.keyboard.press('f')
    tap('[data-tier=nightmare]');help_check()
    js('hold=true');click(btn('开始挑战'))
    if '--full' in sys.argv:
        # Drive ordinary inputs on the production simulation, including the opponent AI.
        outcome=js("""()=>{let frames=0;hold=false;
          while(c.active&&frames++<5000){
            const q=c.foe.position,dx=q[0]-s.position[0],dz=q[2]-s.position[2];
            s.yaw=Math.atan2(-dx,-dz);s.forward=[-Math.sin(s.yaw),0,-Math.cos(s.yaw)];
            if(Math.hypot(dx,dz)>(s.primaryReach?3.3:1.5))s.keys.add('KeyW');else s.keys.delete('KeyW');
            if(frames%7===1)s.attack();
            if(frames%12===1){s.castSkill('E');s.castSkill('R');if([2,3].includes(s.element))s.castSkill('Q')}
            if(frames%38===1)s.setElement([0,2,3,4,1][Math.floor(frames/38)%5]);
            const dt=f.prepare(.04);if(dt)s.update(s.elapsed+.04,dt);f.update(dt);
          }
          s.keys.clear();return {frames,won:f.controls.panel?.won,message:f.controls.panel?.message,rank:f.book.mastery.guardian}
        }""")
        print(outcome,flush=True)
        assert outcome['won'] and outcome['rank']==3 and '凛冬潮汐' in outcome['message'] and not errors
        shot('victory');results.append(outcome);ctx.close();return
    # Use live victory settlement, with a weakened opponent and one native hit.
    js("""()=>{c.opponent.hp=1;c.proxy.health=1;c.opponent.yaw+=Math.PI;
      s.combat.applyHitToTarget(c.proxy,500,1,s.elapsed,()=>{});tick(2)}""")
    assert js("f.book.mastery.guardian===3 && f.book.wins.phoebe===1")
    assert '凛冬潮汐' in p.locator('.form-dialog-body').inner_text()
    help_check();click(btn('技能装配'))
    tap('[data-slot=R]');tap('[data-source=guardian]');tap('[data-art="guardian.cage"]')
    help_check();assert p.locator('[data-art="guardian.cage"]').get_attribute('aria-pressed')=='true'
    shot('kit')
    p.locator('.outfit select').select_option('guardian')
    tap('[data-slot=Q]');tap('[data-art="guardian.crown"]')
    click(btn('保存搭配'));click(btn('回到岛上'))
    boot();print(w,'restored',js('f.book.kits'),flush=True)
    assert js("f.art('R')?.id==='guardian.cage'")
    if mobile:
        tap('.form-launch');tap('.form-equip')
    else:
        p.keyboard.down('Tab');p.locator('.form-wheel').wait_for()
        p.keyboard.press('e');p.keyboard.up('Tab')
    click(btn('取消'))
    js("near('phoebe')")
    p.wait_for_function("g.focus?.spot?.id==='invite-phoebe'")
    p.wait_for_function("!!f.echoes.get('guardian')?.actor?.elemental?.study",timeout=90000)
    if mobile:tap('[data-act=interact]')
    else:p.keyboard.press('f')
    js('hold=true');click(btn('开始挑战'));p.wait_for_function('c.active && !f.controls.board.hidden');help_check()
    js("""()=>{const q=c.foe.position,z=q[2]+5.4;
      s.teleport([q[0],s.world.support(q[0],z,q[1]+2,true),z]);s.yaw=.48;s.pitch=.58;s.arm=7.2;tick(1)}""")
    p.wait_for_timeout(1200)
    if mobile:tap('.slime-hud [data-skill=R]')
    else:p.keyboard.press('r')
    assert js("!!c.assistant('guardian') && s.getCombatHudState().skills[1].cd>0")
    js('c.ai=()=>{};tick(16)');p.wait_for_timeout(400);shot('summon')
    print('positions',js("[s.position,c.assistant('guardian').position,c.foe.position,s.ctx.camera.position.toArray(),f.echoes.get('guardian').actor.echoOpacity.value]"),flush=True)
    js('tick(15)');p.wait_for_timeout(400);shot('echo')
    js('tick(25)');assert js('c.foeHp<c.foeMaxHp')
    tap('.form-launch');assert not p.locator('.form-equip').is_visible()
    tap('[data-form=guardian]');p.wait_for_function("c.form==='guardian'",timeout=60000)
    js('tick(22)');p.wait_for_function("!!f.bodies.get('guardian').actor.elemental?.study",timeout=90000)
    if not mobile:
        p.keyboard.press('Tab');js('tick(24)');assert js("c.form==='slime'")
        p.keyboard.press('Tab');p.wait_for_function("c.form==='guardian'");js('tick(24)')
    b=p.locator('[data-form-action=light]').bounding_box()
    if mobile:
        touch=ctx.new_cdp_session(p)
        touch.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(x=b['x']+10,y=b['y']+10)]))
        p.wait_for_timeout(390)
        touch.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
    else:
        p.mouse.move(b['x']+10,b['y']+10);p.mouse.down();p.wait_for_timeout(390);p.mouse.up()
    assert js("c.playerPose.name==='heavy'"),js('c.playerPose.name')
    js('tick(47)')
    if mobile:tap('[data-form-action=light]')
    else:p.mouse.click(b['x']+10,b['y']+10)
    assert js("c.playerPose.name==='light'"),js('c.playerPose.name')
    js('tick(34)')
    if mobile:tap('[data-form-action=Q]')
    else:p.keyboard.press('q')
    assert js('c.frozen');js('tick(29)');p.wait_for_timeout(400);shot('ultimate')
    assert js("""()=>{const a=[...document.querySelectorAll('.form-skills button,.form-jump,.form-launch')].map(b=>b.getBoundingClientRect()).filter(r=>r.width);
      return a.every((r,i)=>r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&r.top>=0&&a.slice(i+1).every(t=>r.right<=t.left||t.right<=r.left||r.bottom<=t.top||t.bottom<=r.top))}""")
    assert not errors,errors
    results.append(dict(width=w,height=h,kits=js('f.book.kits'),hp=js('c.foeHp'),errors=errors))
    ctx.close()
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
    for size in [(1280,800),(390,844),(844,390)]:
        if len(sys.argv)<3 or int(sys.argv[2])==size[0]:run(b,*size)
    b.close()
(out/('island-loadout-victory.json' if '--full' in sys.argv else 'island-loadout-browser.json')).write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf8')
