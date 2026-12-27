"""Production park checks in a clean, pointer-lock-free headless session."""
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path('qa/evidence/sports-contact')
out.mkdir(parents=True, exist_ok=True)
errors = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True, args=[
        '--enable-webgl', '--use-gl=angle', '--ignore-gpu-blocklist', '--disable-pointer-lock'])
    page = browser.new_page(viewport={'width': 1500, 'height': 780}, locale='zh-CN')
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,quality:'high',life:{home:{ranch:{starter:'later'}}}}))""")
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if 'Shader Error' in m.text else None)
    page.goto(sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:5180/', wait_until='commit')
    page.wait_for_function("window.__slime?.ready&&window.__game?.state==='play'", timeout=145000)
    ev = page.evaluate
    result = ev("""async()=>{
      window.g=__game;window.a=g.app;window.s=g.slime;window.park=g.sportsPark;
      await park.ready;g.graphics.set('high');
      if(!g.journey.intro.folded)g.journey.intro.fold();
      a.renderer.setAnimationLoop(null);
      window.step=(n=1)=>{for(let i=0;i<n;i++)a.step(.035)};
      a.director.setTime(795);a.director.mode='clear';a.director.update(a.director.weather.time+90);
      __homeCalib.setInstantExposure(true);
      window.court=id=>park.courts.find(c=>c.sport===id);
      window.at=(c,[x,y,z])=>[x+c.x,y+c.y,z+c.z];
      window.drop=(id,x,z,h)=>{
        const c=court(id),p=at(c,[x,h+1,z]);
        s.teleport(p);s.grounded=false;
        for(let i=0;i<42;i++)s.update(i*.025,.025);
        return {id,x,z,h,actual:s.position[1]-c.y,grounded:s.grounded,drift:Math.hypot(s.position[0]-p[0],s.position[2]-p[2])};
      };
      a.ctx.onUpdate(()=>{if(window.view){a.camera.position.fromArray(view[0]);a.camera.lookAt(...view[1]);a.camera.updateMatrixWorld()}});
      step(3);
      const T=a.ctx.THREE,rc=new T.Raycaster(),mesh=a.scene.getObjectByName('SM_BK_Sideline');
      rc.layers.enableAll();a.scene.updateMatrixWorld(true);
      const c=court('basketball'),hits=[];
      for(const [x,y] of [[-9.31,1.94],[-5.02,1.57],[-1.31,.67]]){
        rc.set(new T.Vector3(...at(c,[x,y,-10])),new T.Vector3(0,0,-1));
        hits.push(rc.intersectObject(mesh,true).map(h=>[h.object.name,h.distance]));
      }
      const surfaces=[];
      for(const [id,x0,z0,w,d,low] of [
        ['tennis',-5.22,-8.17,1.48,1.48,2],['tennis',5.22,-8.17,1.48,1.48,2],
        ['swim',-8.73,-9.57,1.42,1.42,2],['swim',-2.77,-9.57,1.42,1.42,2],
        ['badminton',-3.65,-4.68,2.545,1.07,2],['football',-20,-38.525,14.51,3.455,5.8],
        ['football',20,-38.525,14.51,3.455,5.8]]){
        const c=court(id),group=a.scene.getObjectByName('sport-'+id);
        let worst=0,n=0;
        for(let i=-8;i<=8;i++)for(let j=-6;j<=6;j++){
          const [x,y,z]=at(c,[x0+w*i/8.1,12,z0+d*j/6.1]);
          rc.set(new T.Vector3(x,y,z),new T.Vector3(0,-1,0));
          const hit=rc.intersectObject(group,true)[0];
          if(!hit||hit.point.y<c.y+low)continue;
          n++;worst=Math.max(worst,Math.abs(s.world.support(x,z)-hit.point.y));
        }
        surfaces.push({id,x0,n,worst});
      }
      const landings=[['tennis',-4.56,-7.88,2.47],['tennis',6.58,-8.17,2.21],['badminton',-3.65,-4.68,2.69],
        ['badminton',-6.03,-3.68,2.45],['swim',-8.11,-9.64,2.41],['swim',-3.51,-9.57,2.38],
        ['football',-20,-37.24,6.43],['football',32,-38,6.21],['football',-20,-35.61,.735],
        ['badminton',-3.55,-4.55,.54],['basketball',-9.2,-9.26,.54],['basketball',-5,-10.42,2.62]]
        .map(args=>drop(...args));
      const jumps=[];
      for(const element of [2,1])for(const [id,x,z] of [['tennis',-4.65,-7.72],['badminton',-3.65,-4.54]]){
        s.setElement(element,true);
        const c=court(id),p=at(c,[x,.54,z]);s.teleport(p);s.grounded=true;
        s.setJumpHeld(true);let high=0,drift=0;
        for(let i=0;i<130;i++){
          if(element===2&&i===12)s.setJumpHeld(false);
          if(element===2&&i===13)s.setJumpHeld(true);
          if(i===65)s.setJumpHeld(false);
          s.update(i*.02,.02);high=Math.max(high,s.position[1]-c.y);
          drift=Math.max(drift,Math.hypot(s.position[0]-p[0],s.position[2]-p[2]));
        }
        jumps.push({id,element,high,drift,end:s.position[1]-c.y});
      }
      const walks=[];
      for(const [id,x,z,h,length,minY] of [
        ['tennis',-6.42,-8.17,2.33,2.4,2.1],
        ['badminton',-5.95,-4.68,2.69,4.6,2.61],
        ['badminton',-5.22,-3.9,0,3.12,-.02]]){
        const c=court(id);drop(id,x,z,h);
        s.yaw=-Math.PI/2;s.keys.add('KeyW');
        let lowest=Infinity,highest=-Infinity;
        for(let i=0;i<100&&s.position[0]<c.x+x+length;i++){
          s.update(i*.02,.02);lowest=Math.min(lowest,s.position[1]-c.y);highest=Math.max(highest,s.position[1]-c.y);
        }
        s.keys.clear();walks.push({id,h,length,minY,travel:s.position[0]-c.x-x,lowest,highest});
      }
      const gates=park.courts.map(c=>{
        s.teleport([c.gate[0],c.gate[1],c.gate[2]+.7]);g.interact();return g.focus?.spot.id;
      });
      return {build:document.querySelector('script[type=module]').src,hits,surfaces,landings,jumps,walks,gates};
    }""")
    print(result, flush=True)
    page.keyboard.press('F3')
    page.add_style_tag(content='.immersive-peek,.toast{display:none!important}')
    for name, sport, actor, eye, target in [
        ('mural','basketball',[-5.7,0,-6.6],[-5.92,2.44,-3.65],[-5.92,1.05,-10.33]),
        ('mural-side','basketball',[-6.4,0,-7.4],[-12.9,.58,-6.1],[-6.3,1.3,-10.33]),
        ('court','basketball',[-7.4,0,-3.1],[2.7,6.3,4.1],[-4.6,1.1,-8]),
        ('tennis','tennis',[-4.56,2.48,-7.88],[-3,4.6,-3.7],[-5.22,1.68,-8.17]),
        ('shelter','badminton',[-3.65,2.69,-4.68],[-5.6,4.3,1],[-3.65,1.75,-4.68]),
        ('seat','badminton',[-3.55,.54,-4.55],[-2,1.15,-1.3],[-3.65,1.32,-4.68]),
        ('stands','football',[-20,6.43,-37.24],[-5,10,-26],[-18,3.3,-38]),
        ('pool','swim',[-8.11,2.41,-9.64],[-4.8,5.1,-3.8],[-6,1.4,-9.5])]:
        ev("""([id,[x,h,z],eye,target])=>{
          const c=court(id);drop(id,x,z,h);
          for(let k=-3;k<=0;k++){window.view=[at(c,[eye[0]+k*.13,eye[1],eye[2]]),at(c,target)];step(2)}
        }""",[sport,actor,eye,target])
        page.wait_for_timeout(290)
        ev('step(3)')
        page.wait_for_timeout(110)
        ev('step(2)')
        page.screenshot(path=out/(name+'.jpg'), quality=94)
    browser.close()
    result['errors']=errors
    (out/'checks.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
    assert not errors, errors
    assert len(set(result['gates']))==5 and all(v and v.startswith('sports-') for v in result['gates'])
    # The double-sided GLB still has its return face 18 cm behind the painted front.
    assert all(row[0][0]=='BasketballMural' and abs(row[0][1]-.33)<.001 and
               all(d>.50 for _,d in row[1:]) for row in result['hits'])
    assert all(v['n']>110 and v['worst']<.16 for v in result['surfaces'])
    assert all(v['grounded'] and abs(v['actual']-v['h'])<.13 and v['drift']<.03 for v in result['landings'])
    assert all(1<v['high']<1.95 and v['drift']<.06 and abs(v['end']-.54)<.01 for v in result['jumps'])
    assert all(v['travel']>=v['length'] and v['lowest']>=v['minY'] for v in result['walks'])
    assert result['walks'][2]['highest']<.02
