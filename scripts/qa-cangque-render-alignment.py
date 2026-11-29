"""Original WebGPU and production WebGL captures; isolated headless browser only."""
import argparse, base64, importlib.util, json
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('cq',ROOT/'scripts/qa-cangque-interactions.py')
qa=importlib.util.module_from_spec(spec);spec.loader.exec_module(qa)
VIEWS={
    'stairs':([-43,31,132],[1,50,-22]),
    'mountains':([87,76,22],[165,252,-1010]),
    'oblique':([-118,53,106],[-810,211,-840]),
    'gate':([-26,21,251],[0,19,176]),
    'overview':([200,155,240],[0,32,-10]),
}
PROBE = r"""()=>{
  const w=islandQA,{T,i,a}=w;
  const sh={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
  i.surfaces.main.onBeforeCompile(sh,a.renderer);
  const first=sh.fragmentShader.indexOf('uniform sampler2D cqShadow0');
  const end=sh.fragmentShader.indexOf('\n}\n',sh.fragmentShader.indexOf('float cqResolveShadow'))+3;
  const helper=sh.fragmentShader.slice(first,end);
  const material=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{...i.shadows.uniforms,
    nearMap:{value:a.pipeline.sun.shadow.map.texture},nearMatrix:{value:a.pipeline.sun.shadow.matrix},
    nearBias:{value:a.pipeline.sun.shadow.bias},nearTexel:{value:1/a.pipeline.sun.shadow.mapSize.x},bounds:{value:new T.Vector4(-100,100,200,140)},
  },vertexShader:'varying vec2 uvProbe;void main(){uvProbe=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:'#include <packing>\n'+helper+`
    uniform sampler2D nearMap;uniform mat4 nearMatrix;uniform float nearBias;uniform float nearTexel;uniform vec4 bounds;
    varying vec2 uvProbe;
    void main(){
      vec3 p=vec3(bounds.x+uvProbe.x*bounds.z,10.06,bounds.y+uvProbe.y*bounds.w),n=vec3(0.,1.,0.);
      vec4 q=nearMatrix*vec4(p+vec3(0.,-.38,${w.offset})+n*.028,1.);q.z+=nearBias;
      float nearShadow=cqMapEdge(q.xyz/q.w)<1.?cqTap(nearMap,q.xyz/q.w,nearTexel):1.;
      gl_FragColor=vec4(cqResolveShadow(nearShadow,q,p,n),nearShadow,cqFarShadow(p,n),1.);
    }`});
  const scene=new T.Scene(),mesh=new T.Mesh(new T.PlaneGeometry(2,2),material);scene.add(mesh);
  const target=new T.WebGLRenderTarget(128,128,{depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter});
  w.probe=(bounds)=>{
    if(bounds)material.uniforms.bounds.value.fromArray(bounds);
    material.uniforms.nearMap.value=a.pipeline.sun.shadow.map.texture;
    const previous=a.renderer.getRenderTarget();a.renderer.setRenderTarget(target);a.renderer.render(scene,new T.Camera());
    const pixels=new Uint8Array(128*128*4);a.renderer.readRenderTargetPixels(target,0,0,128,128,pixels);a.renderer.setRenderTarget(previous);
    return pixels;
  };
  const grid=w.probe();let candidate;
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    const k=(y*128+x)*4,px=-100+(x+.5)/128*200,pz=100+(y+.5)/128*140;
    if(grid[k+2]>6||grid[k+1]<249||Math.abs(px)>85||pz<125||pz>190)continue;
    if(w.s.world.support(px,pz+w.offset,Infinity,true)>10.0)continue;
    candidate=[px,pz];break;
  }
  if(!candidate)throw Error('No stable unoccupied shadow beyond the near map');
  w.shadowPoint=candidate;
  w.probeClean=()=>{target.dispose();material.dispose();mesh.geometry.dispose();};
  return candidate;
}"""


