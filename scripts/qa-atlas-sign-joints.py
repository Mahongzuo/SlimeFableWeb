"""Probe the real, rendered city signs and photograph both sides of the reported joint."""
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

OUT = Path("qa/evidence/atlas-sign-joints")
OUT.mkdir(parents=True, exist_ok=True)
CASES = [("new-orleans", "zh", 1), ("new-york", "en", 1),
         ("hangzhou", "zh", 2), ("chongqing", "zh", 4)]

PROBE = """lang => {
  const a=__game.atlas, art=a.local.city.art, T=a.ctx.THREE;
  const furniture=[];
  art.root.traverse(o=>{
    if(o.isMesh && !['signpost','signboard'].includes(o.name)) furniture.push(o);
  });
  function checkFurniture(part,title) {
    const inverse=part.matrixWorld.clone().invert();
    const solid=part.geometry.boundingBox.clone().expandByScalar(-.004);
    for(const prop of furniture){
      const geom=prop.geometry;
      if(!geom.boundingBox)geom.computeBoundingBox();
      const local=inverse.clone().multiply(prop.matrixWorld);
      if(!solid.intersectsBox(geom.boundingBox.clone().applyMatrix4(local)))continue;
      const vertices=geom.getAttribute('position'), index=geom.index;
      const tri=new T.Triangle();
      const vertex=(point,k)=>point.fromBufferAttribute(vertices,index?index.getX(k):k).applyMatrix4(local);
      for(let j=0;j<(index?.count??vertices.count);j+=3){
        vertex(tri.a,j);vertex(tri.b,j+1);vertex(tri.c,j+2);
        if(solid.intersectsTriangle(tri))throw Error('Neighbour cuts into '+title+' '+part.name+' at '+prop.position.toArray());
      }
    }
  }
  return art.signs.map(({board,texture,zh,en,last})=>{
    const post=art.root.children.find(o=>o.name==='signpost' &&
      o.position.x===board.position.x && o.position.z===board.position.z);
    if(!post || last!==(lang==='zh'?zh:en) || board.material[1].map!==texture || board.material[1].transparent)
      throw Error('Incorrect mount or printed surface: '+zh);
    post.geometry.computeBoundingBox();board.geometry.computeBoundingBox();
    const b=board.geometry.boundingBox,p=post.geometry.boundingBox;
    const height=b.max.y-b.min.y;
    const insertion=post.position.y+p.max.y-(board.position.y+b.min.y);
    const clearance=b.max.z-Math.hypot(p.max.x,p.max.z);
    if (insertion<=0 || insertion>.021 || clearance<=.02) throw Error('Bad socket: '+zh);
    let probes=0;
    for(let i=0;i<8;i++){
      const yaw=i*Math.PI/4;
      art.faceSigns(board.position.x+4*Math.sin(yaw),board.position.z+4*Math.cos(yaw));
      art.root.updateWorldMatrix(true,true);
      if(!i)checkFurniture(post,zh);
      checkFurniture(board,zh);
      if(Math.abs(Math.sin(board.rotation.y-yaw))>1e-8 || Math.abs(board.rotation.x)+Math.abs(board.rotation.z)>1e-8)
        throw Error('Board is not upright: '+zh);
      for(const side of [-1,1])for(const level of [.008,.12,.5,.94])for(const slant of [-1,0,1]){
        const target=new T.Vector3(0,b.min.y+level*height,side*b.max.z);
        const eye=board.localToWorld(target.clone().add(new T.Vector3(.29*slant,2.2*slant,side*2)));
        const goal=board.localToWorld(target);
        const ray=new T.Raycaster(eye,goal.clone().sub(eye).normalize());
        const hit=ray.intersectObjects([post,board],false)[0];
        if(hit?.object!==board || hit.face.materialIndex!==1 || hit.point.distanceTo(goal)>.0001)
          throw Error('Obstruction at '+[zh,i,side,level,slant]);
        probes++;
      }
    }
    return {label:last,probes,insertion,clearance};
  });
}"""

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
    results={}
    for slug,lang,count in CASES:
        context=browser.new_context(viewport={"width":1280, "height":800})
        context.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve();"
            "localStorage.setItem('slimefable.locale.v1','"+lang+"');"
            "localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium'}));")
        page=context.new_page()
        page.goto("http://127.0.0.1:5180/?city="+slug, wait_until="domcontentloaded")
        page.wait_for_function("window.__game?.atlas?.local?.city && !__game.atlas.loading",timeout=240000)
        rows=page.evaluate(PROBE,lang)
        assert len(rows)==count, (slug,rows)
        results[slug]=rows
        if slug=="new-orleans":
            page.keyboard.press('F3')
            # Set the inspection camera immediately before the atlas copies it to the wedge.
            # The usual pipeline renders the actual city, sign and depth buffer.
            page.evaluate("""()=>{const a=__game.atlas,st=a.stage,o=a.local.city.art.signs[0].board;
              const base=st.poseWedges.bind(st);
              st.poseWedges=(...args)=>{
                base(...args);
                if(!window.signEye)return;
                const cam=a.ctx.camera, eye=window.signEye;
                cam.position.set(o.position.x+eye[0],o.position.y+eye[1],o.position.z+eye[2]);
                cam.lookAt(o.position.x,o.position.y-.53,o.position.z);
                cam.updateMatrixWorld();
              };
            }""")
            page.wait_for_timeout(2600)
            for name,eye in [("front",[.4,-.72,3.8]),("back",[-.4,.28,-4.0]),
                             ("low",[2.3,-2.36,2.4])]:
                page.evaluate("eye=>{window.signEye=eye}",eye)
                page.wait_for_function("""()=>{const a=__game.atlas,b=a.local.city.art.signs[0].board,p=a.ctx.camera.position;
                  return Math.abs((p.x-b.position.x)-signEye[0])<.01 &&
                    Math.cos(b.rotation.y-Math.atan2(signEye[0],signEye[2]))>.9999}""")
                page.screenshot(path=OUT/("new-orleans-"+name+".jpg"),quality=91)
        print(slug,rows,flush=True)
        context.close()
    browser.close()
    (OUT/"probes.json").write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding="utf8")
