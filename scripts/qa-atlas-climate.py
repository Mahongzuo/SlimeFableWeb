"""Production atlas probes. Each run uses a private headless context."""
from pathlib import Path
import sys,json,hashlib,os,re
from playwright.sync_api import sync_playwright
out=Path('qa/evidence/atlas-climate')
mode=sys.argv[1]
dist=Path(os.environ.get('ATLAS_DIST','dist'))
base='http://127.0.0.1:5287/'
samples=['beijing','japan','france','norway','new-york']
errors=[]
rows={}
def gallery():
    import html
    run=json.loads((out/'all.json').read_text())
    all_data=run['rows']
    for name in ['probe','retry']:
        path=out/(name+'.json')
        if path.exists():
            extra=json.loads(path.read_text())
            if extra['build']!=run['build']:continue
            for k,v in extra['rows'].items():
                if v.get('passed'):all_data[k]=v
    names=dict((slug,zh.strip()) for zh,slug in re.findall(r'\|([^|\n]+) · `world-slices/vol\d+/([\w-]+)`',Path('docs/world-atlas/regions.md').read_text(encoding='utf8')))
    table=[]
    labels=dict(cherry2='樱树',drybush='旱生灌木',flowers='花丛',tropicbush='热带灌木',broad='阔叶树',broad2='阔叶树',
        acacia='金合欢',olive='橄榄树',tuft='草丛',pinyon='松树',cypress='柏树',mango='芒果树',maple='枫树',
        reed='芦苇',willow='柳树',bush='灌木',datepalm='枣椰树',birch='桦树',scrub='灌丛',jungle='丛林树',
        coconut='椰树',eucalypt='桉树',cedar='雪松')
    for slug,r in all_data.items():
        if not r.get('region'):continue
        sky=r['sky']
        phases=[r.get(k,{}) for k in ['burn','frost','regrow','rewind']]
        verified=(len(sky)==14 and sky['night'][1]>.95 and sky['day'][1]<.05 and
            [sky[k][0] for k in ['spring','summer','autumn','winter']]==list(range(4)) and
            all(sky[k][-1]==k for k in ['clear','cloudy','mist','rain','rainbow','snow']) and
            sky['rain'][2]>.95 and sky['snow'][3]>.95 and sky['rainbow'][4]>.95)
        levels=all(p.get('levels') and len(set(p['levels']))==1 for p in phases)
        ground=[v.get('grass',{}) for v in phases]
        turf='—'
        if ground[0].get('fire',0)>.05:
            turf='✓' if (ground[0]['ash']>.05 and ground[1]['fire']<.05 and ground[1]['frost']>.05 and
                        max(ground[2]['ash'],ground[2]['frost'])<.05 and ground[3]['frost']>.05) else '复查'
        row=[names.get(slug,slug),'✓' if verified else '复查',r['plant']['id'].split('|')[1] if r.get('plant') else '—',
            *[format(p.get(k,0),'.2f') for p,k in zip(phases,['burn','frost','frost','frost'])],
            turf,'✓' if levels and r.get('passed') else '复查']
        table.append(row)
    (out/'regions.json').write_text(json.dumps(table,ensure_ascii=False,indent=2),encoding='utf8')
    rows=''.join('<tr>'+''.join('<td>'+html.escape(v)+'</td>' for v in [*row[:2],labels.get(row[2],row[2]),*row[3:]])+'</tr>' for row in table)
    page="""<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <title>五卷风物 · 光阴与草木</title><style>
    *{box-sizing:border-box}body{margin:0;background:#f5f3e9;color:#173b37;font:16px/1.65 system-ui,"Microsoft Yahei",sans-serif}
    main{max-width:1460px;padding:3vw 4vw 6vw;margin:auto}
    header{border-bottom:1px solid #c6cfbd;padding-bottom:18px}small{color:#926027;letter-spacing:.2em;font-weight:650}
    h1,h2{font-family:serif;margin:5px 0;letter-spacing:.06em}h1{font-size:clamp(26px,4vw,56px)}
    nav{padding-top:12px}button{border:1px solid #bccdbe;background:transparent;color:#173b37;padding:8px 16px;margin:4px;border-radius:24px;font:inherit;cursor:pointer}
    button[aria-pressed=true]{background:#174f45;color:#fff}button:hover{border-color:#227967}
    article{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin:24px 0}figure{margin:0}img{display:block;width:100%;border-radius:9px;background:#dae1d9}
    figcaption{padding-top:6px;font-weight:600}section{overflow:auto}table{border-collapse:collapse;width:100%;white-space:nowrap}td,th{padding:7px 14px;text-align:left;border-bottom:1px solid #cbd3c9;font-variant-numeric:tabular-nums}th{background:#e1e7db}p{max-width:80ch}
    @media(max-width:720px){article{grid-template-columns:1fr}button{font-size:14px;padding:6px 10px}}
    </style><main><header><small>SLIMEFABLE　/　世界地图册</small><h1>五卷风物 · 光阴与草木</h1>生产构建实景　·　点击图片查看原图　·　<a href="#records">40 个地区记录</a></header>
    <nav id="cities"></nav><nav id="groups"></nav><article></article>
    <h2 id="records">四十个地区的长按测试</h2><p>使用测试时钟对照四个时段、四季和六种天气。每区选一株原景植物，以键鼠长按输入配合固定步长推进。各区测试之间留足技能冷却和回能时间。数值范围为 0 到 1，风系复绿后检查残霜，水 Q 回拨后检查恢复的霜冻。草地列只记录同一次施法命中的脚下草地，横线表示该点未同时命中草地。末列核对植株状态和远近模型数据。<a href="all.json">原始记录</a></p>
    <section><table><thead><tr><th>地区<th>气候<th>样本<th>火 · 焦化<th>水 · 结霜<th>风 · 残霜<th>回拨 · 霜冻<th>脚下草地<th>交互及远近景</thead><tbody>ROWS</tbody></table></section>
    <script>
    const cities={'japan':'日本','beijing':'北京','france':'法国','norway':'挪威','new-york':'纽约'};
    const groups={'昼夜':{dawn:'清晨',day:'正午',dusk:'黄昏',night:'深夜'},
      '四季':{'plant-spring':'春 · 四月','plant-summer':'夏 · 七月','plant-autumn':'秋 · 十月','plant-winter':'冬 · 十二月'},
      '天气':{clear:'晴天',cloudy:'多云',mist:'薄雾',rain:'降雨',rainbow:'雨后彩虹 · 按太阳方位出现',snow:'落雪'},
      '草木互动':{'magic-before':'原貌','magic-burn':'火系 · 燃烧','magic-frost':'水系 · 灭火结霜','magic-regrow':'风系 · 复绿','magic-rewind':'水 Q · 回拨'},
      '施法中':{'hold-burn':'火系 · 长按','hold-frost':'水系 · 长按','hold-regrow':'风系 · 长按'},
      '主锚四季':{spring:'春',summer:'夏',autumn:'秋',winter:'冬'}};
    let city='japan',group='昼夜';
    function buttons(id,items,current,choose){
      const root=document.getElementById(id);root.replaceChildren();
      for(const k in items){const btn=document.createElement('button');btn.textContent=items[k];btn.setAttribute('aria-pressed',k===current);btn.onclick=()=>{choose(k);draw()};root.append(btn)}
    }
    function draw(){
      buttons('cities',cities,city,k=>city=k);
      buttons('groups',Object.fromEntries(Object.keys(groups).map(k=>[k,k])),group,k=>group=k);
      const main=document.querySelector('article');main.replaceChildren();
      for(const [k,label] of Object.entries(groups[group])){
        const f=document.createElement('figure'), a=document.createElement('a'),i=new Image(),cap=document.createElement('figcaption');
        i.src=city+'-'+k+'.jpg';i.alt=cap.textContent=cities[city]+'　·　'+label;a.href=i.src;a.target='_blank';a.append(i);f.append(a,cap);main.append(f)
      }
    }draw()</script></main></html>"""
    (out/'index.html').write_text(page.replace('ROWS',rows),encoding='utf8')
    print('regions',len(table),'passed',sum(r[1]==r[-1]=='✓' for r in table))
