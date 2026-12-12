"""Keep existing play tests and their assertions. Redirect their evidence into this card."""
from pathlib import Path
import sys
base=Path(__file__).resolve().parents[1]
mode=sys.argv.pop(1)
entry=base/('qa-'+{'ocean':'archipelago-ecology','stars':'star-life','post':'whale-post','holiday':'glass-fauna','ui':'glass-isles'}[mode]+'.py')
folder=base.parent/'qa/evidence/living-world'/mode
folder.mkdir(parents=True,exist_ok=True)
code=entry.read_text('utf8')
if mode=='ocean':
 code=code.replace("ROOT / 'qa/evidence'","ROOT / 'qa/evidence/living-world/ocean'")
 code=code.replace("    page.goto(base", """    page.on('pageerror',lambda error:print(str(error)[:240],flush=True))
    page.on('response',lambda r:print(r.status,r.url,flush=True) if r.status>=400 else None)
    page.goto(base""").replace("    page.wait_for_function(\"window.__ocean", """    page.wait_for_timeout(12000)
    print(page.evaluate("()=>[window.__game?.state,!!window.__ocean?.ecology,window.__slime?.ready,document.body.innerText.slice(0,180)]"),flush=True)
    page.wait_for_function("window.__ocean""")
 # StreamWarmup drains on rendered frames. Advance the renderer while polling.
 code=code.replace('if(i%13===0)tick();','tick();').replace('return get(id);};',"""const pending=e.active.get(id);console.warn('unready',id,pending?.pending);return {...get(id),pending:pending?.pending,count:pending?.models.length};};""")
 # Let the school finish spawning before taking a turn sample. Reset the QA clock across teleports.
 code=code.replace("    perf['school']=p.evaluate(", """    p.evaluate("()=>{window.t=143;for(let i=0;i<24;i++)e.update(t+=.045,.045,s.position,.76,false)}")
        perf['school']=p.evaluate(""").replace("        assert perf['school']", """        print(perf['school'],flush=True)
        assert perf['school']""")
 # Mainland tiles load through travelTo. Teleporting into an unloaded tile would drop into the sea.
 code=code.replace("    require_animal(p,'triceratops'", """    p.evaluate("()=>{const {x,z}=get('triceratops').point;const m=g.anchors.markers().find(q=>q.island==='cangque'&&q.warp==='main');window.pose=null;o.travelTo(g.anchors.byId(m.id))}")
    p.wait_for_function("()=>{tick();const {x,z}=get('triceratops').point;return !s.inputLock&&o.islands.cangque?.hasTerrain}",timeout=120000)
    require_animal(p,'triceratops'""")
if mode=='post':code=code.replace("qa/evidence/whale-post","qa/evidence/living-world/post")
if mode=='stars':
 code=code.replace('"qa/evidence"','"qa/evidence/living-world/stars"')
 code=code.replace('        for width, height in [(844, 390), (390, 844)]:','''        for j,key in enumerate(e("v.field.sites.filter(site=>site.item?.family>=10).map(s=>s.id)")):
            p.evaluate("key=>jumpSite(key)",key)
            e("v.zoom=3.6;draw(6)")
            shot("resident-"+str(j))
        for width, height in [(844, 390), (390, 844)]:''')
if mode=='holiday':code=code.replace("else 'glass-fauna')","else 'living-world/holiday')")
if mode=='ui':code=code.replace("else 'glass-isles')","else 'living-world/ui')")
exec(compile(code,str(entry),'exec'),dict(__file__=str(entry),__name__="__main__"))
