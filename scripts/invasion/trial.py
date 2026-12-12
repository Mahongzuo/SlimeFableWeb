"""Isolated integration probes. All damage and inventory fixtures are restricted to this temporary profile."""
import json
def exercise(p,out):
    e=p.evaluate
    wait=p.wait_for_function
    print('input',e("""async()=>{
      const u=w.arena.slime;
      const hp=()=>w.pack.units.slice(1).map(x=>x.t.health);
      let before=hp();
      for(let i=0;i<60;i++){
        if(i%6===0)u.attack();
        await new Promise(requestAnimationFrame);
        if(hp().some((x,i)=>x<before[i]))break;
      }
      return [before,hp(),u.battleAim?.target.name,w.seconds,w.arena.forms.combat.healthByElement]
    }"""),flush=True)
    assert e("w.pack.units.some(x=>x.t.health<x.t.maxHealth)")
    p.screenshot(path=out/'native-hit.jpg',quality=94)
    print('relay',e("""()=>{
      const c=w.arena.forms.combat,el=[];
      for(let i=0;i<6;i++){el.push(c.element);c.grace=0;c.wildHit(c.player.position,9000)}
      return [el,c.healthByElement]
    }"""),flush=True)
    wait("w.phase==='lost'",timeout=5000)
    p.screenshot(path=out/'retry.jpg',quality=94)
    p.locator('[data-wild=go]').tap()
    wait("w.phase==='scouts'",timeout=5000)
    assert e('w.arena.forms.combat.healthByElement.every(h=>h>0)&&w.pack.units.every(u=>u.t.health===u.t.maxHealth)')
    print('PASS retry',flush=True)
def assist(p,out):
    e=p.evaluate
    wait=p.wait_for_function
    wait('w.pack&&w.canAct&&w.pack.units.every(u=>u.actor.model)')
    p.locator('[data-wild=go]').tap()
    wait("w.phase==='scouts'")
    wait('w.pack.units.some(x=>x.t.health<x.t.maxHealth)',timeout=20000)
    print('pet damage',e('w.pack.units.map(x=>x.t.health)'),flush=True)
    # Exercise the high-level input without making users wait a week.
    e("w.book.pages.mantis.level=20;w.refresh()")
    p.locator('[data-wild=ult]').tap()
    wait('w.used&&w.pet&&w.pet.step<0',timeout=5000)
    p.wait_for_timeout(550);p.screenshot(path=out/'pet-ultimate.jpg',quality=94)
    wait('w.used&&w.pet&&w.pet.step>=0',timeout=12000)
    print('ultimate',e('w.pack.units.map(x=>x.t.health)'),flush=True)
    p.locator('[data-wild=quit]').tap()
    wait("w.phase==='watch'")
    assert e('!!w.pet')
    print('PASS assist',flush=True)

