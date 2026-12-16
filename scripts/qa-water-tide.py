"""Record fixed simulation steps in an isolated, pointer-lock-free 1021 RPG."""
from pathlib import Path
import base64
import json
import subprocess
import sys
from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parents[1] / 'qa/evidence/water-tide'
OUT.mkdir(parents=True,exist_ok=True)
SETUP = """async () => {
  window.s=__slime;window.l=__level;
  s.ctx.renderer.setPixelRatio(1);
  window.events=[];window.foes=[l.enemies[0],l.enemies[4]];
  const onHit=s.options.onBattleHit;
  s.options.onBattleHit=(t,d,e,r,p,src,res)=>{
    events.push({id:t.id,d,e,kind:src?.kind,slot:src?.slot,beat:src?.beat,at:l.encounter.clock});
    onHit(t,d,e,r,p,src,res);
  };
  window.prepare=()=>{
    s.cancelMagicInput();s.skills.reset();s.setElement(0,true);
    s.teleport(spawn);s.yaw=0;s.pitch=.18;s.forward=[0,0,-1];s.arm=4.8;
    for(const [enemy,dx] of [[foes[0],-.48],[foes[1],1.25]]){
      const x=spawn[0]+dx,z=spawn[2]-3.8,y=s.world.terrain(x,z)??spawn[1];
      enemy.target.position=[x,y,z];enemy.target.health=enemy.target.maxHealth=2500;
      enemy.target.aura=null;enemy.clearShots();
    }
    events.length=0;
  };
  window.spawn=[...s.position];prepare();
  window.snap=()=>({time:l.encounter.clock,el:s.element,remaining:s.tide.remaining,cd:s.skills.getCooldown(0,'Q'),
    label:document.querySelector('[data-skill=Q]').dataset.tide,
    foes:foes.map(({target:t})=>({hp:t.health,pos:[...t.position],frozen:s.magicFrozen(t),drops:s.tide.count(t)}))});
  const old=window.requestAnimationFrame.bind(window);
  const queue=[];
  window.requestAnimationFrame=f=>{queue.push(f);return -1};
  await new Promise(r=>old(()=>old(r)));
  let time=performance.now();
  performance.now=()=>time;
  window.tick=async (n=1)=>{
    for(let i=0;i<n;i++){
      time+=40;for(const fn of queue.splice(0))fn(time);
      for(let j=0;s.busy&&j<80;j++)await new Promise(r=>setTimeout(r,2));
    }
    return snap()
  };
  await tick(6);
}"""

def run(browser,name,w,h):
    touch=name!='desktop'
    ctx=browser.new_context(viewport={'width':w,'height':h},is_mobile=touch,has_touch=touch)
    p=ctx.new_page()
    p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
    p.set_default_timeout(90000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text[:500]) if m.type=='error' and '404' not in m.text else None)
    p.goto('http://127.0.0.1:5180/level.html?id=1021-rpg')
    p.wait_for_function('window.__slime?.ready && __level.phase==="play" && __slime.latest?.count>0')
    if touch:p.locator('.gate-help-launch').tap()
    else:p.keyboard.press('F1')
    panel=p.locator('#gate-help[open]')
    panel.wait_for()
    panel.locator('summary').click()
    assert '再按水 Q 引爆' in panel.locator('ol').inner_text()
    panel.locator('li').last.scroll_into_view_if_needed()
    clock=p.evaluate('__level.encounter.clock')
    p.wait_for_timeout(180)
    assert clock==p.evaluate('__level.encounter.clock')
    panel.locator('.gh-back').click()
    p.wait_for_function('__level.phase==="play" && __slime.magicInputAvailable')
    p.evaluate(SETUP)
    cdp=ctx.new_cdp_session(p)
    def press(k):
        if not touch:p.keyboard.press(k);return
        sel='[data-el="2"]' if k=='2' else '[data-skill="'+k.upper()+'"]'
        x,y=p.evaluate("""sel=>{const b=document.querySelector('.slime-hud '+sel).getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]}""",sel)
        p.touchscreen.tap(x,y)
    def jpg():
        return base64.b64decode(cdp.send('Page.captureScreenshot',{'format':'jpeg','quality':91})['data'])
    video=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate','25',
        '-i','pipe:0','-vcodec','libx264','-pix_fmt','yuv420p','-crf','17','-movflags','+faststart',str(OUT/(name+'.mp4'))],stdin=subprocess.PIPE)
    frames=[]
    try:
        for frame in range(98):
            if frame==5:press('q')
            if frame==15:press('e')
            if frame==24:press('r')
            if frame==33:press('2')
            if frame==36:press('e')
            if frame in (44,56):p.evaluate('s.attack()')
            snap=p.evaluate('tick()');frames.append(snap)
            img=jpg();video.stdin.write(img)
            if frame in (12,32,60,74):
                (OUT/f'{name}-{frame}.jpg').write_bytes(img)
    finally:
        video.stdin.close()
        assert video.wait()==0
    events=p.evaluate('events.slice()')
    p.evaluate('prepare();tick(3)')
    press('q');first=p.evaluate('tick(8)')
    press('q');early=p.evaluate('tick(4)')
    data=dict(errors=errors,events=events,first=first,early=early,frames=frames,
              build=p.evaluate("document.querySelector('script[type=module]').src.split('/').pop()"))
    (OUT/f'{name}.json').write_text(json.dumps(data,ensure_ascii=False,indent=1),encoding='utf-8')
    print(name,events,first,early,errors,flush=True)
    ctx.close()
    assert not errors and first['remaining']>0 and early['remaining']==0 and early['cd']>14
    frozen=[f for f in frames if f['remaining']>0]
    assert any(f['label'] for f in frozen) and any(f['el']==2 for f in frozen)
    assert frames[-1]['remaining']==0 and max(f['foes'][0]['drops'] for f in frozen)==4
    for i in range(2):
        assert all(f['foes'][i]['frozen'] and f['foes'][i]['pos']==frozen[0]['foes'][i]['pos'] for f in frozen)
        assert sum(e.get('beat')=='finish' and e['e']==0 and e['id']==[0,4][i] for e in events)==1

