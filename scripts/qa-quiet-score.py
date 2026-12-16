"""Production audio check. Measure the actual graph, never the OS speakers or microphone."""
from pathlib import Path
import runpy,json,sys
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'qa/evidence/quiet-score'
OUT.mkdir(exist_ok=True,parents=True)
PROBE=runpy.run_path(str(ROOT/'scripts/qa-element-audio.py'))['PROBE']
PROBE+="""
window.songs=[];window.meters=[];
const source=AudioContext.prototype.createMediaElementSource,connect=AudioNode.prototype.connect;
AudioContext.prototype.createMediaElementSource=function(a){
 const b=source.call(this,a);songs.push(a);return b;
};
AudioNode.prototype.connect=function(to,...args){
 if(to===this.context.destination){
   const analyser=this.context.createAnalyser();connect.call(this,analyser);meters.push(analyser);
 }
 return connect.call(this,to,...args);
};
window.peak=async()=>{
 let v=0;
 for(let i=0;i<10;i++){
  await new Promise(r=>setTimeout(r,45));
  for(const m of meters){
   const data=new Float32Array(m.fftSize);m.getFloatTimeDomainData(data);
   for(const a of data)v=Math.max(v,Math.abs(a));
  }
 }
 return v;
};
window.tracks=()=>songs.filter(a=>!a.paused&&a.currentTime>.06).map(a=>decodeURIComponent(a.src.split('/').pop()));
"""
def audition(scene):
    page=browser.new_page(viewport={'width':1050,'height':700},locale='zh-CN')
    page.add_init_script(PROBE)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('response',lambda r:errors.append(r.url) if r.status>=400 and '/audio/' in r.url else None)
    page.set_default_timeout(28000)
    page.goto('http://127.0.0.1:5180/'+('?date=0925' if scene=='home' else 'level.html?id='+scene),wait_until='domcontentloaded')
    e=page.evaluate
    wait=page.wait_for_function
    if scene in ('home','1021-rpg'):
        wait('window.__slime?.ready && '+('__game.state==="play"' if scene=='home' else '__level.phase==="play"'),timeout=200000)
    else:wait('document.documentElement.dataset.page==="level" && document.body.children.length>1')
    page.keyboard.press('k')
    record={}
    def hear(name):
        wait('k=>tracks().some(x=>x.includes(k))',arg=name)
        page.wait_for_timeout(1450)
        volume=e('peak()')
        tracks=e('tracks()')
        print(scene,name,tracks,volume,flush=True)
        assert volume>.0005 and len([x for x in tracks if x.endswith('.mp3')])<=1
        record[name]=[tracks,volume]
    if scene=='home':
        e('window.g=__game;window.s=__slime;window.a=g.sound')
        later=page.get_by_text('暂时不养',exact=True)
        if later.is_visible():later.click()
        hear('凝露')
        wait('decoded.has("dash0.mp3")&&g.forms.available()')
        page.mouse.click(500,350,button='right')
        wait('notes.some(n=>n[0]==="dash0.mp3")')
        assert not e('notes.some(n=>n[0]==="dodge.ogg")')
        page.keyboard.press('2')
        wait('notes.some(n=>n[0]==="shift.mp3")')
        wait("g.forms.locations.has('guardian')")
        e("""async ()=>{const f=g.forms,q=f.locations.get('guardian');
          s.teleport([q[0],s.world.support(q[0],q[2]+2,q[1]+2,true),q[2]+2]);s.yaw=0;s.pitch=.25;
          await f.load('guardian',f.npcs);f.start('guardian',false,'medium')}""")
        wait("g.forms.combat.active")
        hear("tempest")
        e('g.forms.finish(false,g.forms.combat.elapsed)')
        wait("!a.score.live || a.score.live.song!=='tempest'")
        record['islandFight']=True
        e('''()=>{__app.renderer.setAnimationLoop(null);window.land={...a.scene};
            window.route=(island,submerged)=>a.update({...land,island,submerged});
            route(null,false)}''')
        hear('ocean')
        e('route(null,true)')
        hear('deep')
        e('a.travel(true)')
        hear('atlas')
        e('a.travel(true,"stars")')
        hear('stars')
        e('a.encounter("fight")')
        hear('pursuit')
        e('a.encounter("boss")')
        hear('tempest')
        e('a.encounter(null)')
        hear('stars')
        e('a.travel(false);route("home",false)')
        hear('凝露')
        e('''()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});
            document.dispatchEvent(new Event('visibilitychange'))}''')
        wait('a.ctx.state==="suspended"&&tracks().length===0')
        e("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))")
        wait('a.ctx.state==="running"&&tracks().length===1')
        record['resume']=True
        for weight,clip in [('contact','tap'),('heavy','crush'),('block','guard'),('break','shatter')]:
            e("""w=>{s.combatImpact.step(.12);s.combatImpact.hit(w,1,[0,1,0]);s.renderCombat(()=>{});}""",weight)
            wait('f=>notes.some(n=>n[0]===f+".mp3")',arg=clip,timeout=4500)
            page.wait_for_timeout(210)
        record['clips']=sorted(set(e("notes.map(n=>n[0])")))
    elif scene=='1021-rpg':
        hear('pursuit')
        page.mouse.click(500,350,button='right')
        wait('notes.some(n=>n[0]==="dash0.mp3")')
        page.locator('[data-mute]').first.evaluate("b=>b.click()")
        page.wait_for_timeout(650)
        record['muted']=e('peak()')
        assert record['muted']<.001,record
        page.locator('[data-mute]').first.evaluate("b=>b.click()")
        hear('pursuit')
    else:hear('grove' if 'match' in scene else '.mp3')
    assert not errors,errors
    (OUT/(scene+'.json')).write_text(json.dumps(record,ensure_ascii=False,indent=2),encoding='utf8')
    page.close()

with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    failed=[]
    for name in sys.argv[1:] or ['home','1021-rpg','0101-match','0804-2007']:
        try:audition(name)
        except Exception as exc:
            print(name,str(exc)[:600],flush=True);failed.append(name)
            for ctx in browser.contexts:
                for page in ctx.pages:
                    print(page.evaluate('[tracks(),notes.slice(-8),songs.map(x=>[x.src,x.paused,x.readyState,x.error?.message]),document.title]'),flush=True);page.close()
    browser.close()
    assert not failed,failed
