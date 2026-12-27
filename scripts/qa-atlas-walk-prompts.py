"""Private browser saves and deterministic replays on the production volume meshes."""
import argparse, json
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('--base', default='http://127.0.0.1:5180')
parser.add_argument('--before', action='store_true')
parser.add_argument('--ui', action='store_true')
parser.add_argument('--island', action='store_true')
parser.add_argument('volumes', nargs='*', type=int)
args = parser.parse_args()
out = Path('qa/evidence/atlas-walk-prompts')
out.mkdir(exist_ok=True, parents=True)
base = args.base.rstrip('/')
init = """Element.prototype.requestPointerLock=()=>Promise.resolve();
localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,quality:'medium',homeWeather:'clear',homeClockMinute:810,
  journey:{marks:['free-start','first/hint/meet']},life:{home:{ranch:{starter:'later'}}}}))"""

replay = """async n=>{
 const {mount}=await import('/atlas/vol'+n+'.js');
 const {world}=await mount(document.querySelector('iframe'),true);
 const people=world.life.movers.filter(m=>m.type===0&&m.name.startsWith('p:'));
 const Nav=world.life.pedestrians.constructor;
 function simulate(movers,ticks,obstacles=[]){
   const nav=new Nav({...world,life:{movers}});
   nav.setExternalActors(movers[0].ctx.i,obstacles);
   const stats=movers.map(()=>({frames:0,travel:0,stopped:0,longest:0,jumps:0,toggles:0,flips:0,maxDelta:0}));
   const poses=movers.map(()=>({}));
   for(let k=0;k<=ticks;k++){
     const t=k/20;
     nav.step(t);
     movers.forEach((m,i)=>{
       const a=stats[i],p=poses[i],{x,z,y,act,hidden}=p;
       nav.sample(m,t,p,true);
       if(p.hidden)return;
       if(!Number.isFinite(p.x+p.z+p.y+p.yaw))throw Error('invalid pose');
       a.frames++;
       if(!k||hidden)return;
       const d=Math.hypot(p.x-x,p.z-z);
       a.travel+=d;a.maxDelta=Math.max(a.maxDelta,d);
       if(d>.38||Math.abs(p.y-y)>.42)a.jumps++;
       if((act===0)!==(p.act===0))a.toggles++;
       if((p.z-z)*a.dz<-.000025||(p.x-x)*a.dx<-.000025)a.flips++;
       if((p.z-z)*a.dz+(p.x-x)*a.dx<-.0001)a.reversals=(a.reversals||0)+1;
       a.dx=p.x-x;a.dz=p.z-z;
       a.stopped=d<.001?a.stopped+1:0;
       a.longest=Math.max(a.longest,a.stopped);
     });
   }
   return stats.map((a,i)=>({frames:a.frames,travel:+a.travel.toFixed(2),idle:a.longest,jumps:a.jumps,
    toggles:a.toggles,flips:a.flips,reversals:a.reversals||0,maxDelta:+a.maxDelta.toFixed(3),x:+poses[i].x.toFixed(2),z:+poses[i].z.toFixed(2)}));
 }
 const rows=[];
 for(let i=0;i<8;i++){
   const all=people.filter(m=>m.ctx.i===i);
   const group=all.filter((m,j)=>j%Math.ceil(all.length/16)===0);
   // Italy and Chongqing have no authored street walkers. Exercise the same solver
   // with test-only walkers on the piazza and the long staircase, respectively.
   if(!all.length){
     const ctx=world.ctx[i], stair=n===3 && i===6;
     if(!stair && !(n===2 && i===2))throw Error('unexpected missing route');
     const path={length:24,closed:false,at(d,p){
       const x=stair?1522:1650+d,z=stair?-156+25*Math.sin(1522/165)+89+d:8;
       Object.assign(p,{x,z,y:stair?7+d*.2/.34:ctx.h(x,z),hx:stair?0:1,hz:stair?1:0,yaw:stair?-Math.PI/2:0});
     }};
     for(let j=0;j<3;j++)group.push({...people[0],ctx,path,speed:1.1,lane:j-1,s0:j*2+1,seed:i+.1*j});
   }
   const s=simulate(group,120);
   rows.push({i,total:all.length,tested:s.length,visible:s.filter(a=>a.frames>0).length,
     moved:s.filter(a=>a.travel>1).length,jumps:s.reduce((v,a)=>v+a.jumps,0),
     maxFlips:Math.max(...s.map(a=>a.flips)),maxToggle:Math.max(...s.map(a=>a.toggles)),
     maxReversals:Math.max(...s.map(a=>a.reversals))});
 }
 const stairs=[];
 if(n===3){
   const routes=[...new Set(people.filter(m=>m.ctx.i===0&&Math.abs(m.path.data[0]-1205)<.1).map(m=>m.path))];
   if(routes.length!==2)throw Error('missing side paths '+routes.length);
   for(const path of routes){
     const m=people.find(p=>p.path===path);
     for(const x of [1212,1286,1370]){
       const group=[-1,0,1].map((lane,i)=>({...m,lane,s0:x-1205-6-i*1.6,speed:1.25,seed:.1*i}));
       const stats=simulate(group,280);
       stairs.push({x,z:path.data[2],stats});
     }
   }
 }
 return {n,rows,stairs};
}"""

