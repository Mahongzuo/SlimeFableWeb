"""Inspect the loaded pool shell and drive the actual slime along a lane line."""
import argparse
from io import BytesIO
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright


def check(browser, base, out, baseline):
    ctx = browser.new_context(viewport={'width': 1080, 'height': 630})
    ctx.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()')
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(base, wait_until='domcontentloaded')
    page.wait_for_function("__game?.state==='play' && __slime.ready", timeout=150000)
    close = page.locator('dialog[open] [data-action=close]')
    if close.count():
        close.first.click()
    page.add_style_tag(content='.toast,#toast{display:none!important}')
    page.keyboard.press('F3')
    hits = page.evaluate("""async()=>{
      window.g=__game;window.a=g.app;window.s=g.slime;window.T=a.ctx.THREE;
      await g.sportsPark.ready;a.renderer.setAnimationLoop(null);
      window.c=g.sportsPark.courts.find(c=>c.sport==='swim');
      g.graphics.set('medium');a.director.mode='clear';a.director.setTime(820);
      a.director.update(a.director.weather.time+100);__homeCalib.setInstantExposure(true);
      window.pose=null;a.ctx.onUpdate(()=>{if(pose){a.camera.position.fromArray(pose[0]);a.camera.lookAt(...pose[1]);a.camera.updateMatrixWorld()}});
      window.view=(eye,target)=>{pose=[eye.map((v,i)=>v+[c.x,c.y,c.z][i]),target.map((v,i)=>v+[c.x,c.y,c.z][i])];a.step(.025)};
      const deck=a.scene.getObjectByName('SM_SW_Deck'),basin=a.scene.getObjectByName('SM_SW_Basin');
      for(const model of [deck,basin])model.updateWorldMatrix(true,true);
      const count=(objects,x,y,z,dx,dz,distance)=>{
        const ray=new T.Raycaster(new T.Vector3(c.x+x,c.y+y,c.z+z),new T.Vector3(dx,0,dz).normalize(),0,distance);
        ray.layers.enableAll();return ray.intersectObjects(objects,true).length;
      };
      return {out:[-15.86,-6.35,.27,5.83,15.74].flatMap(x=>[-1,1].map(sign=>count([deck],x,-.082,13*sign,0,-sign,1.3))),
        bevel:[-1,1].map(sign=>count([deck],17*sign,-.081,12.2, -sign,-1,1.1)),
        in:[-7.31,1.7,5.21].flatMap(x=>[-1,1].map(sign=>count([deck,basin],x,-.117,7*sign,0,sign,.6))),
        ends:[-1,1].map(sign=>count([deck,basin],12*sign,-.103,1.34,sign,0,.62))};
    }""")
    print('shell face hits', hits, flush=True)
    if baseline:
        assert max(hits['out']) >= 2 and max(hits['in']) >= 2, hits
        ctx.close()
        return
    assert all(n == 1 for values in hits.values() for n in values), hits
    page.evaluate('s.teleport([c.x-7,c.y,c.z+10.3]);view([-4.8,.82,13.6],[.6,-.08,11.83]);a.step(.025)')
    grazing = Image.open(BytesIO(page.screenshot())).convert('RGB')
    page.evaluate('view([20.5,3.4,17.5],[8.4,.1,9.6]);a.step(.025)')
    corner = Image.open(BytesIO(page.screenshot())).convert('RGB')
    sides = Image.new('RGB', (grazing.width, grazing.height+corner.height))
    sides.paste(grazing, (0, 0))
    sides.paste(corner, (0, grazing.height))
    sides.save(out / 'home-pool-seams-side.jpg', quality=91)

    swim = page.evaluate("""async()=>{
      window.steps=async(n,key)=>{s.keys.clear();if(key)s.keys.add(key);
        const trail=[];for(let i=0;i<n;i++){a.step(.026);trail.push([s.position.slice(),s.swimming]);
          for(let wait=0;s.busy&&wait<20;wait++)await new Promise(done=>setTimeout(done,3));}s.keys.clear();return trail;};
      const y=s.world.fluid(c.x,c.z+1.25);
      s.element=0;s.yaw=0;s.teleport([c.x,y-.16,c.z+1.25]);
      view([2.8,1.15,3.05],[1,-.1,.25]);
      const approach=await steps(46,'KeyW');
      const along=await steps(23,'KeyD');
      return {water:y,ocean:!!g.sampleOceanWave(c.x,c.z+1.25),gap:approach.at(-1)[0][2]-c.z,smallest:Math.min(...approach.map(p=>p[0][2]-c.z)),
        y:along.at(-1)[0][1],travel:along.at(-1)[0][0]-approach.at(-1)[0][0],swimming:along.at(-1)[1]};
    }""")
    print('surface swim', swim, flush=True)
    assert swim['swimming'] and not swim['ocean'] and .27 < swim['smallest'] < .42 and swim['travel'] > .9, swim
    assert abs(swim['y'] - (swim['water'] - .16)) < .035, swim
    page.evaluate('view([4.25,1.2,3],[1.55,-.12,.12]);a.step(.025)')
    page.screenshot(path=out / 'home-pool-seams-swim.jpg', type='jpeg', quality=91)

    stairs = page.evaluate("""async()=>{
      s.teleport([c.x+8.85,s.world.fluid(c.x+8.85,c.z-6.5)-.16,c.z-6.5]);s.yaw=0;
      const trip=await steps(85,'KeyW');const exit=trip.at(-1);
      const returned=await steps(76,'KeyS');const wet=returned.at(-1);
      return {out:exit[0][2]-c.z,outWet:exit[1],in:wet[0][2]-c.z,inWet:wet[1]};
    }""")
    print('stairs', stairs, flush=True)
    assert stairs['out'] < -10.45 and not stairs['outWet'] and stairs['inWet'], stairs
    assert not errors, errors
    ctx.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--base', default='http://127.0.0.1:5180')
    parser.add_argument('--out', type=Path, default=Path(__file__).resolve().parents[1] / 'qa/evidence')
    parser.add_argument('--baseline', action='store_true')
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='chrome', headless=True,
                                             args=['--enable-webgl', '--use-gl=angle', '--ignore-gpu-blocklist'])
        check(browser, args.base, args.out, args.baseline)
        browser.close()