if mode=='gallery':
    gallery()
    sys.exit()

def save():
    (out/(mode+'.json')).write_text(json.dumps(dict(build=build,errors=errors,rows=rows),indent=2),encoding='utf8')
def shot(name):
    p.screenshot(path=out/(name+'.jpg'),quality=88)
def measure():
    return e("""async()=>{const ts=[];for(let i=0;i<=180;i++){s.yaw+=.006;ts.push(await new Promise(requestAnimationFrame))}
    const ms=ts.slice(31).map((t,i)=>t-ts[30+i]).sort((a,b)=>a-b)
    return {p95:ms[142],median:ms[74],max:ms[149],gpu:a.frame.contentWindow.GPU,heap:performance.memory.usedJSHeapSize,resources:a.stage.renderer.info.memory}}""")
def compare_visibility():
    src=Path('src/world-atlas/series/world-slices/upstream/src/world/instances.js').read_text(encoding='utf8')
    body=src.split("from 'three';",1)[1].split('export class DynamicSet')[0].replace('export ','')
    e("window.originalSetUpdate=(()=>{"+body+";return StaticSet.prototype.update})();void 0")
    return e("""()=>{
      const st=a.stage,w=st.world,sets=[...w.sets.values()],T=st.T,cam=st.camera.clone()
      const axis=new T.Vector3(0,1,0),mat=new T.Matrix4(),frustum=new T.Frustum()
      const off=st.G.uOffset.value,sphere=new T.Sphere(),timings=[]
      function reset(){
        for(const set of sets)for(const l of set.levels)if(l.run)l.run.sig=-1
      }
      for(const original of [true,false,false,true]){
        reset()
        const costs=[],faces=[]
        for(let i=0;i<100;i++){
          cam.quaternion.copy(st.camera.quaternion)
          cam.rotateOnWorldAxis(axis,(i-12)*.009)
          cam.updateMatrixWorld()
          frustum.setFromProjectionMatrix(mat.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse),cam.coordinateSystem,cam.reversedDepth)
          const t=performance.now()
          for(const set of sets){
            if(original)originalSetUpdate.call(set,cam.position,frustum,off,sphere,false)
            else set.update(cam.position,frustum,off,sphere,false)
          }
          if(i<12)continue
          costs.push(performance.now()-t)
          let triangles=0
          for(const set of sets)for(const l of set.levels)if(l.run)triangles+=l.run.geo.instanceCount*(l.geometry.index?.count||0)/3
          faces.push(triangles)
        }
        costs.sort((a,b)=>a-b)
        timings.push({original,median:costs[44],p95:costs[83],triangles:Math.round(faces.reduce((a,b)=>a+b,0)/faces.length)})
      }
      reset();window.originalSetUpdate=null;return timings
    }""")
