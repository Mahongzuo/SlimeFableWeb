"""Check live building previews and clicks in an isolated save, with pointer lock disabled."""
import argparse
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path('qa/evidence/home-build-clearance')
sys.stdout.reconfigure(encoding='utf-8')
sys.stderr.reconfigure(encoding='utf-8')
out.mkdir(exist_ok=True, parents=True)
args = argparse.ArgumentParser()
args.add_argument('--base', default='http://127.0.0.1:5180/')
args.add_argument('--baseline', action='store_true')
options = args.parse_args()

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True,
        args=['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'])
    p = browser.new_page(viewport={'width':1440,'height':900})
    errors = []
    p.on('pageerror', lambda error: errors.append(str(error)))
    p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.locale.v1','zh-CN');
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,homeClockMinute:720,
        homeWeather:'clear',quality:'medium',life:{coins:400,home:{ranch:{animals:[],starter:'later'}}}}))""")
    p.goto(options.base, wait_until='domcontentloaded',timeout=120000)
    p.wait_for_function("window.__slime?.ready && ['play','title'].includes(__game.state)",timeout=160000)
    e = p.evaluate
    e("if(__game.state==='title') __game.start()")
    p.wait_for_function("__game.state==='play' && __slime.latest?.particleCount>0",timeout=90000)
    if p.get_by_text('暂时不养', exact=True).is_visible():
        p.get_by_text('暂时不养', exact=True).click()
    p.keyboard.press('v')
    p.wait_for_function("__game.builder.active")
    print('loaded',e("""()=>{window.b=__game.builder;window.life=__game.save.data.life;
      window.project=([x,z])=>{
        const y=Math.max(b.host.ground(x,z),b.host.fluid(x,z)??-Infinity);
        const a=new __app.ctx.THREE.Vector3(x,y,z).project(__app.camera);
        const r=__app.renderer.domElement.getBoundingClientRect();
        return [r.x+(1+a.x)*r.width/2,r.y+(1-a.y)*r.height/2]};
      const park=__app.ctx.scene.getObjectByName('zone-park').getObjectByName('tree-trunks');
      const m=new __app.ctx.THREE.Matrix4();window.sites=[];
      b.selectItem('tudor');
      for(let i=0;i<park.count;i++){
        park.getMatrixAt(i,m);
        const x=Math.round(m.elements[12]*4)/4,z=Math.round(m.elements[14]*4)/4;
        b.ghostPos=[x,0,z];sites.push([x,z,b.propPlan().reason]);
      }
      return [b.trunks?.length,sites,life.coins]}"""))

    def state():
        return e("[life.coins,life.home.placed.map(o=>[o.itemId,o.x,o.z,o.yaw,o.width])]")

    def point(name, location, item='tudor', expect=''):
        e("""([id,x,z])=>{b.selectItem(id);b.camFocus=[x-3,0,z];b.camYaw=0;b.camPitch=.84;b.camDist=17;
          b.update(0,0)}""",[item,*location])
        xy = e("p=>project(p)",location)
        p.mouse.move(*xy)
        p.wait_for_timeout(4000 if name in ['pond','tree','bridge'] else 540)
        status=e("[b.currentGhostStatus,b.ghostPos,b.ghostMesh.group.visible,b.ghostGroup.visible]")
        print(name,xy,status)
        p.screenshot(path=out/(('before-' if options.baseline else '')+name+'.jpg'),quality=90)
        if not options.baseline:
            assert status[3] and status[2]==(not expect) and status[0]['reason']==expect,status
        return xy

    tree=e("sites.filter(([x,z])=>x<0).sort((a,b)=>a[1]-b[1])[0].slice(0,2)")
    if not options.baseline:
        assert e("sites.length>0 && sites.every(s=>s[2]==='树干占地')")
    for name,where,reason in [('pond',[-8.5,15],'地基需要连续陆地'),('tree',tree,'树干占地')]:
        xy=point(name,where,expect=reason)
        before=state()
        p.mouse.click(*xy)
        print(name,before,state())
        if not options.baseline:
            assert before==state()
    if options.baseline:
        browser.close()
        raise SystemExit()

    for name,where,item in [('bridge',[2,114],'stone-bridge'),('lily',[-4,114],'waterside-lily')]:
        xy=point(name,where,item)
        p.mouse.click(*xy)
        assert state()[1][-1][0]==item,state()
    lawn=[tree[0],tree[1]+5.75]
    xy=point('lawn',lawn)
    before=state()
    p.mouse.click(*xy)
    placed=state()
    print('placed',placed)
    assert placed[0]==before[0]-19 and placed[1][-1][0]=='tudor'
    p.mouse.move(*xy)
    p.mouse.down()
    p.mouse.move(*e("p=>project(p)",tree),steps=8)
    p.wait_for_timeout(300)
    drag=e("[b.currentGhostStatus,b.draftProp?.x,b.draftProp?.z]")
    p.mouse.up()
    print('drag',drag,state())
    assert drag[0]['reason']=='树干占地' and state()==placed
    assert e("()=>{const p=life.home.placed.at(-1),v=b.props.get(p.id).model.group.position;return v.x===p.x&&v.z===p.z}")
    for portrait in [False,True]:
        if portrait:
            p.set_viewport_size({'width':412,'height':870})
            p.keyboard.press('F1')
        else:
            p.locator('.build-dock [data-studio=help]').first.click()
        info=p.get_by_text('在凝露港，红圈表示不能摆放',exact=False).last
        info.wait_for(state='visible')
        info.scroll_into_view_if_needed()
        assert info.is_visible()
        p.keyboard.press('F1')
        p.wait_for_function("__game.state==='build'")
        assert state()==placed
    print('help and restore OK',errors)
    assert not errors
    browser.close()
