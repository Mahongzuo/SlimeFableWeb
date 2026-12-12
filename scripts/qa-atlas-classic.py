"""Headless checks on the production atlas. The driver moves using the game's inputs."""
import json
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

failures=[]
volume=next((v for v in ('02','04') if v in sys.argv),'01')
out = Path("qa/evidence/classic-games" if volume=='01' else "qa/evidence/atlas-final-volumes")
out.mkdir(exist_ok=True, parents=True)
slugs = "japan egypt iceland brazil usa india australia kenya".split()
if volume=='02': slugs="china france italy peru switzerland greece turkey mexico".split()
if volume=='04': slugs="united-kingdom spain morocco norway uae thailand indonesia new-zealand".split()
selected = [s for s in slugs if s in sys.argv] or slugs
touch = "touch" in sys.argv
survey = "survey" in sys.argv
base = os.getenv("ATLAS_BASE", "http://127.0.0.1:5180/")
driver = r"""touch=>{
const original=a.ctx.atlasFrame, draw=a.stage.drawFrame, keys=new Set(), points=c.pts, slug=c.course.slug;
let count=0,prev=-1,local=0,launched=false, recall=0,waterJump=false,returnWet=false,active=true,previousProbe=null,detour=0;
window.routeTimeout=false;
window.walked=[];
const pressed=(key,on)=>{if(on===keys.has(key))return;on?keys.add(key):keys.delete(key);
window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code:key,key:key==='Space'?' ':key.slice(-1).toLowerCase(),bubbles:true}));
};
const stop=()=>{active=false;for(const k of [...keys])pressed(k,false);s.setGardenWalk(null);a.ctx.atlasFrame=original;a.stage.drawFrame=draw;};
window.stopRoute=stop;
const decide=()=>{

const p=s.position, step=c.step, O=c.toys.entrance.position.toArray(), d=q=>Math.hypot(q[0]-p[0],q[2]-p[2]), offset=(q,x,z)=>[q[0]+x,q[1],q[2]+z];
const last=walked.at(-1);
if(!last || d(last.position)>1 || last.step!==step || last.state!==c.state){
  walked.push({position:p.map(v=>+v.toFixed(2)),state:c.state,step,swimming:s.swimming,spread:+s.spread.toFixed(2)});
}
if(step!==prev){local=0;prev=step;launched=false;}local++;count++;
let q=O,flat=false,jump=false,cast=false,r=0.22;
if(c.state!=='outside'){
if(c.scenic){
 const stage=c.scenic.course.stations[step], dest=points[step];
 q=dest;
 if(stage.motion==='jump')jump=d(q)<1 && s.grounded && local%12<5;
 if(stage.motion==='stamp')flat=d(q)<1.1;
 if(stage.motion==='turn'){
   const dx=p[0]-dest[0],dz=p[2]-dest[2],ang=Math.atan2(dz,dx)+(d(dest)<2.4?.48:0);
   q=offset(dest,1.65*Math.cos(ang),1.65*Math.sin(ang));
 }
 if(stage.motion==='push'){
   const tail=offset(dest,c.scenic.amount*3.4-.81,0);
   if(d(tail)<.46)launched=true;
   q=launched?offset(dest,3.7,0):tail;
 }
}
if(slug==='japan'){const f=c.toys.nodes[0].position,end=points[step+1],dx=end[0]-f.x,dz=end[2]-f.z,h=Math.hypot(dx,dz)||1;const ux=dx/h,uz=dz/h,bx=f.x-1.45*ux,bz=f.z-1.45*uz;const side=(p[0]-f.x)*(-uz)+(p[2]-f.z)*ux;const behind=(f.x-p[0])*ux+(f.z-p[2])*uz;q=behind>0 && Math.abs(side)<.35?[f.x+ux*.7,f.y,f.z+uz*.7]:[bx,f.y,bz];}
if(slug==='egypt'){q=step<2?offset(points[step],1.15,0):points[2];flat=step<2;jump=step===2 && d(q)<1.6 && s.grounded && local%12<4;}
if(slug==='iceland'){q=c.fired?points[step+1]:points[step];flat=!c.fired && d(q)<1.1 && c.charge<.99;
  if(flat)q=p;
  if(!c.fired && !flat && count%24===0){
    if(previousProbe && d(previousProbe)<.14 && d(q)>1.1)detour=14;
    previousProbe=[...p];
  }
  if(detour>0 && !c.fired && !flat){q=offset(q,0,2.8);detour--;}}
if(slug==='brazil'){q=offset(O,0,[0,1.8,-1.8,.9,-.9][c.shot%5]);flat=true;}
if(slug==='usa'){q=points[step];if(step===2){if(waterJump && s.grounded && !s.swimming){waterJump=false;returnWet=true;}
if(returnWet){q=offset(points[2],0,-7);if(s.swimming && d(q)<.8)returnWet=false;}
else if(p[0]<q[0]-.6 && !waterJump)q=offset(points[2],0,-11);
else if(s.swimming && d(q)<6.25){jump=true;waterJump=true;}}}
if(slug==='india'){const first=points[step*2];if(!launched && d(first)<.65){cast=true;launched=true;recall=0;}q=launched?points[step*2+1]:first; if(step===1 && local<12 && !launched)recall=1;else recall=0;}
if(slug==='australia'){q=points[[0,1,2,1,0,2][step]];jump=s.grounded && d(q)<.65 && local%14<5;}
if(slug==='kenya'){q=points[Number(step===3)];jump=s.grounded && d(q)<.75 && local%14<5;}
}
const dx=q[0]-p[0],dz=q[2]-p[2],h=Math.hypot(dx,dz);
if(h>.05)s.yaw=Math.atan2(-dx,-dz);
return {walk:h>r,flat,jump,cast,recall:!!recall};};
if(touch){window.decide=decide;return;}
a.ctx.atlasFrame=dt=>{if(!active)return original(dt);for(let sub=0;sub<5 && c.state!=='done';sub++){
const {walk,flat,jump,cast,recall:collect}=decide();pressed('KeyW',walk);
pressed('KeyC',flat);pressed('Space',jump);pressed('KeyG',cast);pressed('KeyX',collect);recall=0;
a.stage.drawFrame=sub===4?draw:()=>{};original(1/30);if(count>2800){window.routeTimeout=true;stop();break;}
}
a.stage.drawFrame=draw;return true;
}; }
"""

