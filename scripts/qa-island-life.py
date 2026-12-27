"""Headless only. Fresh browser contexts, no system mouse or keyboard."""
from pathlib import Path
import json,sys,base64,os
from playwright.sync_api import sync_playwright
sys.stdout.reconfigure(encoding='utf-8')
out=Path(__file__).resolve().parents[1]/'qa/evidence/island-life'
out.mkdir(parents=True,exist_ok=True)
url=os.getenv('ISLAND_URL','http://127.0.0.1:5180/')
errors=[]
def log(*args):
    print(*args,flush=True)
def load():
    wait("window.__game?.state==='play'&&window.__slime?.ready&&!document.querySelector('#sf-entry')",timeout=100000)
    log(ev("""()=>{window.g=__game;window.s=__slime;window.v=g.save;window.l=v.data.life;
      return [document.querySelector('script[type=module]').src,v.slot,l.coins,performance.getEntriesByType('mark').map(e=>[e.name,Math.round(e.startTime)])]}"""))
def shot(title):
    page.wait_for_timeout(320)
    page.screenshot(path=out/(title+'.jpg'),quality=86,timeout=25000)
def click(sel):
    el=page.locator(sel+':visible').first
    if mobile:el.tap(timeout=9000)
    else:el.click(timeout=9000)
def book():
    key('F2')
    click('.quick-menu [data-act=island-library]')
    wait("document.querySelector('dialog.isle-book[open]')")
def group(i,sel):
    parent='details[data-group="'+str(i)+'"]'
    if not ev("document.querySelector('"+parent+"').open"):click(parent+' summary')
    click(sel)
