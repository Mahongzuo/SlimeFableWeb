"""Independent headless production check for the home construction studio."""
import argparse
import functools
import json
import threading
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "qa/evidence"

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass

def ready(page):
    page.wait_for_function("window.__slime?.ready && ['play','title'].includes(__game.state)",timeout=150000)
    page.evaluate("if(__game.state==='title') __game.start()")
    page.wait_for_function("__slime.latest?.particleCount>0",timeout=90000)
    page.wait_for_function("__game.state==='play'",timeout=45000)
    if page.locator("dialog.companion-book[open]").count(): page.keyboard.press("Escape")

def tap(page,x,y):
    if args.touch: page.touchscreen.tap(x,y)
    else: page.mouse.click(x,y)

def clear_ground(page):
    return page.evaluate("""()=>{const b=__game.builder,c=__app.ctx.renderer.domElement,r=c.getBoundingClientRect(),cam=__app.camera;
      for(let dz=0;dz<12;dz+=1)for(const dx of [0,-4,4,-8,8]){
        const x=b.camFocus[0]+dx,z=b.camFocus[2]-dz;
        const v=cam.position.clone().set(x,__slime.world.terrain(x,z)??0,z).project(cam);
        const sx=(v.x+1)*r.width/2+r.left,sy=(1-v.y)*r.height/2+r.top;
        if(sx>12&&sy>12&&sx<innerWidth-12&&sy<innerHeight-12&&document.elementFromPoint(sx,sy)===c)return [sx,sy];
      }throw Error('新地块不在可点击画布内')
    }""")

def drag_handle(page,key,dx,dy):
    point=page.evaluate("""key=>{const a=__game.builder.toolsGroup.children.find(o=>o.userData.handle===key);
      const r=__app.ctx.renderer.domElement.getBoundingClientRect(),v=a.position.clone().project(__app.camera);
      return [(v.x+1)*r.width/2+r.x,(1-v.y)*r.height/2+r.y];
    }""",key)
    x,y=point
    page.evaluate("""()=>{window.dragTimes=[];let prev=performance.now();window.dragActive=true;
      const tick=now=>{if(!window.dragActive)return;dragTimes.push(now-prev);prev=now;requestAnimationFrame(tick)};requestAnimationFrame(tick)}""")
    if args.touch:
        session = page.context.new_cdp_session(page)
        session.send("Input.dispatchTouchEvent", {"type":"touchStart","touchPoints":[{"x":x,"y":y}]})
        for step in range(1,19):
            session.send("Input.dispatchTouchEvent", {"type":"touchMove","touchPoints":[{
                "x":x+dx*step/18,"y":y+dy*step/18}]})
        session.send("Input.dispatchTouchEvent", {"type":"touchEnd","touchPoints":[]})
        session.detach()
    else:
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x+dx,y+dy,steps=18)
        page.mouse.up()
    return page.evaluate("""()=>{dragActive=false;const a=dragTimes.slice(1).sort((a,b)=>a-b);return {frames:a.length,p95Ms:a[Math.floor(a.length*.95)]??0}}""")