def weather_checks(row):
    e("""()=>{c.mode='rain';c.setTime(760);c.update(c.weather.time+180);
        window.drops=()=>a.stage.scene.children.find(q=>q.material?.uniforms?.uOpacity&&q.material?.uniforms?.uWind&&q.geometry?.instanceCount!==undefined)?.visible;
        const t=a.terrain;
        for(let x=900;x<1960;x+=8)for(let z=-300;z<300;z+=8){
          const y=t.water(x,z);if(y==null||y-t.height(x,z)<5||t.top(x,z,t.height(x,z),400)>y-4)continue;
          if([1,-1].some(i=>[t.water(x+i*8,z),t.water(x,z+i*8)].some(h=>h==null)))continue;
          s.arm=4;s.pitch=.24;a.move([x,y+.25,z]);return
        }throw Error('no pool')}""")
    p.wait_for_timeout(1100)
    shot('hangzhou-surface')
    row['surface']=e('drops()')
    p.keyboard.down('c')
    p.wait_for_function("a.stage.pipeline.composite.material.uniforms.atlasWet.value===1",timeout=17000)
    p.wait_for_timeout(400)
    row['dive']=e('({swim:s.swimming,wet:a.stage.pipeline.composite.material.uniforms.atlasWet.value,drops:drops(),vertices:s.renderer.mesh.geometry.drawRange.count})')
    shot('hangzhou-dive')
    p.keyboard.up('c')
    p.keyboard.down('Space')
    p.wait_for_function("a.stage.pipeline.composite.material.uniforms.atlasWet.value===0",timeout=17000)
    p.keyboard.up('Space')
    p.wait_for_timeout(450)
    row['rise']=e('drops()')
    # Locate a real overhead collider and compare visibility against open water.
    row['roof']=e("""()=>{
        const t=a.terrain;
        for(const box of t.r.boxes){
          const x=(box.min[0]+box.max[0])*.5,z=(box.min[2]+box.max[2])*.5,y=t.height(x,z);
          if(box.min[1]<y+2.8||box.max[1]>y+32||t.water(x,z)>y)continue;
          a.move([x,y+.2,z]);
          if(s.world.cast([x,y+1,z],[x,y+34,z],.02))return [x,y,z]
        }
        for(const {x,z} of t.sites){
          const y=t.height(x,z);
          a.stream([x,y,z]);
          for(let dx=-14;dx<=14;dx++)for(let dz=-14;dz<=14;dz++){
            const i=x+dx,j=z+dz,g=t.height(i,j);
            if(t.water(i,j)>g||!s.world.cast([i,g+2.5,j],[i,g+32,j],.02)||s.world.cast([i,g+.2,j],[i,g+2.5,j],.02))continue;
            a.move([i,g+.12,j]);return [i,g,j]
          }
        }
    }""")
    p.wait_for_timeout(650)
    row['underRoof']=e('drops()')
    shot('hangzhou-shelter')