def routes(browser,n):
    p=browser.new_page()
    p.add_init_script(init)
    p.route('**/walk-test.html',lambda r:r.fulfill(body='<iframe></iframe>',content_type='text/html'))
    p.goto(base+'/walk-test.html')
    data=p.evaluate(replay,n)
    p.close()
    (out/(('before' if args.before else 'after')+str(n)+'.json')).write_text(json.dumps(data,indent=2))
    print(n,data['rows'],flush=True)
    for r in data['stairs']:
        print(r,flush=True)
    if not args.before:
        assert all(a['x']>r['x']+4 and a['jumps']==0 and a['idle']<15 for r in data['stairs'] for a in r['stats'])
        assert all(r['moved'] and not r['jumps'] and r['maxReversals']<6 for r in data['rows'])

def ui(browser):
    p=browser.new_page(viewport=dict(width=1200,height=760),has_touch=True)
    p.add_init_script(init)
    p.set_default_timeout(200000)
    errors=[]
    p.on('pageerror',lambda e:(print(str(e),flush=True),errors.append(str(e))))
    p.goto(base+('/' if args.island else '/?city=beijing'),wait_until='domcontentloaded')
    wait=p.wait_for_function
    e=p.evaluate
    wait("window.__game?.state==='play' && __slime.ready" if args.island else
         "window.__game?.atlas?.local && !__game.atlas.loading && __slime.ready")
    e("""()=>{
      Object.assign(window,{g:__game,s:__slime,a:__game.atlas});
      window.d=a.local;
      window.lei=d?.workshops.entries.find(v=>v.p.zh==='雷金玉');
      window.bowl=d?.goods.entries.find(v=>v.p.zh==='北京豆汁');
      window.guest=d?.residents.entries[0];
      window.frames=async n=>{while(n-->0)await new Promise(requestAnimationFrame)};
      window.place=async (v,angle=0)=>{
        const {x,y,z}=v;
        a.move([x+Math.sin(angle)*1.65,y+.15,z+Math.cos(angle)*1.65]);
        s.yaw=angle;s.arm=5.3;s.pitch=.32;s.play(false);await frames(24);
      };
      window.measure=()=>{
        const spot=g.focus?.spot,el=document.querySelector('#game-ui .prompt'),r=el.getBoundingClientRect();
        const pin=spot?.promptAnchor?.(),c=g.app.ctx.camera;
        const v=pin&&new g.T.Vector3(...pin).project(c);
        return {id:spot?.id,text:el.innerText,visible:!!r.width,box:[r.left,r.top,r.right,r.bottom],
          cropped:el.classList.contains('prompt-cropped'),
          dx:v&&Math.round(r.x+r.width/2-(v.x+1)*innerWidth/2),dy:v&&Math.round(r.bottom+14-(1-v.y)*innerHeight/2)};
      }
    }""")
    report={'build':e("document.querySelector('script[src*=home-]').src")}
    def shot(name):
        p.screenshot(path=out/(name+'.jpg'),quality=92)
    def measure(name,key,exact=True):
        p.wait_for_timeout(550)
        r=e('measure()')
        print(name,r,flush=True)
        shot(name)
        report[name]=r
        assert r['visible'] and r.get('id')==e(key),r
        l,t,b,h=r['box']
        assert l>=0 and t>=0 and b<=e('innerWidth') and h<=e('innerHeight')
        if exact:
            assert abs(r['dx'])<5 and abs(r['dy'])<5
    if args.island:
        islands(p,measure)
        assert not errors,errors
        (out/'islands.json').write_text(json.dumps(report,indent=2,ensure_ascii=False),encoding='utf8')
        return
    print(report,e('[lei,bowl,guest].map(v=>[v.p.key,v.x,v.y,v.z])'),flush=True)
    e('place(lei,Math.PI)')
    measure('lei','lei.p.key')
    p.keyboard.press('f')
    wait('g.people.panel.open')
    p.keyboard.press('Escape')
    wait('!g.people.panel.open')
    e('place(guest)')
    measure('resident','guest.p.key')
    e('place(bowl)')
    measure('douzhi','bowl.p.key')
    e('async()=>{s.yaw+=.21;await frames(15)}')
    measure('douzhi-turn','bowl.p.key')
    for w,h in [(844,390),(390,844)]:
        p.set_viewport_size(dict(width=w,height=h))
        e('place(bowl)')
        measure('touch-'+str(w),'bowl.p.key',False)
        p.locator('#game-ui .hud-buttons [data-act=guide]:visible').first.tap(timeout=9000)
        wait("a.book.dialog.open && a.book.help")
        p.locator("dialog.wa-book[open] main p").last.scroll_into_view_if_needed()
        p.locator('dialog.wa-book .wa-go').tap()
        wait("!a.book.dialog.open")
        p.keyboard.press('F1')
        wait("a.book.dialog.open && a.book.help")
        p.keyboard.press('F1')
        wait("!a.book.dialog.open && d.spot?.id===bowl.p.key")
    p.locator('#game-ui .prompt').tap(timeout=9000)
    wait('!bowl.model && d.spot?.id!==bowl.p.key')
    p.set_viewport_size(dict(width=1200,height=760))
    e("""async()=>{a.move([1286,3.8,59]);s.yaw=Math.PI/2;s.arm=6;s.pitch=.3;await frames(30)}""")
    shot('stairs')
    (out/'ui.json').write_text(json.dumps(report,indent=2,ensure_ascii=False),encoding='utf8')
    e('a.home()')
    islands(p,measure)
    assert not errors,errors
    (out/'ui.json').write_text(json.dumps(report,indent=2,ensure_ascii=False),encoding='utf8')