def exercise(page,report):
    page.evaluate("async()=>{const w=islandQA;await w.stream(0,w.offset+235);w.place(0,w.offset+235);w.eye=[0,30,w.offset+260];w.look=[0,10,w.offset+140];window.__shadowTick=()=>true;for(let k=0;k<3;k++)w.a.step(1/60);}")
    forest_state=page.evaluate("""()=>{const w=islandQA,[id,p]=w.i.forest.plants.entries().next().value,c=new w.T.Color();w.i.paintPlant(id,1,1);p.mesh.getColorAt(p.index,c);const painted=c.toArray();w.i.paintPlant(id,0,0);p.mesh.getColorAt(p.index,c);return {id,painted,restored:c.toArray(),original:p.tint.toArray()};}""")
    assert all(abs(forest_state['painted'][k]-forest_state['original'][k]-255)<.0001 for k in [1,2]),forest_state
    assert all(abs(a-b)<1e-6 for a,b in zip(forest_state['restored'],forest_state['original'])),forest_state
    report['forestState']=forest_state
    point=page.evaluate(PROBE)
    rows=[]
    initial=page.evaluate('islandQA.i.shadows.inspect().renders')
    for step in range(33):
        dx=160-step*10
        row=page.evaluate("""async dx=>{
          const w=islandQA,[x,z]=w.shadowPoint;
          await w.stream(x+dx,z+w.offset);w.place(x+dx,z+w.offset);w.a.step(1/60);
          const pixels=w.probe([x-.01,z-.01,.02,.02]);
          return {dx,shadow:[...pixels.slice(0,3)].map(v=>v/255),renders:w.i.shadows.inspect().renders};
        }""",dx)
        rows.append(row)
        if step in [0,8,16,24,32]:
            eye=[point[0]+22,26,qa.OFFSET+point[1]+32];look=[point[0],10,qa.OFFSET+point[1]]
            encoded=page.evaluate("([eye,look])=>{const w=islandQA;w.eye=eye;w.look=look;w.a.step(1/60);return w.a.renderer.domElement.toDataURL('image/jpeg',.9).split(',')[1];}",[eye,look])
            (qa.OUT/f'cangque-alignment-shadow-route-{step}-{args.quality}.jpg').write_bytes(base64.b64decode(encoded))
    assert all(r['renders']==initial for r in rows),rows
    assert max(r['shadow'][0] for r in rows)<.22,rows
    assert max(r['shadow'][1] for r in rows)>.95 and min(r['shadow'][1] for r in rows)<.1,rows
    assert max(abs(rows[k]['shadow'][0]-rows[k-1]['shadow'][0]) for k in range(1,len(rows)))<.12,rows
    page.evaluate('islandQA.probeClean()')
    report['shadowRoute']={'point':point,'rows':rows}
    for label,minute,weather in [('noon',720,'clear'),('sunset',1030,'clear'),('night',0,'clear'),('mist',840,'mist')]:
        page.evaluate("""([minute,weather])=>{const w=islandQA;w.a.director.setTime(minute);w.a.director.mode=weather;
          w.a.director.update(w.a.director.weather.time+120);w.a.pipeline.cloudHook?.invalidate();
          w.eye=[-43,31,w.offset+132];w.look=[1,50,w.offset-22];for(let k=0;k<12;k++)w.a.step(1/60);}""",[minute,weather])
        qa.shot(page,f'{label}-{args.quality}',[-43,31,qa.OFFSET+132],[1,50,qa.OFFSET-22],'cangque-alignment')
    page.evaluate("()=>{const w=islandQA;w.o.syncSea(0,0);}")
    assert page.evaluate('islandQA.i.shadows===undefined && islandQA.i.forest===undefined')
    report['released']=True

