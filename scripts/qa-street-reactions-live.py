"""No clock overrides. Use a single touch to launch the slime's water attack at a parked car."""
from pathlib import Path
import json, os
from playwright.sync_api import sync_playwright

out = Path('qa/evidence/atlas-street-reactions')
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,channel='chrome',args=['--ignore-gpu-blocklist'])
    p=browser.new_page(viewport=dict(width=1100,height=680),has_touch=True)
    p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
        localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,homeClockMinute:850,quality:'medium'}))""")
    errors=[]
    p.on('pageerror',lambda msg:errors.append(str(msg)))
    p.goto(os.getenv('ATLAS_BASE','http://127.0.0.1:5304/')+'?city=japan',wait_until='domcontentloaded')
    p.wait_for_function("window.__game?.atlas?.local?.traffic && !__game.atlas.loading && __game.state==='play'",timeout=240000)
    e=p.evaluate
    print(e("""()=>{
      const a=window.a=__game.atlas,s=window.s=a.s,h=window.h=a.local,t=window.t=h.traffic;
      window.contacts=[];window.impacts=[];
      const send=s.setDynamicBoxes.bind(s);
      s.setDynamicBoxes=bs=>{window.boxes=bs;send(bs)};
      const strike=h.strike.bind(h);
      h.strike=event=>{strike(event);
        impacts.push({event,hit:t.reactions.hidden.has(window.target),time:a.time,
          fleeing:t.reactions.running.size,visible:boxes.some(b=>t.sources.get(b)===window.target)})};
      const parked=[...t.parked.values()].flat();
      const mid=b=>b.min.map((n,i)=>(n+b.max[i])/2);
      const cars=parked.filter(b=>['v:taxi','v:car','v:hatch','v:suv'].includes(b.name));
      const people=parked.filter(b=>b.name.startsWith('p:'));
      const dist=(p,q)=>Math.hypot(p[0]-q[0],p[2]-q[2]);
      const density=b=>people.filter(p=>dist(mid(b),mid(p))<8).length;
      cars.sort((a,b)=>density(b)-density(a));
      for(const b of cars){
        const [x,,z]=mid(b),y=b.min[1];
        a.stream([x,y,z]);
        for(const sign of [1,-1]){
          const yaw=(b.yaw||0)+(sign===1?0:Math.PI),u=Math.sin(yaw),v=Math.cos(yaw);
          const origin=[x+u*4,y+.52,z+v*4],to=[x,y+.52,z];
          const nearby=t.near(a.time,origin);
          s.setDynamicBoxes(nearby);
          const free=!!s.world.cast(origin,to,.11);
          s.setDynamicBoxes(nearby.filter(o=>o!==b));
          if(!free||s.world.cast(origin,to,.11))continue;
          const ground=s.world.support(origin[0],origin[2],origin[1]);
          if(ground===null||Math.abs(ground-y)>.25)continue;
          window.target=t.sources.get(b);
          a.move([origin[0],ground+.025,origin[2]]);s.play(false);s.setElement(0,true);
          s.yaw=yaw;s.pitch=.22;s.arm=5;s.forward=[-u,0,-v];h.contacts();
          return {id:target.name,origin,to,people:density(b)}
        }
      }
      throw Error('No clear approach');
    }"""),flush=True)
    p.wait_for_timeout(950)
    p.screenshot(path=out/'live-before.jpg',quality=91)
    print(e("""()=>[s.canChannel,s.magicInputAvailable,s.element,s.forward,document.elementFromPoint(547,317).tagName,
      [...document.querySelectorAll('#game-ui .skills-dock, #game-ui .sk-btn')].map(m=>[m.className,getComputedStyle(m).display,m.getBoundingClientRect().toJSON()])]"""),flush=True)
    p.touchscreen.tap(547,317)
    p.wait_for_function("impacts.length>0",timeout=28000)
    print(e('impacts'),flush=True)
    p.screenshot(path=out/'live-hit.jpg',quality=91)
    p.wait_for_function("a.time-impacts[0].time>.7",timeout=25000)
    p.screenshot(path=out/'live-run.jpg',quality=91)
    p.wait_for_function("a.time-impacts[0].time>12.2",timeout=180000)
    p.screenshot(path=out/'live-restored.jpg',quality=91)
    row=e("""()=>({impacts,elapsed:a.time-impacts[0].time,returned:boxes.some(b=>t.sources.get(b)===target),
       running:t.reactions.running.size,hidden:t.reactions.hidden.size,fx:h.effects.pool.map(m=>m.count)})""")
    print(row,flush=True)
    (out/'live.json').write_text(json.dumps(dict(row=row,errors=errors),indent=2))
    for width,height in [(844,390),(390,844)]:
        p.set_viewport_size(dict(width=width,height=height))
        p.wait_for_timeout(480)
        p.screenshot(path=out/f'touch-{width}.jpg',quality=85)
        for slot in ['E','R','Q']:
            btn=p.locator(f'#game-ui [data-skill="{slot}"]').first
            assert btn.evaluate("""n=>{let b=n.getBoundingClientRect();
                return b.width>=38&&[.25,.5,.75].every(y=>n.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height*y)))}"""),slot
    e('s.skills.addEnergy(100)')
    # Full energy makes the control pulse continuously. Tap its measured centre.
    q=p.locator('#game-ui [data-skill="Q"]').first.bounding_box()
    p.touchscreen.tap(q['x']+q['width']/2,q['y']+q['height']/2)
    p.wait_for_function('impacts.length>1',timeout=12000)
    print('Ultimate',e('impacts.slice(1,3)'),flush=True)
    p.screenshot(path=out/'touch-q.jpg',quality=87)
    browser.close()
    assert not errors and row['impacts'][0]['hit'] and not row['impacts'][0]['visible']
    assert row['returned'] and not row['hidden'] and not row['running'] and not any(row['fx'])

