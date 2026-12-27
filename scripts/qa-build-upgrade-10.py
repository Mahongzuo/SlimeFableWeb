"""Exercise old homes on the production world atlas and planets. Temporary browser storage only."""

import sys, json, os
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path("qa/evidence/build-upgrade/worlds")
sites = json.loads((out / "sites.json").read_text("utf8"))
base = os.environ.get("HOUSE_URL", "http://127.0.0.1:5180/")
save = json.loads((out.parent / "doors/legacy.json").read_text("utf8"))
save["life"]["stars"] = sites["stars"]
save["life"]["home"]["placed"] = []
mode = sys.argv[1]
subset = sys.argv[2:]
with sync_playwright() as pw:
    b = pw.chromium.launch(
        channel="chrome",
        headless=True,
        args=["--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"],
    )
    p = b.new_page(viewport={"width": 1120, "height": 700})
    p.route_web_socket("**/*", lambda ws: None)
    p.set_default_timeout(80000)
    errors = []
    p.on("pageerror", lambda e: (errors.append(str(e)), print("ERROR", e, flush=True)))
    p.add_init_script(
        """Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.locale.v1','zh-CN');
 if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',"""
        + json.dumps(json.dumps(save, ensure_ascii=False))
        + ")"
    )
    e = p.evaluate
    p.goto(base, wait_until="domcontentloaded", timeout=100000)
    p.wait_for_function("window.__slime?.ready&&__game.state==='play'", timeout=190000)
    later = p.get_by_text("暂时不养", exact=True)
    if later.is_visible():
        later.click()
    e(
        """()=>{window.g=__game;window.a=__app;window.s=g.slime;window.life=g.save.data.life;window.v=g.stars;window.at=g.atlas;
 a.renderer.setAnimationLoop(null);window.draw=async(n=2)=>{for(let i=0;i<n;i++){a.step(.034);await new Promise(r=>setTimeout(r,15))}};
 window.enter=async({n,i,id})=>{
 at.book.open();at.book.r=undefined;at.book.v=n;at.book.paint();at.book.dialog.querySelectorAll('.wa-card')[i].click();
 const r=at.book.r;at.book.close();if(r.id!==id)throw Error('catalog '+id+' '+r.id);
 if(at.region?.n!==n) await at.go(r,r.points[0]);else at.enter(r);
 if(at.region!==r)throw Error('travel '+id);
 }
 return draw(4)}"""
    )
    if later.is_visible():
        later.click()
    print(
        "ready",
        e(
            "performance.getEntriesByType('resource').map(t=>t.name.split('/').at(-1)).filter(t=>/^home-.+js$/.test(t))"
        ),
    )

    def shot(name):
        p.screenshot(path=out / (name.replace("/", "-") + ".jpg"), quality=88)

    regions = [
        r
        for r in sites["regions"]
        if not subset or str(r["n"]) in subset or r["id"] in subset
    ]
    if mode == "lots":
        for r in regions:
            e("r=>enter(r)", r)
            pos = e(
                """p=>{
    const t=at.terrain,h=at.local,origin=h.plot??t.sites[0],c=Math.cos(p.yaw),s=Math.sin(p.yaw);
    outer:for(let i=0;i<10000;i++){
     const d=i===0?0:5+Math.pow(i,.66)*2.5;
     const x=origin.x+d*Math.cos(i*2.4),z=origin.z+d*Math.sin(i*2.4),y=t.height(x,z);
     if(!Number.isFinite(y))continue;
     for(const u of [-3.5,0,3.5])for(const w of [-3.5,0,3.5,4.55]){
      const X=x+c*u+s*w,Z=z-s*u+c*w,Y=t.height(X,Z);
      if(Math.abs(Y-y)>.18||(t.water(X,Z)??-Infinity)>Y-.05)continue outer;
     }
     if(h.problem({...p,x,y,z},7,7))continue;
     return {x,y,z};
    }
   }""",
                r["prop"],
            )
            print(r["id"], pos, flush=True)
            if pos:
                (out / ("lot-" + r["id"].replace("/", "-") + ".json")).write_text(
                    json.dumps({**r["prop"], **pos}), encoding="utf8"
                )
        b.close()
        sys.exit()
    if mode == "atlas":
        lots = {}
        for r in regions:
            lots[r["id"]] = json.loads(
                (out / ("lot-" + r["id"].replace("/", "-") + ".json")).read_text("utf8")
            )
        e(
            """async lots=>{
   const db=await new Promise((resolve,reject)=>{const q=indexedDB.open('slimefable.atlas',1);q.onupgradeneeded=()=>q.result.createObjectStore('districts');q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)});
   const tx=db.transaction('districts','readwrite');
   for(const [id,prop] of Object.entries(lots)){
    const key=crypto.randomUUID();at.data.districts[id]=key;
    tx.objectStore('districts').put({home:{...life.home,placed:[prop],expansions:[]},plots:{},harvest:{}},key)
   }
   await new Promise((r,j)=>{tx.oncomplete=r;tx.onabort=j});db.close();g.save.write();
   }""",
            lots,
        )
    else:
        e("async()=>{await v.pad.ready;v.open()}")
    probe = Path("scripts/qa-build-upgrade-10-route.js").read_text("utf8").strip().rstrip(";")
    failed = []
    for loc in (
        regions
        if mode == "atlas"
        else [k for k in sites["stars"] if not subset or k in subset]
    ):
        name = loc["id"] if mode == "atlas" else loc
        print("loading", name, flush=True)
        try:
            if mode == "atlas":
                e("r=>enter(r)", loc)
            else:
                e(
                    """async id=>{v.atlasUI.open(id);const planet=v.atlasUI.g.p;v.atlasUI.action('close');await v.land(planet);
    if(v.phase!=='landing')throw Error(v.phase);v.arrive();await draw(2)}""",
                    name,
                )
            res = e(probe, mode)
            print(name, res, flush=True)
            prefix = mode + "-" + name.replace("/", "-")
            (out / (prefix + ".json")).write_text(
                json.dumps(res, ensure_ascii=False), encoding="utf8"
            )
            if res["issues"]:
                failed.append(name)
            e("draw(9)" if mode == "star" else "draw(4)")
            fluid = e("fluid()")
            if mode == "star" and not fluid[0]:
                e("draw(20)")
                fluid = e("fluid()")
                if not fluid[0]:
                    failed.append(name)
            shot(prefix + "-inside")
            upper = e("upstairs()")
            if not upper["ok"] or upper["issues"]:
                failed.append(name)
            e("draw(5)")
            shot(prefix + "-upper")
            if mode == "star" and name == "sun" and os.environ.get("HOUSE_LAYOUT"):
                for width, height in [(1120, 700), (844, 390), (390, 844)]:
                    p.set_viewport_size({"width": width, "height": height})
                    e("draw(6)")
                    bounds = e("""()=>{
                        const prompt = g.ui.promptEl.getBoundingClientRect();
                        const guide = document.querySelector('.ad-coach').getBoundingClientRect();
                        const overlap = prompt.left < guide.right && prompt.right > guide.left
                          && prompt.top < guide.bottom && prompt.bottom > guide.top;
                        return {prompt:prompt.toJSON(),guide:guide.toJSON(),overlap};
                    }""")
                    print("layout", width, height, bounds, flush=True)
                    shot(f"prompt-{width}-{height}")
                    if bounds["overlap"] or not bounds["prompt"]["width"]:
                        failed.append(name + "-prompt")
                p.set_viewport_size({"width": 1120, "height": 700})
                e("draw(3)")
            e("backDown()")
            print("fluid", fluid, "upper", upper, flush=True)
            e("()=>{window.routeExit();return draw(16)}")
            status = e("window.statusExit()")
            print("exit", name, status, flush=True)
            if not status["ok"]:
                failed.append(name)
            shot(prefix + "-outside")
            if mode == "atlas":
                status["restored"] = e("""()=>{
                  const h=at.local,c=h.clearance;
                  const originals=[...c.original],plants=h.hiddenPlants.slice();
                  c.apply(at.terrain,[]);h.clearHousePlants([]);
                  if (!originals.every(([mesh,original])=>mesh.geometry===original) ||
                      !plants.every(p=>p.run.sorted[p.index]===p.y)) throw Error('restore failed');
                  return [originals.length,plants.length];
                }""")
            (out / (prefix + ".json")).write_text(
                json.dumps(
                    dict(**res, exit=status, upper=upper, fluid=fluid),
                    ensure_ascii=False,
                ),
                encoding="utf8",
            )
        except Exception as exc:
            print("FAIL", name, str(exc)[:680], flush=True)
            failed.append(name)
            if len(failed) >= 4:
                break
    print("finished", failed, errors, flush=True)
    b.close()
    assert not failed and not errors