parser=argparse.ArgumentParser()
parser.add_argument('version',choices=['original','before','after'])
parser.add_argument('--quality',default='high')
parser.add_argument('--match-sun',action='store_true')
parser.add_argument('--exercise',action='store_true')
parser.add_argument('--inspect-air',action='store_true')
parser.add_argument('--sun-gain',type=float,default=1)
parser.add_argument('--base',default='http://127.0.0.1:5180/')
args=parser.parse_args()
errors=[];report={'quality':args.quality,'views':VIEWS}
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-webgpu','--ignore-gpu-blocklist'])
    page=browser.new_page(viewport={'width':1280,'height':720})
    page.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve();")
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text[:2500]) if m.type=='error' else None)
    if args.version=='original':
        page.goto((ROOT.parent/'Gamedemo/cangque-island/dev.html').as_uri()+'?lv=0&auto=1&w=1280&h=720',wait_until='domcontentloaded')
        page.wait_for_function('window.__ready || window.__err',timeout=180000)
        assert not page.evaluate('window.__err')
        for name,(eye,look) in VIEWS.items():
            encoded=page.evaluate("async cam=>(await __shot({cam,frames:24,time:18}))[0]",eye+look)
            (qa.OUT/f'cangque-alignment-{name}-original.png').write_bytes(base64.b64decode(encoded.split(',')[1]))
        report['sun']=[-.742972,.492219,.455070]
    else:
        page.add_init_script("localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'"+args.quality+"',homeWeather:'clear',homeClockMinute:960}));")
        page.route('**/favicon.ico',lambda route:route.fulfill(status=204,body=''))
        page.goto(args.base,wait_until='domcontentloaded')
        page.wait_for_function("window.__slime?.ready && __game.state==='play'",timeout=180000)
        decline=page.get_by_text('暂时不养',exact=True)
        if decline.is_visible():decline.click()
        page.evaluate(qa.SETUP,qa.OFFSET)
        page.evaluate('quality=>__game.graphics.set(quality)',args.quality)
        page.evaluate("()=>{__game.ui.setImmersive(true,false);__app.director.mode='clear';__app.director.update(__app.director.weather.time+120);__homeCalib.setInstantExposure(true);__app.camera.fov=60;__app.camera.updateProjectionMatrix();}")
        if args.match_sun:
            page.evaluate("()=>{const p=__app.pipeline,update=p.updateAtmosphereAndLights.bind(p);p.updateAtmosphereAndLights=a=>{a.sunDir.set(-.80,.53,.49).normalize();__app.ctx.U.uSunDir.value.copy(a.sunDir);update(a);};}")
        if args.sun_gain!=1:
            page.evaluate("gain=>{const p=__app.pipeline,update=p.updateAtmosphereAndLights.bind(p);p.updateAtmosphereAndLights=a=>{update(a);p.sun.intensity*=gain;};}",args.sun_gain)
        for name,(eye,look) in VIEWS.items():
            eye=[eye[0],eye[1]-.38,eye[2]+qa.OFFSET];look=[look[0],look[1]-.38,look[2]+qa.OFFSET]
            page.evaluate("async eye=>{await islandQA.stream(eye[0],eye[2]);islandQA.place(eye[0],eye[2]);}",eye)
            page.evaluate("([eye,look])=>{islandQA.eye=eye;islandQA.look=look;__app.pipeline.cloudHook?.invalidate();for(let k=0;k<12;k++)__app.step(1/60);islandQA.eye=null;}",[eye,look])
            qa.shot(page,f'{name}-{args.version}-{args.quality}'+('-source-sun' if args.match_sun else '')+(f'-gain{args.sun_gain}' if args.sun_gain!=1 else ''),eye,look,'cangque-alignment')
            if args.inspect_air and name=='mountains':
                diagnostic=page.evaluate("""()=>{const p=__app.pipeline,T=islandQA.T,rt=p.atmosphere.skyViewRT,raw=new Uint16Array(rt.width*rt.height*4);p.renderer.readRenderTargetPixels(rt,0,0,rt.width,rt.height,raw);const vals=[];for(let k=0;k<raw.length;k+=4)vals.push(T.DataUtils.fromHalfFloat(raw[k]));vals.sort((a,b)=>a-b);const m=p.postHook.compositeMat;window.oldAir=m.fragmentShader;m.fragmentShader=m.fragmentShader.replace('col=mix(homeAir,col*trans+inscatter*(1.-exp(-od*.00033)),islandAir);','col=vec3(od,dist,inscatter.r);');m.needsUpdate=true;islandQA.eye=[87,75.62,islandQA.offset+22];islandQA.look=[165,251.62,islandQA.offset-1010];__app.step(1/60);const odPixel=new Uint16Array(4);p.renderer.readRenderTargetPixels(p.postHook.litHdrRT,270,360,1,1,odPixel);m.fragmentShader=oldAir.replace('col=mix(homeAir,col*trans+inscatter*(1.-exp(-od*.00033)),islandAir);','col=col;');m.needsUpdate=true;return {airPixel:[...odPixel].map(T.DataUtils.fromHalfFloat),skyRed:[vals[0],vals[Math.floor(vals.length/2)],vals[vals.length-1]],sun:p.sun.intensity,far:p.camera.far};}""")
                qa.shot(page,'air-disabled',eye,look,'cangque-alignment')
                page.evaluate("()=>{const m=__app.pipeline.postHook.compositeMat;m.fragmentShader=oldAir;m.needsUpdate=true;}")
                report['diagnostic']=diagnostic
        report['sun']=page.evaluate('({dir:__app.ctx.U.uSunDir.value.toArray(),intensity:__app.pipeline.sun.intensity,color:__app.pipeline.sun.color.toArray(),weather:__app.director.weather,focus:__slime.position,params:__app.pipeline.params,fogDensity:__app.scene.fog.density,preset:__game.graphics.preset,source:__app.pipeline.atmosphere.skyViewMat.uniforms.uSourceIsland?.value})')
        report['shadow']=page.evaluate("()=>{const p=__app.pipeline,i=islandQA.i;return {near:{position:p.sun.position.toArray(),target:p.sun.target.position.toArray(),size:p.sun.shadow.mapSize.toArray(),far:p.sun.shadow.camera.far},cached:i.shadows?.inspect?.()??null,calls:__app.renderer.info.render.calls,triangles:__app.renderer.info.render.triangles};}")
        if args.exercise:exercise(page,report)
    browser.close()
report['errors']=errors
(qa.OUT/(f'cangque-alignment-{args.version}-{args.quality}'+('-source-sun' if args.match_sun else '')+'.json')).write_text(json.dumps(report,indent=2),encoding='utf-8')
assert not errors,errors
print(json.dumps(report,ensure_ascii=False))
