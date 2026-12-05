"""Run against the local production build in disposable, pointer-lock-free Chrome contexts."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys

out = Path('qa/evidence/meadow-start')
out.mkdir(parents=True, exist_ok=True)
base = 'http://127.0.0.1:5180/'
errors = []


def page(browser, mobile=False):
    p = browser.new_page(viewport=dict(width=390 if mobile else 1280, height=844 if mobile else 720),
                         has_touch=mobile, is_mobile=mobile)
    p.set_default_timeout(45000)
    p.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()')
    p.on('pageerror', lambda ex: errors.append(str(ex)))
    return p


def shot(p, name):
    p.screenshot(path=out/(name+'.jpg'), quality=91)


def boot(p):
    p.goto(base, wait_until='domcontentloaded')
    p.wait_for_function("window.__game?.state==='play' && __slime.ready", timeout=150000)
    p.evaluate("""()=>{document.querySelector('dialog[open] [data-action=close]')?.click();
      Object.assign(window,{g:__game,s:__slime,f:__game.forms,c:__game.forms.combat});
      g.graphics.set('low');g.app.director.setTime(800);g.app.director.mode='clear'}""")


def forms(browser, mobile):
    p = page(browser,mobile)
    e = p.evaluate
    boot(p)
    seeds = e("Object.entries(g.save.data.life.bag).filter(([k])=>k.startsWith('seed-'))")
    assert len(seeds)==32 and all(v==5 for k,v in seeds), seeds
    assert e('!Object.keys(f.book.wins).length')
    if not mobile:
        e("g.openSeedPicker(()=>{})")
        assert p.locator('[data-pick]').count()==32
        shot(p,'seeds')
        p.keyboard.press('Escape')
    for direction, who in [('Left','florolo'),('Right','phoebe'),('Down','guardian')]:
        if mobile:
            p.locator('.form-launch').tap()
            p.locator('[data-form='+who+']').tap()
        else:
            p.keyboard.down('Tab')
            p.locator('.form-wheel').wait_for()
            p.keyboard.press('Arrow'+direction)
            if who=='phoebe':
                p.wait_for_timeout(350)
                shot(p,'wheel')
            p.keyboard.up('Tab')
        p.wait_for_function("c.form==='"+who+"'&&!f.changing",timeout=120000)
    assert e('!Object.keys(f.book.wins).length')
    boot(p)
    p.wait_for_function("c.form==='guardian'&&!f.changing",timeout=120000)
    assert e("g.save.data.life.bag['seed-corn']===5")
    p.wait_for_function("f.locations.size===3")
    e("""()=>{const q=f.locations.get('guardian');s.teleport([q[0],s.world.support(q[0],q[2]+2.6,q[1]+2,true),q[2]+2.6]);s.yaw=0;s.pitch=.29;s.arm=6}""")
    p.wait_for_function("g.focus?.spot?.id==='invite-guardian'")
    if mobile:p.locator('[data-act=interact]').tap()
    else:p.keyboard.press('f')
    p.locator('[data-tier=hard]').click()
    for key in [True,False]:
        if key:p.keyboard.press('F1')
        else:p.get_by_role('button',name='F1 帮助',exact=True).last.click()
        assert p.locator('dialog[open] .form-dialog-body').evaluate("e=>{e.scrollTop=e.scrollHeight;return e.innerText.includes('20%')&&e.scrollTop+e.clientHeight>=e.scrollHeight-1}")
        p.get_by_role('button',name='返回',exact=True).last.click()
        assert p.locator('[data-tier=hard]').get_attribute('aria-pressed')=='true'
    assert '+15%' in p.locator('dialog[open]').inner_text()
    shot(p,'invite-phone' if mobile else 'invite')
    p.get_by_role('button',name='开始挑战',exact=True).click()
    p.wait_for_function('c.active')
    # Accelerate only the opponent defeat. Use production hit, settlement and persistence.
    e("""()=>{c.opponent.hp=1;c.proxy.health=1;c.opponent.yaw+=Math.PI;
      s.combat.applyHitToTarget(c.proxy,500,1,s.elapsed,()=>{});f.update(.04)}""")
    p.wait_for_function('f.controls.panel?.won')
    assert '+15%' in p.locator('dialog[open]').inner_text()
    shot(p,'reward-phone' if mobile else 'reward')
    assert e("f.book.mastery.guardian===2&&c.hp===c.maxHp")
    # Reopen as a legacy seed recipient, preserving the actual victory record.
    e("""()=>{const l=g.save.data.life;l.records['gift-seeds']=1;l.bag['seed-corn']=8;
       delete l.bag['seed-cabbage'];g.save.write()}""")
    boot(p)
    p.wait_for_function("c.form==='guardian'&&!f.changing",timeout=120000)
    assert e("f.book.mastery.guardian===2&&c.maxHp===Math.round(c.healthByElement[c.element]*1.15)")
    assert e("g.save.data.life.bag['seed-corn']===13&&g.save.data.life.bag['seed-cabbage']===5")
    print('PASS forms, reload, help, hard settlement, legacy inventory',mobile,e('c.maxHp'),flush=True)
    p.context.close()


def garden(browser):
    p=page(browser)
    e=p.evaluate
    p.goto(base+'?meadow=island',wait_until='domcontentloaded')
    p.wait_for_function("document.body.dataset.meadow==='ready'",timeout=150000)
    e("""()=>{document.querySelectorAll('#orchard-preview button')[6].click();
      document.querySelector('#orchard-preview').style.display='none';
      __slime.yaw=Math.PI+1.44;__slime.arm=6.5;__slime.pitch=.57;
      window.l=__game.save.data.life;window.id='farm-1-0';
      Object.assign(l.plots[id],{pollinated:true,fertility:1});__game.save.write();
      window.roots=id=>{const g=__game.farmRegistry.plots.get(id).group,pts=[];
        g.traverse(m=>{if(!m.userData.high||!m.position.y&&!m.instanceMatrix.array[13])return;
          for(let i=0;i<m.count;i++){const a=m.instanceMatrix.array;
            pts.push([a[16*i+12]+m.position.x,a[16*i+14]+m.position.z].map(v=>v.toFixed(4)).join(','))}});
        return pts.sort()}}""")
    p.locator('#crop-boost').wait_for()
    p.wait_for_function('roots(id).length>1')
    p.wait_for_timeout(900)
    before=e('roots(id)')
    assert len(set(before))==len(before)
    shot(p,'sown')
    e('window.roll=Math.random;Math.random=()=>.045')
    p.locator('#crop-boost').click()
    p.wait_for_function('l.plots[id].giantKg>0')
    e('Math.random=roll')
    assert e('roots(id)')==before
    p.wait_for_timeout(1850)
    assert e('roots(id)')==before
    shot(p,'giant')
    p.keyboard.press('F3')
    p.wait_for_timeout(500)
    shot(p,'corn-field')
    p.keyboard.press('F3')
    assert e("l.plots['farm-2-1'].giantKg>0 && roots('farm-2-1').length===roots('farm-2-0').length && roots('farm-2-1').length>1")
    p.keyboard.press('f')
    p.wait_for_function('!l.plots[id]')
    e("""()=>{const q=__game.farmRegistry.plots.get('farm-2-1').spec;
       __slime.teleport([q.x,q.y+.35,q.z-2.15]);__slime.yaw=Math.PI+1.44;__slime.pitch=.75;__slime.arm=6.5}""")
    p.keyboard.press('F3')
    p.wait_for_timeout(1800)
    shot(p,'cabbage-field')
    print('PASS giant corn roots',len(before),'cabbage',e("roots('farm-2-1').length"),'manual harvest',flush=True)
    p.context.close()


with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    for name,run in [('garden',lambda:garden(b)),('desktop',lambda:forms(b,False)),('phone',lambda:forms(b,True))]:
        if len(sys.argv)==1 or name in sys.argv:run()
    b.close()
assert not errors,errors
