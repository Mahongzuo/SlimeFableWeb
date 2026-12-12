"""Fixed disc-local comparison cameras. No interactive windows or desktop controls."""
from pathlib import Path
import os,sys,json,time,re
from playwright.sync_api import sync_playwright
out=Path('qa/evidence/atlas-couture')
out.mkdir(parents=True,exist_ok=True)
mode=sys.argv[1]
base=os.environ.get('STREET_BASE','http://127.0.0.1:5180')
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
 for n in list(map(int,sys.argv[2:])) or range(1,6):
  manifest=next(Path('src/world-atlas/series/world-slices').glob(f'vol0{n}-*/manifest.ts'))
  names=re.findall('regions/([^/]+)/region',manifest.read_text('utf8'))
  p=b.new_page(viewport={'width':1120,'height':700})
  p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
  p.route('**/street-probe',lambda r:r.fulfill(body='<style>html,body,iframe{margin:0;width:100%;height:100%;border:0;overflow:hidden}</style><iframe></iframe>',content_type='text/html'))
  p.on('pageerror',lambda e:print('PAGE',str(e)[:900],flush=True))
  p.on('console',lambda m:print('ERROR',m.text[:1400],flush=True) if m.type=='error' and '404' not in m.text else None)
  if mode=='studio' and 'STREET_STUDIO' in os.environ:
   p.route('**/atlas/vol*.js', lambda r:r.fulfill(path=os.environ['STREET_STUDIO'],content_type='application/javascript'))
  if mode=='before':
   p.route('**/atlas/vol*.js',lambda r:r.fulfill(path=Path(os.environ['TEMP'])/'sf-couture-before-0946'/'atlas'/f'vol{n}.js',content_type='application/javascript'))
  p.goto(base+'/street-probe')
  e=p.evaluate
  start=time.monotonic()
  e("""async n=>{
   const {mount}=await import('/atlas/vol'+n+'.js');
   const st=window.st=await mount(document.querySelector('iframe'),true);
   const {T,world:w}=st;window.w=w;
   window.draw=spec=>document.querySelector('iframe').contentWindow.debugView(spec);
   window.scout=i=>{
    const ctx=w.ctx[i],all=[],cars=[];
    const add=(q,car)=>{if(!q.hidden&&Number.isFinite(q.y)&&Math.abs(q.z)<.396*q.x)(car?cars:all).push(q)};
    const isRoad=s=>/^v:(car|hatch|suv|taxi|camper|rv|bus|bike|cart|rickshaw|farmtractor|safari)$/.test(s);
    draw({w:i,p:[1200,70,0],l:[1300,10,0],t:20});
    for(const m of w.life.movers){
     if(m.ctx!==ctx||(!m.name.startsWith('p:')&&!isRoad(m.name)))continue;
     const q={};if(m.type===0)w.life.pedestrians.sample(m,20,q,true);
     else if(m.type===2)m.pose(20,q);else{m.path.at(m.s0+m.speed*20,q,m.lane);q.y+=m.yOff}
     add({...q,kind:m.name},m.name[0]==='v');
    }
    if(!all.length||!cars.length)for(const [kind,set] of w.sets){
     if(!kind.startsWith('p:')&&!isRoad(kind))continue;
     const v=set.levels[0].run?.sorted;if(!v)continue;
     for(let k=0;k<v.length;k+=12){
      const x=ctx.c*v[k]-ctx.s*v[k+2],z=ctx.s*v[k]+ctx.c*v[k+2];
      if(x>0&&Math.abs(z)<x*.4)add({x,y:v[k+1],z,yaw:v[k+3]-ctx.rot,kind},kind[0]==='v')
     }
    }
    for(const m of ctx.group.children)if(m.userData.atlasTraffic==='road'){
     const {x,y,z}=m.position;add({x,y,z,yaw:m.rotation.y-(n===5?Math.PI/2:0),kind:'road'},true)
    }
    const views=[];
    for(const list of [all,cars]){
     if(!list.length)continue;
     const car=list===cars;
     const score=q=>Math.abs(q.x-1320)/90+Math.abs(q.z)/120+(q.kind==='v:bike'?40:0)+(q.kind==='p:photog'?1:0);
     const {x,y,z,yaw:a,kind}=list.sort((u,v)=>score(u)-score(v))[0];
     const c=Math.cos(a),s=Math.sin(a),d=car?5.6:2.65,h=car?1.83:1.46;
     views.push({p:[x+d*(c*.72+s*.91),y+h,z+d*(c*.91-s*.72)],l:[x,y+(car?.9:1.05),z],w:i,fov:41,t:20,kind,car})
    }
    if(!views.length)views.push({...st.views(i)[0],w:i,t:20,kind:'overview'});
    return views;
   };
  }""",n)
  print('mount',n,round(time.monotonic()-start,2),names,flush=True)
  if mode=='lights':
   spec=json.loads((out/'before-5-chicago.json').read_text())['specs'][-1]
   for night in [False,True]:
    e("""([spec,night])=>{
     const cw=document.querySelector('iframe').contentWindow;
     cw.setNight(night);
     for(let j=0;j<5;j++)draw({...spec,t:20+j/60});
    }""",[spec,night])
    print('lights',night,e('()=>[st.G.uNight.value,w.models.stats]'),flush=True)
    p.screenshot(path=out/('chicago-night.jpg' if night else 'chicago-day.jpg'),quality=90)
   p.close();continue
  if mode=='studio':
   exec(Path('scripts/qa-couture-studio.py').read_text('utf8'))
   p.close();continue
  for i,name in enumerate(names):
   key=f'{n}-{name}'
   old=out/('before-'+key+'.json')
   specs=e("i=>scout(i)",i) if mode=='before' else json.loads(old.read_text())['specs']
   for j,spec in enumerate(specs):
    e("s=>{draw(s);draw(s);draw(s)}",spec)
    p.screenshot(path=out/f'{mode}-{key}-{j}.jpg',quality=90)
   stat=e("""async spec=>{
     const times=[];let last=0;
     draw(spec);
     for(let j=0;j<80;j++){
      let time=await new Promise(requestAnimationFrame);
      if(j>=20)times.push(time-last);
      last=time;st.drawFrame(20+j/90);
     }
     times.sort((a,b)=>a-b);return {p95:times[56],median:times[29],...document.querySelector('iframe').contentWindow.stats(),details:w.models?.stats}
   }""",specs[0])
   print(key,[x['kind'] for x in specs],stat,flush=True)
   (out/f'{mode}-{key}.json').write_text(json.dumps(dict(specs=specs,stat=stat)))
  p.close()
 b.close()