def wild(browser,place):
    p=browser.new_page(viewport={'width':1024,'height':640})
    p.set_default_timeout(150000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text[:500]) if 'Shader Error' in m.text else None)
    p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,quality:'low',life:{home:{ranch:{starter:'later'}}}}))""")
    p.goto('http://127.0.0.1:5180/?date=0925',wait_until='domcontentloaded')
    wait=p.wait_for_function
    e=p.evaluate
    wait('window.__game?.wild && __game.state==="play" && __slime.ready')
    e("""()=>{Object.assign(window,{g:__game,s:__slime,a:__app,w:__game.wild,v:__game.stars});
       a.director.setTime(810);a.director.mode='clear';document.querySelector('dialog[open] [data-action=close]')?.click()}""")
    out={'place':place,'errors':errors,'build':e("document.querySelector('script[type=module]').src.split('/').pop()")}
    if place=='io':
        e("""async()=>{await v.pad.ready;v.open();v.atlasUI.open('io');const planet=v.atlasUI.g.p;
           v.atlasUI.action('close');await v.land(planet);v.elapsed=5.99}""")
        wait("v.phase==='walk'&&v.field?.wildSite")
        e("""()=>{const q=v.field.wildSite.n,n=v.walker.n.clone().fromArray(q);v.walker.reset(n);
           v.field.fight.anchor();v.walker.reset(v.field.fight.normal(0,3.4));v.zoom=5;v.pitch=.24;v.yaw=0}""")
    else:
        wait("w.place==='home'&&w.arena?.center.some(Boolean)")
        e("""()=>{const [x,y,z]=w.arena.center,[X,Y,Z]=w.clearSpot(s,x,z,y)??[x,y,z];w.check=0;
           s.teleport([X,s.world.support(X,Z+3,Y+1,true)??Y,Z+3]);s.yaw=0;s.pitch=.21;s.arm=5}""")
    wait('k=>w.place===k&&w.canAct&&w.pack.units.every(u=>u.actor.model&&u.actor.id===u.id)',arg=place,timeout=40000)
    if place=='home':
        e('s.skills.reset();s.setElement(0,true);s.pressUltimate();s.releaseUltimate()')
        out['explore']=e('s.magic.timeMode')
        e('s.pressUltimate()')
        wait('s.magic.timeMode==="rewind"',timeout=12000)
        e('s.releaseUltimate();s.pressUltimate();s.releaseUltimate()')
        assert out['explore']=='frozen' and e('s.magic.timeMode')=='idle'
    e("""()=>{w.act();window.hero=w.arena.slime;hero.skills.reset();hero.setElement(0,true);
      window.units=w.pack.units;
      window.readTide=()=>({remaining:hero.tide.remaining,world:s.magic.timeMode,units:units.map(u=>({
       health:u.t.health,id:u.id,pos:[...u.p],frozen:hero.magicFrozen(u.t),spell:u.spell?.time??null}))})}""")
    wait("w.fighting&&w.seconds>.27")
    out['cast']=e("""()=>{if(w.place==='io')v.field.fight.attack('Q');else {hero.pressUltimate();hero.releaseUltimate()}return readTide()}""")
    print(place,out,flush=True)
    assert out['cast']['remaining']>0
    wait("hero.tide.remaining<1.9")
    out['held']=e('readTide()')
    p.screenshot(path=OUT/f'{place}.jpg',quality=94)
    wait("hero.tide.remaining===0")
    out['released']=e('readTide()')
    e('w.clearFight()')
    out['cleared']=e('hero.tide.remaining===0 && !units.some(u=>hero.magicFrozen(u.t))')
    (OUT/f'{place}.json').write_text(json.dumps(out,indent=2))
    p.close()
    assert out['held']['remaining']>0 and out['held']['world']=='idle' and out['cleared'] and not errors, out
    for a,b,c in zip(out['cast']['units'],out['held']['units'],out['released']['units']):
        if a['frozen']:
            assert b['pos']==a['pos'] and b['spell']==a['spell'] and not c['frozen'], (a,b,c)

with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    for name,w,h in [('desktop',1152,720),('portrait',390,844),('landscape',844,390)]:
        if len(sys.argv)==1 or name in sys.argv:run(b,name,w,h)
    for place in ['home','io']:
        if len(sys.argv)==1 or place in sys.argv:wild(b,place)
    b.close()
