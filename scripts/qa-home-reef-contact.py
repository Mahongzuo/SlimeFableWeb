"""Compare live seabed ray hits with rock placement and exercise swimming contact."""
import argparse
from pathlib import Path

from playwright.sync_api import sync_playwright


def check(browser, base, out):
    ctx = browser.new_context(viewport={'width': 1080, 'height': 650})
    ctx.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()')
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(base, wait_until='domcontentloaded')
    page.wait_for_function("window.__game?.state==='play' && window.__slime?.ready", timeout=150000)
    close = page.locator('dialog[open] [data-action=close]')
    if close.count():
        close.first.click()
    page.add_style_tag(content='.toast,#toast{display:none!important}')
    page.keyboard.press('F3')
    page.evaluate("""()=>{
      window.g=__game;window.a=g.app;window.s=g.slime;window.o=g.oceanAdventure;window.T=a.ctx.THREE;window.coast=a.ctx.islandCoast;
      a.renderer.setAnimationLoop(null);g.graphics.set('medium');a.director.setTime(822);a.director.mode='clear';
      a.director.update(a.director.weather.time+100);__homeCalib.setInstantExposure(true);
      window.view=null;a.ctx.onUpdate(()=>{if(view){a.camera.position.fromArray(view[0]);a.camera.lookAt(...view[1]);a.camera.updateMatrixWorld()}});
      window.step=(n=1)=>{for(let i=0;i<n;i++)a.step(.026)};
      window.visit=(x,y,z)=>{view=null;s.teleport([x,y,z]);step(2)};
      window.floorRay=(x,z)=>{
        const mesh=coast.coastMesh;mesh.updateWorldMatrix(true,false);
        const ray=new T.Raycaster(new T.Vector3(x,6,z),new T.Vector3(0,-1,0),0,40);ray.layers.enableAll();
        return ray.intersectObject(mesh)[0]?.point.y;
      };
      window.checkShore=()=>{
        const group=coast.reefs, boxes=s.world.boxes.filter(b=>b.name.startsWith('coastal-reef-'));
        const m=new T.Matrix4();let count=0,missing=0,samples=0,rayGap=0;
        const rocks=[];
        for(const batch of group.children)for(let i=0;i<batch.count;i++){
          batch.getMatrixAt(i,m);const [x,y,z]=m.elements.slice(12,15);
          const box=boxes.find(b=>Math.abs((b.min[0]+b.max[0])*.5-x)<.002&&Math.abs((b.min[2]+b.max[2])*.5-z)<.002);
          if(!box)missing++;else rocks.push({x,y,z,box});count++;
          const actual=floorRay(x+.173,z+.271),sample=coast.surfaceAt(x+.173,z+.271);
          if(actual!==undefined&&sample!==undefined){samples++;rayGap=Math.max(rayGap,Math.abs(sample-actual));}
        }
        window.shoreRocks=rocks;
        return {count,boxes:boxes.length,missing,samples,rayGap};
      };
      step(3);
    }""")
    page.wait_for_function('coast.reefBoxes.length>50 && o.reef.root.children.length>=13', timeout=90000)
    page.evaluate('step(3)')
    before = page.evaluate('checkShore()')
    print('coastal meshes and colliders', before, flush=True)
    assert before['count'] == before['boxes'] and before['missing'] == 0 and before['samples'] > 45, before
    assert before['rayGap'] < .003, before

    coast_contact = page.evaluate("""()=>{
      const option=shoreRocks.filter(r=>r.y<-.7&&r.y>-2.5&&r.box.max[1]>-.31&&r.z<-35&&r.x<19)
        .sort((a,b)=>Math.abs(a.z+48)-Math.abs(b.z+48))[0];
      if(!option)return null;
      const {x,z,box}=option,foot=Math.min(box.max[1]-.21,Math.max(box.min[1]+.14,coast.surfaceAt(x,z)+.1));
      const single=s.world.boxes.find(b=>b===box);
      const half=(box.max[2]-box.min[2])*.5,dx=Math.sin(box.yaw),dz=Math.cos(box.yaw),start=[x+(half+1)*dx,foot,z+(half+1)*dz];
      const moved=s.world.moveCapsule(start,[-(half+1.3)*dx,0,-(half+1.3)*dz],.22,.50);
      window.shoreShot={x,z,foot,start};
      visit(start[0],foot,start[2]);
      view=[[start[0]+3,1.2,start[2]+2],[x,box.max[1]-.05,z]];step(2);
      return {exists:!!single,blocked:moved.squeezed,gap:Math.hypot(moved.position[0]-x,moved.position[2]-z),half};
    }""")
    print('coastal contact', coast_contact, flush=True)
    assert coast_contact and coast_contact['exists'] and coast_contact['blocked'] and coast_contact['gap'] > coast_contact['half'], coast_contact
    page.screenshot(path=out / 'home-reef-contact-shore.jpg', type='jpeg', quality=92)

    page.evaluate('visit(5,-4.5,-97);o.startDiving(false);s.position[1]=-4.5;s.velocity=[0,0,0];step(4)')
    page.wait_for_function('o.reef.boxes.length>35', timeout=90000)
    settled = page.evaluate("""()=>{
      let count=0,maxGap=-Infinity;const m=new T.Matrix4(),stones=[];
      for(const b of o.reef.batches.slice(0,7))for(let i=0;i<b.mesh.count;i++){
        b.mesh.getMatrixAt(i,m);const [x,y,z]=m.elements.slice(12,15);
        const hit=coast.surfaceAt(x,z);if(hit===undefined)continue;
        const gaps=b.foot.map(v=>{const p=v.clone().applyMatrix4(m);const floor=coast.surfaceAt(p.x,p.z);return floor===undefined?-Infinity:p.y-floor;});
        maxGap=Math.max(maxGap,...gaps);count++;
        const box=o.reef.boxes.find(box=>Math.abs((box.min[0]+box.max[0])*.5-x)<.27&&Math.abs((box.min[2]+box.max[2])*.5-z)<.27);
        if(box&&hit<-2.4&&hit>-8&&box.max[0]-box.min[0]>.85)stones.push({x,y,z,hit,box});
      }
      window.stone=stones.sort((p,q)=>Math.abs(p.z+86)-Math.abs(q.z+86))[0];
      const boxes=s.world.boxes.filter(b=>b.name==='seabed-reef-rock').length;
      return {count,maxGap,boxes,stream:o.reef.boxes.length,picked:!!stone};
    }""")
    print('submerged stone feet', settled, flush=True)
    assert settled['count'] > 35 and settled['maxGap'] < .03 and settled['boxes'] == settled['stream'] and settled['picked'], settled
    dive = page.evaluate("""async()=>{
      const {x,z,hit,box}=stone,px=(box.min[0]+box.max[0])*.5,pz=(box.min[2]+box.max[2])*.5;
      const half=(box.max[2]-box.min[2])*.5,dx=Math.sin(box.yaw),dz=Math.cos(box.yaw);
      const start=[px+(half+1.15)*dx,box.max[1]-.18,pz+(half+1.15)*dz];
      s.teleport(start);o.startDiving(false);s.position[1]=start[1];s.velocity=[0,0,0];s.yaw=box.yaw;
      const eyes=Array.from({length:8},(_,i)=>[x+4.2*Math.cos(i*Math.PI/4),z+4.2*Math.sin(i*Math.PI/4)])
        .map(([ex,ez])=>({ex,ez,bed:coast.surfaceAt(ex,ez)})).filter(p=>p.bed!==undefined).sort((a,b)=>a.bed-b.bed);
      const eye=eyes[0],eyeY=Math.max(hit+1.6,eye.bed+.9);
      view=[[eye.ex,eyeY,eye.ez],[x,hit+.28,z]];
      let min=Infinity;s.keys.add('KeyW');
      for(let i=0;i<45;i++){
        step();min=Math.min(min,(s.position[0]-px)*dx+(s.position[2]-pz)*dz);
        for(let wait=0;s.busy&&wait<20;wait++)await new Promise(done=>setTimeout(done,3));
      }
      s.keys.clear();step(2);
      return {gap:min,half,diving:s.submerged,depthError:Math.abs((floorRay(x,z)??-50)-hit),eyeGap:eyeY-eye.bed};
    }""")
    print('diver meets reef', dive, flush=True)
    assert dive['diving'] and dive['half']+.15 < dive['gap'] < dive['half']+.64 and dive['depthError'] < .003, dive
    page.screenshot(path=out / 'home-reef-contact-seabed.jpg', type='jpeg', quality=92)
    expanded = page.evaluate("""async()=>{
      o.exitDiving(false);
      const previous=new Set(coast.reefBoxes);
      const list=g.save.data.life.home.expansions;
      list.push({id:'exp-w-s',gx:-1,gz:0,theme:'meadow',unlockedAt:1});
      g.builder.frontier.sync(list,g.builder.selectedTheme);
      g.syncExpansions(list);
      for(let wait=0;coast.reefBoxes.length<50&&wait<200;wait++)await new Promise(done=>setTimeout(done,20));
      visit(0,1,10);step(2);
      return {...checkShore(),stale:s.world.boxes.filter(b=>previous.has(b)).length};
    }""")
    print('after coastal expansion', expanded, flush=True)
    assert expanded['count'] > 50 and expanded['count'] == expanded['boxes'] and expanded['missing'] == 0, expanded
    assert expanded['stale'] == 0 and expanded['rayGap'] < .003, expanded
    offshore = page.evaluate("""()=>{
      visit(5,-.8,-580);step(2);
      const tiles=[...o.islands.tiles.values()].filter(t=>t.mesh.userData.near&&t.outcrops?.boxes.length);
      const streamed=tiles.flatMap(t=>t.outcrops.boxes);
      const active=s.world.boxes.filter(b=>b.name==='voyage-island-outcrop');
      const intact=streamed.every(b=>active.includes(b));
      visit(0,1,10);step(3);
      return {tiles:tiles.length,rocks:streamed.length,intact,remaining:s.world.boxes.filter(b=>b.name==='voyage-island-outcrop').length};
    }""")
    print('offshore rock streaming', offshore, flush=True)
    assert offshore['tiles'] > 0 and offshore['rocks'] > 0 and offshore['intact'] and offshore['remaining'] == 0, offshore
    assert not errors, errors
    ctx.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--base', default='http://127.0.0.1:5180')
    parser.add_argument('--out', type=Path, default=Path(__file__).resolve().parents[1] / 'qa/evidence')
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='chrome', headless=True,
                                             args=['--enable-webgl', '--use-gl=angle', '--ignore-gpu-blocklist'])
        check(browser, args.base, args.out)
        browser.close()
