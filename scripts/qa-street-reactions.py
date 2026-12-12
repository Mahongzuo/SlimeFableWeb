"""Exercise real street bodies, transient effects and recovery in an isolated browser."""
import json, os, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
out = Path('qa/evidence/atlas-street-reactions')
out.mkdir(parents=True, exist_ok=True)
lang = 'en' if 'en' in sys.argv else 'zh'
rows, errors = [], []
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True, args=['--ignore-gpu-blocklist'])
    p = browser.new_page(viewport=dict(width=1152,height=720),has_touch=lang=='en')
    p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
        localStorage.setItem('slimefable.locale.v1','"""+lang+"""');
        localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium',homeClockMinute:860}));""")
    p.on('pageerror',lambda msg: (print(msg,flush=True),errors.append(str(msg))))
    p.on('console',lambda msg: errors.append(msg.text[:500]) if msg.type=='error' and 'Shader Error' in msg.text else None)
    p.goto(os.getenv('ATLAS_BASE','http://127.0.0.1:5304/')+'?city=shanghai',wait_until='domcontentloaded')
    e=p.evaluate
    snap=lambda name:p.screenshot(path=out/(name+'.jpg'),quality=90)
    p.wait_for_function("window.__game?.atlas?.local?.traffic && !__game.atlas.loading && __game.state==='play'",timeout=240000)
    e("""()=>{window.a=__game.atlas;window.s=a.s;window.eventsSeen=[];
       const fn=__game.handleElementAttack.bind(__game);
       __game.handleElementAttack=ev=>{eventsSeen.push([a.time,ev]);fn(ev)};
       const tick=a.tick.bind(a);a.tick=dt=>{if(!window.freeze){if(window.lockTime)a.time-=dt;tick(dt)}};
    }""")
    print('ready',e('[a.region.id,s.mode,typeof a.local.strike]'),flush=True)
    for v in ([3] if lang=='en' else [3,5,4,1,2]):
        if v!=3:
            e("""async v=>{freeze=false;a.book.open();a.book.v=v;a.book.r=undefined;a.book.paint();
                a.book.dialog.querySelectorAll('.wa-card--reg')[v===2?1:0].click();const r=a.book.r;await a.go(r,r.points[0]);}""",v)
        p.wait_for_function("window.__game?.atlas?.local?.traffic && !__game.atlas.loading",timeout=240000)
        e("""()=>{window.h=a.local;window.t=h.traffic;window.r=t.reactions;
          window.mid=b=>b.max.map((n,i)=>(n+b.min[i])/2);
          window.hit=(point,radius=1.8)=>__game.handleElementAttack({origin:point,forward:[1,0,0],shape:'Sphere',exec:'AoE',range:radius,radius,element:1,comboIndex:1,isFinisher:true});
          window.staticActors=[...t.parked.values()].flat();
          window.vehicles=staticActors.filter(b=>/^v:(car|suv|taxi|hatch|bus|camper)$/.test(b.name));
          window.people=staticActors.filter(b=>b.name.startsWith('p:'));
          window.advance=dt=>{a.time+=dt;h.contacts();a.stage.drawFrame(a.time)};
        }""")
        row=e("""()=>({region:a.region.id,static:vehicles.length,people:people.length,mesh:t.roadMeshes.length,walking:t.movers.filter(m=>m.source.name.startsWith('p:')).length,types:[...new Set(t.movers.map(m=>m.source.name))].slice(0,22),ready:!!r})""")
        print(row,flush=True)
        if v==3:
            d=p.locator('dialog.wa-book[open]')
            for w,ht in [(844,390),(390,844)]:
                p.set_viewport_size(dict(width=w,height=ht))
                e('()=>a.book.open()')
                btn=d.get_by_role("button",name="F1 Help" if lang=="en" else "F1 帮助")
                btn.tap() if lang=='en' else btn.click()
                card=d.locator('article').filter(has_text="Optional street play" if lang=='en' else "可选街头互动")
                card.scroll_into_view_if_needed(timeout=5000)
                snap('help-'+lang+str(w))
                assert d.evaluate('el=>el.scrollWidth<=el.clientWidth+2')
                p.keyboard.press('F1')
                assert not e('a.book.help')
                if d.is_visible():p.keyboard.press('Escape')
            p.set_viewport_size(dict(width=1152,height=720))
            p.keyboard.press('F1')
            assert e("a.book.help")
            p.keyboard.press('F1')
            if d.is_visible():p.keyboard.press('Escape')
            if lang=='en':break

        row.update(e("""()=>{window.freeze=true;h.contacts();
           const movers=t.movers.filter(m=>!m.pose.hidden);
           const walk=movers.find(m=>m.source.name.startsWith('p:'));
           const car=movers.filter(m=>/^v:(car|taxi|hatch|suv|bus|camper|rv|safari|tractor|farmtractor)$/.test(m.source.name)).sort((u,v)=>{const closest=m=>Math.min(...people.map(b=>Math.hypot(mid(b)[0]-m.pose.x,mid(b)[2]-m.pose.z)));return closest(u)-closest(v)})[0];
           const mesh=t.roadMeshes.find(m=>m.mesh.visible&&m.source.name==='v:road');
           const at=entry=>{if(!entry)return;
              const p=entry.pose||entry.mesh.position;
              return t.near(a.time,[p.x,p.y,p.z]).find(b=>t.sources.get(b)===entry.source)};
           const dist=(p,q)=>Math.hypot(p[0]-q[0],p[2]-q[2]);
           const ranked=vehicles.map(b=>[b,people.filter(p=>dist(mid(p),mid(b))<8).length]).sort((x,y)=>y[1]-x[1]);
           window.lockTime=true;window.b=at(mesh)||ranked[0]?.[0]||at(car);
           window.ped=at(walk)||people[0];
           window.contact=box=>{
             if(!box)return;
             const p=mid(box),yaw=box.yaw||0,dir=[-Math.sin(yaw),0,-Math.cos(yaw)],lane=(box.max[2]-box.min[2])/2+.85;
             const from=[p[0]-lane*dir[0],box.min[1]+.18,p[2]-lane*dir[2]],delta=dir.map(d=>d*2*lane);
             a.stream(from);s.setDynamicBoxes([]);
             const free=s.world.moveCapsule(from,delta).position;
             s.setDynamicBoxes([box]);const block=s.world.moveCapsule(from,delta).position;
             return [box.name,dist(free,block)];
           };
           const check={person:contact(ped),vehicle:contact(b)};
           if(ped){
              const savedTime=a.time;
              hit(mid(ped),.25);
              const run=r.running.get(t.sources.get(ped));
              if(run){const test=mid(ped);a.time+=.58;
                 const rb=t.near(a.time,test).find(box=>t.sources.get(box)===run.source);
                 check.fled=rb&&dist(test,mid(rb));check.steps=run.path.length;
              }
              a.time+=13;t.near(a.time,mid(ped));check.returned=r.running.size===0;a.time=savedTime;t.near(a.time,mid(ped));
           }
           if(b){
              const [x,,z]=mid(b),yaw=b.yaw||0,lane=(b.max[2]-b.min[2])/2+1;
              const dir=[Math.sin(yaw),0,Math.cos(yaw)];
              window.target=t.sources.get(b);window.first=a.time;
              a.move([x+dir[0]*lane,b.min[1]+.08,z+dir[2]*lane]);s.play(false);s.setElement(1,true);
              s.yaw=yaw;s.pitch=.26;s.arm=5.75;s.currentArm=5.75;s.forward=dir.map(v=>-v);h.contacts();
           }
           freeze=false;
           return check;
        }"""))
        print(row,flush=True)
        if e('!!b'):
            p.wait_for_timeout(650)
            if v==3:
                p.wait_for_timeout(850)
                snap('before')
                e("""()=>{eventsSeen.length=0;const f=h.strike.bind(h);
                  h.strike=ev=>{f(ev);if(r.hidden.size)freeze=true};
                  s.forward=[-Math.sin(s.yaw),0,-Math.cos(s.yaw)]}""")
                p.mouse.click(530,330)
                p.wait_for_timeout(1600)
                row['mouse']=e("()=>({events:eventsSeen.slice(0,3),position:s.position,target:mid(b),hidden:r.hidden.has(target),time:a.time})")
                print(row['mouse'],flush=True)
            row['impact']=e("""()=>{freeze=true;
              if(!r.hidden.has(target)){
                const pose=target.mesh?.position??t.movers.find(m=>m.source===target)?.pose;
                if(pose)b=t.near(a.time,[pose.x,pose.y,pose.z]).find(o=>t.sources.get(o)===target)??b;
                hit(mid(b));
              }
              advance(.225);
              return {hidden:r.hidden.has(target),present:t.near(a.time,mid(b)).some(box=>t.sources.get(box)===target),
                fx:h.effects.pool.map(m=>m.count),fleeing:r.running.size,disabled:target.mesh?.layers.mask};
            }""")
            snap('impact-'+str(v))
            if v==3:
                e('advance(.5)')
                snap('smoke')
            row['restore']=e("""()=>{advance(12.1);
                const pose=target.mesh?.position??t.movers.find(m=>m.source===target)?.pose;
                const restored=t.near(a.time,pose?[pose.x,pose.y,pose.z]:mid(b)).find(o=>t.sources.get(o)===target);
                return {hidden:r.hidden.size,running:r.running.size,fx:h.effects.pool.map(m=>m.count),visible:!!restored}}""")
            if v==3:
                snap('returned')
                e("""()=>{freeze=false;eventsSeen.length=0;a.time=first;
                    const [x,,z]=mid(b),yaw=b.yaw||0,dir=[Math.sin(yaw),0,Math.cos(yaw)],lane=(b.max[2]-b.min[2])/2+1.45;
                    a.move([x+dir[0]*lane,b.min[1]+.08,z+dir[2]*lane]);s.play(false);
                    s.yaw=yaw;s.forward=dir.map(n=>-n);h.contacts()}""")
                p.wait_for_timeout(450)
                p.keyboard.press('e')
                p.wait_for_timeout(2400)
                row['skill']=e('()=>({events:eventsSeen.slice(0,3),hidden:r.hidden.size})')
        if row.get('skill',{}).get('hidden'):
                e("advance(.18)")
                snap('skill')
        print(row,flush=True)
        rows.append(row)
        (out/'results.json').write_text(json.dumps(dict(rows=rows,errors=errors),indent=2),encoding='utf8')
    browser.close()
    assert not errors,errors
    for row in rows:
        assert row['person'][1]>.35 and row['fled']>.3 and row['returned'],row
        assert row.get('vehicle'),row
        if row.get('vehicle'):
            assert row['vehicle'][1]>.35 and row['restore']['visible'],row
            assert row['impact']['hidden'] and not row['impact']['present'] and row['impact']['fx'][0],row
            assert not row['restore']['hidden'] and not any(row['restore']['fx']),row
    print('OK')

