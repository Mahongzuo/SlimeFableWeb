"""Place every source item through HomeBuilder in an isolated production save, then reload it."""
import functools
import http.server
import json
from pathlib import Path
import subprocess
import threading
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/"qa/evidence"

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass

def run():
    source="""import{studioObjects,studioItemId}from'./src/home/studio/model-catalog.ts'; console.log(JSON.stringify(studioObjects.map(o=>({id:studioItemId(o.id),aquatic:['fish','goose','swan','duck'].includes(o.form)}))))"""
    catalog=json.loads(subprocess.check_output(["node","--import","tsx","--input-type=module","-e",source],cwd=ROOT))
    # Real expanded land and a pond supply deterministic open and aquatic placement sites.
    tiles=[{"id":f"tile_{x}_{z}","gx":x,"gz":z,"theme":"farmland","unlockedAt":1,"blank":True}
           for x in range(-2,1) for z in range(2,5)]
    water={"id":"stock-pond","type":"lake-area","w":1.5,"p":[[-102,147],[-72,147],[-72,169],[-102,169]],"level":.7,"bed":1}
    save={"v":1,"quality":"low","homeClockMinute":810,"homeWeather":"clear","life":{"coins":400,"home":{"creative":True,"expansions":tiles,"strokes":[water]}}}
    seed="Element.prototype.requestPointerLock=()=>Promise.resolve();if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',%s)"%json.dumps(json.dumps(save))
    with http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(ROOT/"dist"))) as server,sync_playwright() as pw:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(channel="chrome",headless=True,args=["--use-gl=angle","--ignore-gpu-blocklist","--enable-webgl","--enable-unsafe-swiftshader"])
        page=browser.new_page(viewport={"width":720,"height":480})
        page.add_init_script(seed)
        errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.goto(f"http://127.0.0.1:{server.server_port}/?perf=1",wait_until="domcontentloaded",timeout=120000)
        def ready():
            page.wait_for_function("window.__game?.builder && window.__slime?.ready",timeout=120000)
            page.evaluate("if(__game.state==='title')__game.start()")
            page.wait_for_function("__game.state==='play' && __slime.latest?.particleCount>0",timeout=120000)
        ready()
        if page.locator("dialog.companion-book[open]").count(): page.keyboard.press("Escape")
        page.keyboard.press("v")
        page.wait_for_function("__game.builder.active",timeout=30000)
        page.evaluate("""() => {
          window.qaDry=[];window.qaWet=[];
          for(let z=147;z<258;z+=7.2)for(let x=-101;x<27;x+=7.2){
            const h=__game.builder.host.ground(x,z),w=__game.builder.host.fluid(x,z);
            if(h===null)continue;
            (w!==null&&w>h+.08?qaWet:qaDry).push([x,h,z]);
          }
        }""")
        result=[]
        for i in range(0,len(catalog),15):
            result.extend(page.evaluate("""items=>{
              const b=__game.builder,records=[];
              for(const item of items){
                b.selectItem(item.id);
                const candidates=item.aquatic?qaWet:qaDry;
                let reason='',placed=false;
                for(let i=0;i<candidates.length;i++){
                  const point=candidates[i];
                  b.ghostPos=point;b.pointerHit=true;
                  const plan=b.propPlan();reason=plan.reason;
                  if(reason)continue;
                  const before=b.props.size;
                  b.clickGround();
                  if(b.props.size!==before+1)throw Error('transaction '+item.id);
                  const row=__game.save.data.life.home.placed.at(-1);
                  if(row.paidShells!==0)throw Error('charged '+item.id);
                  candidates.splice(i,1);records.push({id:row.itemId,key:row.id,x:row.x,z:row.z});placed=true;break;
                }
                if(!placed)throw Error(item.id+' placement '+reason+' (remaining '+candidates.length+')');
              }
              return records;
            }""",catalog[i:i+15]))
        assert len(result)==155
        def loaded():
            page.wait_for_function("""() => {const props=__game.builder.props;
              return props.size===155&&Array.from(props.values()).every(({model})=>model.group.children.some(
                child=>!child.material?.transparent||child.isGroup))}""",timeout=120000)
            return page.evaluate("""async()=>{
              const objects=Array.from(__game.builder.props.values());
              await Promise.all(objects.map(o=>o.model.group.userData.ready));
              return objects.map(o=>{let meshes=0;o.model.group.traverse(n=>{if(n.isMesh)meshes++});
                return [o.data.id,o.data.itemId,meshes,o.data.paidShells];});
            }""")
        first=loaded()
        wallet=page.evaluate("__game.save.data.life.coins")
        page.reload(wait_until="domcontentloaded",timeout=120000)
        ready()
        second=loaded()
        assert sorted(first)==sorted(second) and all(row[2]>0 and row[3]==0 for row in second)
        assert page.evaluate("__game.save.data.life.coins")==wallet and not errors,errors
        OUT.mkdir(exist_ok=True,parents=True)
        (OUT/"home-studio-catalog-save.json").write_text(json.dumps({"count":len(result),"actualTransactions":result,"afterReload":second,"shellsAfter":wallet,"pageErrors":errors},indent=2),encoding="utf-8")
        print(f"{len(result)} production placement transactions, exact instance IDs + models restored after navigation")
        browser.close()
        server.shutdown()

if __name__=="__main__":run()
