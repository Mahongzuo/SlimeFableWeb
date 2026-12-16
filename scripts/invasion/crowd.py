"""Production scene survey with travel shortcuts. Independent headless context only."""
from pathlib import Path
import sys,json,time,os
from playwright.sync_api import sync_playwright
base=Path('qa/evidence/encounter')
probe=Path('scripts/invasion/contact.js').read_text('utf8')
out=base/os.getenv('ROUND','final')
out.mkdir(parents=True,exist_ok=True)
rows=Path('src/invasion/catalogue.ts').read_text('utf8').split('broods=')[1].split(' as const')[0]
bosses=list(json.loads(rows))[:79]
guests=json.loads(Path('src/invasion/catalogue.ts').read_text('utf8').split('visitors=')[1].split(' as const')[0])
group=sys.argv[1]
ids=sys.argv[2:] or {'isles':['home']+bosses[1:6],'stars':bosses[6:36],'atlas':bosses[36:76],'sea':bosses[76:]}[group]
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
 ctx=None
 failures=[]
 for i,k in enumerate(ids):
    opening=not ctx or (i and i%19==0)
    if opening:
        if ctx:ctx.close()
        ctx=b.new_context(viewport={'width':896,'height':544},has_touch=True)
        ctx.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low',meta:{createdAt:1777777777700},life:{coins:0}}))""")
        p=ctx.new_page();p.set_default_timeout(120000)
        p.on('pageerror',lambda err:print('ERROR',str(err.stack)[:540],flush=True))
        e=p.evaluate;wait=p.wait_for_function
        p.goto(os.getenv('INVASION_URL','http://127.0.0.1:5180/')+('?city='+k if group=='atlas' else '?date=0925'),wait_until='domcontentloaded')
        wait('window.__game?.wild&&__game.state==="play"&&__slime.ready',timeout=145000)
        print("BUILD",e("[...document.scripts].map(q=>q.src).find(q=>q.includes('/home-'))"),flush=True)
        e("""()=>{Object.assign(window,{g:__game,s:__slime,a:__app,w:__game.wild,v:__game.stars,o:__game.oceanAdventure});g.app.director.setTime(810);g.app.director.mode='clear';document.querySelector('dialog[open] [data-action=close]')?.click()}""")
    print('visit',k,flush=True)
    try:
        if group=='atlas':
            if not opening and e('w.place')!=k:
                assert e("k=>g.atlas.visitCity(k)",k),k
            wait("k=>g.atlas.active&&!g.atlas.loading&&w.place===k&&w.arena",arg=k,timeout=115000)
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
                const h=s.world.support(x,z,y+2,true,true);
                if(q){s.atlasMove(q);w.check=0}
                return {site,q,h,bed:o.islands.renderedBed(x,z),water:s.world.fluid(x,z),region:w.place}
            }""",k)
            print('SPOTS',k,result,flush=True)
        if group=='sea':
            e("""k=>{let island;for(let j=0;j<26&&!island;j++){o.syncSea(-800-400*j,2500);island=o.islands.shores.find(i=>i.kind===['sandbar','cape','atoll'].indexOf(k))}
            if(!island)throw Error('No shore');
            o.syncSea(island.x,island.z);const x=island.x+island.r*.66,z=island.z;
            s.teleport([x,s.world.support(x,z,25,true)??2,z]);}""",k)
        if group=='stars':
            e("""async k=>{await v.pad.ready;v.open();v.atlasUI.open(k);const planet=v.atlasUI.g.p;v.atlasUI.action('close');await v.land(planet);v.elapsed=5.99}""",k)
            wait("v.phase==='walk'&&v.field?.wildSite",timeout=55000)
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
            names=e('w.pack.units.map(u=>u.id)')
            assert names[0]==('mantis' if label=='home' else label),names
            hulls={n:json.loads((base/'hulls'/(n+'.json')).read_text()) for n in names}
            # The harbour's red columns occlude a straight approach from the south.
            e("()=>{s.arm=7;s.pitch=.32;v.zoom=7;if(w.place==='cangque'){s.yaw=1.76;s.pitch=.64}}")
            if k=='cangque':p.wait_for_timeout(480)
            e(probe,{'hulls':hulls,'until':69})
            p.screenshot(path=out/(names[0]+'.jpg'),quality=87)
            info=e(probe,{'begin':False})
            (out/(names[0]+'.json')).write_text(json.dumps(info))
            print('MEASURE',names[0],round(info['min'],4),round(info['space'],4),[(z['flips'],z['rapid'],round(z['bob'],2)) for z in info['stats']],info['loss'],flush=True)
            e("""()=>{const hero=w.arena.slime;
              for(const u of w.pack.units)hero.combat.applyHitToTarget(u.t,10000,1,hero.elapsed,()=>{});
              for(let k=0;k<60&&w.fighting;k++)w.battle(1/30);
              if(w.phase!=='tame')throw Error(w.phase);
              w.act();window.sample=null}""")
            print("PASS",names[0],flush=True)
        if group=='stars':e("v.home()")
    except Exception as err:
        failures.append(k)
        print('FAIL',k,str(err)[:160],flush=True)
        try:
            print(e('[w.place,w.phase,w.arena?.center,s.position,w.distance,v.phase,s.inputLock,g.atlas.loading,window.site,w.pack?.units.map(u=>u.actor.id)]'),flush=True)
            p.screenshot(path=out/('inspect-'+k+'.jpg'),quality=88,timeout=8500)
        except:pass
        ctx.close();ctx=None
 b.close()
 if failures:raise SystemExit('Recheck '+', '.join(failures))
