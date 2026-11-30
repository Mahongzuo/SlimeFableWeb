"""Aiming, real inputs and camera feedback in an isolated production browser."""
import argparse
import importlib.util
import io
import json
import subprocess
import tempfile
import time
from pathlib import Path

from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parents[1] / 'qa/evidence'
MOUSE_LOCK = 'Element.prototype.requestPointerLock=()=>Promise.resolve()'

OBSERVE = """actor=>{
 const a=actor, fx=a.combatImpact;
 const log={hits:[],view:0,restore:0};
 const hit=fx.hit.bind(fx),render=fx.render.bind(fx),step=fx.step.bind(fx);
 fx.hit=(weight,element,point,source,target,reaction)=>{
   log.hits.push({weight,element,point:[...point],source,target,reaction});
   const effective=hit(weight,element,point,source,target,reaction);
   if(log.still===weight)log.holdFrame=true;
   return effective;
 };
 fx.step=dt=>{if(!log.holdFrame)step(dt);};
 fx.render=(camera,world,draw,steady)=>{
   const pos=camera.position.clone(),rot=camera.quaternion.clone();
   render(camera,world,()=>{
     log.view=Math.max(log.view,camera.position.distanceTo(pos),camera.quaternion.angleTo(rot));
     draw();
   },steady);
   log.restore=Math.max(log.restore,camera.position.distanceTo(pos),camera.quaternion.angleTo(rot));
 };
 return log;
}"""

FIELD = """observe=>{
 const a=__slime,l=__level, target=l.enemies[0], spare=l.enemies[4], start=[...a.position];
 const log=window.feedbackQA=observe(a);
 a.ctx.renderer.setPixelRatio(.62);a.ctx.renderer.shadowMap.enabled=false;
 const floor=(x,z)=>a.world.terrain(x,z)??start[1];
 const lane=(distance)=>{
   for(let turn=0;turn<24;turn++){
     const yaw=(turn%2?1:-1)*Math.ceil(turn/2)*Math.PI/12;
     const x=start[0]-Math.sin(yaw)*distance,z=start[2]-Math.cos(yaw)*distance;
     const p=[x,floor(x,z),z];
     if(!a.combat.blocked(start,p)&&Math.abs(start[1]-p[1])<1.2)return {p,yaw};
   }
   throw Error('no open lane at '+distance);
 };
 log.setup=(element,distance)=>{
   a.cancelMagicInput();a.skills.reset();a.skillVfx.reset();a.slashVfx.reset();a.combat.reset();a.teleport(start);a.setElement(element,true);
   const {p,yaw}=lane(distance);
   a.yaw=yaw;a.pitch=.16;a.forward=[-Math.sin(yaw),0,-Math.cos(yaw)];a.arm=4.4;
   target.target.position=p;target.target.health=target.target.maxHealth=2000;target.poise=target.maxPoise;
   spare.target.position=[start[0]+27,start[1],start[2]+10];
   for(const enemy of [target,spare]){enemy.stun(300,l.encounter.clock);enemy.clearShots();}
   a.battleAim.target=target.target;a.battleAim.hard=false;
   log.hits.length=0;log.view=log.restore=0;log.holdFrame=false;log.still=null;
 };
 log.target=target;
}"""


def new_context(browser, touch=False, reduced=False, video=None):
    context = browser.new_context(
        viewport={'width': 390, 'height': 844} if touch else {'width': 960, 'height': 600},
        has_touch=touch, is_mobile=touch, reduced_motion='reduce' if reduced else 'no-preference',
        record_video_dir=video, record_video_size={'width': 960, 'height': 600} if video else None,
    )
    context.add_init_script(MOUSE_LOCK)
    return context


def attack(page, touch=False):
    if touch:
        page.touchscreen.tap(195, 365)
    else:
        page.mouse.click(480, 315)


def home_pointer(page):
    return page.evaluate("""()=>{
      const canvas=__app.renderer.domElement;
      for(let y=180;y<440;y+=24)for(let x=300;x<670;x+=28)
        if(document.elementFromPoint(x,y)===canvas)return [x,y];
      throw Error('harbor canvas is covered');
    }""")


def help_check(page, touch):
    page.locator('.gate-help-launch').wait_for()
    if touch:
        page.locator('.gate-help-launch').tap()
    else:
        page.keyboard.press('F1')
    help_panel = page.locator('#gate-help[open]')
    help_panel.wait_for()
    summary = help_panel.locator('summary')
    if summary.count():
        summary.click()
    help_panel.locator('li').last.scroll_into_view_if_needed()
    assert '射程内有无遮挡的敌人时自动转向' in help_panel.inner_text()
    assert '新属性第一段起手' in help_panel.inner_text()
    clock = page.evaluate('__level.encounter.clock')
    page.wait_for_timeout(140)
    assert clock == page.evaluate('__level.encounter.clock')
    help_panel.locator('.gh-back').click()
    assert page.evaluate('__level.phase') == 'play'