def ui_checks(row):
    press=p.keyboard.press
    p.set_default_timeout(7500)
    row['help']=[]
    for w,h in [(390,844),(844,390)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.locator('#game-ui .hud-buttons [data-act=guide]').tap()
        assert e('a.book.dialog.open&&a.book.help')
        p.locator('dialog.wa-book main p').last.scroll_into_view_if_needed()
        assert e("a.book.dialog.textContent.includes('Q')&&a.book.dialog.scrollWidth<=a.book.dialog.clientWidth+2")
        shot(mode+'-'+str(w))
        p.locator('dialog.wa-book .wa-go').tap()
        press('F1')
        assert e('a.book.dialog.open&&a.book.help')
        press('F1')
        assert not e('a.book.dialog.open')
        row['help'].append(w)
    p.set_viewport_size(dict(width=1100,height=660))
    press('F2')
    p.locator('.quick-menu [data-act=sky]').tap()
    assert e("__game.state==='sky'")
    p.locator('[data-clock=hour]').select_option("1")
    p.locator('[data-weather]:visible').first.select_option('rain')
    shot(mode+'-sky')
    press('8')
    p.wait_for_function("a.night&&c.weather.rain>.3")
    row['manual']=e("[a.night,c.minute,c.mode,__game.save.data.homeClockMinute,__game.save.data.homeWeather]")
    press('8')
    p.locator('[data-act=sync-clock]').tap()
    p.locator('[data-weather]:visible').first.select_option('auto')
    p.locator('[data-act=resume]:visible').last.tap()
    row['sync']=e("[c.minute,c.mode,__game.save.data.homeClockMinute,__game.save.data.homeWeather]")
    press('9')
    if e('!!a.heli'):
        p.wait_for_timeout(5900)
        shot(mode+'-heli')
        row['heli']=e('({phase:a.heli.phase,night:a.night,vertices:s.renderer.mesh.geometry.drawRange.count})')
        e('a.flight(false);a.move(a.terrain.sites[0].land)')
    e('a.watch(0)')
    p.wait_for_timeout(350)
    row['tour']=e("a.stage.G.uNight.value")
    e('a.watch(-1)')
    save()

def probe(city,row):
    e("""()=>{window.realFrame=a.ctx.atlasFrame;a.ctx.atlasFrame=()=>true;
    window.jump=(season,minute,weather)=>{
        const now=Date.UTC(2026,[3,6,9,11][season],10,5);
        c.mode=weather;c.setTime(minute);c.update(c.weather.time+260,now);
        a.tick(.016);
        const g=a.stage.G;
        return [g.uFront.value.x,g.uNight.value,g.uWeather.value.x,g.uWeather.value.y,g.uFront.value.w,c.target]
    };
    window.advance=(seconds,cast=false)=>{
        const start=performance.now()+310;
        for(let i=0;i<seconds*60;i++){
            if(cast)s.press.step(start+i*1000/60,1/60);
            s.magic.update(1/60);s.skills.step(1/60)
        }
    };
    window.readPlant=()=>{
        const env=s.magic.environment,p=window.plant;
        const t=env.objects.find(o=>o.islandId===p.id);
        const levels=a.local.plants.slots.get(p.id)?.map(({run,offset})=>run.sorted[offset]%65536);
        return {burn:t?.burn??0,frost:t?.frost??0,heat:t?.heat??0,levels,
          grass:env.inspect(Math.round(p.x),Math.round(p.z)),aim:s.magic.point.toArray()};
    };
    }""")
    states=[(0,405,'clear','dawn'),(1,750,'clear','day'),(2,1050,'clear','dusk'),(3,75,'clear','night')]
    states+=[(i,810,'clear',name) for i,name in enumerate(['spring','summer','autumn','winter'])]
    states+=[(1 if name!='snow' else 3,900,name,name) for name in ['clear','cloudy','mist','rain','rainbow','snow']]
    row['sky']={}
    e("document.body.classList.add('ui-immersive')")
    for season,minute,weather,name in states:
        row['sky'][name]=e("v=>jump(...v)",[season,minute,weather])
        if city in samples and mode in ('probe','all'):
            shot(city+'-'+name)
    e("jump(1,750,'clear');document.body.classList.remove('ui-immersive')")
    e('window.retryAim='+('true' if mode=='retry' else 'false'))
    row['plant']=e("""()=>{
        const [x,y,z]=s.position, ps=a.local.plants,t=a.terrain;
        s.skills.step(30); // allow natural recharge between independent QA routes
        for(const r of [80,240,650,1350,2600]){
          const pts=ps.plantsNear(x,z,r).filter(p=>p.height>.35&&Math.abs(p.y-t.height(p.x,p.z))<.8);
          for(const p of pts)p.rank=Math.hypot(p.x-x,p.z-z)+(p.height<2||p.height>13?150:0)-(ps.soilCover(p.x,p.z)>.45?140:0);
          pts.sort((u,v)=>u.rank-v.rank);
          for(const p of pts.slice(0,120))for(let k=0;k<8;k++){
            const j=window.retryAim?k:(k+4)%8;
            const dx=Math.cos(j*.7854),dz=Math.sin(j*.7854),u=p.x+dx*2.9,v=p.z+dz*2.9,ground=t.height(u,v);
            if(Math.abs(ground-p.y)>.52||t.trees(u,v,1).length||(t.water(u,v)??-1e4)>ground)continue;
            if(t.top(u,v,ground,4)-ground>.4)continue;
            if(t.top(u+dx*2.1,v+dz*2.1,ground,5)>ground+1.1)continue;
            if(t.top(u+dx*4.6,v+dz*4.6,ground,6)>ground+1.9)continue;
            a.move([u,ground+.13,v]);s.grounded=true;
            window.aim=()=>{
              s.yaw=Math.atan2(dx,dz);s.forward=[-dx,0,-dz];
              a.ctx.camera.position.set(u+dx*2.1,ground+1.85,v+dz*2.1);
              a.ctx.camera.lookAt(p.x,p.y+.04,p.z);a.ctx.camera.updateMatrixWorld(true);
            };
            aim();
            const hit=s.world.cast(a.ctx.camera.position.toArray(),[p.x,p.y+.04,p.z],.015);
            if(hit&&Math.hypot(hit.point[0]-p.x,hit.point[2]-p.z)>1)continue;
            const path=a.ctx.camera.position.clone().set(u+dx*4.6,ground+2.65,v+dz*4.6);
            const view=s.world.cast(path.toArray(),[p.x,p.y+1.5,p.z],.04);
            if(view&&Math.hypot(view.point[0]-p.x,view.point[2]-p.z)>1.25)continue;
            const impact=s.magic.aim(7,true);
            if(Math.hypot(impact.x-p.x,impact.z-p.z)>1.02||Math.abs(impact.y-p.y)>1.08)continue;
            if(window.retryAim&&Math.hypot(impact.x-Math.round(p.x),impact.z-Math.round(p.z))>.78)continue;
            window.plant=p;
            window.paint=()=>{
              const st=a.stage,g=st.world.wedges[a.region.i].group;
              a.ctx.camera.position.set(u+dx*4.6,ground+2.65,v+dz*4.6);
              a.ctx.camera.lookAt(p.x,p.y+Math.min(2.4,p.height*.36),p.z);a.ctx.camera.updateMatrixWorld(true);
              st.camera.position.copy(a.ctx.camera.position).applyQuaternion(g.quaternion).add(g.position);
              st.camera.quaternion.copy(g.quaternion).multiply(a.ctx.camera.quaternion);
              st.drawFrame(a.time);
            };
            aim();advance(.25);return {...p,dx,dz,cover:ps.soilCover(p.x,p.z)}
          }
        }
        return null
    }""")
    if row['plant']:
        if city in samples and mode in ('all','probe'):
            e("""async()=>{for(let i=0;i<25;i++){a.tick(.016);await new Promise(requestAnimationFrame);if(s.frameAnchor&&Math.hypot(...s.frameAnchor.map((v,k)=>v-s.position[k]))<.18)break}}""")
            row['fluid']=e("s.renderer.mesh.geometry.drawRange.count")
            for j,name in enumerate(['spring','summer','autumn','winter']):
                e("j=>{jump(j,840,'clear');paint()}",j)
                shot(city+'-plant-'+name)
            e("jump(1,840,'clear')")
        p.mouse.move(550,323)
        def phase(label):
            row[label]=e('readPlant()')
            if mode in ('probe','retry') or mode=='all' and city in samples:
                e('paint()')
                shot(city+'-magic-'+label)
            if mode=='fastplay' and label in ('before','burn','rewind'):
                e('paint()')
                shot('fastplay-'+city+'-'+label)
        phase('before')
        for key,duration,label in [('2',2.55,'burn'),('3',1.17,'frost'),('1',2.1,'regrow')]:
            e("aim()")
            p.keyboard.press(key)
            touch=mode in ('english','chinese')
            if touch:
                rect=p.locator('.channel-btn:visible').first.bounding_box()
                session.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(x=rect['x']+rect['width']/2,y=rect['y']+rect['height']/2)]))
            else:p.mouse.down()
            e("secs=>advance(secs,true)",duration)
            if city in samples and mode in ('all','probe'):
                e('paint()')
                shot(city+'-hold-'+label)
            if touch:session.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
            else:p.mouse.up()
            phase(label)
        p.keyboard.press('3')
        p.keyboard.press('q')
        p.keyboard.down('q')
        e("advance(2.42)")
        p.keyboard.up('q')
        phase('rewind')
        p.keyboard.press('q')
        row['passed']=row['burn']['burn']>.2 and row['frost']['frost']>.35 and row['regrow']['burn']<.1 and row['regrow']['frost']<.1 and row['rewind']['frost']>.2
    e("a.ctx.atlasFrame=realFrame;window.paint=window.aim=null;void 0")

