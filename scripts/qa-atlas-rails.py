"""Inspect production rail meshes from several angles without taking over input."""
import sys,json
from pathlib import Path
from playwright.sync_api import sync_playwright

label=sys.argv[1]
cities=sys.argv[2:] or ['beijing','iceland','italy','united-kingdom','new-york','new-orleans']
base='http://127.0.0.1:5180/'
out=Path('qa/evidence/atlas-rails')/label
out.mkdir(exist_ok=True,parents=True)
poses={
 'beijing':[
    ([1161,31,37],[1193,5.8,0]),
    ([1180,4.32,16],[1190,5.3,21]),
    ([1191,6.1,13],[1193,6.4,20.23]),
    ([1187,5.3,-5.5],[1196,7,-1.9]),
    ([1199,10.7,35],[1196,6.9,22]),
    ([1144,34,-64],[1198,7,0])],
 'united-kingdom':[([1100,26,-258],[1111,23,-251]),([1125,31,-243],[1105,23,-249])],
 'iceland':[([1227,62,-118],[1192,49,-122]),([1400,124,-174],[1195,40,-123])],
 'italy':[([1487,12,-14],[1477,9.4,-24]),([1454,18,-52],[1474,8,-30])],
 'new-york':[([2527.518,20.386,-209.656],[2532.851,19.486,-205.701]),([2529.592,18.886,-200.673],[2532.851,19.486,-205.701])],
 'new-orleans':[([2241.872,15,-155.437],[2244.638,14.1,-161.474]),([2250.231,13.5,-159.328],[2244.638,14.1,-161.474])],
}
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
 p=b.new_page(viewport={'width':1280,'height':768})
 p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
 localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium'}));""")
 files={base+f.relative_to('dist').as_posix():f.read_bytes() for d in ['dist/atlas','dist/assets'] for f in Path(d).glob('*') if f.is_file()}
 files[base]=Path('dist/index.html').read_bytes()
 def cached(route):
    u=route.request.url
    if u not in files:return route.continue_()
    kind='text/html' if u==base else 'application/javascript' if u.endswith('.js') else 'text/css' if u.endswith('.css') else 'application/octet-stream'
    route.fulfill(body=files[u],content_type=kind)
 p.route(base+'**',cached)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text[:256]) if m.type=='error' and 'favicon.ico' not in m.location.get('url','') else None)
 p.goto(base,wait_until='domcontentloaded')
 p.wait_for_function("window.__slime?.ready&&__game.state==='play'",timeout=200000)
 later=p.get_by_text('暂时不养',exact=True)
 if later.is_visible():later.click()
 p.evaluate("window.a=__game.atlas;window.realFrame=a.ctx.atlasFrame;void 0")
 for city in cities:
    p.evaluate("v=>{a.ctx.atlasFrame=realFrame;a.visitCity(v)}",city)
    p.wait_for_function("a.active&&!a.loading&&a.region&&a.s.grounded",timeout=200000)
    p.wait_for_timeout(300)
    p.evaluate("""()=>{a.ctx.atlasFrame=()=>true;a.stage.spectate=true;
       document.body.classList.add('ui-immersive');
       window.st=a.stage;window.g=st.world.wedges[a.region.i].group;
       window.to=p=>new st.T.Vector3(...p).applyQuaternion(g.quaternion).add(g.position);
       window.pose=([eye,aim])=>{st.camera.fov=48;st.camera.position.copy(to(eye));st.camera.lookAt(to(aim));st.drawFrame(a.time)};
    }""")
    row=dict(region=p.evaluate('a.region.id'),views=poses[city],bundle=next(u for u in files if '/assets/home-' in u))
    for j,pose in enumerate(poses[city]):
        p.evaluate("""posePair=>{if(window.lastPose)for(let i=1;i<6;i++)pose(posePair.map((p,k)=>p.map((v,n)=>v*i/6+lastPose[k][n]*(1-i/6))));
          pose(posePair);window.lastPose=posePair}""",pose)
        p.wait_for_timeout(120)
        p.screenshot(path=out/(city+'-'+str(j)+'.jpg'),quality=92)
    if city=='beijing':
        row['probes']=p.evaluate("""()=>{
          const T=st.T, ray=new T.Raycaster(), runs=[];
          const rocks=g.children.filter(o=>o.name.includes('|geo|')&&o.geometry?.index);
          for(const z of [-29.3,-20.7,-7.3,-2.15,2.15,7.3,20.7,29.3]){
            for(const k of [0,3,6,9,12,15,18,21,24,27,30,33,35]){
              const x=1183+k*.52, y=3+(k+1)*.15, top=3.84+(x-1183)*5.48/19;
              const hit=(h)=>{ray.set(to([x-.5,h,z]),new T.Vector3(1,0,0).applyQuaternion(g.quaternion));
                 ray.far=.53;return ray.intersectObjects(rocks,false).length>0};
              // Sample just past the edge of the plinth, still on the same tread.
              ray.set(to([x+.208,y+.09,z]),new T.Vector3(0,-1,0));
              ray.far=.14;
              const tread=ray.intersectObjects(rocks,false).some(h=>Math.abs(h.distance-.09)<.006);
              runs.push({x,z,tread,foot:hit(y+.05),shaft:hit((y+top)/2),joint:hit(top-.19)});
            }
          }
          return runs;
        }""")
    row['errors']=errors
    (out/(city+'.json')).write_text(json.dumps(row,indent=2),encoding='utf8')
    print(city,len(row.get('probes',[])),errors[:2],flush=True)
    if label=='after':
        assert not errors,errors
        if city=='beijing':
            failures=[v for v in row['probes'] if not all(v[key] for key in ('tread','foot','shaft','joint'))]
            assert len(row['probes'])==104 and not failures,failures[:6]
    p.evaluate("st.spectate=false;window.lastPose=null;window.st=null;window.g=null;a.ctx.atlasFrame=realFrame;void 0")
 b.close()
