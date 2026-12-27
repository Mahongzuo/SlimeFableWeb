"""Check each shipped region with its real climate and instance sets."""
import re,json,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path('qa/evidence/seasonal-wildlife/atlas.json')
out.parent.mkdir(exist_ok=True,parents=True)
cities=re.findall(r'world-slices/vol\d+/([\w-]+)',Path('docs/world-atlas/regions.md').read_text(encoding='utf-8'))
assert len(set(cities))==40
rows={};errors=[]
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist','--disable-pointer-lock'])
    p=b.new_page(viewport={'width':720,'height':440},timezone_id='Asia/Shanghai')
    p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
    window.today=Date.parse('2026-12-16T12:00:00+08:00');Date.now=()=>today;
    localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,quality:'low',homeClockMinute:750,homeWeather:'snow',life:{home:{ranch:{starter:'later'}}}}))""")
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto('http://127.0.0.1:5180/',wait_until='domcontentloaded')
    p.wait_for_function("window.__slime?.ready&&__game.state==='play'",timeout=160000)
    if p.locator('[data-entry-later]').is_visible():p.locator('[data-entry-later]').click()
    ev=p.evaluate
    ev("""()=>{window.atlas=__game.atlas;window.c=__app.director;
      window.setWeather=(mo,mode)=>{today=Date.UTC(2026,mo,10,4);c.setTime(750);c.mode=mode;c.update(c.weather.time+480)}
      setWeather(11,'snow');
    }""")
    for city in sys.argv[1:] or cities:
        ev("v=>atlas.visitCity(v)",city)
        p.wait_for_function("v=>atlas.active&&!atlas.loading&&atlas.region?.id.endsWith('/'+v)&&!!atlas.stage.climate?.wildlife",arg=city,timeout=125000)
        rec=ev("""async()=>{const st=atlas.stage,w=st.world;
          const sets=[...w.sets,...w.dynamics].filter(([k])=>/^[ab]:/.test(k));
          const warm=/:(egret|lion|lioness|buffalo|zebu|elephant|giraffe|zebra|wildebeest|hippo|croc|camel|kangaroo|monkey|aardvark|cockatoo|toucan|macaw|ostrich)$/;
          let n=0;
          const tick=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
          const hidden=()=>sets.flatMap(([k,s])=>s.levels.filter(l=>l.run?.mesh.visible&&warm.test(k)).map(()=>k));
          setWeather(11,'snow');await tick();
          const winter=hidden();
          const env=atlas.local?.builder.host.env();
          setWeather(6,'clear');await tick();setWeather(6,'clear');await tick();
          const mismatch=sets.flatMap(([k,s])=>s.levels.filter(l=>warm.test(k)&&l.run&&l.run.mesh.visible!==(l.run.geo.instanceCount>0)).map(()=>k));
          setWeather(6,'snow');await tick();
          const snow=hidden();
          setWeather(11,'snow');await tick();
          return {winter,snow,mismatch,env,importedSpots:atlas.local.builder.ranch.availableEncounters().length,sets:sets.map(([k])=>k)};
        }""")
        rows[city]=rec
        print(city,rec['env'],rec['winter'],rec['snow'],rec['mismatch'],flush=True)
        out.write_text(json.dumps(dict(rows=rows,errors=errors),indent=2))
        assert not rec['winter']+rec['snow']+rec['mismatch'] and rec['env']['season']==3 and rec['env']['hour']==12 and rec['importedSpots']==0
    b.close()
assert not errors,errors