cities=re.findall(r'world-slices/vol\d+/([\w-]+)',Path('docs/world-atlas/regions.md').read_text(encoding='utf8'))
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist','--enable-precise-memory-info'])
    p=b.new_page(viewport={'width':1100,'height':660},has_touch=True)
    p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
    localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium',homeClockMinute:750,homeWeather:'clear'}));""")
    if mode=='english':p.add_init_script("localStorage.setItem('slimefable.locale.v1','en')")
    p.on('response',lambda r:print(r.status,r.url[:190],flush=True) if r.status>=400 else None)
    p.on('pageerror',lambda x:(errors.append(str(x)),print(x,flush=True)))
    p.on('console',lambda m:print(m.text[:1200],flush=True) if m.type=='error' and len(errors)<3 else None)
    p.on('console',lambda m:errors.append(m.text[:2400]) if m.type=='error' and 'favicon.ico' not in m.location.get('url','') and len(errors)<15 else None)
    build=hashlib.sha256((dist/'index.html').read_bytes()).hexdigest()[:12]
    files={base+f.relative_to(dist).as_posix():f.read_bytes() for d in [dist/'atlas',dist/'assets'] for f in Path(d).glob('*') if f.is_file()}
    files[base]=(dist/'index.html').read_bytes()
    def cached(route):
        u=route.request.url
        if u not in files:return route.continue_()
        kind='text/html' if u==base else 'application/javascript' if u.endswith('.js') else 'text/css' if u.endswith('.css') else 'application/octet-stream'
        route.fulfill(body=files[u],content_type=kind)
    p.route(base+'**',cached)
    p.goto(base,wait_until='domcontentloaded')
    p.wait_for_function("window.__slime?.ready&&__game.state==='play'",timeout=200000)
    later=p.get_by_text('Not yet' if mode=='english' else '暂时不养',exact=True)
    if later.is_visible():later.click()
    e=p.evaluate
    e("window.a=__game.atlas;window.s=__slime;window.c=__game.app.director;void 0")
    session=p.context.new_cdp_session(p)
    e("window.stageRefs=[];window.evidence=()=>({regions:s.magic.states.size,retained:stageRefs.filter(r=>r.deref()).length,heap:performance.memory.usedJSHeapSize,frames:document.querySelectorAll('.wa-frame').length})")
    for city in sys.argv[2:] or (cities if mode=='all' else samples):
        e("v=>{a.visitCity(v)}",city)
        p.wait_for_function("a.active&&!a.loading&&a.region&&a.s.grounded",timeout=120000)
        p.wait_for_timeout(900 if mode!='all' else 260)
        if mode=='smoke':
            print(e("({plants:a.local.plants.species.length,night:a.stage.G.uNight.value,env:!!s.magic.environment,climate:!!a.stage.climate})"),flush=True)
            shot(mode+'-'+city)
        row=rows[city]=dict(region=e("a.region.id"))
        if mode=='all' and city in samples:
            e("stageRefs.push(new WeakRef(a.stage))")
            row['memory']=e("evidence()")
        if mode=='profile':
            row['profile']=[]
            e("""()=>{
                const st=a.stage,r=st.renderer,gl=r.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
                const f=a.tick,draw=r.renderBufferDirect,shade=st.world.shadows.render,cl=st.climate.draw,startYaw=s.yaw
                let cpu=0,gpu=[],queries=[],mode='',trace=false,parts={},calls={},key='tick'
                for(const [owner,method] of [[st.world,'update'],[st.world.shadows,'render'],[st.pipeline,'render'],[st.climate,'draw'],[a,'stream']]){
                  const orig=owner[method],tag=owner===st.pipeline?'pipeline':owner===st.world.shadows?'shade':method
                  owner[method]=function(...args){
                    const t=performance.now(),prev=key
                    key=tag
                    if(!(tag==='shade'&&mode==='noShadows'||tag==='draw'&&mode==='noClimate'))orig.apply(this,args)
                    parts[tag]=(parts[tag]||0)+performance.now()-t
                    key=prev
                  }
                }
                const category=new WeakMap()
                r.renderBufferDirect=function(c,sc,g,m,...rest){
                  let kind=category.get(m)
                  if(!kind){
                    let v=m.vertexShader||'',fs=m.fragmentShader||''
                    kind=m.defines?.ATLAS_LEAF?'leaf':v.includes('uBreeze')&&!v.includes('uLod')?'grass':fs.includes('uGrassMask')?'terrain':fs.includes('uLod')?'props':'other'
                    category.set(m,kind)
                  }
                  if(mode===kind)return
                  if(trace){
                    let x=calls[key+'-'+kind]??=[0,0]; x[0]++;x[1]+=Math.round((g.index?.count||g.attributes.position?.count||0)/3*(g.instanceCount||1))
                  }
                  return draw.call(this,c,sc,g,m,...rest)
                }
                a.tick=function(dt){
                  const q=ext&&gl.createQuery()
                  if(q)gl.beginQuery(ext.TIME_ELAPSED_EXT,q)
                  let t=performance.now()
                  f.call(this,dt);cpu=performance.now()-t
                  if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);queries.push(q)}
                  while(queries.length&&gl.getQueryParameter(queries[0],gl.QUERY_RESULT_AVAILABLE)){
                    const a=queries.shift();gpu.push(gl.getQueryParameter(a,gl.QUERY_RESULT)/1e6);gl.deleteQuery(a)
                  }
                }
                window.measureAtlas=async m=>{
                  mode=m;s.yaw=startYaw
                  const ts=[],cs=[]
                  for(let i=0;i<117;i++){
                    if(i===24){gpu=[];parts={};calls={};trace=true}
                    s.yaw+=.009
                    const t=await new Promise(requestAnimationFrame)
                    if(i>=24){cs.push(cpu);ts.push(t)}
                    trace=false
                  }
                  const stats=v=>{v.sort((a,b)=>a-b);return [.5,.95].map(q=>Math.round((v[Math.floor(v.length*q)]||0)*100)/100)}
                  return {mode,frames:stats(ts.slice(1).map((t,i)=>t-ts[i])),cpu:stats(cs),gpu:stats(gpu),parts:Object.fromEntries(Object.entries(parts).map(([k,v])=>[k,Math.round(v/93*100)/100])),calls}
                }
            }""")
            for m in ['normal','noClimate','leaf','grass','noShadows','terrain','props','normal2']:
                q=e("m=>measureAtlas(m)",m)
                row['profile'].append(q)
                print(m,q['frames'],q['cpu'],q['gpu'],q['parts'],flush=True)
                save()
        if mode in ('before','after','repeat','finalperf','performance','optimized','candidate','verified'):
            shot(mode+'-'+city)
            row.update(measure())
            if mode in ('performance','optimized','candidate','verified') and city=='japan':
                # Return to the same heading for two additional warm passes.
                row['warm']=[]
                for _ in range(2):
                    e('s.yaw-=181*.006')
                    p.wait_for_timeout(1000)
                    row['warm'].append(measure())
        if mode=='verified' and city=='japan':
            save()
            try:row['visibility']=compare_visibility()
            except Exception as err:print(err,flush=True)
        if mode=='water':weather_checks(row)
        if mode=='release':
            row['transition']=e("""()=>{
                const w=c.weather,g=a.stage.G;
                const update=(mode,dt)=>{
                  c.mode=mode;c.update(w.time+dt);a.stage.climate.draw();
                  const m=a.stage.scene.children.find(q=>q.material?.uniforms?.uDrift);
                  return [m.material.uniforms.uMode.value,m.geometry.instanceCount,g.uWeather.value.y,g.uNight.value]
                };
                return [update('rain',80),update('snow',1.8),update('snow',80),update('clear',40)]
            }""")
            assert 0<row['transition'][1][0]<1 and row['transition'][2][2]>.9 and 0<row['transition'][3][2]<.5
            if city=='new-york':
                row['nightShow']=e("""()=>{
                    const n=a.local.ninth
                    const read=()=>{a.stage.climate.draw();return [a.stage.G.uNight.value,c.minute,c.mode]}
                    const b=read();n.mini(2);const show=read();n.suspend();return [b,show,read()]
                }""")
                assert [v[0] for v in row['nightShow']]==[0,1,0]
            if city=='beijing':
                p.keyboard.press('9')
                p.wait_for_function("a.heli?.phase==='cruise'",timeout=70000)
                row['cruise']=e("({phase:a.heli.phase,sky:a.stage.G.uNight.value,mesh:s.renderer.mesh.geometry.drawRange.count})")
                shot('beijing-cruise')
                e('a.flight(false);a.move(a.terrain.sites[0].land)')
                p.wait_for_function("s.grounded",timeout=35000)
            save()
        if mode in ('english','chinese'):
            try:
                ui_checks(row)
            except Exception as err:
                errors.append(str(err))
                shot(mode+'-failure')
                print(err,flush=True)
                save()
                break
        if mode in ('all','probe','english','chinese','release','retry','fastplay'):
            probe(city,row)

        print(city,row.get('passed',row.get('p95')),errors[:1],flush=True)
        save()
    if mode=='all' and 'japan' in rows and 'seattle' in rows:
        e("a.visitCity('japan')")
        p.wait_for_function("a.active&&!a.loading&&a.region.id.endsWith('/japan')&&s.grounded",timeout=140000)
        p.wait_for_timeout(520)
        rows['revisit']=e("""p=>{window.plant=p;return readPlant()}""",rows['japan']['plant'])
    if mode in ('performance','verified'):
        e("a.visitCity('beijing')")
        p.wait_for_function("a.active&&!a.loading&&a.region.id.endsWith('/beijing')&&s.grounded",timeout=130000)
        rows['shadow']=e("""()=>{
            const st=a.stage, {G,world,T,camera}=st, r=a.region.i, g=world.wedges[r].group
            const site=a.terrain.sites[0], [x,y,z]=site.land
            const angle=site.p.approach??0, dx=Math.cos(angle), dz=Math.sin(angle)
            window.realFrame=a.ctx.atlasFrame
            a.ctx.atlasFrame=()=>true
            const before=G.uSunHeight.value
            const sample=()=>[G.uSunBlend.value,G.uSunHeight.value===before,G.uOldSun.value===before]
            c.setTime(465);c.update(c.weather.time+4);st.climate.draw()
            const start=sample()
            c.update(c.weather.time+.475);st.climate.draw()
            const half=sample()
            c.update(c.weather.time+.5);st.climate.draw()
            const end=sample()
            const current=G.uSunHeight.value
            window.angleShot=([d,h,side])=>{
              st.poseWedges(world.wedges,a.time,false)
              const to=(u,v,w)=>g.localToWorld(new T.Vector3(u,v,w))
              camera.position.copy(to(x+dx*d-dz*side,y+h,z+dz*d+dx*side))
              camera.lookAt(to(site.x,site.y+.31,site.z))
              camera.fov=51;camera.updateProjectionMatrix();st.drawFrame(a.time)
              return G.uSunHeight.value===current&&world.terrain.sunMaps.length===2
            }
            return {start,half,end,slope:world.terrainRenderer.wedges[r].mesh.material.fragmentShader.includes('receiverDepthSlope')}
        }""")
        sh=rows['shadow']
        for label,coords in [('near',[4,.45,0]),('side',[7.5,.57,1.65]),('wide',[20,6,3])]:
            sh[label]=e("v=>angleShot(v)",coords)
            shot('beijing-shade-'+label)
        e("a.ctx.atlasFrame=realFrame;window.angleShot=null;void 0")
        save()
    e("a.home()")
    p.wait_for_timeout(1500)
    rows['home']=e("({active:a.active,frame:!!a.frame,heap:performance.memory.usedJSHeapSize})")
    session.send("HeapProfiler.collectGarbage")
    p.wait_for_timeout(1400)
    session.send("HeapProfiler.collectGarbage")
    rows['home']['settled']=e("evidence()")
    if mode in ('all','release'):
        rows['title']=e("__game.toTitle();evidence()")
        assert rows['title']['regions']==0
    save()
    b.close()
