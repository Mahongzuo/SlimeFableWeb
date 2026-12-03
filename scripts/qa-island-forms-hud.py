"""Run an island duel in an isolated browser. Only the unlock and travel to the visitor are seeded."""
import argparse
import json
from pathlib import Path

from playwright.sync_api import sync_playwright


OUT = Path(__file__).resolve().parents[1] / 'qa' / 'evidence'
SEED = """Element.prototype.requestPointerLock=()=>Promise.resolve();
localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low',
meta:{createdAt:1777777777700},selectedDay:'0101',life:{forms:{wins:{phoebe:1},selected:'slime'}}}));"""
INSPECT = """() => {
  const visible=e=>!!e&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
  const rect=s=>document.querySelector(s).getBoundingClientRect();
  const hp=rect('.form-vital-player'),target=rect('.form-vital-enemy'),camera=g.app.camera;
  const a=f.npcs.get(f.match.id).actor, bone=a.displayedHead;
  const ndc=bone.getWorldPosition(camera.position.clone());ndc.y+=.12;ndc.project(camera);
  const projected=[(ndc.x+1)*innerWidth/2,(1-ndc.y)*innerHeight/2];
  const intersect=e=>{const r=e.getBoundingClientRect();
    return Math.min(hp.right,r.right)-Math.max(hp.left,r.left)>0&&Math.min(hp.bottom,r.bottom)-Math.max(hp.top,r.top)>0};
  const controls='.form-dock,.form-stick,.form-jump,.form-launch,.slime-hud .elements,.slime-hud .skills-dock';
  return {size:[innerWidth,innerHeight],touch:matchMedia('(any-pointer:coarse)').matches,form:f.combat.form,
    player:[hp.x,hp.y,hp.width,hp.height],enemy:[target.x,target.y,target.width,target.height],projected,
    bone:bone.name,shield:visible(document.querySelector('.form-guard'))>0,
    enemies:[...document.querySelectorAll('[aria-label="对手生命"]')].filter(visible).length,
    players:[...document.querySelectorAll('[aria-label="玩家生命"]')].filter(visible).length,
    duplicates:[...document.querySelectorAll('.arpg-target-label,.health-meter')].filter(visible).length,
    overlaps:[...document.querySelectorAll(controls)].filter(e=>visible(e)&&intersect(e)).map(e=>[e.className,e.getBoundingClientRect().toJSON()]),
    drift:Math.hypot(target.x+target.width/2-projected[0],target.bottom-projected[1]),
    hp:document.querySelector('[aria-label="玩家生命"]').value,enemyHp:document.querySelector('[aria-label="对手生命"]').value};
}"""


def face(page, offset=0):
    page.evaluate("""angle=>{const p=f.combat.foe.position;s.pitch=.17;s.arm=angle>1?2.1:5.1;
      s.yaw=Math.atan2(s.position[0]-p[0],s.position[2]-p[2])+angle;}""", offset)
    page.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')


def inspect(page, name, shield=True):
    # Read the DOM and world coordinates in the same animation frame.
    page.wait_for_function("""shield=>!document.querySelector('.form-vital-enemy').hidden &&
        !!document.querySelector('.form-guard').getClientRects().length===shield""",arg=shield)
    result=page.evaluate(INSPECT)
    assert result['drift'] < 2 and result['bone']=='mixamorigHeadTop_End', result
    assert result['players']==1 and result['enemies']==1 and not result['duplicates'] and result['shield']==shield, result
    assert not result['overlaps'], result
    x,y,w,h=result['player']
    assert abs(x+w/2-result['size'][0]/2)<2 and y>result['size'][1]*.65, result
    page.screenshot(path=OUT/('island-forms-hud-'+name+'.jpg'),type='jpeg',quality=90)
    return result


def start(page, opponent):
    page.evaluate("""id=>{const p=f.locations.get(id);s.teleport([p[0],p[1],p[2]+2]);s.yaw=0;s.pitch=.17;}""", opponent)
    page.wait_for_function("id=>g.focus?.spot?.id==='invite-'+id",arg=opponent)
    page.wait_for_function("Number(getComputedStyle(document.querySelector('#game-ui .toast')).opacity)<.02")
    begin=page.get_by_text('开始挑战',exact=True)
    if page.evaluate("matchMedia('(any-pointer:coarse)').matches"):
        page.locator('[data-act=interact]').tap()
        begin.tap()
    else:
        page.keyboard.press('f')
        begin.click()
    page.wait_for_function('f.combat.active')
    page.evaluate("""()=>{const p=f.match.center;s.teleport([p[0],p[1],p[2]+6]);}""")
    face(page,.38)


