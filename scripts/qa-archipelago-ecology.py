"""Exercise the production ecology with a private, pointer-lock-free browser."""
import argparse
import functools
import http.server
import json
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'qa/evidence'
KEY = 'slimefable.web.save.v1'
parser = argparse.ArgumentParser()
parser.add_argument('--pilot', action='store_true')
args = parser.parse_args()

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass

    def copyfile(self, src, dst):
        try:
            super().copyfile(src, dst)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass

def shot(page, label):
    if not args.pilot:
        page.screenshot(path=OUT / f'archipelago-ecology-{label}.jpg', type='jpeg', quality=89, timeout=90000)

def start(browser, base, mobile=False, saved=None):
    context = browser.new_context(viewport={'width': 412, 'height': 780} if mobile else {'width': 1010, 'height': 650},
                                  has_touch=mobile, device_scale_factor=1, is_mobile=mobile)
    initial = saved or {'v':1,'homeClockMinute':825,'homeWeather':'clear','quality':'low' if mobile else 'medium',
                        'life':{'dex':{'fish-carp':{'n':3,'first':1730000000000}},
                                'sailing':{'waters':307,'flag':4205,'reserve':0,'run':None}}}
    context.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve();"
                            f"if(!localStorage.getItem('{KEY}'))localStorage.setItem('{KEY}',"
                            + json.dumps(json.dumps(initial)) + ");")
    page = context.new_page()
    page.route('**/favicon.ico', lambda route:route.fulfill(status=204))
    page_errors = []
    page.on('pageerror', lambda error: page_errors.append(str(error)))
    page.on('console', lambda message: page_errors.append(message.text[:1500])
            if 'Shader Error' in message.text or 'Context Lost' in message.text else None)
    page.on('response', lambda response: page_errors.append(str(response.status)+' '+response.url)
            if '/models/ecology/' in response.url and response.status>=400 else None)
    page.goto(base, wait_until='domcontentloaded')
    page.wait_for_function("window.__ocean?.ecology && window.__slime?.ready && __game.state==='play'", timeout=170000)
    close = page.get_by_text('暂时不养', exact=True)
    if close.is_visible():
        close.click()
    page.evaluate("""()=>{Object.assign(window,{g:__game,o:__ocean,a:__app,s:__slime,e:__ocean.ecology});
      a.renderer.setAnimationLoop(null);window.t=100;
      a.director.setTime(830);window.__homeCalib?.setInstantExposure(true);
      window.tick=(n=1)=>{for(let i=0;i<n;i++)a.step(.04);};
      window.visit=(x,y,z,mode='idle')=>{window.pose=null;o.syncSea(x,z);o.mode=mode;s.teleport([x,y,z]);tick(2);};
      window.get=id=>e.snapshot.find(v=>v.id===id);
      window.poll=async(id,watch=false)=>{for(let i=0;i<160;i++){
        o.islands.updateSites(s.position[0],s.position[2],.55);
        o.islands.update(t,.55);if(i%13===0)tick();
        e.update(t+=.26,.05,s.position,g.graphics?.current==='low'?.4:.76,watch);
        if(get(id)?.active)return get(id);await new Promise(done=>setTimeout(done,100));}return get(id);};
      window.actor=id=>e.root.getObjectByName('ecology-'+id)?.children[0];
      window.view=(id,delta)=>{tick();const obj=actor(id);const p=[obj.position.x,obj.position.y,obj.position.z];
        const h=Math.max(.12,obj.scale.y*.21);
        if(id==='triceratops'){const yaw=obj.rotation.y,c=Math.cos(yaw),s=Math.sin(yaw);
          delta=[delta[0]*c+delta[2]*s,delta[1],delta[2]*c-delta[0]*s];}
        window.pose=[p.map((value,index)=>value+delta[index]),[p[0],p[1]+h,p[2]]];tick(2);};
      a.ctx.onUpdate(()=>{if(window.pose){a.camera.position.fromArray(pose[0]);a.camera.lookAt(...pose[1]);a.camera.updateMatrixWorld()}});
      window.find=async(id,delta,mode)=>{const {point:p}=get(id),bed=o.bed(p.x,p.z);
        const y=mode==='diving'?Math.max(bed+.3,-.38-p.depth):mode==='sea'?-.12:(o.islands.siteBed(p.x,p.z)??s.world.support(p.x,p.z,Infinity,true)??0)+.18;
        visit(p.x+2,y,p.z,mode==='diving'?mode:'idle');
        if(mode==='diving'){s.submerged=true;a.pipeline.setUnderwater?.(true);}
        const found=await poll(id);
        if(found.active){const h=found.anchor.y+(mode==='diving'?.7:.25);s.teleport([found.anchor.x+2,h,found.anchor.z]);
          if(mode==='diving'){s.swimming=true;s.submerged=true;}
          if(o.islands.siteBed(p.x,p.z)!==undefined)for(let i=0;i<12;i++){
            o.islands.updateSites(p.x,p.z,.55);await new Promise(done=>setTimeout(done,75));
          }
          view(id,delta);}
        return {found,bed:o.bed(p.x,p.z),siteBed:o.islands.siteBed(p.x,p.z)??null,wet:e.host.isSea(p.x,p.z)};};
    }""")
    return context,page,page_errors

