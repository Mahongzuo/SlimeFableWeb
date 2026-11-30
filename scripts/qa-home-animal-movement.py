"""Exercise production ranch movement in isolated headless Chrome."""
import argparse
import json
import runpy
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
HOME_QA = runpy.run_path(str(ROOT / 'scripts/qa-home-companions.py'))


def verify(browser, base, baseline):
    context, page = HOME_QA['start'](browser, base)
    HOME_QA['tap'](page, 'select', 'ranch-guinea-pig')
    HOME_QA['tap'](page, 'claim')
    page.evaluate("""baseline => {
      const box = s.world.boxes.find(b => b.name==='cook-stove-body');
      const cx = (box.min[0]+box.max[0])/2, cz = (box.min[2]+box.max[2])/2;
      const cos = Math.cos(box.yaw), sin = Math.sin(box.yaw);
      window.stove = {box,cx,cz,cos,sin};
      window.stovePoint = (x,z) => [cx+x*cos+z*sin,cz-x*sin+z*cos];
      window.ranch = g.builder.ranch;
      window.pet = [...ranch.pets.values()][0];
      if(!baseline)pet.animal.care.born=Date.now()-11*86400000;
      window.navTime = 40;
      window.sampleRoute = (pos, frames, obstacles=[]) => {
        const opening = [...pet.pos];
        let maxTurn=0, touches=0, longestRest=0, rest=0, movingFrames=0, idleFrames=0;
        let previousPose;
        const setter = pet.model.setPose;
        pet.model.setPose = pose => { previousPose=pose; setter?.(pose); };
        const radius = (baseline?.15:Math.max(.15,.48*1.5*.43))+.055;
        for(let i=0;i<frames;i++){
          const [x,z]=pet.pos, yaw=pet.yaw;
          ranch.update(navTime+=.025,.025,pos);
          const [xx,zz]=pet.pos, dx=xx-x,dz=zz-z;
          const turn=pet.yaw-yaw;
          maxTurn=Math.max(maxTurn,Math.abs(Math.atan2(Math.sin(turn),Math.cos(turn))));
          if(Math.hypot(dx,dz)>.001){rest=0;movingFrames++;}
          else {longestRest=Math.max(longestRest,++rest);if(previousPose==='idle')idleFrames++;}
          for(const b of obstacles){
            const c=Math.cos(b.yaw??0),s=Math.sin(b.yaw??0);
            const bx=(b.min[0]+b.max[0])/2,bz=(b.min[2]+b.max[2])/2;
            const lx=bx+(xx-bx)*c-(zz-bz)*s,lz=bz+(xx-bx)*s+(zz-bz)*c;
            if(lx>b.min[0]-radius&&lx<b.max[0]+radius&&lz>b.min[2]-radius&&lz<b.max[2]+radius)touches++;
          }
        }
        pet.model.setPose = setter;
        return {touches,maxTurn,longestRest,movingFrames,idleFrames,opening,ending:pet.pos,
          gap:Math.hypot(pet.pos[0]-pos[0],pet.pos[1]-pos[2]),visible:pet.model.group.visible};
      };
      const [x,z]=stovePoint(3.1,0);
      go(x,z);
      pet.pos=stovePoint(-3.15,0);
      pet.target=[...pet.pos];
      pet.yaw=Math.atan2(stove.cos,-stove.sin);
      pet.navigation?.reset();
    }""", baseline)
    route = page.evaluate("sampleRoute(s.position,320,[stove.box])")
    print('stove', json.dumps(route), flush=True)
    if baseline:
        assert route['touches'] > 0, route
        context.close()
        return

    assert route['visible'] and route['touches'] == 0, route
    assert 1.60 <= route['gap'] <= 1.71 and route['longestRest'] > 80, route
    assert route['maxTurn'] <= .106 and route['idleFrames'] > 80, route
    page.evaluate("""() => {
      const [x,z] = pet.pos, y = s.world.terrain(x,z);
      a.director.mode='clear';a.director.setTime(820);a.director.update(a.director.weather.time+120);
      look([x+.4,y+2.45,z+1.75],[(x+stove.cx)/2,y+.38,(z+stove.cz)/2]);
      step(18);
    }""")
    page.wait_for_function("pet.model.group.children.some(c=>c.isGroup)")
    page.keyboard.press('F3')
    page.add_style_tag(content='.toast,#toast{display:none!important}')
    page.evaluate("step(2)")
    page.screenshot(path=ROOT / 'qa/evidence/home-animal-movement.jpg', type='jpeg', quality=92)

    trapped, released = page.evaluate("""() => {
      const [x,z]=pet.pos,y=s.world.terrain(x,z);
      const make=(minX,minZ,maxX,maxZ)=>({name:'qa movement wall',min:[x+minX,y,z+minZ],max:[x+maxX,y+1,z+maxZ]});
      const walls=[make(-.7,.39,.7,.59),make(-.7,-.59,.7,-.39),make(-.59,-.7,-.39,.7),make(.39,-.7,.59,.7)];
      s.world.boxes.push(...walls);
      navTime+=.3;
      const [tx,tz]=stovePoint(5,0),target=[tx,y,tz];
      const blocked=sampleRoute(target,100,walls);
      s.world.boxes.splice(s.world.boxes.length-walls.length,walls.length);
      navTime+=.3;
      return [blocked,sampleRoute(target,160)];
    }""")
    print('blocked', json.dumps(trapped), 'released', json.dumps(released), flush=True)
    assert trapped['touches'] == 0 and trapped['visible'] and trapped['maxTurn'] < .001, trapped
    assert trapped['movingFrames'] == 0 and trapped['idleFrames'] == 100, trapped
    assert released['movingFrames'] > 15 and released['gap'] <= 1.71, released
    page.evaluate("window.view=null;g.oceanAdventure.begin(68,-59,0);step(3)")
    assert page.evaluate('pet.model.group.visible && pet.model.group.parent===g.oceanAdventure.companionDeck')
    page.evaluate('g.oceanAdventure.returnHome(true);go(0,34);step(3)')
    assert page.evaluate('pet.model.group.visible && pet.model.group.parent===ranch.root')
    print('companion boarded and returned to the harbor', flush=True)
    context.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--base', default='http://127.0.0.1:5180')
    parser.add_argument('--baseline', action='store_true')
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='chrome', headless=True,
                                             args=['--enable-webgl', '--use-gl=angle', '--ignore-gpu-blocklist'])
        verify(browser, args.base, args.baseline)
        browser.close()
