"""Check the moon-gate sign and shore fishing in a private, headless Chrome context."""
import argparse
import runpy
import subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
out = root / 'qa/evidence'
game = runpy.run_path(str(root / 'scripts/qa-home-companions.py'))


def shot(page, name):
    page.screenshot(path=out / f'{name}.jpg', type='jpeg', quality=91)


def shore(page, entry, name, view, species):
    page.evaluate("id=>{view=null;const spot=point(id);go(spot.position[0],spot.position[2])}", entry)
    page.evaluate("([eye,aim])=>{look(eye,aim);step(2)}", view)
    shot(page, f'fishing-shore-{name}-bank')
    page.evaluate("view=null;step(3)")
    page.keyboard.press('f')
    page.evaluate("step(10)")
    state = page.evaluate("""id=>{
      const [x,y,z]=point(id).position;
      const [tx,,tz]=angling.target.toArray();
      return {active:angling.active,dock:point(id).position,foot:s.position.slice(),
        support:s.world.support(x,z,Infinity,true),target:angling.target.toArray(),depth:depth(tx,tz)};
    }""", entry)
    assert state['active'] and state['depth'] > 1, state
    assert abs(state['support'] - state['dock'][1]) < .06, state
    page.keyboard.press('F1')
    assert '点到浅滩' in page.locator('#harbor-angling [data-note]').inner_text()
    page.keyboard.press('Escape')
    assert page.evaluate('angling.active && !angling.help && !angling.session')

    # Try a real pointer cast at water that has at most half a metre of clearance.
    click = page.evaluate("""()=>{
      for(let dx=-3;dx<=3;dx+=.2)for(let dz=-3;dz<=3;dz+=.2){
        const p=angling.origin.clone();
        p.x+=dx;p.z+=dz;
        const d=depth(p.x,p.z);
        if(d<.09||d>.43||angling.site.wet(p.x,p.z))continue;
        p.y=angling.site.level(p.x,p.z);p.project(a.camera);
        if(Math.abs(p.x)<.86&&p.y>-.28&&p.y<.55)return [(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2];
      }
      return null;
    }""")
    assert click, state
    page.mouse.click(*click)
    assert page.evaluate("!angling.session && angling.note.textContent.includes('浅滩')")
    page.evaluate('fixRoll', species)
    try:
        page.keyboard.press('f')
    finally:
        page.evaluate('restoreRoll()')
    assert page.evaluate("id=>angling.session?.phase==='cast' && angling.session.catch.fish===id", species)
    if species.startswith('fish-cove-'):
        page.wait_for_function('angling.fish.children[0]?.isGroup')
    page.evaluate("tick(10);render()")
    shot(page, f'fishing-shore-{name}-cast')

    approach = page.evaluate("""()=>{
      const T=a.ctx.THREE;let previous=null,count=0,minDot=1;
      for(let i=0;i<520&&angling.session.phase!=='bite';i++){
        tick();
        if(angling.session.phase!=='wait')continue;
        const current=angling.fishContact.clone();
        if(previous){
          const delta=current.clone().sub(previous).setY(0);
          if(delta.length()>.001){
            const front=new T.Vector3(1,0,0).applyQuaternion(angling.fish.quaternion);
            minDot=Math.min(minDot,front.dot(delta.normalize()));count++;
          }
        }
        previous=current;
      }
      return {minDot,count,phase:angling.session.phase,mouthError:mouthError()};
    }""")
    assert approach['phase'] == 'bite' and approach['count'] > 10 and approach['minDot'] > .95, approach
    assert approach['mouthError'] < .0001, approach
    page.keyboard.press('f')
    fight = page.evaluate("""()=>{
      const session=angling.session;
      let minDepth=20,maxMouthError=0,frames=0;
      for(let i=0;i<700&&session.phase==='reel';i++){
        angling.held=session.tension<.55;
        angling.lean=session.fishPos>.5?-1:1;
        tick();
        if(session.phase!=='reel')break;
        minDepth=Math.min(minDepth,depth(angling.bob.position.x,angling.bob.position.z));
        maxMouthError=Math.max(maxMouthError,mouthError());frames++;
        if(i===18)break;
      }
      render();
      return {minDepth,maxMouthError,frames,phase:session.phase,fish:session.catch.fish};
    }""")
    assert fight['frames'] == 19 and fight['minDepth'] > .49 and fight['maxMouthError'] < .0001, fight
    shot(page, f'fishing-shore-{name}-reel')
    if name == 'willow':
        page.evaluate("""()=>{
          const T=a.ctx.THREE,point=angling.fishContact.clone(),side=new T.Vector3(0,0,1)
            .applyQuaternion(angling.fish.quaternion);
          const eye=point.clone().addScaledVector(side,1.4);
          eye.y=angling.site.level(point.x,point.z)+.65;
          look(eye.toArray(),point.toArray());
        }""")
        shot(page, 'fishing-shore-hook-close')
        page.evaluate('view=null')
    finish = page.evaluate("""()=>{
      const session=angling.session;
      let minDepth=20,maxMouthError=0,frames=0;
      for(let i=0;i<700&&session.phase==='reel';i++){
        angling.held=session.tension<.55;
        angling.lean=session.fishPos>.5?-1:1;
        tick();
        if(session.phase!=='reel')break;
        minDepth=Math.min(minDepth,depth(angling.bob.position.x,angling.bob.position.z));
        maxMouthError=Math.max(maxMouthError,mouthError());frames++;
      }
      return {minDepth,maxMouthError,frames,phase:session.phase};
    }""")
    assert finish['phase'] == 'caught' and finish['minDepth'] > .49 and finish['maxMouthError'] < .0001, finish
    page.keyboard.press('Escape')
    assert page.evaluate('!angling.active')
    print(name, state, approach, fight, finish, flush=True)