def flow(page,label):
    dock=page.locator('.build-dock')
    cam=page.evaluate("__game.builder.camFocus.slice()")
    first='tile_-3_0'
    second='tile_-4_0'
    dock.locator(f'[data-slot="{first}"]').click()
    dock.locator(f'[data-slot="{second}"]').click()
    assert page.evaluate("__game.builder.studioState.pending.length")==2
    assert page.evaluate("__game.builder.camFocus.slice()")==cam
    dock.locator('[data-studio=cancelExpand]').click()
    assert page.evaluate("__game.builder.camFocus.slice()")==cam
    assert page.evaluate("__game.save.data.life.home.expansions.length")==0
    dock.locator('[data-cat=expand]').click()
    for key in (first,second):dock.locator(f'[data-slot="{key}"]').click()
    wallet=page.evaluate("__game.save.data.life.coins")
    page.evaluate("__game.save.data.life.coins=0; __game.builder.host.onChange()")
    assert dock.locator('[data-act=confirm-expand]').is_disabled()
    assert not page.evaluate("__game.builder.confirmExpand()")
    assert page.evaluate("__game.save.data.life.coins===0 && __game.save.data.life.home.expansions.length===0")
    page.evaluate("amount=>{__game.save.data.life.coins=amount; __game.builder.host.onChange()}",wallet)
    dock.locator('[data-act=confirm-expand]').click()
    page.wait_for_function("__game.save.data.life.home.expansions.length===2")
    assert page.evaluate("__game.save.data.life.home.expansions.every(t=>t.blank)")
    dock.locator('[data-act=undo]').click()
    assert page.evaluate("__game.save.data.life.coins")==wallet
    assert page.evaluate("__game.save.data.life.home.expansions.length")==0
    dock.locator('[data-act=redo]').click()
    dock.locator('[data-studio=creative]').click()
    search=dock.locator('[data-library-search]')
    search.fill("雪松木屋")
    dock.locator('[data-item=cedar]').click()
    dock.locator('[data-act=collapse]').click()
    page.wait_for_timeout(300)
    x,y=clear_ground(page)
    if args.touch:
        cdp=page.context.new_cdp_session(page)
        fingers=[{"x":x,"y":y},{"x":x+30,"y":y+5}]
        cdp.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":fingers})
        cdp.send("Input.dispatchTouchEvent",{"type":"touchMove","touchPoints":[fingers[0],{"x":x+40,"y":y+12}]})
        cdp.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
        assert page.evaluate("__game.save.data.life.home.placed.length")==0
        x,y=clear_ground(page)
    tap(page,x,y)
    page.wait_for_function("__game.builder.studioState.selection?.itemId==='cedar'",timeout=15000)
    dock.locator('[data-act=collapse]').click()
    drag=[]
    dock.locator('[data-act=collapse]').click()
    drag.append(drag_handle(page,'width1',23,3))
    assert page.evaluate("__game.builder.studioState.selection.width>5.4"), "宽度手柄未生效"
    drag.append(drag_handle(page,'ridge',0,-18))
    assert page.evaluate("Number.isFinite(__game.builder.studioState.selection.ridgeRise)"), "屋脊手柄未生效"
    dock.locator('[data-act=collapse]').click()
    field=dock.locator('[data-studio-field=width]')
    depth=dock.locator('[data-studio-field=depth]').input_value()
    old_width=field.input_value()
    stored_width=page.evaluate("__game.save.data.life.home.placed[0].width")
    def enter(selector,value):
        elem=dock.locator(selector);elem.fill(value);elem.press("Enter")
    enter('[data-studio-field=width]','7')
    assert dock.locator('[data-studio-field=depth]').input_value()==depth
    assert page.evaluate("__game.builder.studioState.selection.width")==7
    enter('[data-studio-field=ridgeRise]','2.5')
    dock.locator('[data-studio-field=wood]').select_option('dark')
    expect=page.evaluate("JSON.stringify(__game.builder.studioState.selection)")
    dock.locator('[data-studio=help]').click()
    assert page.evaluate("__game.state")== 'guide'
    page.locator('.g-close').click()
    assert page.evaluate("JSON.stringify(__game.builder.studioState.selection)")==expect
    page.keyboard.press("F1")
    page.keyboard.press("F1")
    assert page.evaluate("__game.state")=='build'
    page.screenshot(path=OUT/f'home-studio-{label}-edit.jpg',type='jpeg',quality=86)
    dock.locator('[data-act=undo]').click()
    assert page.evaluate("__game.save.data.life.home.placed[0].wood??'cedar'")=='cedar'
    dock.locator('[data-act=undo]').click()
    dock.locator('[data-act=undo]').click()
    assert page.evaluate("__game.save.data.life.home.placed[0].width")==stored_width
    for _ in range(2):
        dock.locator('[data-act=redo]').click()
    dock.locator('[data-act=redo]').click()
    assert page.evaluate("__game.save.data.life.home.placed[0].width")==7
    page.reload(wait_until='domcontentloaded')
    ready(page)
    saved=page.evaluate("__game.save.data.life.home.placed[0]")
    assert saved['width']==7 and saved['wood']=='dark' and saved['paidShells']==0 and saved['ridgeRise']==2.5
    porch={}
    if not args.touch:
        porch=page.evaluate("""()=>{const p=__game.save.data.life.home.placed[0],s=__slime,w=s.world;
          const boxes=__game.builderBoxes.filter(b=>b.name.includes(p.id)),stairs=boxes.filter(b=>b.name.includes('step'));
          if(!stairs.length)throw Error('缺少前廊台阶');
          const far=stairs.reduce((a,b)=>b.max[2]>a.max[2]?b:a);
          const x=(far.min[0]+far.max[0])/2,z=far.max[2]+.9;
          s.teleport([x,w.terrain(x,z)+.15,z]);s.velocity=[0,0,0];s.yaw=0;s.keys.clear();
          let time=__app.ctx.U.uTime.value,onDeck=false,inside=false;
          for(let i=0;i<180;i++){
            if(i>10)s.keys.add('KeyW');s.movement(1/60,time+=1/60);
            onDeck||=s.position[1]>p.y+.4&&s.position[2]>p.z+2&&s.position[2]<p.z+3.4;
            inside||=s.position[2]<p.z+1.75&&s.position[1]>.35+p.y;
            if(inside)break;
          }
          s.keys.clear();return {onDeck,inside,particles:s.latest?.particleCount};
        }""")
        assert porch['onDeck'] and porch['inside'],porch
    return dict(land=2,insufficientFundsPreserved=True,mode="creative",width=[float(old_width),7],depth=depth,saveReload=True,handles=drag,porch=porch)