def islands(p,measure):
    e,wait=p.evaluate,p.wait_for_function
    later=p.get_by_text('暂时不养',exact=True)
    if later.is_visible():later.click()
    wait('!a.active && g.people.visits.length && g.forms.locations.size===3 && g.forms.available()')
    e("""async()=>{
      for(const [id,pos] of g.forms.locations){
        window.invite='invite-'+id;
        s.teleport([pos[0],pos[1]+.12,pos[2]+1.6]);
        s.yaw=0;s.arm=5.3;s.pitch=.32;s.forward=[0,0,-1];await frames(22);
        if(g.focus?.spot?.id===invite && !measure().cropped)break;
      }}""")
    measure('harbor','invite',False)
    e("""async()=>{
      __app.renderer.setAnimationLoop(null);
      const o=g.oceanAdventure,site=o.islands.outer.find(i=>i.map.id==='atlantis');
      o.enterGate(true,site.map);
      while(o.gateDeadline){o.arriveAtQuay(.035);await new Promise(r=>setTimeout(r,30))}
      for(const v of g.people.visits.filter(v=>v.island==='atlantis').slice(0,6)){
      window.vis=v;
      const [x,y,z]=g.people.position(vis);
      const t=performance.now();
      while(performance.now()-t<12000){
        o.syncSea(x,z);
        if(site.readyAt(x,z) && Math.abs((s.world.support(x,z,y+.25,true)??-99)-y)<1)break;
        await new Promise(r=>setTimeout(r,25));
      }
      g.syncHomeBoxes();
      s.teleport([x,y+.12,z+1.25]);
      s.yaw=0;s.arm=5.3;s.pitch=.32;s.forward=[0,0,-1];
      for(let j=0;j<10;j++){__app.step(.035);await frames(1)}
      g.people.update(performance.now()/1000,.05,true);
      g.interact();
      if(g.focus?.spot?.id==='person-'+vis.id)break;
    }}""")
    measure('island',"'person-'+vis.id",False)


with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    if args.ui or args.island:
        ui(browser)
    else:
        for n in args.volumes or [3,1,2,4,5]:
            routes(browser,n)
    browser.close()