def require_animal(page, name, delta, mode='idle'):
    data = page.evaluate("([id,delta,mode])=>find(id,delta,mode)", [name,delta,mode])
    print(name, json.dumps(data, ensure_ascii=False), flush=True)
    assert data['found']['active'], data
    return data

def guide(page, mobile):
    if mobile:
        page.locator('.hud-buttons [data-act=guide]').click()
    else:
        page.keyboard.press('F1')
    item=page.locator('.g-card h4',has_text='群岛生态观察')
    if not item.is_visible():
        all_sections=page.locator('[data-guide-sec]')
        for i in range(all_sections.count()):
            all_sections.nth(i).click()
            if item.is_visible():
                break
    item.scroll_into_view_if_needed()
    page.locator('.guide-modal [data-act=close]').last.click()

def obstacles(page):
    require_animal(page,'cat',[1.7,1.2,2.8])
    report=page.evaluate("""async()=>{const id='cat',home=g.save.data.life.home,old=home.placed.slice(),look=actor(id);
      const start=look.position.toArray(),origin=s.position.slice();
      const prop=(id,itemId,x,z)=>({id,itemId,x,z,y:s.world.terrain(x,z)??start[1],scale:1,yaw:.49});
      home.placed.push(prop('qa-ecology-house','build-thatch',start[0],start[2]),
        prop('qa-ecology-tree','nature-willow',start[0]+3.1,start[2]-.2));
      g.builder.rebuildFromSave();
      const decals=()=>[...e.obstacles.cells.values()].flat().map(b=>b.box.name)
      e.update(t+=.30,.04,origin,.76,false);
      const hiddenBeforeRelocate=!look.visible;
      let samples=0,housePenetrations=0,treePenetrations=0;
      for(let i=0;i<110;i++){
        e.update(t+=.045,.045,origin,.76,false);
        const active=e.active.get(id),model=active?.models.find(m=>m.root.visible);
        if(!model)continue;
        const at=model.root.position.toArray(),margin=model.radius;
        const x=at[0]-start[0],z=at[2]-start[2],c=Math.cos(.49),s=Math.sin(.49);
        if(Math.abs(x*c-z*s)<1.9+margin&&Math.abs(x*s+z*c)<1.7+margin)housePenetrations++;
        if(Math.abs(x-3.1)<1.044+margin&&Math.abs(z+.2)<1.044+margin)treePenetrations++;
        samples++;
      }
      const names=[...new Set(decals())];
      if(actor(id)?.visible)view(id,[2.7,1.7,3.1]);
      window.clearEcologyQa=()=>{home.placed=old;g.builder.rebuildFromSave();};
      return {hiddenBeforeRelocate,samples,housePenetrations,treePenetrations,house:names.includes('茅草小屋'),
        tree:names.includes('水岸垂柳')||names.includes('垂柳'),current:get(id)};
    }""")
    assert report['house'] and report['tree'] and report['hiddenBeforeRelocate'] and report['samples']>70,report
    assert report['housePenetrations']==report['treePenetrations']==0,report
    shot(page,'clearance')
    distant=page.evaluate("""()=>{clearEcologyQa();const pt=get('cat').point;
      visit(pt.x+41,1,pt.z);
      for(let i=0;i<9;i++)e.update(t+=.24,.04,s.position,.76,false);
      return !get('cat').active&&!e.active.has('cat');}""")
    assert distant
    print('obstacle checks', json.dumps(report,ensure_ascii=False),flush=True)