def install_touch(page,driver):
    page.evaluate(driver, True)

def drive_touch(page):
    # CDP sends real simultaneous contacts to Chromium's hit-tested controls.
    cdp=page.context.new_cdp_session(page)
    active={}
    ticks=0
    while ticks<1800:
        data=page.evaluate("""()=>{if(c.state==='done')return null;
          const d=window.decide(), visible=q=>[...document.querySelectorAll(q)].filter(b=>b.offsetWidth&&b.offsetHeight);
          const pads=visible('.form-stick'), pad=pads.find(b=>b.classList.contains('wa-water-pad'))??pads[0];
          const buttons=visible('.wa-flight-touch button');
          function pos(b,dy=0){if(!b)return;const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height*(.5+dy)];}
          return {walk:d.walk?pos(pad,-.34):null,jump:d.jump?pos(buttons.find(b=>b.dataset.key==='Space')):null,
            flat:d.flat?pos(buttons.find(b=>b.textContent==='Flatten')):null,
            cast:d.cast?pos(buttons.find(b=>b.textContent==='Clone')):null,recall:d.recall?pos(buttons.find(b=>b.textContent==='Recall')):null};}""")
        if data is None:
            break
        wanted={key:dict(x=pt[0],y=pt[1],id=n+1) for n,(key,pt) in enumerate(data.items()) if pt}
        removed=active.keys()-wanted.keys()
        if removed:
            cdp.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
            active={}
        if wanted:
            kind='touchStart' if wanted.keys()-active.keys() else 'touchMove'
            cdp.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=list(wanted.values())))
        active=wanted
        page.wait_for_timeout(16)
        ticks+=1
        if ticks%400==0: print('route',page.evaluate('[c.course.slug,c.state,c.step,s.position]'),flush=True)
    if active:
        cdp.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
    page.evaluate("window.routeTimeout=c.state!=='done'")

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
    page = browser.new_page(viewport={"width": 860, "height": 520}, has_touch=touch, is_mobile=touch)
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.web.save.v1',localStorage.getItem('slimefable.web.save.v1') || JSON.stringify({v:1,quality:'medium'}));""")
    if touch:
        page.add_init_script("localStorage.setItem('slimefable.locale.v1','en')")
    page.on('pageerror', lambda e: print('PAGE', e, flush=True))
    path='?classic=' if volume=='01' else '?scenic=vol'+volume+'/'
    page.goto(base+path+selected[0],wait_until='domcontentloaded')
    page.wait_for_function("window.__game?.atlas.local?.classic && !__game.atlas.loading",timeout=240000)
    e=page.evaluate
    for i,slug in enumerate(selected):
        if i:
            page.keyboard.press('m')
            search=page.locator('dialog.wa-book input')
            search.fill('/vol'+volume+'/'+slug+'/')
            page.locator('.wa-place-row').last.click()
            page.locator('.wa-actions .wa-go').click()
            page.wait_for_function("slug=>!__game.atlas.loading && __game.atlas.local?.classic?.course.slug===slug",arg=slug,timeout=120000)
        e("""()=>Object.assign(window,{a:__game.atlas,c:__game.atlas.local.classic,s:__slime}) && true""")
        page.wait_for_timeout(500)
        prefix=slug+('-touch' if touch else '-desktop')
        def shot(suffix):
            page.screenshot(path=out/(prefix+'-'+suffix+'.jpg'),quality=84,timeout=45000)
        def info():
            return e("""()=>({state:c.state,step:c.step,position:s.position,swim:s.swimming,ground:s.grounded,spread:s.spread,mode:s.mode,
                targets:c.pts.map(p=>[p,a.terrain.height(p[0],p[2]),a.terrain.water(p[0],p[2])]),shots:s.latest?.shots.map(q=>q.center)})""")
        print(slug, json.dumps(info()),flush=True)
        if survey:
            shot('approach')
            if slug in ('egypt','iceland','australia'):
                for side in [1,-1]:
                    e("""side=>{const p=c.pts[0],x=p[0]-2.4,z=p[2]+side*1.55;
                      a.move([x,a.terrain.height(x,z)+.08,z]);
                      s.yaw=Math.atan2(x-p[0],z-p[2]);s.pitch=side>0?.18:.36;s.arm=3.8}""",side)
                    page.wait_for_timeout(500)
                    shot('seam-angle-'+str(side))
            geometry=e("""()=>{const p=c.pts[0], pos=s.position,ray=(dy)=>!!s.world.cast([p[0]-1,p[1]+dy,p[2]],[p[0]+1,p[1]+dy,p[2]]);
                return {origin:c.course.origin,approach:c.course.approach,points:c.pts,
                    triangles:s.latest?.count,low:ray(.25),upright:ray(.62),mode:s.mode}}""")
            if slug=='egypt':
                assert not geometry['low'] and geometry['upright'],geometry
            (out/(prefix+'-geometry.json')).write_text(json.dumps(geometry,indent=2),encoding='utf8')
            continue
        for width,height in [(390,844),(844,480)]:
            page.set_viewport_size(dict(width=width,height=height))
            if touch:
                page.locator('#game-ui .hud-buttons [data-act=guide]').tap()
            else:
                page.keyboard.press('F1')
            page.wait_for_function("a.book.dialog.open && a.book.dialog.innerText.includes(c.course.title["+str(int(touch))+"])")
            assert e("a.book.dialog.scrollWidth<=a.book.dialog.clientWidth+2")
            page.locator('.wa-help-card').last.scroll_into_view_if_needed()
            page.locator('dialog.wa-book .wa-go').click()
        page.set_viewport_size(dict(width=860,height=520))
        shot('route')
        # An input driver can steer the camera numerically because pointer lock is disabled.
        # It never writes progress, position, velocity, or score.
        if touch:
            install_touch(page,driver)
        else:
            e(driver, False)
        try:
            if touch:
                drive_touch(page)
            page.wait_for_function("c.state==='done' || window.routeTimeout",timeout=160000,polling=200)
            assert e("c.state==='done'"), info()
            e("window.stopRoute?.()")
            page.wait_for_timeout(700)
            if volume!='01':
                page.wait_for_function("s.latest?.count>0 && s.latest.generation===s.generation")
                def face_display(offset, arm, pitch):
                    e("""([offset,arm,pitch])=>{const g=c.scenic.ending;
                      const point=g.getWorldPosition(g.position.clone()),p=s.position;
                      s.yaw=Math.atan2(p[0]-point.x,p[2]-point.z)+offset;
                      s.pitch=pitch;s.arm=arm}""",[offset,arm,pitch])
                    page.wait_for_timeout(360)
                face_display(.14,4.5,.19)
                shot('display-low')
                face_display(-.12,6.8,.46)
            shot('finish')
            saved=e("""()=>{const key=a.region.id+'/'+c.course.key;
                const scores=new a.save.constructor().data.worldAtlas.classic;
                if(!scores[key] || scores[key].best>c.elapsed)throw Error('Missing persisted finish');
                return scores[key]}""")
            finish=info()
            if volume!='01':
                finish['slime']=e("({vertices:s.latest.count,particles:s.latest.particleCount,generation:s.latest.generation})")
            for side in ([1,-1] if slug in ['egypt','iceland','australia'] else []):
                e("""side=>{const p=c.pts[0],x=p[0]-2.4,z=p[2]+side*1.55;
                    a.move([x,a.terrain.height(x,z)+.08,z]);
                    s.yaw=Math.atan2(x-p[0],z-p[2]);s.pitch=side>0?.18:.36;s.arm=3.8}""",side)
                page.wait_for_timeout(300)
                shot('seam-angle-'+str(side))
            print('PASS',slug,round(saved['best'],1),flush=True)
            (out/(prefix+'.json')).write_text(json.dumps(dict(slug=slug, touch=touch,
                accelerated=not touch, result=saved, route=finish,walked=e('window.walked')),indent=2),encoding='utf8')
            e("""()=>{a.flight(true);if(c.state!=='outside')throw Error('Flight retained activity');
                a.flight(false);a.watch(0);if(c.state!=='outside')throw Error('Spectator triggered activity');a.watch(-1)}""")
        except Exception as err:
            e("window.stopRoute?.()")
            failures.append(slug)
            print('BLOCKED',slug,repr(err),json.dumps(info()),flush=True)
            shot('blocked')
    browser.close()
if failures:
    raise SystemExit('Unfinished routes: '+', '.join(failures))
