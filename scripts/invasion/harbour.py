"""Gull regression using a clean headless user profile, no pointer lock or physical input."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import json
out=Path('qa/evidence/invasion')
with sync_playwright() as pw:
    b=pw.chromium.launch(headless=True,channel='chrome',args=['--use-gl=angle','--ignore-gpu-blocklist'])
    ctx=b.new_context(viewport={'width':1360,'height':820})
    ctx.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium',meta:{createdAt:1777777777700},life:{coins:0}}))""")
    p=ctx.new_page()
    errors=[]
    p.on('pageerror',lambda err:errors.append(str(err)))
    p.set_default_timeout(90000)
    p.goto('http://127.0.0.1:5180/?date=0925',wait_until='domcontentloaded')
    wait=p.wait_for_function
    e=p.evaluate
    wait('window.__game?.journey?.world&&__game.state==="play"&&__slime.ready')
    e("""()=>{for(const x of document.querySelectorAll('dialog[open] [data-action=close]'))x.click();
    Object.assign(window,{g:__game,s:__slime,j:__game.journey,r:__game.journey.world});
    g.app.director.setTime(810);g.app.director.mode='clear'}""")
    wait("j.region==='home'&&r.root.visible")
    for key in ['a','d','s','w']:
        p.keyboard.down(key);p.wait_for_timeout(380);p.keyboard.up(key)
        assert e("!r.bird&&!r.root.getObjectByName('journey-hunt-gull')&&!g.wild.pet")
    p.screenshot(path=out/'harbour-free.jpg',quality=94)
    print('PASS ordinary movement',flush=True)
    e("""()=>{s.teleport([3.98,.16,19.46]);s.yaw=-1.46;s.pitch=.092;s.arm=3.9}""")
    wait("j.at('park')")
    e("""()=>{j.j.levels.park=1;j.perform('park')}""")
    print('hunting',e('[j.hunt,s.position,s.forward,!!r.bird]'),flush=True)
    wait("r.bird?.model",timeout=18000)
    p.wait_for_timeout(530)
    p.screenshot(path=out/'harbour-hunt.jpg',quality=95)
    p.keyboard.down('a')
    check=e("""async()=>{let prior,lines=[];for(let i=0;i<65;i++){
      await new Promise(requestAnimationFrame);
      const b=r.bird.root,x=b.position.clone(),d=b.getWorldDirection(x.clone());
      if(prior){const delta=x.clone().sub(prior);if(delta.length()>.0001)lines.push(delta.normalize().dot(d))}
      prior=x;
    }return {n:lines.length,min:Math.min(...lines),player:s.position,guide:prior.toArray(),actions:[...r.bird.motions.keys()]}}""")
    print('alignment',check,flush=True)
    p.keyboard.up('a')
    assert check['n']>18 and check['min']>.998
    e("()=>{s.teleport([5.5,.16,19.2]);s.yaw=-1.54;s.arm=3.4}")
    p.wait_for_timeout(730)
    p.screenshot(path=out/'harbour-turn.jpg',quality=94)
    e("j.stopHunt()")
    wait("!r.bird&&!r.root.getObjectByName('journey-hunt-gull')")
    p.wait_for_timeout(450)
    p.screenshot(path=out/'harbour-end.jpg',quality=94)
    assert not errors,errors
    assert not e("document.pointerLockElement!==null")
    (out/'gull-heading.json').write_text(json.dumps(check,indent=2),'utf8')
    print('PASS hunt and exit',flush=True)
    b.close()
