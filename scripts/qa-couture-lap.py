"""Interleaved same-machine frames. Both imported discs are idle except during their measured lap."""
import os,time,json,sys,statistics
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path("qa/evidence/atlas-couture")
base=os.environ.get("STREET_BASE","http://127.0.0.1:5304")
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome",headless=True,args=['--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'])
 for n in list(map(int,sys.argv[1:])) or range(1,6):
  p=b.new_page(viewport={'width':1120,'height':700})
  p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
  p.route("**/street-probe",lambda r:r.fulfill(body='<style>body,iframe{margin:0;width:100%;height:100%;overflow:hidden;border:none;position:absolute;inset:0}</style><iframe></iframe><iframe></iframe>',content_type='text/html'))
  p.route("**/old.js",lambda r:r.fulfill(path=Path(os.environ['TEMP'])/'sf-couture-before-0946'/'atlas'/f'vol{n}.js',content_type='application/javascript'))
  p.on('pageerror',lambda msg:print('PAGE',str(msg)[:700]))
  p.on('console',lambda msg:print('SHADER',msg.text[:950]) if msg.type=='error' else None)
  p.goto(base+'/street-probe')
  e=p.evaluate
  e("""async n=>{
   const frames=[...document.querySelectorAll('iframe')];
   const stages=[];
   for(const [i,url] of ['/old.js','/atlas/vol'+n+'.js'].entries()){
    const {mount}=await import(url);stages.push(await mount(frames[i],true))
   }
   window.shot=(i,spec)=>{
    frames[i].style.zIndex=2;frames[1-i].style.zIndex=1;
    for(let j=0;j<2;j++)frames[i].contentWindow.debugView(spec);
   }
   window.lap=async (i,spec)=>{
    const st=stages[i],cam=st.camera;
    shot(i,spec);
    const origin=cam.position.clone(),side=new st.T.Vector3().setFromMatrixColumn(cam.matrixWorld,0);
    const samples=[];let prev;
    for(let j=0;j<101;j++){
     const now=await new Promise(requestAnimationFrame);
     if(j>20)samples.push(now-prev);
     prev=now;
     cam.position.copy(origin).addScaledVector(side,Math.sin(j/26)*.82);
     st.drawFrame(20+j/60)
    }
    samples.sort((a,b)=>a-b);
    return {p95:+samples[75].toFixed(2),p50:+samples[39].toFixed(2),calls:st.renderer.info.render.calls,stats:st.world.models?.stats}
   }
  }""",n)
  specs=sorted([(s.stem[7:],json.loads(s.read_text())['specs']) for s in out.glob(f'before-{n}-*.json')],key=lambda x:x[1][0]['w'])
  print('ready',n,flush=True)
  for j,(key,cams) in enumerate(specs):
   if os.environ.get('RECHECK'):
    if key in os.environ['RECHECK'].split(','):
     pairs=[]
     for repeat in range(5):
      report=[None,None]
      for idx in [repeat%2,1-repeat%2]:report[idx]=e('args=>lap(...args)',[idx,cams[0]])
      pairs.append([q['p95'] for q in report])
     print('Five repeated pairs',key,pairs,[statistics.median(s) for s in zip(*pairs)],flush=True)
     (out/f'repeat-{key}.json').write_text(json.dumps(pairs))
    continue
   for k,spec in enumerate(cams):
    e('spec=>shot(1,spec)',spec)
    p.screenshot(path=out/f'final-{key}-{k}.jpg',quality=90)
   if not os.environ.get('ALL_LAPS') and j not in [0,2,5] and n!=1:continue
   report=[None,None]
   for idx in [j%2,1-j%2]:report[idx]=e('args=>lap(...args)',[idx,cams[0]])
   delta=round(100*(report[1]['p95']/report[0]['p95']-1),1)
   print(key,report,delta,flush=True)
   (out/f'lap-{key}.json').write_text(json.dumps(dict(old=report[0],new=report[1],difference=delta)))
  p.close()
 b.close()

