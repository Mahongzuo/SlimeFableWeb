"""Exercise the real 1021-rpg entry, skill dock, field controls and help in isolated Chromium."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parents[1] / 'qa' / 'evidence'
NAMES = ['凝时回澜','天穹龙卷','天坠爆炎','万钧雷狱','蚀界黑洞','断界一线']

# High-health, stationary QA opponents on the existing starting lane. Input, camera,
# skills, occlusion, hit callbacks and the encounter state machine remain live.
SETUP = """() => {
 const a=__slime,l=__level, spawn=a.position.slice(), target=l.enemies[0], other=l.enemies[4];
 a.ctx.renderer.setPixelRatio(.65);a.ctx.renderer.shadowMap.enabled=false;
 const fixture=window.magicFixture={spawn,events:[],controls:[]};
 fixture.prepare=(el)=>{
   a.cancelMagicInput();a.skills.reset();a.setElement(el,true);
   a.teleport(spawn);a.yaw=0;a.pitch=.14;a.forward=[0,0,-1];a.arm=3.4;
   for(const [enemy,dx] of [[target,-.8],[other,.8]]){
     const x=spawn[0]+dx,z=spawn[2]-2.8,y=a.world.terrain(x,z)??spawn[1];
     enemy.target.position=[x,y,z];enemy.target.health=enemy.target.maxHealth=2000;
     enemy.target.aura=null;enemy.stun(300,l.encounter.clock);enemy.clearShots();
   }
 };
 const hit=a.magicHit.bind(a);
 a.magicHit=(center,def)=>{
   const old=a.combat.targets.map(t=>({hp:t.health,pos:t.position.slice()}));
   hit(center,def);
   fixture.events.push({el:def.element,center:[...center],blocked:a.combat.blocked(a.position,center),
     damage:a.combat.targets.map((t,i)=>old[i].hp-t.health),
     movement:a.combat.targets.map((t,i)=>Math.hypot(...t.position.map((v,k)=>v-old[i].pos[k])))});
 };
 const cut=a.magicCutHit.bind(a);
 a.magicCutHit=(plane,def,origin,range,withinStroke)=>{
   const before=a.combat.targets.map(t=>t.hits);cut(plane,def,origin,range,withinStroke);
   fixture.cut=a.combat.targets.map((t,i)=>t.hits-before[i]);
 };
 const channel=a.magic.channel.bind(a.magic); a.magic.channel=(...args)=>{fixture.controls.push(args.slice(0,2));return channel(...args)};
}"""

def check_help(page, use_key):
    if use_key:
        page.keyboard.press('F1')
    else:
        page.locator('.gate-help-launch').click()
    panel = page.locator('#gate-help[open]')
    panel.wait_for()
    panel.locator('summary').click()
    assert '物 Q' in panel.locator('ol').inner_text()
    panel.locator('li').last.scroll_into_view_if_needed()
    before = page.evaluate('__level.encounter.clock')
    page.wait_for_timeout(220)
    assert page.evaluate('__level.encounter.clock') == before
    panel.locator('.gh-back').click()
    assert not page.locator('#gate-help[open]').count()
    assert page.evaluate('__level.phase') == 'play'


def check_cover(page):
    wall=page.evaluate('''()=>{const a=__slime,w=a.world;magicFixture.prepare(0);
      for(const box of w.boxes){const {min,max}=box;
        if(max[1]-min[1]<.8)continue;
        for(const axis of [0,2]){
          if(max[axis]-min[axis]>1.9)continue;
          const mid=[(max[0]+min[0])*.5,0,(max[2]+min[2])*.5],p=[...mid],t=[...mid];
          p[axis]=min[axis]-.65;t[axis]=max[axis]+.65;
          p[1]=w.support(p[0],p[2],min[1]+.5);
          if(p[1]===null)continue;
          t[1]=w.support(t[0],t[2],min[1]+.5)??p[1];
          if(Math.abs(p[1]-t[1])>.6||!a.combat.blocked(p,t))continue;
          a.teleport(p);a.combat.targets[0].position=t;
          const visible=[...p];visible[axis]-=.6;a.combat.targets[4].position=visible;
          return box.name;
        }
      }throw Error('此战场未找到可验证的现成掩体');
    }''')
    page.keyboard.press('q')
    damage=page.evaluate('magicFixture.events.at(-1).damage')
    assert damage[0]==0 and damage[4]>0,{'cover':wall,'damage':damage}
    return {'wall':wall,'occludedDamage':damage[0],'exposedDamage':damage[4]}


def run(base, touch, browser, report):
    ctx=browser.new_context(viewport={'width':390 if touch else 900,'height':844 if touch else 600},has_touch=touch,is_mobile=touch)
    page=ctx.new_page()
    page.route_web_socket("**/*",lambda socket:None)
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' and 'THREE.WebGLProgram' in msg.text else None)
    page.set_default_timeout(45000)
    page.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve();")
    page.goto(base+'/level.html?id=1021-rpg')
    page.wait_for_function("window.__slime?.ready && __level.phase==='play'")
    page.evaluate(SETUP)
    check_help(page,not touch)
    page.wait_for_function('__slime.magicInputAvailable')
    boot=page.evaluate("({phase:__level.phase,vertices:__slime.latest.count})")
    assert boot['vertices'] > 0
    boot['occlusion']=check_cover(page)
    if not touch:
        page.evaluate('''() => {magicFixture.prepare(4);__slime.arm=7;__slime.pitch=.04;
          for(const e of __level.enemies.filter(e=>e.living))e.target.position[2]+=25;
          window.photoReady=__level.encounter.clock+.4;}''')
        page.wait_for_function('__level.encounter.clock>photoReady')
        page.keyboard.down('q')
        page.wait_for_function('__slime.magic.age>1.1')
        page.screenshot(path=OUT/'small-magic-battle.jpg',quality=90)
        page.keyboard.up('q')
    results=[]
    for element,name in enumerate(NAMES):
        print(('touch ' if touch else 'desktop ')+name,flush=True)
        page.evaluate('el=>magicFixture.prepare(el)',element)
        q=page.locator('[data-skill=Q]')
        page.wait_for_function("n=>document.querySelector('[data-skill=Q]').title.includes(n)",arg=name)
        if not touch:
            for slot in ['E','R']:
                page.keyboard.press(slot)
                assert page.evaluate("([el,s])=>__slime.skills.getCooldown(el,s)>0",[element,slot])
            page.evaluate('el=>magicFixture.prepare(el)',element)
        if touch:
            rect=q.bounding_box();assert rect
            x,y=rect['x']+rect['width']/2,rect['y']+rect['height']/2
            if element==1:
                # One finger holds Q; the second steers the world-space funnel on the canvas.
                cd=ctx.new_cdp_session(page)
                button={'x':x,'y':y,'id':0}
                finger={'x':160,'y':390,'id':1}
                yaw=page.evaluate('__slime.yaw')
                cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[button]})
                cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[button,finger]})
                finger['x']+=55
                cd.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[button,finger]})
                assert page.evaluate('q=>Math.abs(__slime.yaw-q)>.12 && __slime.magic.held',yaw)
                cd.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
                cd.detach()
            else:
                page.touchscreen.tap(x,y)
        else:
            page.keyboard.press('q')
        assert page.evaluate("el=>__slime.skills.getCooldown(el,'Q')>0 && __slime.skills.energy<20",element),name
        if element==0:
            page.wait_for_function("magicFixture.events.some(e=>e.el===0)&&__slime.combat.targets.some(t=>__slime.magicFrozen(t))")
        if element==1 or element==4:
            page.wait_for_function("el=>magicFixture.events.some(e=>e.el===el && e.damage.some(d=>d>0) && e.movement.some(d=>d>.05))",arg=element)
        if element==2:
            page.wait_for_function("magicFixture.events.some(e=>e.el===2)")
        if element==3:
            page.wait_for_function("!__slime.magic.ult")
        if element==5:
            assert page.evaluate('__slime.magic.cutting')
            points=page.evaluate("""()=>{const a=__slime,v=new a.T.Vector3(...a.combat.targets[0].position);v.y+=.55;v.project(a.ctx.camera);
              const r=a.ctx.renderer.domElement.getBoundingClientRect();
              const cy=r.top+(1-v.y)*r.height*.5,cx=r.left+(1+v.x)*r.width*.5;
              return [[cx,Math.max(12,cy-50)],[cx,Math.min(r.height-110,cy+52)]];}""")
            start,end=points
            if touch:
                session=ctx.new_cdp_session(page)
                for typ,p in [('touchStart',start),('touchMove',end),('touchEnd',None)]:
                    session.send('Input.dispatchTouchEvent',{'type':typ,'touchPoints':[{'x':p[0],'y':p[1]}] if p else []})
                session.detach()
            else:
                page.mouse.move(*start);page.mouse.down();page.mouse.move(*end,steps=5);page.mouse.up()
            page.wait_for_function("magicFixture.cut?.[0]>0 && !__slime.magic.cutting")
        results.append(name)
    report['portrait' if touch else 'desktop']={
        **boot,'ultimates':results,'twoFingerWindSteering':touch,'help':True,'events':page.evaluate('magicFixture.events'),
        'cut':page.evaluate('magicFixture.cut'),'environmentCalls':page.evaluate('magicFixture.controls'),'errors':errors}
    # Exercise the existing checkpoints and reward UI with one-HP active opponents.
    # Teleport only shortens walking; every wave must fall from a normal R input.
    waves=[]
    def finish_wave(next_phase):
        print('mission → '+next_phase,flush=True)
        page.evaluate('''() => {const a=__slime,l=__level,p=a.position;
          for(const enemy of l.enemies.filter(e=>e.living)){
            enemy.target.health=1;enemy.entryAge=1;enemy.stun(10,l.encounter.clock);
            enemy.target.position=[p[0],p[1],p[2]-1.2];
          }
          a.skills.reset();a.setElement(0,true);}''')
        page.keyboard.press('r')
        page.wait_for_function('expected=>__level.phase===expected',arg=next_phase)
        waves.append(next_phase)
    finish_wave('relic')
    page.locator('[data-pick-relic]').first.click()
    page.evaluate("()=>{const p=__level.points.fork;__slime.teleport([p[0],p[1],p[2]-.25])}")
    page.wait_for_function("__level.progress.step==='pair'")
    finish_wave('reward')
    page.locator('[data-pick-relic]').first.click()
    page.evaluate("()=>{const p=__level.points.bossGate;__slime.teleport([p[0],p[1],p[2]-.25])}")
    page.wait_for_function("__level.progress.step==='captain'")
    finish_wave('won')
    page.locator('[data-primary]').click()
    page.locator('dialog.mode-keepsake[open]').wait_for()
    page.locator('.gate-help-launch').click()
    page.locator('#gate-help[open] .gh-back').click()
    assert page.locator('dialog.mode-keepsake[open]').is_visible()
    report['portrait' if touch else 'desktop']['missionTransitions']=waves
    assert not errors,errors
    assert not page.evaluate('magicFixture.controls.length')
    assert page.evaluate("magicFixture.cut[4]===0")
    ctx.close()

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--base',default='http://127.0.0.1:5180')
    args=parser.parse_args();report={}
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        for touch in (False,True):
            run(args.base,touch,browser,report)
        browser.close()
    (OUT/'small-magic-battle-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    print('Six ultimates, twelve minor skills, desktop and portrait casting, local crowd control and F1 passed.')