def run(page, base, label):
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      if(!localStorage.getItem('slimefable.web.save.v1'))
        localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low',homeClockMinute:810,homeWeather:'clear',life:{coins:400}}));""")
    page.goto(base + "/?perf=1", wait_until="domcontentloaded", timeout=150000)
    ready(page)
    page.evaluate("if(window.__perf?.box)__perf.box.style.display='none'")
    page.keyboard.press("v")
    print("V:",page.evaluate("({state:__game.state,buttons:[...document.querySelectorAll('#build-ui [data-cat]')].map(b=>b.dataset.cat)})"),flush=True)
    if page.evaluate("__game.state!=='build'"):
        page.locator('[data-act="quick-menu"]').click(timeout=10000)
        page.locator('[data-act="build"]').click(timeout=10000)
    page.locator("[data-cat=expand]").click()
    page.screenshot(path=OUT/f"home-studio-{label}-map.jpg",type="jpeg",quality=85,timeout=90000)
    frames=page.evaluate("""async()=>{const times=[];let prev=performance.now();for(let i=0;i<45;i++){await new Promise(requestAnimationFrame);const now=performance.now();times.push(now-prev);prev=now}return times.slice(5).sort((a,b)=>a-b)}""")
    report={} if label=="before" else flow(page,label)
    return {"route":report,"viewport":page.viewport_size,"medianMs":frames[len(frames)//2],"p95Ms":frames[int(.95*(len(frames)-1))]}

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--label", default="after")
    parser.add_argument("--dir",type=Path,default=ROOT/"dist")
    parser.add_argument("--size",default="1100x700")
    parser.add_argument("--touch",action="store_true")
    args=parser.parse_args()
    OUT.mkdir(exist_ok=True,parents=True)
    with ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(args.dir))) as server,sync_playwright() as pw:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(channel="chrome",headless=True,args=["--use-gl=angle","--enable-webgl","--ignore-gpu-blocklist","--enable-unsafe-swiftshader"])
        w,h=map(int,args.size.split("x"))
        page=browser.new_page(viewport={"width":w,"height":h},has_touch=args.touch)
        errors=[]
        page.on("pageerror",lambda err:(errors.append(str(err)),print("browser error",err,flush=True)))
        try:
            result=run(page,f"http://127.0.0.1:{server.server_port}",args.label)
        finally:
            server.shutdown()
        result["errors"]=errors
        (OUT/f"home-studio-{args.label}.json").write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf8")
        print(result)
        browser.close()
        server.shutdown()
