"""Check the rendered sign geometry on both sides, including arbitrarily rotated and scaled signs."""
import importlib.util
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location("homeqa",root/"scripts/qa-home-companions.py")
homeqa=importlib.util.module_from_spec(spec)
spec.loader.exec_module(homeqa)
out=root/"qa/evidence/steam/waymarks"
out.mkdir(exist_ok=True,parents=True)

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="chrome",headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
    context,p=homeqa.start(browser,"http://127.0.0.1:5180")
    p.wait_for_timeout(650)
    later=p.get_by_text('暂时不养',exact=True).first
    if later.is_visible():later.click()
    p.keyboard.press('F3')
    p.add_style_tag(content="body * {visibility:hidden!important}canvas {visibility:visible!important}dialog::backdrop {background:transparent!important}")
    p.evaluate("""()=>{go(-.35,-18);a.director.mode='clear';a.director.setTime(810);step(12);
      window.boards=[];a.ctx.scene.traverse(n=>{if(n.name==='signpost')boards.push(n)});
      window.sign=boards.find(n=>n.userData.signTitle==='南溪浅湾');if(!sign)throw Error('missing creek sign');
      window.poseSign=(eye,target)=>{const T=a.ctx.THREE;sign.updateWorldMatrix(true,true);
        look(sign.localToWorld(new T.Vector3(...eye)).toArray(),sign.localToWorld(new T.Vector3(...target)).toArray());step(3)};
    }""")
    for name,eye,target in [
        ('creek-front',[.38,1.64,2.5],[0,1.41,0]),('creek-back',[.08,1.52,-3.35],[0,1.36,0]),
        ('creek-distance',[.6,2.1,6.1],[0,1.3,0]),
        ('creek-low-angle',[1.75,.53,2.13],[0,1.45,0]),
    ]:
        p.evaluate("([eye,target])=>poseSign(eye,target)",[eye,target])
        p.screenshot(path=out/('home-signposts-'+name+'.jpg'),quality=91)
    print(p.evaluate("boards.map(o=>o.userData.signTitle)"))
    for label,tag in [('梯田农场','farm'),('镜湖','lake'),('松果林','grove'),('运动公园 →','direction'),('运动公园 →','reverse'),('风车公园','park')]:
        p.evaluate('''([title,b])=>{sign=boards.find(v=>v.userData.signTitle===title);
          const v=sign.getWorldPosition(new a.ctx.THREE.Vector3());go(v.x+4,v.z-4);step(6);
          poseSign([.58,1.67,b?-2.64:2.64],[0,1.38,0])}''',[label,tag=='reverse'])
        p.screenshot(path=out/(tag+'.jpg'),quality=92)
    for lang in ['en','zh-CN']:
        p.evaluate('''lang=>{
          const farm=a.ctx.scene.getObjectByName('farm-signs').material.map;
          const prev=farm.image.toDataURL();
          const input=document.createElement('select');input.dataset.locale='';input.add(new Option(lang,lang));
          g.ui.root.append(input);input.dispatchEvent(new Event('change',{bubbles:true}));input.remove();
          if(farm.image.toDataURL()===prev)throw Error('farm texture failed to redraw');
          sign=boards.find(v=>v.userData.signTitle==='运动公园 →');
          poseSign([.25,1.67,2.7],[0,1.38,0])
        }''',lang)
        if lang=='en':
            p.screenshot(path=out/'english.jpg',quality=92)
            p.evaluate("()=>{sign=boards.find(v=>v.userData.signTitle==='梯田农场');poseSign([.44,1.6,2.8],[0,1.38,0])}")
            p.screenshot(path=out/'farm-en.jpg',quality=92)
    result=p.evaluate("""()=>{const T=a.ctx.THREE;
      function verify(panel,posts,sidePosts=false){
        panel.updateWorldMatrix(true,false);panel.geometry.computeBoundingBox();
        const b=panel.geometry.boundingBox,edge=(b.max.x-b.min.x),height=b.max.y-b.min.y,rows=[];
        for(const post of posts){
          const loc=panel.worldToLocal(post.getWorldPosition(new T.Vector3())),sx=sidePosts?Math.sign(loc.x)*(b.max.x-.015):loc.x;
          for(const h of [.018,.25,.60,.94])for(const side of [-1,1])for(const slant of [0,.65]){
            const target=new T.Vector3(sx,b.min.y+h*height,side*b.max.z);
            const origin=panel.localToWorld(target.clone().add(new T.Vector3(slant*.3,-slant*.1,side*1.1)));
            const dest=panel.localToWorld(target);
            const ray=new T.Raycaster(origin,dest.sub(origin).normalize());
            const hit=ray.intersectObjects([panel,...posts],false)[0];
            if(hit?.object!==panel)throw Error('post covers '+panel.name+' at '+sx+'/'+h+'/'+side+'/'+slant);
            rows.push(1);
          }
        }
        return rows.length;
      }
      function verifyBatched(g){
        // The farm consolidates sign parts into static geometry. Probe its finished world mesh.
        const ray=new T.Raycaster();ray.camera=a.camera;ray.layers.enableAll();
        let count=0;
        for(const x of [-.62,.62])for(const y of [1.389,1.58,1.81,2.08])for(const side of [-1,1])for(const slant of [0,.5]){
          const dest=g.localToWorld(new T.Vector3(x,y,side*.08));
          const origin=g.localToWorld(new T.Vector3(x+slant*.04,y-slant*.018,side*.26));
          ray.set(origin,dest.clone().sub(origin).normalize());ray.far=.36;
          const hits=ray.intersectObject(g.parent,true);if(!hits.length||hits[0].point.distanceTo(dest)>.004)throw Error('batched farm sign surface '+JSON.stringify([x,y,side,hits[0]?.point]));
          count++;
        }
        return count;
      }
      const out=boards.map(g=>{const board=g.getObjectByName('sign-panel');return {title:g.userData.signTitle,probes:board?verify(board,g.children.filter(n=>n.name==='sign-support')):verifyBatched(g)};});
      const garden=g.cottage?.shell;if(garden?.getObjectByName('garden-sign-panel'))out.push({title:'临水小院',probes:verify(garden.getObjectByName('garden-sign-panel'),[garden.getObjectByName('garden-sign-support')])});
      const notice=a.ctx.scene.getObjectByName('request-board');
      if(notice)out.push({title:'委托板',probes:verify(notice.getObjectByName('notice-panel'),notice.children.filter(n=>n.name==='notice-support'),true)});
      const checked=new Map();
      function probePreserves(){g.preserves.root.traverse(n=>{if(n.name!=='preserve-sign-panel')return;
        const key=n.position.x+','+n.position.z;if(checked.has(key))return;
        const leg=n.parent.children.find(v=>v.name==='preserve-sign-support'&&v.position.x===n.position.x&&v.position.z===n.position.z);
        if(!leg)throw Error('unattached preserve sign');checked.set(key,verify(n,[leg]));
      });}
      probePreserves();
      for(const r of g.preserves.rects.filter(r=>r.biome!=='trail')){
        const x=(r.minX+r.maxX)/2,z=(r.minZ+r.maxZ)/2,y=s.world.terrain(x,z);
        go(x,z);look([x+9,y+5,z+11],[x,y+1,z]);step(3);probePreserves();
      }
      if(checked.size<12)throw Error('missing preserve signs '+checked.size);
      return {boards:out,preserveBoards:checked.size,preserveProbes:[...checked.values()].reduce((a,b)=>a+b,0)};
    }""")
    assert len(result['boards'])>=12,result
    (out/'home-signposts-probes.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8')
    print(result,flush=True)
    p.set_viewport_size({'width':1280,'height':800})
    p.evaluate("""()=>{
      const pt=g.preserves.plots().find(v=>v.r.biome==='marsh');
      const x=pt.x-2.8,z=pt.z-2.9,y=s.world.terrain(x,z);
      go(x+2,z-3);look([x+.5,y+1.48,z+2.42],[x,y+.95,z]);step(6);
    }""")
    p.wait_for_function("()=>{step(2);return g.preserves.chunks.get('marsh')?.visible}",timeout=90000)
    p.screenshot(path=out/'marsh.jpg',quality=94)
    p.evaluate("""()=>{
      const y=s.world.terrain(-35,-8);
      go(-35,-3);look([-33.6,y+1.48,-2.6],[-33.5,y+1.33,-7.38]);step(6);
    }""")
    p.screenshot(path=out/'stalls.jpg',quality=94)
    p.evaluate("""()=>{
      sign=boards.find(v=>v.userData.signTitle==='南溪浅湾');
      a.director.setTime(930);
      const v=sign.localToWorld(new a.ctx.THREE.Vector3(-1.12,0,.58));go(v.x,v.z);
      poseSign([.79,1.32,3.31],[-.35,1.21,0]);step(12)
    }""")
    p.screenshot(path=out/'creek.jpg',quality=94)
    assert p.evaluate('document.pointerLockElement===null')
    browser.close()

