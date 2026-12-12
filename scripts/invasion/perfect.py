"""Controlled boss wind-up, actual pointer input, production renderer and damage resolution."""
def check(p,place,shot):
    e=p.evaluate
    wait=p.wait_for_function
    e("""()=>{
      Object.assign(window,{fo:w.arena.forms,unit:w.pack.units[0],avatar:w.arena.slime});
      unit.cd=200;
      window.startPos=[...avatar.position];
      window.log=[];
      const report=fo.combat.host.event;
      fo.combat.host.event=(side,id,event)=>{
        if(side==='player'&&event.type==='perfect')log.push({id,at:[event.x,event.y,event.z],end:[...avatar.position]});
        report(side,id,event);
      };
      window.echo=()=>fo.combat.form==='slime'?fo.fluidEcho.root.children[0]:fo.bodies.get(fo.combat.form)?.actor.fxRoot.getObjectByName('perfect-form-echo');
    }""")
    assert e("unit.t.maxHealth")=={'home':3500,'io':4300,'jinan':3500}[place]
    if place=='io':e('v.zoom=7.5;v.pitch=.34')
    for form in (['slime','phoebe','guardian','florolo'] if place=='home' else ['slime']):
        if form!='slime':
            e("async id=>{unit.cd=200;s.teleport([...startPos]);await fo.choose(id)}",form)
            wait("id=>fo.combat.form===id&&!fo.changing",arg=form,timeout=22000)
        p.wait_for_timeout(800)
        e("""()=>{
          unit.clearSpell();unit.cd=200;
          Object.assign(window,{before:fo.combat.hp,count:log.length});
          // Put the real impact beat just after the end of the slime's physical dash.
          window.armBeat=()=>{
            window.armBeat=null;
            window.start=[...avatar.position];
            unit.cast(4,start);let sp=unit.spell;sp.time=sp.length*sp.beats[0]-.185;
          };
        }""")
        p.keyboard.down('KeyD')
        if place=='jinan' or form=='guardian':
            p.locator('.form-dash:visible' if form=='slime' else '[data-form-action=dodge]:visible').first.tap(timeout=3000)
        else:
            p.mouse.click(553,390,button='right')
        p.keyboard.up('KeyD')
        try:
            wait('log.length>count&&echo()?.visible&&w.hud.querySelector(".wild-dodge")',timeout=6500)
            p.wait_for_timeout(85)
            print('ORIGIN',e("""()=>{const obj=echo(),geo=obj.geometry;if(!geo)return obj.position.toArray();geo.computeBoundingSphere();return [geo.boundingSphere.center.toArray(),obj.position.toArray(),obj.material.uniforms.alpha.value,obj.layers.mask,fo.host.camera.layers.mask,obj.parent.parent?.type]}"""),flush=True)
            shot('dodge-'+form)
        finally:
            print('DODGE',place,form,e('[window.start,log.at(-1),before,fo.combat.hp,echo()?.visible,echo()?.geometry?.attributes.position.count,unit.phase,fo.combat.form,avatar.position]'),flush=True)
        assert e('log.length===count+1&&before===fo.combat.hp&&log.at(-1).at.every((x,i)=>Math.abs(x-start[i])<.03)')
        wait('!echo()?.visible',timeout=6000)
        assert e('log.length===count+1')
    if place=='home':
        e("async()=>{await fo.choose('slime');s.teleport([...startPos])}")
        wait("fo.combat.form==='slime'&&!fo.changing")
    e("unit.cd=200")
