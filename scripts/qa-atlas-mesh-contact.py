"""Headless production audit. Modes: after, reference, walk, arch, report.
Pass the local base URL and optional first city of each requested volume."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import re, sys, json, subprocess

out = Path("qa/evidence/world-atlas/mesh-contact")
out.mkdir(exist_ok=True, parents=True)
phase = sys.argv[1]
base = sys.argv[2] if len(sys.argv)>2 else 'http://127.0.0.1:5180/'
regions = re.findall(r'world-slices/vol\d+/([\w-]+)',Path('docs/world-atlas/regions.md').read_text(encoding='utf8'))
inventory = """()=>{
 const a=__game.atlas,w=a.stage.world;
 const sets={};
 for(const [name,set] of w.sets){
   const l=set.levels[0];
   if(!l?.run || l.vegetation)continue;
   const g=l.geometry;g.computeBoundingBox();
   sets[name]=[set.count, g.index?.count/3||g.attributes.position.count/3, ...g.boundingBox.getSize(new a.stage.T.Vector3()).toArray().map(x=>+x.toFixed(2))];
 }
 return {sets,wedges:w.wedges.map(({group},i)=>{
   const nodes={};for(const m of group.children)if(m.geometry&&!m.name.includes('|')){
     const k=m.name||'unnamed';nodes[k]=(nodes[k]||0)+1;
   }
   return {i,nodes};
 })};
}"""
render = """([x,y,z,u,v,w])=>{
 const a=__game.atlas,st=a.stage,{T,camera,world}=st,g=world.wedges[a.region.i].group;
 a.ctx.atlasFrame=()=>true;
 // Clear weather can still have accumulated snow from earlier in the day.
 Object.assign(a.game.app.director.weather,{cover:0,wet:0,snow:0,rain:0});
 st.poseWedges(world.wedges,20,false);
 const to=(x,y,z)=>g.localToWorld(new T.Vector3(x,y,z));
 camera.position.copy(to(x,y,z));camera.lookAt(to(u,v,w));
 camera.fov=51;camera.updateProjectionMatrix();st.clock=20;world.forceShadow=true;st.drawFrame(20);
}"""
def views(page):
    page.evaluate("""()=>{const st=__game.atlas.stage;st.pipeline.actor=undefined;st.pipeline.local=undefined;
       document.body.classList.add('ui-immersive')}""")
    for key,pose in dict(front=[1170,4,0,1250,14,0],far=[1110,5,3,1250,16,0],
                         low=[1140,3.5,-23,1250,14,0],side=[1249,4.2,-80,1254,5,-89],
                         close=[1215,12,4,1250,21,0],roof=[1218,38,14,1250,32,0],
                         oblique=[1242,6.7,-81,1249,4,-89]).items():
        page.evaluate(render,pose)
        page.screenshot(path=out/f'{phase}-{key}.png')

audit = """()=>{
 const a=__game.atlas,t=a.terrain,s=__slime,T=a.stage.T;
 const items=[...new Set([...t.structures.grid.values()].flat())];
 const names={};for(const m of items)names[m.name]=(names[m.name]||0)+1;
 const sites=t.sites.filter(b=>b.p.kind!=='poi').map(b=>[b.p.key,b.valid,b.x,b.y,b.z,...b.land]);
 const rows=[];
 function probe(m){
   const g=m.geometry,ix=g.index.array,p=g.attributes.position,mat=g.attributes.aMat?.array;
   const v=k=>new T.Vector3().fromBufferAttribute(p,k).applyMatrix4(m.matrix);
   for(let k=0;k<ix.length;k+=3){
     if([32,44,45,47].includes(mat?.[ix[k]*4]))continue;
     const A=v(ix[k]), B=v(ix[k+1]), C=v(ix[k+2]);
     const N=B.clone().sub(A).cross(C.clone().sub(A));
     if(N.length()<2 || Math.abs(N.normalize().y)>.01)continue;
     const P=A.add(B).add(C).multiplyScalar(1/3);
     if(P.y<t.height(P.x,P.z)+.45)continue;
     const L=P.clone().addScaledVector(N,.08),R=P.clone().addScaledVector(N,-.08);
     const st=performance.now();a.stream(P.toArray());
     const ms=performance.now()-st;
     const hit=s.world.cast(L.toArray(),R.toArray(),0);
     const start=P.clone().addScaledVector(N,.48);start.y-=.27;
     const end=s.world.moveCapsule(start.toArray(),N.clone().multiplyScalar(-.85).toArray()).position;
     const gap=(end[0]-P.x)*N.x+(end[2]-P.z)*N.z;
     rows.push({name:m.name,p:P.toArray(),hit:hit?.t??null,gap,ms,faces:s.world.definition.triangles.length/9});
     return true;
   }
 }
 const choose=(list,n)=>{let j=0;for(const m of list)if(probe(m)&&++j>=n)break};
 const buildings=items.filter(b=>/^(quarter|v4|lane|high|flat|rio|etoile|gallery|courtGate)/.test(b.name));
 const [x,y,z]=sites[0].slice(-3);
 const dist=m=>Math.hypot(m.geometry.boundingSphere.center.x-x,m.geometry.boundingSphere.center.z-z);
 choose(t.cells.filter(m=>m.name.includes('|geo|')).sort((a,b)=>dist(a)-dist(b)),3);
 choose(t.cells.filter(m=>!m.name.includes('|geo|')).sort((a,b)=>dist(a)-dist(b)),2);
 choose(buildings.sort((a,b)=>Math.hypot(a.minX-x,a.minZ-z)-Math.hypot(b.minX-x,b.minZ-z)),4);
 const anchors=t.sites.filter(b=>b.p.kind!=='poi').map(b=>{
   a.stream(b.land);const [x,y,z]=b.land;return [s.world.support(x,z,y,true)-y,s.world.definition.triangles.length/9];
 });
 a.stream(s.position);
 return {region:a.region.id,cells:t.cells.length,names,buildings:buildings.length,sites,anchors,rows};
}"""
gallery = """()=>{
 const a=__game.atlas,t=a.terrain,s=__slime;
 const row=[...t.structures.nearby(1250,-89,2)].find(m=>m.name==='gallery');
 const x=row.matrix.elements[12],z=row.matrix.elements[14],out=[];
 for(const off of [-14,0,14]){
   a.stream([x+off,3,z]);
   const move=(p,d)=>s.world.moveCapsule(p,d).position;
   const world=s.world;
   out.push({off,x,z,top:t.top(x,z,3,1),support:world.support(x,z,3.4,true),
     step:move([x+1,3,z+3.6],[0,0,-3]),
     wall:move([x+1,3.39,z],[0,0,-3]),column:move([x,3.39,z+.5],[0,0,2]),
     open:move([x+1,3.39,z+.5],[0,0,2]),
     along:move([x,3.39,z],[8,0,0]),gate:world.cast([x+1,4,z],[x+1,4,z-3],0)?.point});
 }
 a.stream(s.position);return out;
}"""
def scan(page,slug):
    page.evaluate("window.a=__game.atlas;window.s=__slime;window.orig=a.ctx.atlasFrame;void 0")
    n=page.evaluate("a.region.n")
    for city in dict.fromkeys([slug]+regions[8*n-8:8*n]):
        if city!=slug:
            page.evaluate('city=>a.visitCity(city)',city)
            page.wait_for_function("city=>!a.loading&&a.region?.id.endsWith('/'+city)",arg=city,timeout=120000)
        page.evaluate("a.ctx.atlasFrame=()=>true")
        data=page.evaluate(audit)
        if city=='beijing':
            data['gallery']=page.evaluate(gallery)
            for r in data['gallery']:
                assert abs(r['support']-3.39)<.001 and abs(r['top']-3.39)<.001
                assert r['wall'][2]>-90.57 and r['step'][2]>-86.6 and abs(r['gate'][2]+90.57)<.001
                assert r['open'][2]>-86.6 and r['along'][0]>r['x']+7.98
                assert abs(r['column'][0]-r['x'])>.32 or r['column'][2]<-87.3
            views(page)
            motion(page)
        (out/f'{city}.json').write_text(json.dumps(data,indent=1))
        print(city,len(data['rows']),data['buildings'],[(r['name'],r['hit'],r['gap']) for r in data['rows'] if r['hit'] is None or r['gap']<0],flush=True)
        page.evaluate("a.ctx.atlasFrame=orig;void 0")

def motion(page):
    # Subpixel camera sweep at a fixed distance. Compare only the inner
    # slope and the screen panels, away from NPCs and silhouettes.
    rows=page.evaluate("""draw=>{
      const frame=eval(draw),st=__game.atlas.stage,src=st.renderer.domElement;
      const c=document.createElement('canvas');c.width=1440;c.height=880;
      const g=c.getContext('2d',{willReadFrequently:true});
      const series=[];
      for(let i=0;i<18;i++){
        const u=i/17;
        frame([1170-u*.14,4,u*.045,1250,14,0]);
        g.drawImage(src,0,0,1440,880);
        series.push([[600,186,240,6],[540,349,135,35]].map(r=>{
          const raw=g.getImageData(...r).data,L=[];
          for(let j=0;j<raw.length;j+=4)L.push((raw[j]*.3+raw[j+1]*.59+raw[j+2]*.11));
          return L;
        }));
      }
      return [0,1].map(k=>{
        const diffs=series.slice(1).map((fr,i)=>fr[k].map((v,j)=>Math.abs(v-series[i][k][j]))).flat();
        return {pixels:diffs.length,mean:diffs.reduce((a,b)=>a+b,0)/diffs.length,over20:diffs.filter(v=>v>20).length};
      });
    }""",render)
    (out/f'{phase}-motion.json').write_text(json.dumps(rows,indent=2))
    print(rows,flush=True)
def walk(page):
    e=page.evaluate
    e("window.a=__game.atlas;window.s=__slime;void 0")
    page.wait_for_function('s.grounded')
    results={}
    for key,y,z in [('base',3.05,-84.5),('wall',3.43,-88.6)]:
        e('([y,z])=>{s.yaw=0;s.arm=3.6;s.pitch=.17;a.move([1248.78,y,z])}',[y,z])
        page.wait_for_timeout(570)
        snap="()=>({p:s.position.slice(),vertices:s.renderer.mesh.geometry.drawRange.count})"
        samples=[e(snap)]
        page.keyboard.down('w')
        for _ in range(14):
            page.wait_for_timeout(100)
            samples.append(e(snap))
        page.screenshot(path=out/f'walk-{key}.png')
        page.keyboard.up('w')
        results[key]=samples
        print(key,samples[0],samples[-1],flush=True)
        (out/'walk.json').write_text(json.dumps(results,indent=1))
    page.wait_for_timeout(400)
    for width,height in [(844,390),(390,844)]:
        page.set_viewport_size(dict(width=width,height=height))
        for button in [True,False]:
            before=e('s.position.slice()')
            if button:page.locator('.hud-buttons [data-act=guide]').click(timeout=4500)
            else:page.keyboard.press('F1')
            book=page.locator('dialog.wa-book[open]')
            book.locator('.wa-help-card').last.scroll_into_view_if_needed(timeout=4500)
            assert book.evaluate('d=>d.scrollWidth<=d.clientWidth+2')
            page.keyboard.press('F1')
            assert not book.is_visible()
            assert e("p=>Math.hypot(s.position[0]-p[0],s.position[2]-p[2])<.3",before)
            print('help',width,button,flush=True)
    for k,r in results.items():
        end=r[-1]['p'][2]
        assert end<r[0]['p'][2]-.6 and min(s['p'][2] for s in r)>(-86.6 if k=='base' else -90.57)
        assert min(s['vertices'] for s in r)>500

def arch(page):
    data=page.evaluate("""()=>{
      const a=__game.atlas,t=a.terrain,s=__slime,theta=.44*Math.PI;
      const y=t.height(1232,-114),c=Math.cos(theta),b=Math.sin(theta);
      const pt=(x,h,z)=>[1232+c*x+b*z,y+h,-114-b*x+c*z];
      const project=p=>[(p[0]-1232)*c-(p[2]+114)*b,p[1]-y,(p[0]-1232)*b+(p[2]+114)*c];
      a.stream([1232,y,-114]);
      const rows=[];
      for(const x of [0,2.25*.92,4.6*.92])for(const h of [.3,1.55,4.95,5.72])for(const side of [-1,1]){
        const p=pt(x,h,side*1.8),q=pt(x,h,-side*1.8);
        const ray=s.world.cast(p,q,0);
        const end=s.world.moveCapsule(pt(x,h-.27,side*1.8),[-b*side*3.6,0,-c*side*3.6]).position;
        rows.push({x,h,side,ray:ray&&project(ray.point),end:project(end)});
      }
      return {y,rows};
    }""")
    (out/'arch.json').write_text(json.dumps(data,indent=1))
    for r in data['rows']:
        if r['x']==0 and r['h']<2:
            assert r['ray'] is None and r['end'][2]*r['side'] < -1.7
        if r['x']==0 and r['h']>4 or r['x']>0 and r['h']==.3:
            assert r['ray'] and r['end'][2]*r['side'] > .4

def report():
    names=dict((slug,zh.strip()) for zh,slug in re.findall(r'\|([^|\n]+) · `world-slices/vol\d+/([\w-]+)`',Path('docs/world-atlas/regions.md').read_text(encoding='utf8')))
    load=lambda name:json.loads((out/(name+'.json')).read_text())
    cities=[load(slug) for slug in regions]
    assert len(cities)==40
    table=''
    for slug,d in zip(regions,cities):
        assert d['region'].endswith('/'+slug) and all(s[1] for s in d['sites'])
        assert len(d['anchors'])==4 and all(abs(p[0]+.08)<.2 for p in d['anchors'])
        assert d['rows'] and all(r['hit'] is not None for r in d['rows'])
        n=len(d['rows'])
        table+=f'<tr><td><a href="{slug}.json">{names[slug]}</a><td>{d["cells"]}<td>{d["buildings"]}<td>{n}<td>{sum(r["gap"]>=0 for r in d["rows"])}/{n}<td>4/4</tr>'
    before=load('reference-motion')
    after=load('after-motion')
    print(len(cities),sum(d['buildings'] for d in cities),sum(len(d['rows']) for d in cities),before,after)
    html=f"""<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>世界地图册 · 太和殿与五卷建筑碰撞</title>
    <style>body{{background:#f7f3ed;color:#262925;font:16px/1.7 system-ui;margin:4vw auto;width:92%;max-width:1440px}}
    h1,h2{{font-family:serif}}h1{{font-size:clamp(24px,4vw,50px)}}a{{color:#913f2b}}section{{display:grid;gap:12px;grid-template-columns:1fr 1fr}}
    img{{width:100%;display:block}}figure{{margin:0}}small{{letter-spacing:2px;color:#9c482a}}td,th{{text-align:right;padding:.4em;border-bottom:1px solid #d6cab8}}td:first-child,th:first-child{{text-align:left}}table{{width:100%;border-collapse:collapse}}div{{overflow:auto}}@media(max-width:720px){{section{{display:block}}figure{{margin-bottom:16px}}}}</style>
    <small>世界地图册　/　2026.12.12</small><h1>太和殿与五卷建筑碰撞</h1>
    <p>晴天同机位对照，点图可查看原尺寸。18 帧轻微移镜时，屋瓦采样区的平均相邻帧亮度差从 {before[0]['mean']:.2f} 降至 {after[0]['mean']:.2f}，窗格从 {before[1]['mean']:.2f} 降至 {after[1]['mean']:.2f}。数值仅对应本次路线。 <a href="#regions">查看 40 区清单</a></p>"""
    def pair(title,files):
        return '<h2>'+title+'</h2><section>'+''.join(f'<figure><a href="{f}.png"><img loading="lazy" src="{f}.png"></a><figcaption>{caption}</figcaption></figure>' for f,caption in files)+'</section>'
    for key,label in [('low','贴地斜看'),('front','正面'),('far','远景'),('roof','上檐近看'),('oblique','侧廊接缝'),('side','台基与立柱')]:
        html+=pair(label,[('reference-'+key,'调整前'),('after-'+key,'调整后')])
    html+=pair('长按前进的实机结果',[('walk-base','台基外侧'),('walk-wall','廊内红墙')])
    html+=f"""<h2 id="regions">五卷 · 40 区</h2><p>点击地名打开原始数据。建筑实例列仅统计街屋、楼宇、长廊等批量模型，常驻建筑计入网格分块。对选中的垂直面做短射线和角色移动抽查。中国区一处高空横梁的单面移动结果异常，<a href="arch.json">双向复测</a>确认横梁阻挡，地面门洞可通行。</p>
    <div><table><thead><tr><th>地点<th>网格分块<th>建筑实例<th>射线命中<th>移动停在原侧<th>落点支撑</thead><tbody>{table}</tbody></table></div></html>"""
    (out/'index.html').write_text(html,encoding='utf8')

def run():
    if phase=='report':return report()
    if phase=='reference':
        # Rebuild the same adapter minus the palace pass. Keep the original snapshot read-only.
        baseline=subprocess.check_output(['node','--input-type=module','-e',"""
          import fs from 'node:fs';import {pathToFileURL} from 'node:url';
          const src=fs.readFileSync('scripts/atlas-build.mjs','utf8').replace('if (n === 3) b.onLoad','if (false) b.onLoad')
            .replaceAll("from './","from '"+pathToFileURL('./scripts/').href).replace("from 'esbuild'","from '"+import.meta.resolve('esbuild')+"'");
          const {volume}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
          process.stdout.write(await volume(3));
        """])
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome",headless=True,args=["--ignore-gpu-blocklist"])
        for slug in sys.argv[3:] or ['beijing','japan','france','norway','new-york']:
            page=browser.new_page(viewport={'width':1440,'height':880})
            page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
              localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,homeClockMinute:870,homeWeather:'clear',quality:'high'}))""")
            page.on('pageerror',lambda e: print(str(e),flush=True))
            page.on('console',lambda m: print(m.text[:1200],flush=True) if m.type=='error' else None)
            if phase=='reference':page.route('**/atlas/vol3.js',lambda route:route.fulfill(body=baseline,content_type='text/javascript'))
            page.goto(base+'?city='+slug,wait_until='domcontentloaded')
            page.wait_for_function("name=>window.__game?.atlas?.active&&!__game.atlas.loading&&__game.atlas.region.id.endsWith('/'+name)",arg=slug,timeout=260000)
            assert page.evaluate('''()=>{const r=__game.atlas.stage.renderer,gl=r.getContext();return r.info.programs.every(p=>gl.getProgramParameter(p.program,gl.LINK_STATUS))}''')
            print(slug,flush=True)
            result=page.evaluate(inventory)
            (out/f'inventory-{slug}.json').write_text(json.dumps(result,indent=1))
            if phase=='walk':walk(page)
            elif phase=='arch':arch(page)
            elif phase=='after':scan(page,slug)
            elif slug=='beijing':views(page);motion(page)
            page.close()
        browser.close()
run()