def run(browser, base):
    ctx, page = game['start'](browser, base)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda message: errors.append(message.text) if message.type == 'error' else None)
    game['tap'](page, 'close')
    page.add_style_tag(content='.toast,#toast{display:none!important}')
    entry = """import {pickFish,equippedLure} from './src/life/fishing';
    import {beijingSky} from './src/home/climate';
    window.fixRoll=id=>{
      const {deps,site,target}=angling,ctx=deps.ctx;
      const water=site.spot(target.x,target.z),historyDay=deps.isHistoryDay();
      const bait=[...(historyDay?['bait-chronicle']:[]),'bait-element','bait-glow','bait-worm']
        .find(key=>deps.life.bag[key]>0)??null;
      const env={hour:ctx.anglingHour(),historyDay,season:beijingSky(Date.now()).season,
        raining:ctx.weather.rain>.3,snowing:ctx.weather.snow>.3,lure:equippedLure(deps.life)};
      const random=Math.random;
      window.restoreRoll=()=>{Math.random=random};
      for(let i=0;i<2000;i++){
        const roll=(i+.5)/2000;
        if(pickFish(water,env,bait,()=>roll).fish!==id)continue;
        let first=true,seed=99013;
        Math.random=()=>{
          if(first){first=false;return roll;}
          seed=(Math.imul(seed,1664525)+1013904223)>>>0;
          return seed/2**32;
        };
        return;
      }
      throw Error('Fish absent from pool: '+id);
    };"""
    build = """const e=require('esbuild'),fs=require('fs');
    process.stdout.write(e.buildSync({stdin:{contents:fs.readFileSync(0,'utf8'),
      resolveDir:process.cwd()},bundle:true,format:'iife',write:false}).outputFiles[0].text);"""
    bundle = subprocess.run(['node','-e',build], input=entry.encode(), cwd=root, capture_output=True, check=True)
    page.add_script_tag(content=bundle.stdout.decode())
    page.evaluate("""()=>{
      window.t=a.pipeline.time;window.tick=()=>g.update(t+=.033,.033);
      window.render=()=>a.step(.016);
      window.point=id=>g.zones.interactables.find(i=>i.id===id);
      window.angling=g.oceanAdventure.angling;
      window.depth=(x,z)=>angling.site.level(x,z)-s.world.support(x,z,Infinity,true);
      window.mouthError=()=>{
        const T=a.ctx.THREE,mouth=angling.fish.localToWorld(angling.fish.mouth.clone()),
          line=angling.line.geometry.attributes.position;
        return mouth.distanceTo(new T.Vector3().fromBufferAttribute(line,line.count-1));
      };
      a.director.setTime(790);a.director.mode='clear';a.director.update(a.director.weather.time+80);step(10);
    }""")
    page.wait_for_function('g.cottage.parts.length>=32')
    page.keyboard.press('F3')
    page.evaluate('go(-21,23.5)')
    for name, eye, aim in [
        ('front', [-21.03,2.10,25.65], [-21,2.05,22.85]),
        ('angle', [-23.3,1.74,25.65], [-21,2.02,22.85]),
        ('approach', [-22.9,1.65,28.3], [-21,1.75,22.85]),
    ]:
        page.evaluate("([eye,aim])=>{look(eye,aim);step(3)}", [eye, aim])
        shot(page, f'home-hanlu-sign-{name}')
    page.evaluate("g.graphics.set('low');view=null;step(10)")
    shore(page, 'fish-harbor-pier', 'willow', [[-5.25,1.65,7.95],[-9.15,.30,6.15]], 'fish-cove-pond_darter')
    shore(page, 'fish-east', 'lake', [[19.5,1.05,115],[23.8,-.05,114]], 'fish-mandarin')

    for entry in ['fish-harbor-pontoon', 'fish-west', 'fish-pier']:
        page.evaluate("id=>{const spot=point(id);go(spot.position[0],spot.position[2]);spot.act();step(2)}", entry)
        assert page.evaluate('angling.active && angling.site.wet(angling.target.x,angling.target.z)'), entry
        page.keyboard.press('Escape')

    page.set_viewport_size({'width':390,'height':820})
    page.evaluate("()=>{const p=point('fish-east');go(p.position[0],p.position[2]);p.act();step(4)}")
    page.locator('#harbor-angling [data-act=help]').click()
    assert '点到浅滩' in page.locator('#harbor-angling [data-note]').inner_text()
    page.keyboard.press('Escape')
    assert page.evaluate('angling.active && !angling.help && !angling.session')
    page.keyboard.press('Escape')
    page.evaluate("()=>{const p=point('fish-harbor-pier');go(p.position[0],p.position[2])}")
    page.keyboard.press('h')
    assert page.evaluate("g.oceanAdventure.mode==='deck'")
    page.keyboard.press('r')
    page.keyboard.press('f')
    assert page.evaluate("angling.site?.onBoat && angling.session?.phase==='cast'")
    page.keyboard.press('Escape')
    assert page.evaluate("g.oceanAdventure.mode==='deck' && !angling.active")
    page.evaluate("g.oceanAdventure.returnHome(true);step(3)")
    assert page.evaluate("""()=>{
      const [x,,z]=point('fish-harbor-pier').position;
      return Math.hypot(x-s.position[0],z-s.position[2])<.18;
    }""")
    assert not errors, errors
    ctx.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--base', default='http://127.0.0.1:5180/')
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True, args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
        run(browser, parser.parse_args().base)
        browser.close()
