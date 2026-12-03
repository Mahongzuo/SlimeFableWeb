"""Check the production harbor HUD without touching a player's tab or save."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

base = sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:5278/'
out = Path(__file__).resolve().parents[1]/'qa/evidence'
sizes = [(1014,1217,True),(390,844,True),(852,393,True),(1280,720,False),
         (760,912,True),(667,375,True)]
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True,
        args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
    for w,h,touch in sizes:
        if len(sys.argv)>2 and str(w) not in sys.argv[2:]: continue
        ctx=browser.new_context(viewport=dict(width=w,height=h),has_touch=touch,is_mobile=touch and w<1000)
        ctx.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
          localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low',meta:{createdAt:1777777777700},life:{coins:0}}))""")
        p=ctx.new_page()
        errors=[]
        p.on('pageerror',lambda e:(errors.append(str(e)),print(e,flush=True)))
        p.on('requestfailed',lambda r:print('failed',r.url[:120],flush=True) if r.resource_type=='script' else None)
        print('opening',w,flush=True)
        p.set_default_timeout(30000)
        p.goto(base,wait_until='domcontentloaded',timeout=120000)
        p.wait_for_function("window.__game?.state==='play' && __slime.ready",timeout=150000)
        print('ready',w,flush=True)
        starter=p.locator('dialog[open] [data-action=close]')
        if starter.count():starter.first.evaluate('b=>b.click()')
        p.evaluate("""()=>{window.g=__game;window.s=__slime;window.f=g.forms;
            g.app.director.setTime(800);g.app.director.mode='clear'}""")
        p.locator('.form-party').wait_for()
        assert p.locator('.form-member-face:visible').count()==6
        assert not p.locator('.element-stack:visible,.form-vital-player:visible').count()
        p.evaluate("new Promise((ok,bad)=>{let i=new Image();i.onload=ok;i.onerror=bad;i.src='/forms/slime-party.webp'})")
        p.wait_for_timeout(500)
        p.screenshot(path=out/f'island-tiers-explore-{w}.jpg',quality=90)
        boxes=p.evaluate("""()=>Array.from(document.querySelectorAll('.form-party,.hud-day,.keys,.orchard-stick,.form-stick,.form-jump,.form-launch,.sk-btn,.history-map-hud,.hud-buttons,.sk-role,[data-act],.channel-btn,.coins')).flatMap(e=>{
          let r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,t=document.elementFromPoint(x,y);
          return !r.width||getComputedStyle(e).visibility==='hidden'?[]:[[e.className,...[r.x,r.y,r.width,r.height].map(Math.round),e.matches('button')&&!e.contains(t)?t?.outerHTML.slice(0,60)||'outside':'']]
        })""")
        visible={b[0]:b[1:5] for b in boxes}
        assert not [b for b in boxes if b[-1]],boxes
        for a,b in [('form-party','hud-day'),('form-party','orchard-stick'),('form-party','keys card'),
                    ('history-map-hud','form-launch'),('history-map-hud','sk-role')]:
            if a in visible and b in visible:
                x,y,u,v=visible[a]
                i,j,m,n=visible[b]
                assert x+u<=i or i+m<=x or y+v<=j or j+n<=y,(a,b,visible)
        print(w,visible['form-party'],flush=True)
        def click(loc):
            if touch:loc.tap()
            else:loc.click()
        def label(t):return p.get_by_text(t,exact=True).locator('visible=true').first
        click(p.locator('[data-member="2"]'))
        p.wait_for_function("""s.element===2 && document.querySelector('[data-member="2"][aria-pressed=true]') && s.skills.switchCd<=.001""")
        p.keyboard.press('3')
        p.wait_for_function("""s.element===0 && document.querySelector('[data-member="0"][aria-pressed=true]')""")
        if w in (390,852,1280):
            p.wait_for_function('f.locations.size===3')
            p.evaluate("""()=>{const q=f.locations.get('guardian');s.teleport([q[0],s.world.support(q[0],q[2]+2,q[1]+2,true),q[2]+2]);s.yaw=0;s.pitch=.25}""")
            p.wait_for_function("g.focus?.spot?.id==='invite-guardian'")
            if touch:click(p.locator('[data-act=interact]'))
            else:p.keyboard.press('f')
            if touch:click(label('F1 帮助'))
            else:p.keyboard.press('F1')
            p.get_by_text('六系接力',exact=True).last.wait_for()
            assert p.locator('.form-dialog-body').evaluate('e=>{e.scrollTop=e.scrollHeight;return e.scrollTop+e.clientHeight>=e.scrollHeight-1}')
            click(label('返回'))
            click(label('开始挑战'))
            p.locator('.island-form-fighting .form-vital-player').wait_for(timeout=120000)
            assert p.locator('.form-member-bar:visible').count()==6
            click(label('挑战菜单'));click(label('认输'));click(label('回到岛上'))
            p.locator('.island-form-exploring .form-party').wait_for()
            assert not p.locator('.element-stack:visible,.form-vital-player:visible,.form-party .fallen').count()
        assert not errors,errors
        ctx.close()
        print(w,'OK',flush=True)
    browser.close()
