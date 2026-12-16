"""Journal acceptance using independent headless Chrome and isolated saves."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys, json, base64, subprocess
out=Path(__file__).resolve().parents[1]/'qa/evidence/watercolor-journal'
out.mkdir(exist_ok=True,parents=True)
layout=sys.argv[1]
base='http://127.0.0.1:5180/'
width,height={'portrait':(390,844),'landscape':(844,390),'wide':(1920,864)}.get(layout,(1440,810))
touch=layout in ('portrait','landscape')
def shot(tag):
    page.wait_for_timeout(260)
    page.screenshot(path=out/(layout+'-'+tag+'.jpg'),quality=92)
    print(tag,flush=True)
def visit(level=''):
    page.goto(base+('level.html?id='+level if level else '?date=0925'),wait_until='domcontentloaded')
    if level:
        page.wait_for_timeout(3200)
        return
    wait('window.__slime?.ready && window.__game.state==="play"',timeout=160000)
    e("""()=>{window.g=__game;window.s=__slime;window.f=g.forms;window.a=__app;window.o=__ocean;
       a.director.setTime(810);a.director.mode='clear';document.querySelector('dialog[open] [data-action=close]')?.click()}""")
    page.wait_for_timeout(550)
def sample(scene):
    press=page.keyboard.press
    if scene=='life':
        visit('1021-rpg')
        wait('window.__slime?.ready && __level.phase==="play" && document.querySelector(".health-meter progress").max>1',timeout=60000)
        check_life('.health-meter')
        shot('battle')
        return
    if scene=='modes':
        for level in ['0101-match','0101-defense','0109-skirmish','0804-2007','1021-rpg']:
            visit(level)
            shot(level)
        return
    visit()
    if scene=='duel':
        e("()=>{s.magic.endExploration();g.duel.open('al-khwarizmi',1)}")
        wait('g.duel.actor?.ready')
        shot('invite')
        e('g.duel.start()')
        wait('g.duel.phase==="fight"')
        shot('duel')
        check_life('.history-duel .health-meter')
        e('g.duel.stop()')
        return
    if scene=='atlas':
        e("()=>{window.maps=g.atlas;g.historyMap.show()}")
        page.locator("[data-region=world-atlas]").click(timeout=15000)
        page.wait_for_timeout(750)
        shot('atlas')
        e("()=>{maps.book.r=undefined;maps.book.v=1;maps.book.paint();maps.book.dialog.querySelector('.wa-card').click()}")
        shot('region')
        e("()=>{const r=maps.book.r;maps.book.close();return maps.go(r,r.points[0])}")
        wait('maps.active&&!maps.loading',timeout=90000)
        page.wait_for_timeout(1000)
        shot('arrival')
        return
    if scene=='book':
        for tab in ['journey','home','ranch','artisan','dex','fish','ecology','museum','wild','space','aliens','ninth','shadows','specialty','whale']:
            e("tab=>g.openDexTab(tab)",tab)
            wait('g.life.dexOpen',timeout=3000)
            shot(tab if tab!='journey' else 'journal')
            e("g.closeDex(false)")
        e("g.openSaveManager()")
        shot('save')
        press('Escape')
        e('g.pauseGame()')
        shot('pause')
        e('g.toTitle()')
        shot('title')
        return
    if scene in ('health','seals'):
        assert not page.locator('.form-vital-player:visible,.health-meter:visible,.wi-hero:visible').count()
        wait("f.locations.has('guardian')")
        e("""()=>{let q=f.locations.get('guardian');s.teleport([q[0],s.world.support(q[0],q[2]+2,q[1]+2,true),q[2]+2]);s.yaw=0;s.pitch=.25}""")
        e("f.load('guardian',f.npcs).then(()=>true)")
        e("f.start('guardian',false,'medium')")
        wait('f.combat.active')
        if scene=='seals':
            # Freeze only the sparring partner, keeping the player's input, values and rendering live.
            e('f.combat.opponent.stun=120')
            for n,name in enumerate(['wind','fire','water','volt','stone','dark','phoebe','guardian','florolo']):
                if n<6:
                    wait('s.skills.switchCd<.001',timeout=8000)
                    press(str(n+1))
                else:
                    wait('f.available() && !f.changing && f.combat.canSwitch',timeout=14000)
                    page.keyboard.down('Tab')
                    wait('f.controls.wheelOpen')
                    press(['ArrowRight','ArrowDown','ArrowLeft'][n-6])
                    page.keyboard.up('Tab')
                wait('name=>document.querySelector(".form-vital-player").dataset.seal===name',arg=name,timeout=20000)
                e('f.combat.player.hp=f.combat.maxHp*.78')
                page.wait_for_timeout(600)
                check_life('.form-vital-player')
                shot('seal-'+name)
            return
        shot('boss')
        check_life('.form-vital-player')
        e('f.combat.player.hp=f.combat.maxHp*.21')
        wait('document.querySelector(".form-vital-player").classList.contains("critical")',timeout=5000)
        check_life('.form-vital-player')
        shot('critical')
        return
    if scene=='menus':
        page.wait_for_timeout(800)
        shot('land')
        for key,tag,back in [('F2','quick','F2'),('b','journal','b'),('j','history','Escape'),('8','sky','Escape'),('m','map','Escape'),('v','build','v'),('F1','help','F1')]:
            press(key);page.wait_for_timeout(300);shot(tag);press(back);page.wait_for_timeout(280)
            if e("g.state!=='play'"):press('Escape')
        return
    if scene=='forms':
        for name,d in [('phoebe','Right'),('guardian','Down'),('florolo','Left'),('slime','Up')]:
            wait('f.available() && !f.busy && f.combat.canSwitch',timeout=20000)
            page.keyboard.down('Tab')
            wait("f.controls.wheelOpen",timeout=5000)
            press('Arrow'+d)
            if name=='phoebe':shot('wheel')
            page.keyboard.up('Tab')
            wait('name=>f.combat.form===name',arg=name,timeout=30000)
            page.wait_for_timeout(700)
            shot(name)
            if layout!='before':
                verify()
        return
    return actions(scene)
def check_life(selector):
    result=e("""sel=>{
        const b=document.querySelector(sel),p=b.querySelector('progress'),r=b.getBoundingClientRect();
        const overlap=[...document.querySelectorAll('button.mist-action,button.mist-action kbd')].some(el=>{
           const t=el.getBoundingClientRect();
           return t.width&&r.left<t.right&&r.right>t.left&&r.bottom>t.top&&r.top<t.bottom
        });
        return [r.x+r.width/2,innerHeight-r.bottom,overlap,p.value,p.max,sel==='.health-meter'?__level.life:sel.startsWith('.history-duel')?g.duel.foe.player.health:f.combat.hp,b.innerText]
    }""",selector)
    print(selector,result)
    x,bottom,overlap,hp,limit,expected,_=result
    assert abs(x-width/2)<1 and 0<=bottom<=40 and not overlap and abs(hp-expected)<.01 and limit>1
def verify():
    rows=e("""()=>[...document.querySelectorAll('button.mist-action')].filter(b=>b.getBoundingClientRect().width).map(b=>{
      let r=b.getBoundingClientRect(),p=b.querySelector('kbd path'),k=b.querySelector('kbd');
      return [b.dataset.hudSlot,r.x,r.y,r.width,r.height,p?.getBoundingClientRect().x-k?.getBoundingClientRect().x,k?.getBoundingClientRect().width,b.dataset.paint]})""")
    print([row[-1] for row in rows],flush=True)
    assert len(rows)==7
    for slot,x,y,w,h,xfill,kw,art in rows:
        assert x>=0 and y>=0 and x+w<=width and y+h<=height and art and (not touch or w>=48)
        if slot in ('attack','dodge'):assert (xfill<kw*.49)==(slot=='attack')
        for other,u,v,a,b,*_ in rows:
            if other!=slot:assert x+w<=u or u+a<=x or y+h<=v or v+b<=y,(slot,other)
def actions(scene):
    if scene!='combo':raise ValueError(scene)
    wait('f.available() && s.magicInputAvailable')
    verify()
    page.mouse.move(width//2,height//2)
    cdp=page.context.new_cdp_session(page)
    video=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate','12','-i','pipe:0','-vcodec','libx264','-pix_fmt','yuv420p','-crf','18','-movflags','+faststart',str(out/(layout+'-combo.mp4'))],stdin=subprocess.PIPE)
    def record(n=1,tag=None):
        for i in range(n):
            data=base64.b64decode(cdp.send('Page.captureScreenshot',{'format':'jpeg','quality':90})['data'])
            video.stdin.write(data)
            if tag and i==0:(out/(layout+'-'+tag+'.jpg')).write_bytes(data)
    def state(slot,cls):
        wait("""([slot,cls])=>[...document.querySelectorAll('button.mist-action')].some(b=>b.dataset.hudSlot===slot && b.offsetWidth && b.classList.contains(cls))""",arg=[slot,cls],timeout=4000)
    try:
        record(3)
        for key in ('E','R'):
            page.keyboard.down(key.lower())
            state(key,'cooling')
            print(key,e("key=>[s.skills.getCooldown(s.element,key),document.querySelector('.skills-dock [data-hud-slot='+key+'] .sk-cd').textContent]",key))
            record(3,key)
            page.keyboard.up(key.lower())
            record(4)
        page.mouse.down(button='right')
        state('dodge','cooling')
        print('dash',e('s.homeDashCooldown'))
        record(2,'dash')
        page.mouse.up(button='right')
        record(10)
        page.keyboard.down('Space')
        state('jump','charging')
        record(6,'jump')
        wait("s.umbrella.lifting",timeout=4000)
        record(9,'lift')
        page.keyboard.up('Space')
        record(6,'glide')
        page.keyboard.press('Space')
        record(15)
        wait('f.available() && !f.busy && f.combat.canSwitch',timeout=20000)
        page.keyboard.down('Tab')
        record(4)
        wait('f.controls.wheelOpen',timeout=5000)
        page.keyboard.press('ArrowRight')
        record(7)
        page.keyboard.up('Tab')
        wait("f.combat.form==='phoebe'",timeout=30000)
        record(6)
        page.mouse.down()
        record(10,'heavy')
        page.mouse.up()
        record(8)
        assert not e("document.querySelectorAll('button.ink-down').length")
        verify()
        page.keyboard.down('Tab')
        wait("f.controls.wheelOpen",timeout=5000)
        page.keyboard.press('e')
        page.keyboard.up('Tab')
        shot('outfit')
    finally:
        video.stdin.close()
        assert video.wait()==0

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    errors=[]
    for scene in sys.argv[2:]:
        page=browser.new_page(viewport={'width':width,'height':height},is_mobile=touch,has_touch=touch or layout=='wide',locale='en-US' if layout in ('wide','landscape') else 'zh-CN')
        page.on('pageerror',lambda x:print('PAGE ERROR',str(x)[:160]))
        page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,quality:'low',life:{home:{ranch:{starter:'later'}}}}))""")
        e=page.evaluate;wait=page.wait_for_function;page.set_default_timeout(95000)
        try:sample(scene)
        except Exception as x:print('FAIL',scene,repr(x),flush=True);errors.append(scene)
        finally:page.close()
    browser.close()
    assert not errors,errors
