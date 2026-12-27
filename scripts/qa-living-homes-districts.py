"""Place one small house per live atlas district, then read all 40 stored layouts."""
from pathlib import Path
import os
import json,sys,subprocess
from playwright.sync_api import sync_playwright
out=Path('qa/evidence/living-homes')
out.mkdir(parents=True,exist_ok=True)
if len(sys.argv)==1:
 rows=[]
 for i in range(1,6):
  subprocess.run([sys.executable,'-X','utf8','-u',__file__,str(i)],check=True)
  rows.extend(json.loads((out/f'districts-{i}.json').read_text(encoding='utf8')))
  (out/'districts.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding='utf8')
 assert len(set(r['district'] for r in rows))==40
 sys.exit(0)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':1280,'height':820})
 p.route_web_socket('**/*',lambda ws:None)
 p.set_default_timeout(60000)
 p.on("console",lambda m:print(m.text[:350],flush=True) if m.type=='error' else None)
 errors=[]
 p.on('pageerror',lambda e:(errors.append(str(e)),print('ERROR',e,flush=True)))
 p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.locale.v1','zh-CN');
 if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low',homeWeather:'clear',homeClockMinute:700}))""")
 e=p.evaluate
 def start():
  p.goto(os.environ.get('HOUSE_URL','http://127.0.0.1:5180/'),wait_until='domcontentloaded',timeout=100000)
  p.wait_for_function("window.__slime?.ready&&__game.state==='play'",timeout=190000)
  later=p.get_by_text('暂时不养',exact=True)
  if later.is_visible():later.click()
  e("""()=>{window.g=__game;window.a=__app;window.s=g.slime;window.life=g.save.data.life;window.v=g.stars;window.at=g.atlas;
    window.draw=async(n=3)=>{for(let i=0;i<n;i++){a.step(.034);await new Promise(r=>setTimeout(r,15))}}}""")
 def shot(name):p.screenshot(path=out/(name+'.jpg'),quality=90)
 start()
 e("a.renderer.setAnimationLoop(null)")
 results=[]
 for v in [int(sys.argv[1])]:
  for i in range(8):
   row=e("""async([v,i])=>{
    at.book.open();at.book.r=undefined;at.book.v=v;at.book.paint();
    at.book.dialog.querySelectorAll('.wa-card')[i].click();
    const r=at.book.r;at.book.close();
    if(!i)await at.go(r,r.points.find(p=>p.kind==='main'));
    else {at.enter(r);at.move(at.terrain.sites[0].land)}
    if(!at.active||at.region!==r)throw Error('Missing stage '+v+'-'+i+' '+r.id+' '+at.active+' '+at.loading+' '+g.forms.busy);
    const t=at.terrain,l=at.local,b=l.builder;
    l.toggle();l.life.home.creative=true;b.studioAction('house');
    const w=b.workshop;
    Object.assign(w.d,{width:3,depth:3,porch:false,partition:0,draft:{version:1,levels:{0:{rooms:[],walls:[],changes:{},blank:true,paint:2}}}});
    const site=t.sites[0];w.pos.set(site.x,t.height(site.x,site.z),site.z);
    const blocked=w.issue();
    if(!blocked)throw Error('Landmark open to building');
    for(let k=0;k<3000;k++){
     const x=site.x+Math.cos(k*2.4)*(.33*k+11),z=site.z+Math.sin(k*2.4)*(.33*k+11);
     w.pos.set(x,t.height(x,z),z);
     if(w.issue())continue;
     w.action('confirm');
     const id=l.data.home.placed.at(-1).id;
     l.toggle();
     return {district:r.id,x,z,id,blocked}
    }
    throw Error('No valid site in '+r.id);
   }""",[v,i])
   print(v,i,row,flush=True)
   results.append(row)

 p.wait_for_function("Object.keys(g.save.data.worldAtlas.districts).length===8")
 e("at.home()")
 start()
 stored=e("""async(results)=>{
   const db=await new Promise(r=>{const q=indexedDB.open('slimefable.atlas',1);q.onsuccess=()=>r(q.result)});
   const ids=g.save.data.worldAtlas.districts;
   return Promise.all(results.map(async d=>{
    const data=await new Promise(r=>{const q=db.transaction('districts').objectStore('districts').get(ids[d.district]);q.onsuccess=()=>r(q.result)});
    const site=data.home.placed.find(t=>t.id===d.id);
    return site?.house?.design.draft?.levels[0].paint===2 && site.house.design.width===3 && site.x===d.x && site.z===d.z && site.paidShells===0;
   }))
 }""",results)
 print('district saves',sum(stored),flush=True)
 assert all(stored) and len(stored)==8 and not errors
 for row in results:row['reloaded']=True
 (out/f'districts-{v}.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf8')
 b.close()
