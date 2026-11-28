"""Check the east sports trail in a fresh save and a park beyond a tidal causeway."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parents[1] / 'qa/evidence'

def visit(browser, base, relocated, before):
    ctx = browser.new_context(viewport={'width':1120, 'height':710})
    tiles = [{'id':'exp-e-n','theme':'meadow','unlockedAt':1}] if relocated else []
    save = json.dumps({'v':1,'life':{'home':{'expansions':tiles}}})
    ctx.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.web.save.v1',"+json.dumps(save)+");")
    page = ctx.new_page()
    errors = []
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.goto(base,wait_until='domcontentloaded')
    page.wait_for_function("window.__game?.state==='play'&&__slime.ready",timeout=150000)
    origin = page.evaluate("""async()=>{window.g=__game;window.a=g.app;window.s=g.slime;await g.sportsPark.ready;
      a.renderer.setAnimationLoop(null);g.graphics.set('high');a.director.setTime(815);a.director.mode='clear';__homeCalib.setInstantExposure(true);
      window.mesh=a.scene.getObjectByName('运动公园草坪与步道');window.ox=g.sportsPark.courts[0].x-20;
      window.look=(eye,target)=>{a.camera.position.fromArray(eye);a.camera.lookAt(...target);a.camera.updateMatrixWorld();};
      a.ctx.onUpdate(()=>{if(window.shotView)look(...shotView);});return ox;}""")
    assert origin == (71 if relocated else 31)
    close=page.locator('dialog[open] [data-action="close"]')
    if close.count(): close.first.click()
    page.keyboard.press('F3')
    page.locator('.toast.show').wait_for(state='detached',timeout=8000)
    mode='relocated' if relocated else 'native'
    views = [('arrival',[origin-17,5.8,57],[origin+21,.9,59])]
    if relocated:
        views += [('bank',[41,10.5,79],[55,.5,56]),('walk',[41,2.2,59.8],[62,1,56]),
                  ('grounds',[origin-12,26,83],[origin+42,.5,74])]
    for label,eye,target in views:
        page.evaluate("""([eye,target])=>{s.teleport([eye[0],s.world.terrain(eye[0],eye[2])+.3,eye[2]]);
          window.shotView=[eye,target];for(let i=0;i<12;i++){look(eye,target);a.step(.04);}}""",[eye,target])
        page.screenshot(path=OUT/f"home-sports-verge-{mode}-{label}{'-before' if before else ''}.jpg",type='jpeg',quality=88)
    if not before:
        result=page.evaluate("""()=>{const T=a.ctx.THREE, rc=new T.Raycaster(),pos=mesh.geometry.attributes.position,paint=mesh.geometry.attributes.aSplat;
          const meadow=a.scene.children.filter(o=>o.name==='东岸草甸'),rails=g.sportsPark.boxes.filter(b=>b.name==='东岸步道木栏');
          const fields=a.ctx.grassField.native.filter(f=>f.group.name==='东岸草甸');
          function cover(x,z){for(const f of fields){const {min,max}=f.surface.area;if(x>=min[0]&&x<max[0]&&z>=min[1]&&z<max[1])return f.surface.sample(x,z,1)*f.surface.sample(x,z,3);}return 0;}
          const curve=[],grass=[],errors=[],waypoints=[];rc.layers.enableAll();a.scene.updateMatrixWorld(true);
          for(let x=ox>31?32:ox+1;x<ox+16;x+=2){let mass=0,moment=0;
            for(let i=0;i<pos.count;i++){if(Math.abs(pos.getX(i)-x)>.001||pos.getZ(i)<51||pos.getZ(i)>65)continue;
              const weight=-paint.getX(i);mass+=weight;moment+=pos.getZ(i)*weight;}
            if(mass<1)throw Error('interrupted path at '+x);const z=moment/mass;
            curve.push(z);waypoints.push([x,z]);grass.push(cover(x,z+4.6));rc.set(new T.Vector3(x,8,z),new T.Vector3(0,-1,0));
            const hit=rc.intersectObject(mesh)[0];errors.push(Math.abs(hit.point.y-s.world.terrain(x,z)));}
          s.teleport([29,s.world.terrain(29,58)+.1,58]);s.keys.add('KeyW');
          for(const [x,z] of waypoints){
            let reached=false;
            for(let i=0;i<450;i++){const dx=x-s.position[0],dz=z-s.position[2];if(Math.hypot(dx,dz)<.28){reached=true;break;}
              s.yaw=Math.atan2(-dx,-dz);s.update(i*.035,.035);}
            if(!reached)throw Error('Path blocked at '+s.position+' towards '+[x,z]);}
          s.keys.clear();
          const court=g.sportsPark.courts[0];return {bend:Math.max(...curve)-Math.min(...curve),rails:rails.length,
            flowerCount:meadow.reduce((s,f)=>s+f.userData.flowerCount,0),grass:Math.max(...grass),
            playingSurface:cover(court.x,court.z),walkEnd:s.position.slice(),maxHeightError:Math.max(...errors)};}""")
        print(mode,result,flush=True)
        assert result['bend']>(4.5 if relocated else 1.0) and result['rails']>=7
        assert result['flowerCount']>0 and result['grass']>.5 and result['playingSurface']==0
        assert result['maxHeightError']<.06
        if relocated:
            tidal=p_water_test(page)
            print('tidal inlet',tidal,flush=True)
    assert not errors,errors
    ctx.close()

def p_water_test(page):
    data=page.evaluate("""async()=>{const c=a.ctx,o=c.ocean,e=c.waterWaves.events;
      const x=ox-19,startZ=62;let zDeep=66,low=10;
      for(let z=65.5;z<85.5;z+=.25){const h=s.world.terrain(x,z);if(h<low){low=h;zDeep=z;}}
      const u=o.material.uniforms;
      if(u.contacts.value!==e||u.animalContacts.value!==c.waterWaves.animalEvents)throw Error('unbound ocean contacts');
      s.teleport([x,s.world.support(x,startZ,1,true)+.08,startZ]);s.yaw=Math.PI;s.keys.clear();
      window.shotView=[[x-4,2.25,zDeep+4],[x,.02,zDeep]];
      let entered=false,entry=false,swims=0;const begin=c.U.uTime.value;
      const advance=async()=>{a.step(.04);await new Promise(r=>setTimeout(r,5));};
      s.keys.add('KeyW');
      for(let i=0;i<210&&s.position[2]<zDeep;i++){
        await advance();if(s.swimming){entered=true;swims++;}
        if(e.some(v=>v.z>=begin&&v.w>.30))entry=true;
      }
      s.keys.clear();const here=s.position.slice(),moving=e.filter(v=>v.z>=begin&&v.w>.10&&v.w<.3).length;
      window.shotView=[[here[0]-3.2,1.65,here[2]-3.4],[here[0],-.12,here[2]]];
      const render=a.pipeline.render.bind(a.pipeline);let args;
      a.pipeline.render=(...v)=>{args=v;return render(...v);};s.yaw=-Math.PI/2;s.keys.add('KeyW');
      for(let i=0;i<9;i++)await advance();s.keys.clear();a.pipeline.render=render;
      // Compare the same instant, camera, waves and slime with just the contact events muted.
      window.tidalDraw=on=>{u.contacts.value=on?e:e.map(()=>new c.THREE.Vector4(0,0,-100,0));render(0,...args.slice(1));};
      window.returnToBank=async()=>{const still=c.U.uTime.value;for(let i=0;i<44;i++)await advance();
        const idle=e.some(v=>v.z>still&&v.w>.03&&v.w<.1);
        s.yaw=0;s.keys.add('KeyW');for(let i=0;i<230&&s.position[2]>startZ;i++)await advance();
        s.keys.clear();return {idle,ashore:!s.swimming&&s.world.terrain(s.position[0],s.position[2])>.3};};
      return {entry,entered,swims,moving,here,bed:low,water:s.world.fluid(x,zDeep)};}""")
    from io import BytesIO
    from PIL import Image, ImageChops
    frames=[]
    for visible in [False,True]:
        page.evaluate('on=>tidalDraw(on)',visible)
        frames.append(Image.open(BytesIO(page.screenshot())).convert('RGB'))
    data['ripplePixels']=sum(ImageChops.difference(*frames).convert('L').histogram()[4:])
    frames[1].save(OUT/'home-sports-verge-tidal-ripples.jpg',quality=90)
    data.update(page.evaluate('returnToBank()'))
    assert data['entry'] and data['entered'] and data['moving']>0 and data['idle'] and data['ashore'],data
    assert data['ripplePixels']>30 and data['water']>data['bed'],data
    return data

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--base',default='http://127.0.0.1:5180')
    parser.add_argument('--before',action='store_true')
    args=parser.parse_args()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
        for relocated in [True,False]: visit(browser,args.base,relocated,args.before)
        browser.close()