def field(browser, base, touch=False, reduced=False, video=None):
    context = new_context(browser, touch, reduced, video)
    page = context.new_page()
    page.set_default_timeout(24000)
    errors = []
    page.on('pageerror', lambda error: (errors.append(str(error)), print(error,flush=True)))
    page.on('requestfailed',lambda req: print(req.failure,req.url,flush=True))
    start = time.monotonic()
    page.goto(base+'/level.html?id=1021-rpg',wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.latest?.count && __level.phase==='play'", timeout=90000)
    help_check(page, touch)
    page.evaluate(FIELD.replace('observe=>', '()=>', 1).replace('observe(a)', f'({OBSERVE})(a)', 1))
    results = []
    for element in ([0] if touch or reduced else [0, 2, 4]):
        print(f'field element={element} touch={touch} reduced={reduced}', flush=True)
        page.evaluate('el=>feedbackQA.setup(el,5.5)', element)
        page.wait_for_function('__slime.magicInputAvailable && !__slime.battleAim.hard')
        page.wait_for_timeout(130)
        if video and element == 0:
            clip_start = time.monotonic()-start
        for step in range(4):
            if step==3 and element==0 and not (video or touch or reduced):
                page.evaluate("feedbackQA.still='heavy'")
            attack(page, touch)
            page.wait_for_function('step=>feedbackQA.hits.some(h=>h.source?.kind===\'basic\'&&h.source.step===step)', arg=step)
        assert page.evaluate('feedbackQA.target.target.hits') == 4
        info = page.evaluate('({hits:feedbackQA.hits,view:feedbackQA.view,restore:feedbackQA.restore,vertices:__slime.latest.count})')
        assert info['vertices'] and info['restore'] < 1e-6
        assert (info['view'] < 1e-6) if reduced else (info['view'] > .06), info
        results.append(info)
        if not (reduced or touch or video) and element == 0:
            shot = OUT/'combat-feedback-ranged.jpg'
            page.screenshot(path=shot,quality=90)
            page.evaluate('feedbackQA.holdFrame=false;feedbackQA.still=null')
        if video and element == 0:
            clip_duration = time.monotonic()-start-clip_start

    if not (touch or reduced):
        print('field remote placements, break and execute', flush=True)
        for el, slot in [(0,'R'),(0,'Q'),(2,'E'),(2,'R'),(2,'Q'),(4,'E'),(4,'R'),(4,'Q')]:
            page.evaluate('el=>feedbackQA.setup(el,7)', el)
            page.wait_for_timeout(140)
            page.keyboard.press(slot)
            page.wait_for_function('slot=>feedbackQA.hits.some(h=>h.source?.slot===slot)', arg=slot)
            assert page.evaluate('feedbackQA.target.target.hits>0'), (el, slot)
            if el == 0 and slot == 'Q':
                assert page.evaluate('__slime.magicFrozen(feedbackQA.target.target)')
        page.evaluate('''()=>{feedbackQA.setup(5,1.7);const e=feedbackQA.target;
          e.poise=1;e.target.aura=0;e.target.auraUntil=__level.encounter.clock+20;}''')
        page.wait_for_timeout(140)
        if video:
            break_start=time.monotonic()-start
        else:
            page.evaluate("feedbackQA.still='break'")
        page.keyboard.press('E')
        page.wait_for_function("feedbackQA.hits.some(h=>h.weight==='break')")
        if not video:
            page.screenshot(path=OUT/'combat-feedback-break.jpg',quality=90)
            page.evaluate('feedbackQA.holdFrame=false;feedbackQA.still=null')
        page.locator('[data-interact]').wait_for()
        page.keyboard.press('F')
        page.wait_for_function("feedbackQA.hits.some(h=>h.weight==='execute')")
        if video:
            page.wait_for_timeout(260)
            break_duration=time.monotonic()-start-break_start
        else:
            page.evaluate('''()=>{feedbackQA.setup(4,5.5);
              const a=__slime,target=feedbackQA.target.target,begin=a.combat.onSwingStart;
              a.combat.onSwingStart=event=>{begin(event);a.combat.onSwingStart=begin;
                feedbackQA.originalPoint=[...a.swingPlacement.point];
                target.position=[target.position[0]+4,target.position[1],target.position[2]];
              };
            }''')
            attack(page)
            page.wait_for_function('feedbackQA.originalPoint&&__slime.combat.areaDispatched')
            assert page.evaluate('feedbackQA.target.target.hits===0 && !__slime.elementBolts.pool.length && __slime.swingPlacement.point.every((v,i)=>v===feedbackQA.originalPoint[i])')
            page.evaluate('feedbackQA.setup(0,15);__slime.forward=[1,0,0]')
            page.wait_for_timeout(140)
            attack(page)
            page.wait_for_function('__slime.elementBolts.pool.length>0')
            assert page.evaluate('__slime.elementBolts.pool[0].flight.forward[0]>.99 && feedbackQA.hits.length===0')
            assert page.locator('.bp-reticle').is_hidden()
            page.evaluate('feedbackQA.setup(0,9);__slime.forward=[1,0,0]')
            page.wait_for_timeout(140)
            attack(page)
            page.wait_for_function('__slime.elementBolts.pool.some(b=>b.event?.element===0)')
            assert page.evaluate('Math.abs(__slime.elementBolts.pool[0].flight.forward[0])<.9')
            page.keyboard.press('2')
            page.wait_for_function('feedbackQA.hits.some(h=>h.source?.kind===\'basic\')')
            assert page.evaluate('__slime.element===2 && feedbackQA.hits[0].element===0')
            page.wait_for_function('!__slime.combat.active')
            attack(page)
            page.wait_for_function("feedbackQA.hits.some(h=>h.reaction==='Vaporize')")
            page.evaluate('feedbackQA.setup(0,2.5)')
            page.wait_for_timeout(140)
            attack(page)
            page.wait_for_function('feedbackQA.hits.some(h=>h.element===0)')
            page.keyboard.press('4')
            page.keyboard.press('E')
            page.wait_for_function("feedbackQA.hits.some(h=>h.reaction==='ElectroCharge')")
            page.evaluate('feedbackQA.setup(2,7);__slime.skills.energy=0;feedbackQA.batch=__slime.attackBatch')
            page.keyboard.press('Q')
            assert page.evaluate('__slime.attackBatch===feedbackQA.batch')
            page.keyboard.press('E')
            page.keyboard.press('E')
            assert page.evaluate('__slime.attackBatch===feedbackQA.batch+1')
            print('field wave transitions and keepsake',flush=True)
            results.append({'enemyLeavingPlacedArea':True,'rangeAndMidFlightSwitch':True,'reactions':['Vaporize','ElectroCharge'],
                            'energyAndCooldown':True,'mission':mission_trace(page)})
    assert not errors, errors
    clip=page.video
    context.close()
    if video:
        raw=clip.path()
        outputs=[]
        for i,(offset,length) in enumerate([(clip_start,clip_duration),(break_start,break_duration)]):
            out=Path(video)/f'clip-{i}.webm'
            subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-ss',str(max(0,offset-.2)),'-i',raw,
                            '-t',str(length+.2),'-an','-c:v','libvpx-vp9','-crf','30','-b:v','0',str(out)],check=True)
            outputs.append(f"file '{out.as_posix()}'")
        manifest=Path(video)/'clips.txt'
        manifest.write_text('\n'.join(outputs),encoding='utf-8')
        subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',str(manifest),
                        '-c','copy',str(OUT/'combat-feedback.webm')],check=True)
    return results


