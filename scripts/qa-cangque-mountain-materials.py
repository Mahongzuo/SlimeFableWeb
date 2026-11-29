"""Fixed views of the former waterfall ribbons and the two glazing families."""
import argparse
import importlib.util
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('cangque_setup', ROOT / 'scripts/qa-cangque-interactions.py')
qa = importlib.util.module_from_spec(spec)
spec.loader.exec_module(qa)

PANE = """async ([id,cx,cz])=>{
  const w=islandQA,{i,T}=w,z=cz+w.offset;
  await w.stream(cx,z);
  let best;
  for(const d of i.districts.values())for(const m of d.group.children){
    const mat=m.geometry?.getAttribute('sourceMat'),vert=m.geometry?.getAttribute('position'),index=m.geometry?.index;
    if(!m.isInstancedMesh||!mat||!index)continue;
    const probes=[];
    for(let f=0;f<index.count;f+=3){
      const ids=[index.getX(f),index.getX(f+1),index.getX(f+2)];
      if(ids.some(j=>Math.round(mat.getX(j)*255)!==id))continue;
      const [a,b,c]=ids.map(j=>new T.Vector3().fromBufferAttribute(vert,j));
      const normal=b.clone().sub(a).cross(c.clone().sub(a));
      if(normal.length()<.68||Math.abs(normal.normalize().y)>.2)continue;
      const p=a.clone().add(b).add(c).multiplyScalar(1/3);
      const normalAttr=m.geometry.getAttribute('normal');
      normal.fromBufferAttribute(normalAttr,ids[0]).normalize();
      const uv=ids.map(j=>[mat.getY(j),mat.getZ(j)]);
      probes.push({p,normal,uv});
    }
    if(!probes.length)continue;
    m.updateWorldMatrix(true,false);
    const matrix=new T.Matrix4();
    for(let k=0;k<m.count;k++){
      m.getMatrixAt(k,matrix);matrix.premultiply(m.matrixWorld);
      for(const {p,normal,uv} of probes){
        const center=p.clone().applyMatrix4(matrix);
        const n=normal.clone().transformDirection(matrix);
        const distance=Math.hypot(center.x-cx,center.z-z)+Math.abs(center.y-12);
        if(best&&distance>=best.distance)continue;
        const front=center.clone().addScaledVector(n,5).add(new T.Vector3(0,.6,0));
        if(w.s.world.cast(front.toArray(),center.clone().addScaledVector(n,.20).toArray(),.01))continue;
        const tangent=new T.Vector3(n.z,0,-n.x);
        const side=center.clone().addScaledVector(n,3.2).addScaledVector(tangent,3.8);
        best={distance,front:front.toArray(),side:side.toArray(),look:center.toArray(),uv};
      }
    }
  }
  if(!best)throw Error('未找到无遮挡的窗玻璃 '+id);
  return best;
}"""


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('version',choices=['before','after'])
    parser.add_argument('--base',default='http://127.0.0.1:5180/')
    args=parser.parse_args()
    errors, report = [], {}
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
        page=browser.new_page(viewport={'width':1080,'height':660})
        page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
          localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium',homeWeather:'clear',homeClockMinute:840}));""")
        page.route('**/favicon.ico',lambda route:route.fulfill(status=204,body=''))
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text[:2200]) if m.type=='error' else None)
        page.goto(args.base,wait_until='domcontentloaded')
        page.wait_for_function("window.__slime?.ready && __game.state==='play'",timeout=150000)
        decline=page.get_by_text('暂时不养',exact=True)
        if decline.is_visible():
            decline.click()
        page.evaluate(qa.SETUP,qa.OFFSET)
        page.evaluate("()=>{__game.ui.setImmersive(true,false);__homeCalib.setInstantExposure(true);islandQA.place(18,islandQA.offset+18,31.7)}")
        page.evaluate('islandQA.stream(18,islandQA.offset+18)')
        offset=qa.OFFSET
        for label,eye,look in [
            ('mountain',[87,76,offset+22],[165,252,offset-1010]),
            ('mountain-oblique',[101,73,offset+42],[170,248,offset-1030]),
        ]:
            qa.shot(page,label+'-'+args.version,eye,look,'cangque-mountain-materials')
        rows=page.evaluate("""()=>{
          const i=__ocean.islands.cangque;
          return [...i.districts.values()].flatMap(d=>d.group.children).filter(m=>m.isInstancedMesh).reduce((sum,m)=>{
            const mat=m.geometry.getAttribute('sourceMat');
            for(let j=0;mat&&j<mat.count;j++)if(Math.round(mat.getX(j)*255)===16)return sum+1;
            return sum;
          },0);
        }""")
        report['ribbonMeshes']=rows
        if args.version=='after':
            assert rows==0,rows
        else:
            assert rows>0,rows
        baseline=qa.OUT/'cangque-mountain-materials-before.json'
        fixed=json.loads(baseline.read_text(encoding='utf-8')) if args.version=='after' and baseline.exists() else {}
        for label,point in [('housing',[6,63,292]),('temple',[30,0,91])]:
            if label in fixed:
                x,_,z=fixed[label]['look']
                point=[point[0],x,z-offset]
            pane=page.evaluate(PANE,point)
            report[label]=pane
            camera=fixed.get(label,pane)
            report[label]['camera']={key:camera[key] for key in ['front','side','look']}
            page.evaluate("async ([x,y,z])=>{await islandQA.stream(x,z);islandQA.place(x,z,y)}",camera['front'])
            qa.shot(page,label+'-front-'+args.version,camera['front'],camera['look'],'cangque-mountain-materials')
            qa.shot(page,label+'-angle-'+args.version,camera['side'],camera['look'],'cangque-mountain-materials')
            if args.version=='after':
                assert len({tuple(pair) for pair in pane['uv']})==3,pane
        browser.close()
    assert not errors,errors
    print(json.dumps(report,ensure_ascii=False),flush=True)
    (qa.OUT/f'cangque-mountain-materials-{args.version}.json').write_text(json.dumps(report,indent=2),encoding='utf-8')


if __name__=='__main__':
    main()