def go(mode):
    page.goto(url+('?lang=en' if 'english' in mode else ''),wait_until='commit')
    load()
    if mode in ['sender','receiver']:
        click('[data-entry-later]')
        design_file=out/'harbour-house.sfhouse'
        sender=mode=='sender'
        if sender:
            ev("()=>{l.coins=873;v.write()}")
            book()
            with page.expect_navigation(wait_until='commit',timeout=30000):click('[data-copy]')
            load()
            assert ev("v.slot==='studio'")
        else:
            assert ev("v.slot==='garden'&&l.coins===288")
            ev('()=>{l.coins=0;v.write()}') # preview while broke
            book();click('dialog.isle-book [data-tab=plans]')
            page.locator('dialog.isle-book input[type=file]').set_input_files(str(design_file))
            wait("!!document.querySelector('[data-accept]')")
            shot('local-price');click('[data-accept]');click('[data-close]')
            assert ev("l.coins===0&&l.housePlans.length===1&&l.home.placed.length===0&&v.data.completed.length===0")
            ev("()=>{l.coins=2000;v.write()}")
        key('v');wait("g.state==='build'")
        click('[data-studio=house]')
        def op(s):click('.house-workshop [data-op="'+s+'"]')
        if not sender:
            op('tab/3');op('load/0')
        site=ev("""sender=>{const b=g.builder,w=b.workshop;
          if(sender)Object.assign(w.d,{width:9,depth:8,height:3,floors:2,style:0,shape:0,window:0,roof:4,door:1.7,offset:0,partition:0,porch:true,balcony:false,tower:false});
          for(let z=32;z<220;z+=3)for(let x=-72;x<72;x+=3){
            const y=b.host.ground(x,z);if(y===null)continue;
            w.pos.set(x,y,z);
            if(!w.issue()){
              b.camFocus=[x+3,y+2,z];b.camPitch=.52;b.camDist=18;b.camYaw=.55;w.refresh();return [x,y,z,w.paid]
            }
          }return w.issue()}""",sender)
        log('house',mode,site)
        assert isinstance(site,list)
        if sender:
            op('tab/3');op('save')
        money=ev('l.coins')
        op('confirm')
        wait("!!l.home.placed.at(-1)?.house")
        assert ev("l.home.placed.at(-1).house.design.floors===2&&l.home.placed.at(-1).house.design.width===9")
        assert ev("l.coins")==money-site[3]+(0 if sender else 200) and (site[3]==0)==sender
        shot(mode+'-built');key('v');wait("g.state==='play'")
        if sender:
            book();click('dialog.isle-book [data-tab=plans]')
            with page.expect_download() as dl:click('[data-download]')
            dl.value.save_as(design_file)
        else:
            page.reload(wait_until='commit');load()
            assert ev("l.home.placed.at(-1).paidShells")==site[3] and ev('l.coins')==money-site[3]+200
            shot('house-restored')
        return
    if mode in ['forms','atlas','star']:
        click('[data-entry-later]')
        ev("""()=>{v.data.journey.marks.push('event/park');v.data.journey.choices['show/keepsake']={value:'clip',at:Date.now()};v.write()}""")
        if mode=='forms':
            ev("""()=>{window.f=g.forms;Object.assign(f.book.wins,{phoebe:1,guardian:1,florolo:1});v.write()}""")
            for actor,arrow in [('phoebe','ArrowRight'),('guardian','ArrowDown'),('florolo','ArrowLeft'),('slime','ArrowUp')]:
                wait("f.combat.canSwitch&&!f.changing")
                page.keyboard.down('Tab');page.locator('.form-wheel:visible').wait_for()
                key(arrow);page.keyboard.up('Tab')
                wait("f.combat.form==='"+actor+"'&&!f.changing",timeout=60000)
                assert ev("!!s.humanoid")==(actor!='slime')
                shot('form-'+actor)
                log('body',actor)
            assert ev("v.data.journey.choices['show/keepsake'].value==='clip'")
        if mode=='atlas':
            assert ev("""async()=>{const a=g.atlas;a.book.open();a.book.r=undefined;a.book.v=3;a.book.paint();
                a.book.dialog.querySelectorAll('.wa-card')[0].click();const r=a.book.r;a.book.close();
                await a.go(r,r.points[0]);return a.active}""")
            wait('!!g.atlas.stage&&!g.atlas.loading')
        if mode=='star':
            ev("""async()=>{window.t=g.stars;await t.pad.ready;s.teleport([...t.spot.position]);s.yaw=0;s.pitch=.22;s.arm=8}""")
            page.wait_for_timeout(600)
            key('f');wait("t.phase==='confirm'");page.get_by_text("确认升空",exact=True).click()
            wait("t.phase==='chart'",timeout=120000)
            ev("""async()=>{t.atlasUI.open("jade");const p=t.atlasUI.g.p;t.atlasUI.action("close");await t.land(p);t.elapsed=5.99}""")
            wait("t.phase==='walk'",timeout=60000)
        page.wait_for_timeout(1200)
        key('o');wait('!!document.querySelector("[data-ks=save]")')
        shot(mode+'-camera')
        with page.expect_download(timeout=22000) as d:click('[data-ks=save]')
        d.value.save_as(out/(mode+'-export.png'))
        click('[data-ks=exit]');wait("g.state==='play'&&!document.querySelector('[data-ks=save]')")
        return
    if mode=='buttons':
        wait("!!document.querySelector('[data-entry-later]')")
        click('[data-entry-later]')
        ev("""()=>{Object.assign(l.bag,{'space-0-0':1,'local-beijing-douzhi':1,'crop-radish':2,'art-flour':1});
          l.meadow={seq:1,pens:{qa:{at:Date.now(),feed:0,water:0,birds:[{id:1,name:'QA',age:1500000,bond:0,eggs:2}]}},jobs:{},fine:{}};
          l.home.ranch.animals.push({id:'qa-pet',speciesId:'ranch-capybara',name:'QA',adoptedAt:Date.now(),affection:60,mood:60,following:false});
          v.data.journey.levels.market=1;v.write();l.coins=150;v.write()}""")
        key('b');wait("g.life.dexOpen")
        group(1,'[data-dextab=artisan]')
        click('[data-craft-candy]');click('[data-craft-bento]')
        assert ev("l.bag['treat-star-candy']===1&&l.bag['food-world-bento']===1")
        group(1,'[data-dextab=ranch]')
        click('[data-feed-candy="qa-pet"]');click('[data-coop-collect]')
        log('feed/collect',ev("[l.home.ranch.animals[0],l.bag['prod-egg'],l.bag['prod-feather']]"))
        assert ev("l.home.ranch.animals[0].affection===110&&l.bag['prod-egg']===2&&l.meadow.pens.qa.birds[0].eggs===0")
        group(1,'[data-dextab=events]');click('[data-harvest=bait]')
        assert ev("l.bag['bait-seasons']===3")
        click('[data-harvest="taste/kite"]');click('[data-harvest=finish]')
        assert ev("l.coins===90 && l.records['harvest/finish']>0")
        shot('tasting')
        key('b');page.reload(wait_until='commit');load()
        assert ev("l.coins===90 && l.records['harvest/finish']>0 && l.bag['prod-egg']===2 && l.bag['food-world-bento']===1")
        return
    if mode=='pad':
        ev("""()=>{window.pad={connected:true,mapping:'standard',index:0,axes:[0,-1,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))};navigator.getGamepads=()=>[pad];window.spawnXZ=[s.position[0],s.position[2]]}""")
        wait("v.data.journey.marks.includes('learn/move') && Math.hypot(s.position[0]-spawnXZ[0],s.position[2]-spawnXZ[1])>.2")
        log('pad movement',ev('[spawnXZ,s.position]'))
        ev('pad.axes[1]=0')
        def press(n):
            ev('pad.buttons['+str(n)+'].pressed=true');page.wait_for_timeout(350)
            ev('pad.buttons['+str(n)+'].pressed=false');page.wait_for_timeout(350)
        press(9);wait("g.ui.quickMenuOpen");shot('pad');press(1)
        wait("!g.ui.quickMenuOpen")
        press(13);wait("g.state==='build'")
        press(1);wait("g.state==='play'")
        press(12);wait("g.state==='guide'")
        press(1);wait("g.state==='play'")
        return
    if mode=='copy':
        wait('document.querySelector("[data-entry-later]")')
        click('[data-entry-later]')
        ev("()=>{l.coins=137;l.home.voxelBlueprints=[{id:'bp-mine',name:'Bay',createdAt:1,blocks:[{blockId:'vx-wood',x:0,y:0,z:0}]}];v.write()}")
        district="""async (write)=>{const id='world-slices/vol1/test-area';
          const db=await new Promise((resolve,reject)=>{const q=indexedDB.open('slimefable.atlas',1);q.onupgradeneeded=()=>q.result.createObjectStore('districts');q.onsuccess=()=>resolve(q.result);q.onerror=reject});
          if(write===1){v.data.worldAtlas={lit:[],seen:[],recent:[],favorites:[],last:{},districts:{[id]:'original-area'}};v.write()}
          const ref=v.data.worldAtlas.districts[id];
          return await new Promise((resolve,reject)=>{const tr=db.transaction('districts',write?'readwrite':'readonly'),s=tr.objectStore('districts');
            const q=write?s.put({home:l.home,plots:{},harvest:{fruit:write}},ref):s.get(ref);
            tr.oncomplete=()=>resolve(write?ref:[ref,q.result.harvest.fruit,!!q.result.home.creative]);tr.onabort=reject})
        }"""
        assert ev(district,1)=='original-area'
        book();shot('islands')
        click('[data-help]');key('F1')
        click('dialog.isle-book [data-tab=plans]')
        click('[data-text]');click('[data-preview]');shot('plan')
        click('[data-accept]')
        assert ev('l.home.voxelBlueprints.length')==2
        page.locator('dialog textarea').fill('SFH1-corrupt')
        click('[data-preview]')
        assert not ev('document.querySelector("[data-accept]")')
        click('dialog [data-tab=islands]')
        with page.expect_navigation(wait_until="commit",timeout=30000):click('[data-copy]')
        load()
        assert ev("v.slot==='studio'&&l.home.creative&&l.coins===137&&l.home.voxelBlueprints.length===2")
        fork=ev(district,0)
        assert fork[0]!='original-area' and fork[1:]==[1,True],fork
        ev(district,2)
        ev("()=>{l.coins=888;l.home.voxelBlueprints=[];v.write()}")
        book();shot('studio')
        with page.expect_navigation(wait_until='commit',timeout=30000):click('[data-travel]')
        load()
        assert ev("v.slot==='garden'&&!l.home.creative&&l.coins===137&&l.home.voxelBlueprints.length===2")
        assert ev(district,0)==['original-area',1,False]
        key('v');click('[data-studio=creative]');shot('builder')
        click('[data-close]');key('v')
        assert ev('l.coins')==137 # preview never grants the construction milestone
        key('v');wait("g.state==='build'");key('v');wait("g.state==='play'")
        assert ev('l.coins')==137
        book();click('[data-copy]')
        with page.expect_navigation(wait_until='commit',timeout=30000):click('[data-replace]')
        load();book()
        with page.expect_download() as dl:click('[data-archive]')
        archive=json.loads(dl.value.path().read_text(encoding='utf-8'))
        assert archive['save']['life']['coins']==888 and archive['districts']['world-slices/vol1/test-area']['harvest']['fruit']==2
        assert ev('l.coins')==137 and ev(district,0)[1:]==[1,True]
        shot('archive')
        return
    wait('document.querySelector("[data-entry-adopt]")')
    shot(mode+'-start')
    if mode=='hunt':
        click('[data-entry-adopt]');click('[data-action=claim]')
        wait("l.home.ranch.animals.length>0&&!g.companions.visible")
        ev("""()=>{window.d=g.journey;window.a=d.intro;window.walkTo=([x,y,z])=>s.teleport([x,y+.16,z])}""")
        page.keyboard.down('w');wait("d.j.marks.includes('learn/move')");page.keyboard.up('w')
        if not ev("d.j.marks.includes('learn/look')"):
            page.mouse.move(160,290);page.mouse.down(button='middle');page.mouse.move(328,292,steps=6);page.mouse.up(button='middle')
        wait("a.step?.[0]==='jump'");key('Space')
        wait("a.step?.[0]==='switch'");key('2')
        wait("a.step?.[0]==='spell'");key('e')
        wait("a.coach.root.querySelector('[data-ad=visit]')")
        shot('first-choice')
        click('[data-ad=visit]');wait("d.pinId==='site-park'")
        ev("walkTo(d.markers().find(m=>m.id==='site-park').position)")
        wait("g.focus?.spot?.id==='site-park'");key('f');click('[data-build=park]')
        wait("d.j.levels.park===1&&!g.life.dexOpen")
        wait("a.coach.root.querySelector('[data-ad=visit]')&&!a.coach.root.hidden")
        click('[data-ad=visit]');wait("d.hunting")
        shot('hunt')
        for i in range(3):
            ev("walkTo(d.spots().find(m=>m.id==='treasure').position)")
            wait("g.focus?.spot?.id==='treasure'");key('f')
            wait("d.cache==="+str(i+1) if i<2 else "!d.hunting")
        wait("d.j.marks.includes('event/park')")
        shot('found');key('b');wait("g.life.dexOpen")
        group(4,'[data-appearance]');click('[data-ks=clip]');click('[data-ks=wear]')
        shot('earned');key('Escape')
        assert ev("d.j.choices['show/keepsake']?.value==='clip'&&v.data.completed.length===0")
        page.reload(wait_until='commit');load()
        assert ev("v.data.journey.choices['show/keepsake']?.value==='clip'&&v.data.journey.levels.park===1")
        shot('welcome-back')
        return
    if mode=='start':
        click('[data-entry-adopt]');click('[data-action=claim]')
        wait('l.home.ranch.animals.length>0')
        page.keyboard.down('w');wait("v.data.journey.marks.includes('learn/move')");page.keyboard.up('w')
        wait('s.latest?.count>100')
        ev("""()=>{window.extent=()=>{let min=Infinity,max=-Infinity;const a=s.renderer.geometry.attributes.position.array;
          for(let i=1;i<s.renderer.geometry.drawRange.count*3;i+=3){min=Math.min(min,a[i]);max=Math.max(max,a[i])}
          return max-min};window.rest=extent()}""")
        key('Space');wait('Math.abs(extent()-rest)>.005')
        log('fluid',ev('[s.latest.count,rest,extent()]'))
        key('j');wait('g.state==="book"&&!!document.querySelector(".book")',timeout=25000)
        shot('history');key('Escape')
        return
    click('[data-entry-later]')
    ev("()=>{v.data.journey.marks.push('event/park');v.write()}")
    if mode=='english' or mode=='mobile':
        if mobile:click('.hud-buttons [data-act=guide]')
        else:key('F1')
        click('[data-guide-sec=island-life]')
        shot(mode+'-guide')
        key('Escape')
        book();click('[data-help]');shot(mode+'-help');click('[data-help]');click('[data-close]')
    key('b')
    wait("g.life.dexOpen")
    group(1,'[data-dextab=events]');shot(mode+'-events')
    group(4,'[data-achievements]');wait('document.querySelectorAll(".is-awards article").length===44')
    shot(mode+'-awards');click('[data-close]')
    group(4,'[data-appearance]');click('[data-ks=clip]');click('[data-ks=wear]')
    shot(mode+'-look')
    click('[data-ks=help]');key('F1')
    click('[data-ks=mode]');click('[data-ks=mood-Happy]');shot(mode+'-photo')
    with page.expect_download(timeout=18000) as d:click('[data-ks=save]')
    d.value.save_as(out/(mode+'-export.png'))
    click('[data-ks=exit]');wait("g.state==='play'&&!s.inputLock")
    log('wear',ev("v.data.journey.choices['show/keepsake']"))
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist','--disable-pointer-lock'])
    for mode in sys.argv[1:]:
        mobile=mode=='mobile'
        page=browser.new_page(viewport=dict(width=390,height=844) if mobile else dict(width=1366,height=768),has_touch=mobile,locale='en-US' if mode=='english' else 'zh-CN')
        page.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
        page.on('pageerror',lambda e:(log('ERROR',e),errors.append(str(e))))
        page.on('console',lambda m:log('console',m.text[:160],m.location.get('url','')[:125]) if m.type=='error' else None)
        page.set_default_timeout(18000)
        ev=page.evaluate;wait=page.wait_for_function;key=page.keyboard.press
        try:
            go(mode);log('PASS',mode)
        except Exception as ex:
            import traceback
            traceback.print_exc(limit=3)
            errors.append(mode)
            log(ev("()=>[document.body.innerText.slice(-470),window.__game?.state]"))
            shot('fail-'+mode)
        finally:page.close()
    browser.close()
assert not errors,errors