def mission_trace(page):
    waves=[]
    for phase,gate,progress in [('relic','fork','pair'),('reward','bossGate','captain'),('won',None,None)]:
        page.evaluate("""()=>{
          const a=__slime,l=__level,p=a.position;
          a.cancelMagicInput();a.skills.reset();a.setElement(0,true);
          const alive=l.enemies.filter(e=>e.living);
          const dx=-Math.sin(a.yaw)*2,dz=-Math.cos(a.yaw)*2;
          for(const [i,enemy] of alive.entries()){
            enemy.target.health=1;enemy.entryAge=1;enemy.stun(10,l.encounter.clock);
            const x=p[0]+dx+i*.2,z=p[2]+dz;
            enemy.target.position=[x,a.world.terrain(x,z)??p[1],z];
          }
          a.battleAim.target=alive[0]?.target;a.battleAim.hard=!!alive.length;
        }""")
        page.keyboard.press('R')
        page.wait_for_function('expected=>__level.phase===expected',arg=phase)
        waves.append(phase)
        if gate:
            page.locator('[data-pick-relic]').first.click()
            page.evaluate("gate=>{const p=__level.points[gate];__slime.teleport([p[0],p[1],p[2]-.25]);}",gate)
            page.wait_for_function('progress=>__level.progress.step===progress',arg=progress)
            if progress=='captain':
                hp=page.evaluate('''()=>{const boss=__level.enemies[3],tick=boss.tick;
                  boss.tick=function(_dt,_real,clock,_before,contact){this.tick=tick;contact(clock,90001,250);};
                  return __level.life;}''')
                page.wait_for_function("__level.phase==='lost'")
                page.locator('[data-primary]').click()
                page.wait_for_function("__level.progress.step==='captain' && __level.phase==='play'")
                assert page.evaluate('__level.life')==hp
                assert page.evaluate('__level.enemies[3].target.health>0 && !__slime.elementBolts.pool.some(b=>b.event)')
    page.locator('[data-primary]').click()
    keepsake=page.locator('dialog.mode-keepsake[open]')
    keepsake.wait_for()
    page.locator('.gate-help-launch').click()
    page.locator('#gate-help[open] .gh-back').click()
    assert keepsake.is_visible()
    page.locator('[data-mode-home]').click()
    page.wait_for_url('**/?date=1021&from=1021-rpg',wait_until='commit')
    return {'waves':waves,'checkpointRetry':True,'keepsakeAndReturn':True}


