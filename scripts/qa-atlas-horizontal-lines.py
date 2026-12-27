"""python scripts/qa-atlas-horizontal-lines.py before|after BUILD_DIR [beijing japan france norway new-york]
Optionally set ATLAS_BUNDLES to an old build's atlas/ directory to isolate the shader.
"""
import base64, sys, json, pathlib, os
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
import numpy as np
from PIL import Image

root = pathlib.Path(__file__).resolve().parents[1]
tag, folder = sys.argv[1:3]
out = root/'qa/evidence/atlas-horizontal-lines'/tag
out.mkdir(parents=True, exist_ok=True)
class Static(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
ThreadingHTTPServer.request_queue_size=256
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Static,directory=folder))
Thread(target=server.serve_forever,daemon=True).start()
setup = """()=>{
 const st=a.stage, pl=st.pipeline, cam=a.ctx.camera, group=st.world.wedges[a.region.i].group;
 const [x,foot,z]=s.position;
 const y=a.region.id.endsWith('/beijing')?a.terrain.height(x,z):foot;
 const old=a.ctx.atlasFrame;
 a.ctx.atlasFrame=()=>true;
 c.mode='clear';c.setTime(1320);c.update(c.weather.time+600);st.climate.draw();
 const draw=(tilt,yaw,ao)=>{
   st.poseWedges(st.world.wedges,8,false);
   const d=a.region.id.endsWith('/norway')?7:a.region.id.endsWith('/japan')?6:13;
   cam.position.set(x+d*Math.sin(yaw),y+d*tilt,z+d*Math.cos(yaw));
   cam.lookAt(x,y+.12,z);cam.fov=48;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
   st.sector=group;st.clock=8;
   st.camera.position.copy(cam.position).applyQuaternion(group.quaternion).add(group.position);
   st.camera.quaternion.copy(group.quaternion).multiply(cam.quaternion);
   st.camera.fov=cam.fov;st.camera.updateProjectionMatrix();
   const apply=pl.aoApply.render;
   if(!ao)pl.aoApply.render=()=>{};
   st.drawFrame(8);
   pl.aoApply.render=apply;
 };
 Object.assign(window,{st,pl,draw,thaw:()=>{a.ctx.atlasFrame=old},capture:()=>st.renderer.domElement.toDataURL().split(',')[1]});
 draw(.89,.39,true);
 return {xyz:[x,y,z],size:[pl.outW,pl.outH,pl.w,pl.h,pl.aoTarget.width,pl.aoTarget.height],ss:pl.ss};
}"""
# Exercise the actual pass on a flat inclined plane. Device depth is affine
# in screen y. There can be no physical occlusion in the interior.
plane = """heights=>{
 const {T,renderer:r}=st, u=pl.ao.material.uniforms, rows={},w=64;
 const rt=new T.WebGLRenderTarget(w/2,1,{depthBuffer:false});
 const saved=u.tDepth.value, texel=u.uTexel.value.clone();
 for (const h of heights){
   const ah=Math.round(h/2), pixels=new Uint8Array(w/2*ah*4);
   const data=new Float32Array(w*h);
   for(let j=0;j<h;j++)data.fill(1.-.03*(1.5-(j+.5)/h),j*w,(j+1)*w);
   const depth=new T.DataTexture(data,w,h,T.RedFormat,T.FloatType);
   depth.needsUpdate=true;
   rt.setSize(w/2,ah);u.tDepth.value=depth;u.uTexel.value.set(2/w,1/ah);
   pl.ao.render(r,rt);
   r.readRenderTargetPixels(rt,0,0,w/2,ah,pixels);
   const hits=[];
   for(let j=3;j<ah-3;j++){
     let occ=0;
     for(let i=4;i<w/2-4;i++)occ+=255-pixels[4*(j*w/2+i)];
     if(occ>4*(w/2-8))hits.push(ah-1-j);
   }
   if(hits.length)rows[h]=hits.reverse();
   depth.dispose();
 }
 u.tDepth.value=saved;u.uTexel.value.copy(texel);r.setRenderTarget(null);rt.dispose();
 return rows;
}"""
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    p=browser.new_page(viewport={'width':1024,'height':534})
    p.set_default_timeout(180000)
    if 'ATLAS_BUNDLES' in os.environ:
        p.route('**/atlas/vol*.js*',lambda route:route.fulfill(
            path=pathlib.Path(os.environ['ATLAS_BUNDLES'])/route.request.url.split('?')[0].split('/')[-1]))
    errors=[]
    def error(m):
        print(str(m)[:1000],flush=True)
        errors.append(str(m))
    p.on('pageerror',error)
    p.on('console',lambda m:error(m.text) if m.type=='error' and 'favicon' not in m.location.get('url','') else None)
    p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,quality:'medium',homeWeather:'clear',homeClockMinute:1320,
        journey:{marks:['free-start','first/hint/meet']},life:{home:{ranch:{starter:'later'}}}}));""")
    cities=sys.argv[3:] or ['beijing']
    p.goto(f'http://127.0.0.1:{server.server_port}/?city={cities[0]}',wait_until='domcontentloaded')
    p.wait_for_function('window.__game?.atlas?.active && __game.atlas.local && !__game.atlas.loading')
    e=p.evaluate
    e("Object.assign(window,{a:__game.atlas,s:__slime,c:__app.director});void 0")
    results={}
    for n,city in enumerate(cities):
        if n:e('id=>{thaw();if(!a.visitCity(id))throw Error(id)}',city)
        p.wait_for_function("id=>!a.loading&&a.local&&a.region.id.endsWith('/'+id)",arg=city)
        p.wait_for_timeout(800)
        if city=='beijing':
            e('a.move([1059.5,a.terrain.height(1059.5,-20.2)+.08,-20.2]);void 0')
            p.wait_for_timeout(1200)
        results[city]=e(setup)
        print(city,results[city],flush=True)
        if city=='beijing':
            hits=e(plane,list(range(400,1450)))
            (out/'plane.json').write_text(json.dumps(hits))
            print('plane',len(hits),flush=True)
        views=[('high',.89,.39),('low',.43,-.64)]
        if city=='norway':
            views=[('high',.89,3.38),('low',.43,2.8)]
        if city=='japan':
            views=[('high',.89,.39),('low',.43,.18)]
        if city=='beijing':
            views+=[(str(h),.84,-1.26) for h in [560,544,500,534,540,545,668,758,970,1088,1380]]
        for key,tilt,yaw in views:
            if key.isdigit():
                e("""h=>{
                  const scale=h===534?1:.85, height=Math.round(h/scale),width=Math.round(height*1024/534);
                  st.renderer.setSize(width,height,false);pl.setSize(width,height,scale);
                  draw(.84,-1.26,true);
                }""",int(key))
            images=[]
            for active in [True,False]:
                keep=(not key.isdigit() or key in ['534','560']) and (active or city=='beijing')
                dest=out if keep else root/'qa/shots/atlas-horizontal-lines'/('extra-'+tag)
                dest.mkdir(parents=True,exist_ok=True)
                path=dest/(city+'-'+key+('' if active else '-no-ao')+'.png')
                path.write_bytes(base64.b64decode(e(f'draw({tilt},{yaw},{str(active).lower()});capture()')))
                images.append(np.asarray(Image.open(path),float)[:,:,1])
            d=images[1]-images[0]
            w=d.shape[1]
            # Only bare paving in the Beijing sweep. The companion can
            # enter at the left edge, and the slime stands at x=50%.
            v=d[:,w//10:w*42//100].mean(axis=1)
            print(key,[(i,round(v[i],2)) for i in range(24,len(v)-12) if v[i]>.19 and v[i]==max(v[i-9:i+9])][:18],flush=True)
            results[city][key]=v.round(3).tolist()
    browser.close()
    (out/'metrics.json').write_text(json.dumps(results),encoding='utf8')
    assert not errors,errors[:2]
    if tag=='after' and 'beijing' in results:
        assert not hits, 'flat plane generated horizontal occlusion'
        for key,rows in results['beijing'].items():
            if key.isdigit():
                assert max(rows[24:-24])<.25, (key,max(rows[24:-24]))
