from play import *
def arena(b,place):
 p=launch(b,place=='jinan',place=='guardian',place=='io')
 e=p.evaluate
 wait=p.wait_for_function
 def shot(name):p.screenshot(path=out/(place+'-'+name+'.jpg'),quality=92)
 if place=='guardian':
    wait('f.locations.size===3');e(qa.SETUP,'guardian')
    wait('f.npcs.get("guardian")?.actor?.root.visible')
    e("async()=>{await f.npcs.get('guardian').actor.warm();g.interact()}")
    p.keyboard.press('f');p.locator('.form-dialog[open]').get_by_text('开始挑战',exact=True).click()
    wait('f.combat.active',timeout=3500)
    e("window.hero=s;window.unit={t:f.combat.proxy};window.fo=f")
 else:
    if place=='io':
      e("""async()=>{window.v=g.stars;await v.pad.ready;v.open();v.atlasUI.open('io');const planet=v.atlasUI.g.p;v.atlasUI.action('close');await v.land(planet);v.elapsed=5.99}""")
      wait("v.phase==='walk'&&v.field?.wildSite")
      e("""()=>{const q=v.field.wildSite.n,n=v.walker.n.clone().fromArray(q);v.walker.reset(n);v.field.fight.anchor();v.walker.reset(v.field.fight.normal(0,3.8));v.zoom=5;v.pitch=.18;v.yaw=0}""")
    wait("w.place==='"+place+"'&&w.arena&&(w.place==='io'||w.arena.center.some(x=>x!==0))")
    if place!='io':
      e("""()=>{const [x,y,z]=w.arena.center;if(g.atlas.active)g.atlas.stream([x,y,z]);
        const point=w.clearSpot(s,x,z,y)??[x,y,z];w.check=0;
        const [X,Y,Z]=point,near=[X,s.world.support(X,Z+4,Y+1,true)??Y,Z+4];
        if(g.atlas.active)g.atlas.move(near);else s.teleport(near);s.yaw=0;s.pitch=.21;s.arm=5.2}""")
    wait("w.pack&&w.pack.units.every(u=>u.actor.model)&&w.canAct")
    if place=='io':p.locator('[data-wild=go]').tap()
    else:p.keyboard.press('f')
    wait("w.phase==='scouts'",timeout=6500)
    if not os.getenv('RES_CAPTURE'):
     p.locator('[data-wild=help]').tap();wait('w.dialog.open')
     shot('wide');p.locator('#wild-guide button').tap()
     p.keyboard.press('F1');wait('w.dialog.open',timeout=5000)
     p.set_viewport_size({'width':390,'height':844});p.wait_for_timeout(280)
     e('w.dialog.scrollTop=w.dialog.scrollHeight');shot('portrait')
     p.locator('#wild-guide button').tap();p.set_viewport_size({'width':960,'height':540})
    assert e("w.phase==='scouts'")
    e("""()=>{w.pack.units.filter(u=>(!u.major||w.phase==='boss')&&w.arena.slime.combat.targets.includes(u.t)).forEach(u=>w.arena.slime.combat.applyHitToTarget(u.t,10000,1,w.arena.slime.elapsed,()=>{}))}""")
    wait("w.phase==='boss'",timeout=6500)
    e("window.hero=w.arena.slime;window.fo=w.arena.forms;window.unit=w.pack.units[0];unit.cd=200")
 e("""el=>{hero.setElement(el,true);window.r=hero.resonance;window.log=[];window.frames=[];
   const begin=r.onStart,beat=r.onBeat;
   const raw=hero.combat.applyHitToTarget.bind(hero.combat);
   hero.combat.applyHitToTarget=(...args)=>{let hp=args[0].health;const result=raw(...args);log.push(['contact',args[2],args[7],result,hp-args[0].health,hero.elapsed]);return result};
   r.onStart=x=>{log.push(['start',x.kind,x.el,hero.elapsed]);begin(x)};
   r.onBeat=x=>{let hp=unit.t.health;beat(x);log.push(['beat',x.kind,x.el,hero.grounded,hp-unit.t.health,hero.elapsed])};
   window.record=true;
   const frame=()=>{let mesh=s.renderer.geometry,attr=mesh.attributes.position.array,count=mesh.drawRange.count;
     let height=0;if(count>0&&Number.isFinite(count)){let lo=1e4,hi=-1e4;for(let i=1;i<Math.min(attr.length,3*count);i+=3){lo=Math.min(lo,attr[i]);hi=Math.max(hi,attr[i])}height=hi-lo}
     frames.push([hero.elapsed,hero.position.slice(),hero.grounded,unit.t.health,r.counter,height,s.renderer.material.uniforms.uCombatLight.value,fo.combat.guard]);
     if(record)requestAnimationFrame(frame)};frame()
   }""",{'home':1,'io':3,'jinan':0,'guardian':5}[place])
 print(place,e('[hero.position,unit.t.position,hero.element,hero.grounded]'),flush=True)
 p.wait_for_timeout(230)
 if place=='guardian':
    assert e('f.combat.active')
 start(p)
 def attack():
    p.mouse.click(470,265)
 for i in range(3):
    attack();p.wait_for_timeout(245)
 p.keyboard.down('Space');p.wait_for_timeout(145)
 print('jump',e('[hero.position,hero.grounded,hero.forward,unit.t.position,!!r.marked]'),flush=True)
 attack();p.wait_for_timeout(124);attack();p.wait_for_timeout(136)
 if place=='home':p.keyboard.press('Digit4')
 attack();p.keyboard.up('Space');shot('air');p.wait_for_timeout(710)
 print('air',e('log'),flush=True)
 if place=='home':
    e("""()=>{window.armBeat=()=>{window.armBeat=null;unit.clearSpell();unit.cast(4,[...hero.position]);let sp=unit.spell;sp.time=sp.length*sp.beats[0]-.185}}""")
    p.keyboard.down('KeyD');p.mouse.click(460,310,button='right');p.keyboard.up('KeyD')
    wait("r.counter>0",timeout=3000)
    print('counter',e('[r.counter,hero.forward,hero.position,unit.p,!!hero.battleAim?.target,hero.combat.blocked(hero.position,unit.p)]'),flush=True)
    attack()
    p.wait_for_timeout(420)
 shot('contact')
 p.keyboard.press('e');p.wait_for_timeout(690)
 if place!='io':
    e("s.yaw+=.56;s.arm=3.7")
    p.keyboard.down('Space');p.wait_for_timeout(145)
    if place=='jinan':
        b=p.locator('.channel-btn:visible').first.bounding_box()
        session=p.context.new_cdp_session(p)
        session.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[{"x":b['x']+b['width']*.5,"y":b['y']+b['height']*.5}]})
        p.wait_for_timeout(355)
        session.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
        session.detach()
    else:
        p.mouse.down();p.wait_for_timeout(322);p.mouse.up()
    p.keyboard.up('Space')
    p.wait_for_timeout(300)
 p.keyboard.press('r');p.wait_for_timeout(660)
 e('window.record=false')
 stop(p,place)
 print('finish',place,e('[unit.t.health,log]'),flush=True)
 (out/(place+'.json')).write_text(json.dumps(e('({log,frames})')))
 p.context.close()
if __name__=='__main__':
 with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle'])
    for place in sys.argv[2:]:arena(b,place)
    b.close()