with http.server.ThreadingHTTPServer(('127.0.0.1',0), functools.partial(Quiet,directory=str(ROOT/'dist'))) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    browser = pw.chromium.launch(channel='chrome', headless=True, args=['--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    base=f'http://127.0.0.1:{server.server_port}'
    context,p,errors=start(browser,base)
    total=p.evaluate('e.snapshot.length')
    assert total==(24 if args.pilot else 200), total
    assert p.evaluate("g.save.data.life.dex['fish-carp'].n") == 3
    if not args.pilot:
        obstacles(p)
    p.keyboard.press('b')
    p.locator('[data-dextab=ecology]').click()
    p.locator('[data-ecology-search]').fill('座头鲸')
    assert p.locator('[data-ecology-row]:visible').count()==1
    shot(p,'journal')
    p.locator('[data-ecology-track=humpback-whale]').click()
    p.evaluate("e.update(t+=.3,.04,s.position)")
    assert p.locator('.ecology-chaser').is_visible()
    p.locator('.ecology-chaser button').click()
    assert p.evaluate("""()=>{visit(-9.15,1,6.15);o.action('launch');return !!o.run&&['boat','deck'].includes(o.mode)}""")
    require_animal(p,'humpback-whale',[9,4,13],'sea')
    discovery=p.evaluate("""()=>{const root=actor('humpback-whale');const q=root.position;
      for(let i=0;i<26;i++){
        window.pose=[[q.x+6,q.y+3,q.z+8],[q.x,q.y,q.z]];
        a.camera.position.fromArray(pose[0]);a.camera.lookAt(...pose[1]);a.camera.updateMatrixWorld();
        e.update(t+=.04,.04,[q.x+4,-.2,q.z+3],.76,true);
      }
      return {saved:g.save.data.life.dex['ecology-humpback-whale'],camera:a.camera.position.toArray(),animal:q.toArray(),
        progress:e.active.get('humpback-whale')?.visibleFor};}""")
    assert discovery.get('saved'), discovery
    shot(p,'whale')
    require_animal(p,'whale-shark',[5,2,8],'diving')
    shot(p,'whale-shark')
    perf=p.evaluate("""()=>{let update=e.update;const result={};const sample=enable=>{
      e.root.visible=enable;e.update=enable?update:()=>{};const t=[];
      for(let i=0;i<9;i++){const start=performance.now();tick();a.renderer.getContext().finish();t.push(performance.now()-start);}
      return t.sort((a,b)=>a-b)[4]};result.without=sample(false);result.withEcology=sample(true);
      result.instances=e.snapshot.reduce((sum,v)=>sum+v.actors,0);
      result.resources=performance.getEntriesByType('resource').filter(v=>v.name.includes('/models/ecology/')).map(v=>v.encodedBodySize);
      return result}""")
    print('frame sample',json.dumps(perf),flush=True)
    if not args.pilot:
        require_animal(p,'common-octopus',[1.3,.72,2.1],'diving')
        shot(p,'reef')
        p.evaluate("view('common-octopus',[-1.2,.32,2.1])")
        shot(p,'reef-low')
        require_animal(p,'clownfish',[1.2,.35,2.6],'diving')
        perf['school']=p.evaluate("""()=>{const id='clownfish',school=e.active.get(id);
          const start=actor(id).rotation.y;
          for(let i=0;i<20;i++)e.update(t+=.045,.045,s.position,.76,false);
          return {count:school.models.length,turn:Math.abs(actor(id).rotation.y-start)};}""")
        assert perf['school']['count']>=2 and perf['school']['turn']>.025
        require_animal(p,'five-arm-starfish',[.9,.45,1.4],'diving')
        shot(p,'tide')
    require_animal(p,'triceratops',[4.4,2.4,6.9])
    shot(p,'cangque')
    p.evaluate("view('triceratops',[-4.3,3.2,6.3])")
    shot(p,'cangque-side')
    p.evaluate("o.returnHome(true);visit(-12,1,15);e.update(t+=.36,.04,s.position)")
    assert p.evaluate("!get('whale-shark').active && !get('triceratops').active")
    saved=json.loads(p.evaluate(f"localStorage.getItem('{KEY}')"))
    assert saved['life']['dex']['ecology-humpback-whale']['n']==1
    context.close()
    if not args.pilot:
        mobile,q,mobile_errors=start(browser,base,True,saved)
        guide(q,True)
        q.keyboard.press('b')
        q.locator('[data-dextab=ecology]').tap()
        assert q.locator('[data-ecology-row=humpback-whale]').inner_text().find('已观察')>=0
        assert q.locator('[data-dex-close]').evaluate("""el=>{const r=el.getBoundingClientRect();
          return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}""")
        shot(q,'portrait')
        q.locator('[data-dex-close]').tap()
        assert q.evaluate("g.state==='play' && g.save.data.life.dex['fish-carp'].n===3")
        perf['portraitLow']=q.evaluate("""()=>{const frames=[];for(let i=0;i<7;i++){
          const start=performance.now();tick();a.renderer.getContext().finish();frames.push(performance.now()-start);}
          return {medianMs:frames.sort((x,y)=>x-y)[3],instances:e.snapshot.reduce((n,s)=>n+s.actors,0)};}""")
        mobile.close()
        errors.extend(mobile_errors)
        (OUT/'archipelago-ecology-performance.json').write_text(json.dumps(perf,indent=2),encoding='utf-8')
    assert not errors,errors
    print(f'{total} species, observations, legacy save and recycling verified',flush=True)
    browser.close()
    server.shutdown()