def switch(page, key, form):
    if page.evaluate("matchMedia('(any-pointer:coarse)').matches"):
        touch=page.context.new_cdp_session(page)
        rect=page.locator('.form-launch').bounding_box()
        point={'x':rect['x']+8,'y':rect['y']+rect['height']/2,'id':1}
        touch.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[point]})
        page.wait_for_function('f.controls.wheelOpen')
        axis='x' if key=='ArrowRight' else 'y'
        point[axis]+=35 if key=='ArrowRight' else -35
        touch.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[point]})
        touch.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        touch.detach()
    else:
        page.keyboard.down('Tab')
        page.wait_for_function('f.controls.wheelOpen')
        page.keyboard.press(key)
        page.keyboard.up('Tab')
    page.wait_for_function("form=>f.combat.form===form && !f.changing",arg=form)


def run(browser, base, mobile):
    size={'width':390,'height':844} if mobile else {'width':1280,'height':720}
    context=browser.new_context(viewport=size,has_touch=mobile,is_mobile=mobile,device_scale_factor=1)
    context.add_init_script(SEED)
    page=context.new_page()
    page.set_default_timeout(70000)
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.goto(base.rstrip('/')+'/?date=0101',wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.ready && ['play','title'].includes(window.__game?.state)")
    if page.evaluate("__game.state==='title'"):
        page.locator('[data-act=start]:visible').first.click()
    newcomer=page.locator('dialog[open] [data-action=close]')
    if newcomer.count():
        newcomer.first.evaluate('b=>b.click()')
    page.evaluate('window.g=__game;window.s=__slime;window.f=g.forms')
    page.wait_for_function('f.locations.size===3')
    start(page,'guardian')
    report={'bundle':page.evaluate("Array.from(document.scripts,s=>s.src).find(s=>/home-[^/]+\\.js$/.test(s))")}
    name='portrait' if mobile else 'desktop'
    report['slime']=inspect(page,name+'-slime')
    print(name,'slime',flush=True)
    if not mobile:
        page.keyboard.down('g')
        try:
            page.wait_for_function('s.aiming')
            face(page)
            report['aim']=inspect(page,'desktop-aim')
        finally:
            page.keyboard.up('g')
        face(page,1.45)
        page.wait_for_function("document.querySelector('.form-vital-enemy').hidden")
        assert page.locator('[aria-label="玩家生命"]').is_visible()
        face(page,3.14159)
        page.wait_for_function("""f.npcs.get('guardian').actor.displayedHead.getWorldPosition(g.app.camera.position.clone())
            .applyMatrix4(g.app.camera.matrixWorldInverse).z>0""")
        assert not page.locator('[aria-label="对手生命"]').is_visible()
        report['offscreenAndBehindHidden']=True
        face(page)
    switch(page,'ArrowRight','phoebe')
    face(page,.26)
    report['human']=inspect(page,name+'-phoebe')
    if mobile:
        page.set_viewport_size({'width':844,'height':390})
        page.wait_for_function('innerWidth>innerHeight')
        face(page,.26)
        report['landscape']=inspect(page,'landscape-phoebe')
        switch(page,'ArrowUp','slime')
        report['landscapeSlime']=inspect(page,'landscape-slime')
    else:
        for opponent in ['phoebe','florolo']:
            page.get_by_text('挑战菜单',exact=True).click()
            page.get_by_text('认输',exact=True).click()
            page.get_by_text('回到岛上',exact=True).click()
            start(page,opponent)
            report[opponent]=inspect(page,'desktop-against-'+opponent,shield=False)
    assert not errors, errors
    context.close()
    return report


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--base',default='http://127.0.0.1:5278')
    args=parser.parse_args()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
        proof={'desktop':run(browser,args.base,False),'mobile':run(browser,args.base,True)}
        (OUT/'island-forms-hud.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
        browser.close()
