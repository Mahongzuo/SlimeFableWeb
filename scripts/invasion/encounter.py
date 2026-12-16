"""Isolated headless Wild Incursion checks."""
import sys,json,subprocess
from pathlib import Path
sys.path.insert(0,'scripts/resonance')
if len(sys.argv)<2:sys.argv.append('home')
from play import launch,sync_playwright
out=Path('qa/evidence/encounter')
out.mkdir(exist_ok=True,parents=True)
def run(b,place):
    p=launch(b,place=='jinan',False,place=='io')
    e=p.evaluate
    wait=p.wait_for_function
    errors=[]
    p.on('pageerror',lambda x:errors.append(str(x)))
    p.on('console',lambda x:errors.append(x.text) if 'Shader Error' in x.text else None)
    def shot(key):p.screenshot(path=out/(place+'-'+key+'.jpg'),quality=93)
    if place=='io':
        e("""async()=>{window.v=g.stars;await v.pad.ready;v.open();v.atlasUI.open('io');const planet=v.atlasUI.g.p;v.atlasUI.action('close');await v.land(planet);v.elapsed=5.99}""")
        wait("v.phase==='walk'&&v.field?.wildSite")
        e("""()=>{const q=v.field.wildSite.n,n=v.walker.n.clone().fromArray(q);v.walker.reset(n);v.field.fight.anchor();v.walker.reset(v.field.fight.normal(0,4));v.zoom=6;v.pitch=.24;v.yaw=0}""")
    wait("w.place==='"+place+"'&&w.arena&&(w.place==='io'||w.arena.center.some(x=>x!==0))")
    if place!='io':
        e("""()=>{const [x,y,z]=w.arena.center;if(g.atlas.active)g.atlas.stream([x,y,z]);
          const [X,Y,Z]=w.clearSpot(s,x,z,y)??[x,y,z],near=[X,s.world.support(X,Z+4,Y+1,true)??Y,Z+4];w.check=0;
          if(g.atlas.active)g.atlas.move(near);else s.teleport(near);s.yaw=0;s.pitch=.22;s.arm=5.9;
          a.director.setTime(1270);g.ui.dismissKeysHint()}""")
    wait("w.pack&&w.pack.units.every(u=>u.actor.model&&u.actor.id===u.id)&&w.canAct")
    p.set_viewport_size({'width':1536,'height':838})
    e("""()=>{window.units=w.pack.units;window.c=w.arena.forms.combat;window.hero=w.arena.slime;
      window.framesLog=[];window.casts=[];window.damages=[];
      const hit=c.wildHit.bind(c);c.wildHit=(...args)=>{const before=c.hp,el=c.element,ok=hit(...args);
        damages.push([w.seconds,args[1],ok,before,c.hp,el,c.element]);return ok};
      for(const u of units){
        const cast=u.cast.bind(u);u.cast=(k,aim)=>{casts.push([w.seconds,u.id,k]);cast(k,aim)}
      }
      const step=w.battle.bind(w);
      w.battle=dt=>{step(dt);
        if(!w.fighting)return;
        framesLog.push({dt,t:w.seconds,hp:c.hp,h:units.map(u=>[...u.p,u.yaw,u.actor.name,u.t.health,u.actor.fade.value]),
          margins:units.flatMap((u,i)=>units.slice(i+1).filter(v=>!v.death&&!u.death).map(v=>Math.hypot(u.p[0]-v.p[0],u.p[2]-v.p[2])-u.radius-v.radius))})
      };
      window.defeat=idx=>{for(const i of idx){const u=units[i];if(u.t.health>0)hero.combat.applyHitToTarget(u.t,10000,1,hero.elapsed,()=>{})}};
    }""")
    p.wait_for_timeout(440)
    if not any(arg.startswith('--') for arg in sys.argv):shot('patrol')
    assert e("!w.busy&&units.every(u=>!hero.combat.targets.includes(u.t))")
    if '--evade' in sys.argv and place=='home':
        p.keyboard.press('f')
        wait("w.fighting&&units[0].spell?.k===3",timeout=5500)
        e("()=>{a.renderer.setAnimationLoop(null);while(w.seconds<.645)a.step(.016)}")
        p.keyboard.down('KeyD')
        p.mouse.click(760,400,button='right')
        e("()=>{for(let k=0;k<17;k++)a.step(.016)}")
        p.keyboard.up('KeyD')
        print(e("[w.seconds,damages,c.hp,c.maxHp,c.perfectFeedback,hero.resonance.counter]"),flush=True)
        shot('evade')
        assert e("c.hp===c.maxHp&&hero.resonance.counter>0&&c.perfectFeedback>0")
        p.mouse.click(760,400)
        e("()=>{for(let k=0;k<18;k++)a.step(.016)}")
        assert e('hero.resonance.counter===0')
        print('PASS evade',flush=True)
        p.context.close()
        return
    if '--film' in sys.argv and place=='home':
        # Fixed-step, real production renderer with the DOM HUD. Script lethal
        # hits after the opening exchange to show each fall and the tame cue.
        p.set_viewport_size({'width':1280,'height':720})
        e("()=>{a.renderer.setAnimationLoop(null);s.arm=7.6;s.pitch=.29}")
        movie=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-framerate','25','-vcodec','mjpeg','-i','pipe:0','-vcodec','libx264','-pix_fmt','yuv420p','-crf','18','-movflags','+faststart',str(out/'encounter.mp4')],stdin=subprocess.PIPE)
        try:
            for i in range(225):
                if i==14:p.keyboard.press('f')
                if 52<=i<118 and i%8==0:p.mouse.click(640,345)
                if i==99:e("defeat([1,2])")
                if i==163:e("defeat([0])")
                e("()=>{a.step(.04);a.renderer.getContext().finish()}")
                movie.stdin.write(p.screenshot(type='jpeg',quality=91))
                if i%50==0:print(i,e('[w.phase,w.seconds,c.hp]'),flush=True)
        finally:
            movie.stdin.close()
            assert movie.wait()==0
        assert e("w.phase==='tame'") and not errors,errors
        print('PASS film',flush=True)
        p.context.close()
        return
    if place=='io':p.locator('[data-wild=go]').tap()
    else:p.keyboard.press('f')
    wait("w.fighting&&w.seconds>.3",timeout=9000)
    assert e("units.every(u=>hero.combat.targets.includes(u.t))")
    shot('opening')
    wait('w.seconds>2.4',timeout=14000)
    print(place,e('[casts,damages,c.hp,c.maxHp,units.map(u=>[u.radius,u.actor.name]),document.querySelector(".wi").innerText]'),flush=True)
    shot('fight')
    assert e("new Set(casts.map(x=>x[1])).size===3")
    assert e("damages.some(x=>x[2]&&x[3]>x[4])")
    p.keyboard.press('F1');wait('w.dialog.open',timeout=4000)
    before=e('w.seconds')
    p.locator('#wild-guide button').scroll_into_view_if_needed();shot('guide')
    p.keyboard.press('Escape')
    p.set_viewport_size({'width':390,'height':844});p.wait_for_timeout(260);shot('phone')
    assert e("""()=>{
      const rect=sel=>document.querySelector(sel).getBoundingClientRect(), h=rect('.wi-hero'), b=rect('.wi-boss');
      return [...document.querySelectorAll('.form-jump,.sk-btn,#life-ui .coins')].every(btn=>{
        const r=btn.getBoundingClientRect();
        return !r.width||[h,b].every(a=>r.right<a.left||r.left>a.right||r.bottom<=a.top||r.top>=a.bottom);
      })
    }"""), "combat HUD overlaps touch controls"
    p.locator('[data-wild=help]').tap(timeout=3500);wait('w.dialog.open',timeout=4000)
    p.locator('#wild-guide button').scroll_into_view_if_needed();shot('help-phone')
    p.locator('#wild-guide button').tap()
    assert e('w.fighting&&w.seconds')>=before
    p.set_viewport_size({'width':1120,'height':650})
    if place=='home':
        p.keyboard.press('Digit2');p.wait_for_timeout(170)
        e("a.director.setTime(800)")
        for i in range(13):
            p.mouse.click(555,305)
            p.wait_for_timeout(140)
        shot('day')
        print('normal attacks',e("units.map(u=>[u.t.hits,u.t.health])"),flush=True)
        wait("w.seconds>11",timeout=35000)
        assert e('units.some(u=>u.t.hits>0)')
        e("()=>{for(let i=0;i<6;i++){c.grace=0;c.wildHit(c.player.position,9000)}}")
        wait("w.phase==='lost'",timeout=4500)
        p.locator('[data-wild=go]').tap()
        wait("w.fighting&&units.every(u=>u.t.health===u.t.maxHealth)",timeout=4500)
        assert e("c.healthByElement.every(h=>h>0)")
        p.set_viewport_size({'width':1440,'height':850})
    wait("w.seconds>.7",timeout=4000)
    first=[0] if place=='jinan' else [1,2]
    e('ids=>defeat(ids)',first)
    wait("units.some(u=>u.downTime>.44)",timeout=4800)
    shot('down')
    wait("units.some(u=>u.downTime>1.38)",timeout=4800)
    shot('fade')
    wait("units.some(u=>!u.actor.root.visible)",timeout=5000)
    assert e('w.fighting&&units.every(u=>u.t.health>0||!hero.combat.targets.includes(u.t))')
    shot('remaining')
    e("defeat([0,1,2])")
    wait("w.phase==='tame'",timeout=8000)
    assert e("units.every(u=>u.death&&!u.actor.root.visible&&!u.spell)&&!document.querySelector('.wi')")
    data=e("({casts,damages,frames:framesLog})")
    (out/(place+'.json')).write_text(json.dumps(data))
    assert all(x>=-1e-5 for f in data['frames'] for x in f['margins'])
    print('clearance',min(x for f in data['frames'] for x in f['margins']),'attacks',data['casts'],flush=True)
    shot('finish')
    p.locator('[data-wild=go]').tap()
    wait("w.phase==='watch'",timeout=4500)
    assert e("w.book.pages[units[0].id].level===1")
    assert not errors,errors
    print('PASS',place,flush=True)
    p.context.close()
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle'])
    for scene in sys.argv[1:]:
        if not scene.startswith('--'):run(b,scene)
    b.close()