def home_and_duel(browser,base):
    print('harbor dummies, farm and history practice',flush=True)
    context=new_context(browser)
    page=context.new_page()
    page.set_default_timeout(30000)
    errors=[]
    page.on('pageerror',lambda error:(errors.append(str(error)),print(error,flush=True)))
    save={'v':1,'quality':'low','homeWeather':'clear','homeClockMinute':810,'life':{'coins':20}}
    page.add_init_script(f"localStorage.setItem('slimefable.web.save.v1',{json.dumps(json.dumps(save))})")
    page.goto(base+'/?date=1021',wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.ready && ['play','title'].includes(__game.state)",timeout=150000)
    if page.evaluate('__game.state')=='title':
        page.keyboard.press('Enter')
    page.wait_for_function("__game.state==='play' && __slime.latest?.count")
    later=page.get_by_role('button',name='暂时不养',exact=True)
    if later.is_visible():
        later.click()
    page.keyboard.press('F1')
    page.locator('[data-guide-sec="combat"]').click()
    page.get_by_text('涌泉和三股浪头在落点展开',exact=False).scroll_into_view_if_needed()
    page.keyboard.press('F1')
    page.wait_for_function("__game.state==='play'")
    page.evaluate("""()=>{
      const a=__slime,g=__game;
      const tests=window.harborQA={};
      __app.renderer.setAnimationLoop(null);
      const aimAt=(p,q)=>{
        a.teleport(p);a.arm=4.3;a.yaw=Math.atan2(p[0]-q[0],p[2]-q[2]);
        a.pitch=Math.atan2(p[1]+.34-q[1],Math.hypot(p[0]-q[0],p[2]-q[2]))-.049;
        a.forward=[-Math.sin(a.yaw),0,-Math.cos(a.yaw)];a.camera(.05);
      };
      tests.step=(frames)=>{for(let i=0;i<frames;i++)a.update(a.elapsed+.025,.025);};
      const t=a.combat.targets[0];tests.dummy=t;
      const ring=n=>Array.from({length:24},(_,i)=>{
        const x=t.position[0]+n*Math.sin(i*Math.PI/12),z=t.position[2]+n*Math.cos(i*Math.PI/12);
        return [x,a.world.terrain(x,z)??0,z];
      });
      const lanes=ring(6).filter(v=>Math.abs(v[1]-t.position[1])<.3&&!a.combat.blocked(v,t.position)&&
        a.combat.targets.every(other=>other===t||Math.hypot(other.position[0]-v[0],other.position[2]-v[2])>6.2));
      const framed=lanes.flatMap(p=>{
        const bx=(p[0]-t.position[0])/6,bz=(p[2]-t.position[2])/6;
        const look=[p[0]-bx*2,p[1]+.25,p[2]-bz*2];
        return [0,2,-2,4,-4].map(side=>({p,look,eye:[p[0]+bx*4.9+bz*side,p[1]+4.6,p[2]+bz*4.9-bx*side]}));
      }).find(({p,look,eye})=>[p,look,t.position].every(v=>!a.world.cast(eye,[v[0],v[1]+.35,v[2]],.12,true)));
      if(!framed)throw Error('no clear view of training lane');
      const {p,look,eye}=framed;
      tests.capture=()=>{
        const moveCamera=a.camera,view=__app.camera;
        a.camera=()=>{
          view.position.fromArray(eye);
          view.lookAt(...look);
        };
        try{__app.step(1/240);}finally{a.camera=moveCamera;}
      };

      tests.park=(element=0)=>{a.cancelMagicInput();a.combat.reset();a.skills.reset();a.slashVfx.reset();a.setElement(element,true);
        aimAt(p,[t.position[0],t.position[1]+.52,t.position[2]]);};
      tests.farm=()=>{
        const plot=g.farmRegistry.plots.get('farm-2-1'),{id,x,y,z}=plot.spec,now=Date.now();
        const life=g.farmRegistry.host.life;
        life.plots[id]={crop:'seed-tomato',planted:now-30000,watered:0,grown:10000};
        a.combat.reset();a.skills.reset();a.setElement(0,true);
        const x0=x+2.65;aimAt([x0,a.world.terrain(x0,z)??y,z],[x,y+.025,z]);
        tests.plot=()=>life.plots[id];
        life.home.placed.push({id:'feedback-qa-spring',itemId:'poi-hotspring',x,y,z,yaw:0});
      };
      tests.park();
    }""")
    frames=[]

    def capture(label):
        page.evaluate('harborQA.capture()')
        frames.append((label,Image.open(io.BytesIO(page.screenshot())).convert('RGB')))

    page.evaluate('harborQA.park(1)')
    for step in range(4):
        page.mouse.click(*home_pointer(page))
        page.evaluate('harborQA.step(6)')
        status=page.evaluate("""()=>{
          const fx=__slime.slashVfx,slot=fx.slots[(fx.nextSlot+fx.slots.length-1)%fx.slots.length];
          return {step:__slime.combat.index,primary:slot.primary.coreMesh.visible,
            secondary:slot.secondary.coreMesh.visible,ring:slot.ringMesh.visible,extraForms:fx.forms.active};
        }""")
        assert status=={'step':step,'primary':True,'secondary':step==3,'ring':step==3,'extraForms':0},status
        capture(f'风 {step+1} · '+('环身横扫' if step==3 else '单道风刃'))
        page.evaluate('harborQA.step(16)')

    page.evaluate('harborQA.dummy.maxHealth=1000;harborQA.park()')
    sides=[]
    for step in range(8):
        page.evaluate('()=>{for(let i=0;i<20&&__slime.combat.active;i++)harborQA.step(1);}')
        page.mouse.click(*home_pointer(page))
        if step%4==1:
            page.evaluate('harborQA.step(1)')
            side=page.evaluate("""()=>{
              const form=__slime.ctx.scene.getObjectByName('element-placement-0-1');
              const tube=form.children[0].geometry;
              tube.computeBoundingBox();
              return tube.boundingBox.max.x<0?'right':tube.boundingBox.min.x>0?'left':'center';
            }""")
            sides.append(side)
            page.evaluate('harborQA.step(1)')
            capture('水 2 · '+('首套从右起手' if step==1 else '第二套从左起手'))
            page.evaluate('harborQA.step(20)')
        elif step in (2,3):
            page.evaluate('harborQA.step(7)')
            capture('水 3 · 定点涌泉' if step==2 else '水 4 · 定点砸浪')
            page.evaluate('harborQA.step(15)')
        else:
            page.evaluate('harborQA.step(22)')
        assert page.evaluate('harborQA.dummy.hits') == step+1,page.evaluate('__slime.combat.targets.map(t=>t.hits)')
    assert sides==['right','left'],sides
    tile_w,tile_h=470,285
    sheet=Image.new('RGB',(tile_w*4,tile_h*2),'#191b21')
    draw=ImageDraw.Draw(sheet)
    font=ImageFont.truetype('msyh.ttc',19)
    for i,(label,im) in enumerate(frames):
        x,y=(i%4)*tile_w,(i//4)*tile_h
        sheet.paste(im.crop((120,90,840,485)).resize((tile_w-4,tile_h-28),Image.Resampling.LANCZOS),(x,y))
        draw.text((x+9,y+tile_h-27),label,fill='#fff3da',font=font)
    sheet.save(OUT/'combat-wind-water.jpg',quality=93)
    page.evaluate('harborQA.farm()')
    page.mouse.click(*home_pointer(page))
    page.evaluate('harborQA.step(24)')
    assert page.evaluate('harborQA.plot()?.recentElement?.el')==0
    page.keyboard.press('2')
    page.mouse.click(*home_pointer(page))
    page.evaluate('harborQA.step(24)')
    assert page.evaluate('harborQA.plot()?.steamUntil>Date.now()')
    farm=page.evaluate('harborQA.plot()')
    assert page.evaluate('__game.save.data.life.home.hotSpringUntil>Date.now()')
    page.mouse.move(*home_pointer(page))
    page.mouse.down()
    page.wait_for_timeout(330)
    page.evaluate('harborQA.step(22)')
    assert page.evaluate('__slime.magic.channelTime>.25')
    page.mouse.up()
    page.evaluate('__slime.setElement(0,true);__slime.skills.reset()')
    page.keyboard.press('Q')
    assert page.evaluate("__slime.magic.timeMode==='frozen'")
    page.keyboard.down('Q')
    page.evaluate('harborQA.step(16)')
    assert page.evaluate("__slime.magic.timeMode==='rewind'")
    page.keyboard.up('Q')
    page.keyboard.press('Q')
    assert page.evaluate("__slime.magic.timeMode==='idle'")

    page.evaluate("""()=>{const life=__game.save.data.life;
      life.people.known.einstein={date:'2026-11-30',element:1};life.people.following='einstein';
      window.practiceQA=__game.duel;window.preDuel=[...__slime.position];}""")
    page.keyboard.press('B')
    page.locator('[data-people]').click()
    page.locator('.people-panel button').filter(has_text='爱因斯坦').first.click()
    page.get_by_role('button',name='约一场切磋',exact=True).click()
    page.get_by_role('button',name='进入练习场',exact=True).click()
    page.evaluate("""async()=>{const d=practiceQA;while(!d.actor.ready){d.update(.035);await new Promise(r=>setTimeout(r,20));}d.update(.035);}""")
    page.get_by_role('button',name='开始切磋',exact=True).click()
    page.locator('.duel-board').get_by_role('button',name='F1 帮助').click()
    assert page.get_by_text('水、火、暗可隔开距离发射',exact=False).is_visible()
    page.keyboard.press('F1')
    page.evaluate("""()=>{
      const d=practiceQA;
      d.stage.render=()=>{};
      window.spar=(count)=>{for(let i=0;i<count&&d.phase==='fight';i++)d.update(.025);};
      d.foe.step=()=>{};d.actor.setElement(4,true);d.actor.yaw=0;d.actor.pitch=.12;
      window.duelStartHP=d.foe.target.health;
    }""")
    for step in range(4):
        page.locator('.duel-moves').get_by_role('button',name='普攻').click()
        page.evaluate('spar(24)')
        assert page.evaluate('practiceQA.foe.target.hits')==step+1
    damage=page.evaluate('duelStartHP-practiceQA.foe.target.health')
    page.evaluate('practiceQA.foe.target.health=1')
    page.locator('.duel-moves').get_by_role('button',name='普攻').click()
    page.evaluate('spar(30)')
    page.get_by_text('切磋胜利 · 贝壳 +8',exact=True).wait_for()
    page.get_by_role('button',name='再来一场').click()
    assert page.evaluate('practiceQA.foe.target.hits===0 && practiceQA.phase===\'fight\'')
    page.get_by_role('button',name='退出切磋',exact=True).click()
    assert page.evaluate('!practiceQA.active && __slime.mode===\'play\' && __slime.position.every((v,i)=>v===preDuel[i])')
    assert not errors,errors
    context.close()
    return {'harborDummies':8,'windSlashes':4,'waterSweepSides':sides,'farmSteam':bool(farm['steamUntil']),'facilityWarm':True,'channelAndRewind':True,
            'duelDamage':damage,'duelRematchAndExit':True}


def original_forms(browser,base,video=None):
    context=new_context(browser,video=video)
    page=context.new_page()
    start=time.monotonic()
    page.goto(base+'/level.html?id=1021-rpg',wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.latest?.count && __level.phase==='play'",timeout=90000)
    page.evaluate(FIELD.replace('observe=>', '()=>', 1).replace('observe(a)', f'({OBSERVE})(a)', 1))
    page.evaluate("""()=>{
      const a=__slime,qa=feedbackQA;
      const step=a.elementBolts.step.bind(a.elementBolts);
      a.elementBolts.step=(...args)=>{
        if(qa.photoFreeze&&!qa.fixedName)return;
        step(...args);
        if(qa.photoStep!==undefined&&a.elementBolts.pool.some(b=>b.event.comboIndex===qa.photoStep&&b.flight.travelled>3.8))qa.photoFreeze=true;
      };
      const forms=a.slashVfx.forms,update=forms.update.bind(forms);
      forms.update=(dt,origin)=>{
        if(!qa.fixedName){update(dt,origin);return;}
        const entry=forms.list.find(f=>f.anchor.name===qa.fixedName);
        if(!entry){update(dt,origin);return;}
        qa.fixedOrigin??=entry.anchor.position.clone();
        qa.anchorMotion=Math.max(qa.anchorMotion,entry.anchor.position.distanceTo(qa.fixedOrigin));
        qa.launched||=a.elementBolts.pool.some(b=>b.event.element===a.element&&b.event.comboIndex===a.combat.index);
        if(entry.age>=.23){qa.photoFreeze=true;return;}
        update(dt,origin);
      };
    }""")
    titles={0:['水枪','水蛇','涌泉','浪砸'],2:['爆拳','三连爆','升焰','焰爆'],4:['单道裂隙','三道爪痕','交叉裂缝','蚀界']}
    placed={0:{1,2,3},2:{2,3},4:{0,1,2,3}}
    results,frames,clips=[],[],[]
    for el,labels in titles.items():
        page.evaluate('el=>{feedbackQA.setup(el,5.5);__slime.yaw+=.65;__slime.pitch=.17;__slime.arm=5.5;}',el)
        page.wait_for_timeout(200)
        offset=time.monotonic()-start
        for combo,label in enumerate(labels):
            fixed=combo in placed[el]
            name=f'element-{"placement" if fixed else "flight"}-{el}-{combo}'
            if not video:
                if fixed:
                    page.evaluate('name=>{Object.assign(feedbackQA,{fixedName:name,fixedOrigin:null,anchorMotion:0,launched:false});}',name)
                else:
                    page.evaluate('combo=>feedbackQA.photoStep=combo',combo)
            attack(page)
            if not video:
                page.wait_for_function("name=>feedbackQA.photoFreeze&&!!__slime.ctx.scene.getObjectByName(name)",arg=name)
                sample=page.evaluate("""name=>{
                  const node=__slime.ctx.scene.getObjectByName(name);
                  let visibleMeshes=0; node.traverseVisible(o=>{if(o.isMesh&&o.geometry.drawRange.count>0) visibleMeshes++;});
                  return {name,visibleMeshes,reticle:!document.querySelector('.bp-reticle').hidden,
                    movement:feedbackQA.anchorMotion,launched:feedbackQA.launched};
                }""",name)
                assert sample['visibleMeshes'] and not sample['reticle'],sample
                if fixed:
                    assert sample['movement']==0 and not sample['launched'],sample
                frames.append((label,Image.open(io.BytesIO(page.screenshot())).convert('RGB')))
                results.append(sample)
                page.evaluate('feedbackQA.photoStep=undefined;feedbackQA.fixedName=null;feedbackQA.photoFreeze=false')
            page.wait_for_function("combo=>feedbackQA.hits.some(h=>h.source?.kind==='basic'&&h.source.step===combo)",arg=combo)
        clips.append((offset,time.monotonic()-start-offset+.16))
        print(f'original element {el}: {len(placed[el])} stationary forms',flush=True)
    raw=page.video
    context.close()
    if video:
        outputs=[]
        for i,(offset,length) in enumerate(clips):
            part=Path(video)/f'form-{i}.webm'
            subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-ss',str(max(0,offset-.1)),'-i',raw.path(),
                            '-t',str(length+.1),'-an','-c:v','libvpx-vp9','-crf','29','-b:v','0',str(part)],check=True)
            outputs.append(f"file '{part.as_posix()}'")
        manifest=Path(video)/'original-forms.txt'
        manifest.write_text('\n'.join(outputs),encoding='utf-8')
        subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',str(manifest),
                        '-c','copy',str(OUT/'combat-original-forms.webm')],check=True)
        return {'sections':3}
    tile_w,tile_h=495,285
    sheet=Image.new('RGB',(tile_w*4,tile_h*3),'#191b21')
    draw=ImageDraw.Draw(sheet)
    font=ImageFont.truetype('msyh.ttc',20)
    for i,(label,im) in enumerate(frames):
        x,y=(i%4)*tile_w,(i//4)*tile_h
        sheet.paste(im.crop((205,80,943,472)).resize((tile_w-4,tile_h-28),Image.Resampling.LANCZOS),(x,y))
        draw.text((x+9,y+tile_h-27),label,fill='#fff3da',font=font)
    sheet.save(OUT/'combat-original-forms.jpg',quality=93)
    return results


def scripted_gate(browser,base):
    spec=importlib.util.spec_from_file_location('rink_qa',Path(__file__).with_name('qa-jan01-rpg.py'))
    rink=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(rink)
    context=new_context(browser)
    page=context.new_page()
    page.goto(base+'/level.html?id=0101-rpg',wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.ready && __level.battle.phase==='warmup'",timeout=60000)
    assert page.evaluate('!__slime.combatImpact && !__slime.primaryReach')
    page.evaluate('() => {__level.stage.renderer.setPixelRatio(.65);__level.stage.renderer.shadowMap.enabled=false;}')
    for action in ['warm','left','miss','goals','finish']:
        result=page.evaluate(rink.DRIVER,action)
        print('scripted rink',action,result,flush=True)
    assert result[0]=='curtain'
    context.close()
    return result


def cast_motion(browser, base):
    errors=[]
    context=new_context(browser)
    field_page=context.new_page()
    field_page.on('pageerror',lambda err:errors.append(str(err)))
    field_page.goto(base+'/level.html?id=1021-rpg',wait_until='domcontentloaded')
    field_page.wait_for_function("window.__slime?.latest?.count && __level.phase==='play'",timeout=90000)
    field_page.evaluate(FIELD.replace('observe=>','()=>',1).replace('observe(a)',f'({OBSERVE})(a)',1))
    field_page.evaluate("""()=>{
      const a=__slime,qa=feedbackQA;
      a.ctx.renderer.setAnimationLoop(null);
      qa.step=n=>{for(let i=0;i<n;i++)a.update(a.elapsed+.025,.025);};
      qa.swings=[];
      const start=a.combat.onSwingStart;
      a.combat.onSwingStart=ev=>{qa.swings.push([ev.element,ev.comboIndex]);start(ev);};
      qa.setup(2,5.5);
    }""")
    attack(field_page)
    field_page.evaluate('feedbackQA.step(8)')
    attack(field_page)  # Buffer an old fire follow-up before switching.
    field_page.keyboard.press('4')
    field_page.evaluate('feedbackQA.step(34)')
    assert field_page.evaluate('feedbackQA.swings')==[[2,0]]
    field_page.evaluate('feedbackQA.setup(2,5.5);feedbackQA.swings.length=0')
    attack(field_page)
    field_page.evaluate('feedbackQA.step(8)')
    field_page.keyboard.press('4')
    attack(field_page)
    field_page.evaluate('feedbackQA.step(34)')
    swings=field_page.evaluate('feedbackQA.swings')
    assert swings==[[2,0],[3,0]] and field_page.evaluate('__slime.element')==3,swings
    field_page.close()

    page=context.new_page()
    page.on('pageerror',lambda err:errors.append(str(err)))
    save={'v':1,'quality':'low','homeWeather':'clear','homeClockMinute':810,'life':{'coins':20}}
    page.add_init_script(f"localStorage.setItem('slimefable.web.save.v1',{json.dumps(json.dumps(save))})")
    page.goto(base+'/?date=1021',wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.ready && ['play','title'].includes(__game.state)",timeout=150000)
    if page.evaluate('__game.state')=='title':
        page.keyboard.press('Enter')
    page.wait_for_function("__game.state==='play' && __slime.latest?.count")
    later=page.get_by_role('button',name='暂时不养',exact=True)
    if later.is_visible():
        later.click()
    page.evaluate("""()=>{
      const a=__slime,app=__app,qa=window.castQA={poses:[],clock:a.elapsed};
      app.renderer.setAnimationLoop(null);
      const style=document.createElement('style');
      style.textContent='.cast-qa-portrait body>div:not(:has(canvas)){visibility:hidden!important}';
      document.head.append(style);
      const position=[4.6,a.world.terrain(4.6,51.5),51.5],forward=[.371,0,-.928];
      const eye=[position[0]-1.35,position[1]+1.5,position[2]+2.65];
      app.ctx.onUpdate(()=>{app.camera.position.fromArray(eye);
        app.camera.lookAt(position[0]+.2,position[1]+.42,position[2]-.9);app.camera.updateMatrixWorld();});
      const send=a.worker.postMessage.bind(a.worker);
      a.worker.postMessage=(message,...rest)=>{
        if(message.input)qa.poses.push(message.input.pose);
        send(message,...rest);
      };
      qa.step=async n=>{
        for(let i=0;i<n;i++){
          a.update(qa.clock+=.035,.035);
          for(let wait=0;a.busy&&wait<250;wait++)await new Promise(r=>setTimeout(r,5));
          if(a.busy)throw Error('slime worker did not return a mesh');
        }
      };
      qa.reset=async()=>{
        a.cancelMagicInput();a.skills.reset();a.combat.reset();a.slashVfx.reset();a.skillVfx.reset();
        a.teleport(position);a.forward=[...forward];a.yaw=Math.atan2(-forward[0],-forward[2]);a.pitch=.18;
        a.grounded=true;a.velocity=[0,0,0];a.impact=0;a.jumpStretch=0;
        await qa.step(22);qa.poses.length=0;
      };
      qa.measure=()=>{
        const mesh=a.latest,min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
        const direction=mesh.count?mesh.centers[0]:a.position;
        for(let i=0;i<mesh.count;i++)if(mesh.slots[i]===0){
          const j=i*3;
          const x=mesh.positions[j]-direction[0],y=mesh.positions[j+1],z=mesh.positions[j+2]-direction[2];
          const point=[x*forward[0]+z*forward[2],y,x*forward[2]-z*forward[0]];
          for(let k=0;k<3;k++){min[k]=Math.min(min[k],point[k]);max[k]=Math.max(max[k],point[k]);}
        }
        return {shape:[...min,...max],anchor:[...a.position]};
      };
      qa.draw=()=>{
        const update=a.update;a.update=()=>{};
        try{app.step(1/240);}finally{a.update=update;}
      };
    }""")
    results,frames=[],[]

    def grab(label):
        page.evaluate("document.documentElement.classList.add('cast-qa-portrait');castQA.draw()")
        frames.append((label,Image.open(io.BytesIO(page.screenshot())).convert('RGB')))
        page.evaluate("document.documentElement.classList.remove('cast-qa-portrait')")

    for element,digit,label in [(0,'3','水'),(2,'2','火'),(4,'6','暗')]:
        page.evaluate('castQA.reset()')
        page.keyboard.press(digit)
        assert page.evaluate('__slime.element')==element
        for slot in ('E','R','Q'):
            page.evaluate('castQA.reset()')
            rest=page.evaluate('castQA.measure()')
            if slot=='E':
                grab(f'{label} · 待机')
            page.evaluate('__slime.skills.addEnergy(100)')
            page.keyboard.press(slot.lower())
            shapes=[]
            for sample in (3,4,3):
                page.evaluate('n=>castQA.step(n)',sample)
                shapes.append(page.evaluate('castQA.measure().shape'))
                if slot=='E' and len(shapes)<3:
                    grab(f'{label} · E '+('压身' if len(shapes)==1 else '伸展'))
            state=page.evaluate("""()=>({element:__slime.element,
              gathers:castQA.poses.some(p=>p.active&&p.lean<0),
              releases:castQA.poses.some(p=>p.active&&p.lean>0),
              anchor:castQA.measure().anchor})""")
            body_change=max(abs(a-b) for shape in shapes for a,b in zip(shape,rest['shape']))
            assert state['gathers'] and state['releases'] and body_change>.045,(label,slot,state,rest,shapes)
            assert sum(abs(state['anchor'][i]-rest['anchor'][i]) for i in (0,2))<.03,(label,slot,state,rest)
            results.append({'element':element,'slot':slot,'bodyChange':round(body_change,3)})
        page.evaluate('castQA.reset()')
        page.mouse.move(*home_pointer(page))
        page.mouse.down()
        page.wait_for_timeout(330)
        page.evaluate('castQA.step(9)')
        assert page.evaluate('__slime.magic.channelDuration>.25 && castQA.poses.some(p=>p.active&&Math.abs(p.lean)>.02)'),label
        page.mouse.up()
        assert page.evaluate('__slime.magic.channelDuration===0'),label

    page.evaluate('castQA.reset()')
    page.evaluate('__slime.skills.energy=0')
    page.keyboard.press('q')
    page.evaluate('castQA.step(5)')
    assert page.evaluate('!__slime.castMotion && castQA.poses.every(p=>!p.active)')
    page.keyboard.press('e')
    page.evaluate('castQA.step(18);')
    page.evaluate('castQA.poses.length=0')
    page.keyboard.press('e')
    page.evaluate('castQA.step(5)')
    assert page.evaluate('!__slime.castMotion && castQA.poses.every(p=>!p.active)')
    assert not errors,errors
    context.close()

    tile_w,tile_h=495,305
    sheet=Image.new('RGB',(tile_w*3,tile_h*3),'#191b21')
    draw=ImageDraw.Draw(sheet)
    font=ImageFont.truetype('msyh.ttc',20)
    for i,(label,im) in enumerate(frames):
        x,y=(i%3)*tile_w,(i//3)*tile_h
        sheet.paste(im.crop((198,150,778,478)).resize((tile_w-4,tile_h-28),Image.Resampling.LANCZOS),(x,y))
        draw.text((x+9,y+tile_h-27),label,fill='#fff3da',font=font)
    sheet.save(OUT/'combat-cast-pose.jpg',quality=93)
    return {'switchedSwings':swings,'casts':results,'holdElements':[0,2,4],'failedCastsStayIdle':True}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--base', default='http://127.0.0.1:5268')
    parser.add_argument('--only',choices=['desktop','touch','reduced','home','scripted','forms','cast-motion'])
    parser.add_argument('--video',action='store_true')
    args=parser.parse_args()
    report={}
    with tempfile.TemporaryDirectory(prefix='slime-combat-video-') as video, sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--mute-audio'])
        if args.only in (None,'desktop'):
            report['videoDesktop' if args.video else 'desktop']=field(browser,args.base,video=video if args.video else None)
        if args.only in (None,'touch'):
            report['touch']=field(browser,args.base,touch=True)
        if args.only in (None,'reduced'):
            report['reduced']=field(browser,args.base,reduced=True)
        if args.only in (None,'home'):
            report['home']=home_and_duel(browser,args.base)
        if args.only in (None,'scripted'):
            report['scripted']=scripted_gate(browser,args.base)
        if args.only in (None,'forms'):
            report['originalFormsVideo' if args.video else 'originalForms']=original_forms(browser,args.base,video if args.video else None)
        if args.only in (None,'cast-motion'):
            report['castMotion']=cast_motion(browser,args.base)
        browser.close()
    path=OUT/'combat-feedback.json'
    if args.only and path.is_file():
        report={**json.loads(path.read_text(encoding='utf-8')),**report}
    path.write_text(json.dumps(report,indent=2,ensure_ascii=False),encoding='utf-8')


if __name__=='__main__':
    main()
