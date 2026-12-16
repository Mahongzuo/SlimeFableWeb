"""Production scene survey with travel shortcuts. Independent headless context only."""
from pathlib import Path
import sys,json,time,os
cycle_only=os.getenv("INVASION_CYCLE")=="1"
from playwright.sync_api import sync_playwright
out=Path('qa/evidence/invasion')
ranking=os.getenv('INVASION_TIERS')=='1'
if ranking:
    out=out/'difficulty'
    out.mkdir(exist_ok=True)
rows=Path('src/invasion/catalogue.ts').read_text('utf8').split('broods=')[1].split(' as const')[0]
bosses=list(json.loads(rows))[:79]
guests=json.loads(Path('src/invasion/catalogue.ts').read_text('utf8').split('visitors=')[1].split(' as const')[0])
group=sys.argv[1]
ids=sys.argv[2:] or {'isles':['home']+bosses[1:6],'stars':bosses[6:36],'atlas':bosses[36:76],'sea':bosses[76:]}[group]
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
 ctx=None
 for i,k in enumerate(ids):
    if not ctx or (i and i%9==0):
        if ctx:ctx.close()
        ctx=b.new_context(viewport={'width':1000,'height':628},has_touch=True)
        ctx.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low',meta:{createdAt:1777777777700},life:{coins:0}}))""")
        p=ctx.new_page();p.set_default_timeout(120000)
        p.on('pageerror',lambda err:print('ERROR',str(err.stack)[:540],flush=True))
        e=p.evaluate;wait=p.wait_for_function
        p.goto(os.getenv('INVASION_URL','http://127.0.0.1:5180/')+'?date=0925',wait_until='domcontentloaded')
        wait('window.__game?.wild&&__game.state==="play"&&__slime.ready',timeout=145000)
        e("""()=>{Object.assign(window,{g:__game,s:__slime,a:__app,w:__game.wild,v:__game.stars,o:__game.oceanAdventure});g.app.director.setTime(810);g.app.director.mode='clear';document.querySelector('dialog[open] [data-action=close]')?.click()}""")
    print('visit',k,flush=True)
    try:
        if group=='atlas':
            e("k=>g.atlas.visitCity(k)",k)
            wait("k=>g.atlas.active&&!g.atlas.loading&&w.place===k&&w.arena",arg=k)
            if cycle_only:
                points=e("""()=>{
                    const saved=Date.now,points=[];
                    try{
                        for(let j=0;j<3;j++){
                            Date.now=()=>Date.UTC(2026,11,12+j,3,0,0);
                            w.frame(.02,w.place,g.forms);
                            if(!w.arena.center.some(Boolean))throw Error("No physical landing");
                            points.push(w.arena.center.slice());
                        }
                    } finally {Date.now=saved}
                    return points
                }""")
                print('ROTATION',k,json.dumps(points),flush=True)
                continue
        if group=='isles': 
            e("""async k=>{
               const m=w.markers().find(q=>q.id==='wild-'+k),[x,y,z]=m.position;window.site=m.position;
               s.teleport([x,y+.35,z]);
               if(k==='home')return;
               for(let t=0;t<650;t++){
                 o.syncSea(x,z);
                 const q=w.clearSpot(s,x,z,y);
                 if(t>12&&q)break;
                 if(t%7===2)s.teleport([x,y+.35,z]);
                 await new Promise(r=>setTimeout(r,30));
               }
            }""",k)
            result=e("""k=>{const [x,y,z]=site;
                let q=w.clearSpot(s,x,z,y);
                let coords=[];
                for(let j=0;j<148&&coords.length<4;j++){
                  const r=Math.sqrt(j)*4,xx=x+r*Math.sin(j*2.4),zz=z+r*Math.cos(j*2.4);
                  const yy=s.world.support(xx,zz,y+2.1,true,true);
                  if(yy==null||yy<0||coords.some(p=>Math.hypot(p[0]-xx,p[2]-zz)<12))continue;
                  const point=w.clearSpot(s,xx,zz,yy);
                  if(point&&coords.every(p=>Math.hypot(p[0]-point[0],p[2]-point[2])>11))coords.push(point);
                }
                const h=s.world.support(x,z,y+2,true,true);
                if(!q&&coords.length)q=coords[0];
                if(q){s.atlasMove(q);w.check=0}
                return {site,q,h,coords,bed:o.islands.renderedBed(x,z),water:s.world.fluid(x,z),region:w.place}
            }""",k)
            print('SPOTS',k,result,flush=True)
            if cycle_only:
                wait("k=>w.place===k&&w.arena?.center.some(Boolean)",arg=k,timeout=20000)
                points=e("""()=>{
                    const saved=Date.now,points=[];
                    try{
                        for(let j=0;j<3;j++){
                            Date.now=()=>Date.UTC(2026,11,12+j,3,0,0);
                            w.frame(.02,w.place,g.forms);
                            const [x,y,z]=w.arena.center;
                            if(!w.arena.center.some(Boolean)||Math.abs(s.world.support(x,z,y+1.75,true)-y)>.15)throw Error('Invalid support');
                            points.push([x,y,z]);
                        }
                    }finally{Date.now=saved}
                    return points
                }""")
                print('ROTATION',k,json.dumps(points),flush=True)
                continue
        if group=='sea':
            e("""k=>{let island;for(let j=0;j<26&&!island;j++){o.syncSea(-800-400*j,2500);island=o.islands.shores.find(i=>i.kind===['sandbar','cape','atoll'].indexOf(k))}
            if(!island)throw Error('No shore');
            o.syncSea(island.x,island.z);const x=island.x+island.r*.66,z=island.z;
            s.teleport([x,s.world.support(x,z,25,true)??2,z]);}""",k)
        if group=='stars':
            e("""async k=>{await v.pad.ready;v.open();v.atlasUI.open(k);const planet=v.atlasUI.g.p;v.atlasUI.action('close');await v.land(planet);v.elapsed=5.99}""",k)
            wait("v.phase==='walk'&&v.field?.wildSite",timeout=55000)
            if cycle_only:
                points=e("""()=>{
                    const saved=Date.now,points=[];
                    try{
                       for(let j=0;j<3;j++){
                          Date.now=()=>Date.UTC(2026,11,12+j,3,0,0);
                          v.field.planWild();points.push(v.field.wildSite.n)
                       }
                    }finally{Date.now=saved}
                    v.home();return points
                }""")
                print('ROTATION',k,json.dumps(points),flush=True)
                continue
            e("""()=>{const q=v.field.wildSite.n,n=v.walker.n.clone().fromArray(q);v.walker.reset(n);v.field.fight.anchor();v.walker.reset(v.field.fight.normal(0,3.4));v.zoom=4;v.pitch=.2;v.yaw=0}""")
        else:
            wait('k=>w.place===k&&w.arena?.center.some(Boolean)',arg=k,timeout=8500)
            e("""()=>{const [x,y,z]=w.arena.center;if(g.atlas.active)g.atlas.stream([x,y,z]);
              const point=w.clearSpot(s,x,z,y)??[x,y,z];w.check=0;
              const [X,Y,Z]=point,near=[X,s.world.support(X,Z+3,Y+1,true)??Y,Z+3];
              if(g.atlas.active)g.atlas.move(near);else s.teleport(near);s.yaw=0;s.pitch=.21;s.arm=5}""")
        wait('k=>w.place===k&&w.canAct&&w.pack.units.every(u=>u.actor.model&&u.actor.id===u.id)',arg=k,timeout=20500)
        assert e("w.phase==='watch'&&!w.pet")
        guest=guests.get('mantis' if k=='home' else k)
        for label in ([k,guest] if guest else [k]):
            if label==guest:
                wait("id=>w.arena.boss===id&&w.canAct&&w.pack.units.every(u=>u.actor.id===u.id&&u.actor.model)",arg=guest,timeout=25000)
                p.locator('[data-wild=swap]').tap(timeout=8000)
                wait("id=>w.arena.boss!==id&&w.canAct",arg=guest)
                p.locator('[data-wild=swap]').tap(timeout=8000)
                wait("id=>w.arena.boss===id&&w.canAct&&w.pack.units.every(u=>u.actor.id===u.id&&u.actor.model)",arg=guest,timeout=25000)
            p.wait_for_timeout(220)
            p.screenshot(path=out/('survey-'+label+'.jpg'),quality=88)
            e("window.currentBoss=w.arena.boss")
            p.keyboard.press('f')
            wait("w.phase==='scouts'",timeout=8500)
            e("w.lose();w.act()")
            wait("w.phase==='scouts'",timeout=8000)
            for phase in ['boss','tame']:
                e("""()=>w.pack.units.filter(u=>(!u.major||w.phase==='boss')&&w.arena.slime.combat.targets.includes(u.t)).forEach(u=>w.arena.slime.combat.applyHitToTarget(u.t,10000,1,w.arena.slime.elapsed,()=>{}))""")
                wait("t=>w.phase===t",arg=phase,timeout=8500)
                if ranking and phase=='boss':
                    hp=e("w.pack.units[0].t.maxHealth")
                    rank=[2650,3500,4300,5250,6300].index(hp)+1
                    assert e("w.title(currentBoss).split('★').length-1")==rank
                    print("RANK",label,rank,flush=True)
                    if rank==5:
                        for state,ratio,first in [('chain',.64,4),('rage',.32,6)]:
                            e("r=>{const u=w.pack.units[0];u.clearSpell();u.cd=0;u.t.health=u.t.maxHealth*r}",ratio)
                            wait("([s,n])=>{const u=w.pack.units[0];return u.phase===s&&u.spell?.k===n&&u.spell.time>.12}",arg=[state,first],timeout=6000)
                            p.screenshot(path=out/(label+'-'+state+'.jpg'),quality=92)
                            if state=='chain':
                                wait("w.pack.units[0].spell?.k===3",timeout=6500)
                        print("ELITE",label,flush=True)
            p.locator('[data-wild=go]').tap(timeout=8500)
            wait("w.phase==='watch'&&!w.pet&&w.book.pages[currentBoss]?.level===1",timeout=8500)
            e("w.book.chosen=currentBoss")
            p.keyboard.press('y');wait('w.pet?.actor.model',timeout=6000)
            p.keyboard.press('y');assert e('!w.pet')
            print('PASS',label,e('[w.arena.center,w.place,currentBoss]'),flush=True)
        if group=='stars':e("v.home()")
    except Exception as err:
        print('FAIL',k,str(err)[:160],flush=True)
        try:
            print(e('[w.place,w.phase,w.arena?.center,s.position,w.distance,v.phase,s.inputLock,g.atlas.loading,window.site,w.pack?.units.map(u=>u.actor.id)]'),flush=True)
            p.screenshot(path=out/('inspect-'+k+'.jpg'),quality=88,timeout=8500)
        except:pass
        if group!="isles":ctx.close();ctx=None
 b.close()
