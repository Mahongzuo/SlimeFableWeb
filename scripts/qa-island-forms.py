"""Headless production smoke. Travel is accelerated; combat uses the live actors and their actual health."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parents[1] / 'qa' / 'evidence'

def capture(page, name):
    page.screenshot(path=OUT / ('island-forms-' + name + '.jpg'), type='jpeg', quality=88)

def run(browser, base, phone='', unlocked_save=None):
    size={'portrait':(420,840),'landscape':(852,393),'':(1024,680)}[phone]
    ctx = browser.new_context(viewport={'width':size[0],'height':size[1]}, has_touch=bool(phone))
    ctx.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
    ctx.add_init_script("performance.setResourceTimingBufferSize(8192)")
    ctx.add_init_script("""if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',
      JSON.stringify({v:1,meta:{createdAt:1777777777700},life:{coins:0}}))""")
    page = ctx.new_page()
    model_requests={}
    network=ctx.new_cdp_session(page)
    network.send('Network.enable')
    def model_response(event):
        response=event['response']
        url=response['url'].split('?')[0]
        if '/forms/' in url and url.endswith('.glb'):
            model_requests[event['requestId']]={'asset':url.rsplit('/',1)[1],
                'start':response.get('timing',{}).get('requestTime',event['timestamp'])}
    def model_finished(event):
        record=model_requests.get(event['requestId'])
        if record and 'start' in record:
            record['loadMs']=round((event['timestamp']-record.pop('start'))*1000)
            record['transferBytes']=event['encodedDataLength']
    network.on('Network.responseReceived',model_response)
    network.on('Network.loadingFinished',model_finished)
    # Keep yesterday's clearings and route reproducible for combat comparisons.
    page.clock.set_fixed_time('2026-12-02T12:00:00+08:00')
    errors = []
    page.on('pageerror', lambda exc: (errors.append(str(exc)), print('ERROR', exc, flush=True)))
    page.on('console',lambda msg: errors.append(msg.text) if 'Shader Error' in msg.text else None)
    page.on('response',lambda r: print('HTTP',r.status,r.url,flush=True) if r.status>=400 else None)
    page.goto(base, wait_until='domcontentloaded',timeout=180000)
    page.wait_for_function("window.__game?.state==='play' && __slime.ready",timeout=180000)
    starter=page.locator('dialog[open] [data-action=close]')
    if starter.count():starter.first.evaluate('b=>b.click()')
    page.evaluate("""()=>{window.g=__game;window.s=__slime;window.a=g.app;window.f=g.forms;
      g.graphics.set('low');a.director.setTime(800);a.director.mode='clear';
      window.step=(n=1)=>{for(let i=0;i<n;i++){const dt=f.prepare(.04);if(dt)s.update(s.elapsed+.04,dt);f.update(dt);}};
      window.visit=id=>{const p=f.locations.get(id);s.teleport([p[0],p[1],p[2]+1.8]);s.yaw=0;s.pitch=.18;
        s.forward=[0,0,-1];step(2);g.interact();};
      window.view=(p)=>{window.qaEye=[...p];a.step(.012);window.qaEye=null;};
      a.ctx.onUpdate(()=>{if(!window.qaEye)return;const p=qaEye;a.camera.position.set(p[0]+2.8,p[1]+1.92,p[2]-4.2);
        a.camera.lookAt(p[0],p[1]+.85,p[2]);a.camera.updateMatrixWorld();});
    }""")
    page.wait_for_function("f.locations.size===3",timeout=45000)
    print('spots',page.evaluate("[...f.locations]"),flush=True)
    if phone:page.get_by_role('button',name='展开大地图').tap()
    else:page.keyboard.press('m')
    page.locator('.history-map-dialog[open]').wait_for()
    assert page.locator('.history-map-dialog option[value^="forms-"]').count()==3
    if phone:
        page.locator('.history-map-dialog').get_by_text('关闭 M',exact=True).tap()
        touch=ctx.new_cdp_session(page)
        page.locator('.form-launch').wait_for(state='visible')
        box=page.locator('.form-launch').bounding_box()
        point={'x':box['x']+box['width']/2,'y':box['y']+box['height']/2}
        touch.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[point]})
    else:
        page.keyboard.press('m')
        page.keyboard.down('Tab')
    page.locator('.form-wheel:visible').wait_for()
    assert page.locator('.form-wheel [data-locked=true]').count()==3
    capture(page,'wheel-'+phone if phone else 'wheel')
    if phone:touch.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    else:page.keyboard.up('Tab')
    page.evaluate("visit('phoebe')")
    page.wait_for_function("f.npcs.get('phoebe')?.actor?.root.visible",timeout=90000)
    page.evaluate("g.interact()")
    assert page.evaluate("g.focus?.spot?.id")=='invite-phoebe'
    if phone:page.locator('[data-act=interact]').tap()
    else:page.keyboard.press('f')
    panel=page.locator('.form-dialog[open]')
    panel.wait_for()
    if phone:panel.get_by_text('F1 帮助',exact=True).tap()
    else:page.keyboard.press('F1')
    panel.locator('.form-dialog-body').evaluate('el=>el.scrollTop=el.scrollHeight')
    assert panel.get_by_text('寻访与幻形',exact=True).is_visible()
    assert panel.get_by_text('对手和她已经放出的招式会停在原地',exact=False).is_visible()
    capture(page,'help-'+phone if phone else 'help-wide')
    panel.get_by_text('返回',exact=True).click()
    if phone:
        assert panel.get_by_text('开始挑战',exact=True).is_visible() and not errors
        # Bring across the save actually earned in the desktop run and use touch throughout.
        page.add_init_script("localStorage.setItem('slimefable.web.save.v1',"+json.dumps(unlocked_save)+")")
        page.reload(wait_until='domcontentloaded')
        page.wait_for_function("window.__game?.forms?.combat.form==='phoebe'&&__slime.humanoid&&!__game.forms.changing",timeout=150000)
        page.locator('.form-launch').wait_for(state='visible')
        box=page.locator('.form-launch').bounding_box()
        start={'x':box['x']+box['width']/2,'y':box['y']+box['height']/2}
        touch.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[start]})
        page.locator('.form-wheel:visible').wait_for()
        touch.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[dict(start,x=start['x']-40)]})
        touch.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        page.wait_for_function("__game.forms.combat.form==='florolo' && !__game.forms.changing",timeout=90000)
        page.locator('[data-form-action=E]').tap()
        page.wait_for_function("__game.forms.combat.cooldowns.skill>0")
        assert not errors,errors
        ctx.close()
        return {'touchWheel':True,'touchInvite':True,'helpReturned':True,'selected':'florolo','skill':True}
    # Keep the real renderer available for evidence. Advance fixed-time combat between rendered frames.
    page.evaluate("a.renderer.setAnimationLoop(null)")
    panel.get_by_text('开始挑战',exact=True).click()
    audit={'day':page.evaluate('f.book.date'),'saveSeed':1777777777700}
    for id in ['phoebe','guardian','florolo']:
        if id!='phoebe':
            page.evaluate("id=>visit(id)",id)
            page.wait_for_function("id=>!!f.npcs.get(id)?.actor",arg=id,timeout=90000)
            page.evaluate("step(2);g.interact()")
            page.keyboard.press('f');panel.get_by_text('开始挑战',exact=True).click()
        assert page.evaluate('f.combat.active')
        line=page.evaluate("""()=>{let hits=s.combat.totalHits,frames=0;
          while(f.combat.active&&frames++<2600){
            const target=f.combat.foe.position,dx=target[0]-s.position[0],dz=target[2]-s.position[2];
            s.yaw=Math.atan2(-dx,-dz);s.forward=[-Math.sin(s.yaw),0,-Math.cos(s.yaw)];
            const dist=Math.hypot(dx,dz),flower=f.combat.foe.form==='florolo';
            if(dist>(flower?3.6:1.25))s.keys.add('KeyW');else s.keys.delete('KeyW');
            if(flower){const [cx,,cz]=f.match.center,side=(cx-s.position[0])*Math.cos(s.yaw)-(cz-s.position[2])*Math.sin(s.yaw);
              const dir=side>=0?'KeyD':'KeyA';s.keys.delete(dir==='KeyD'?'KeyA':'KeyD');
              if(f.combat.foe.pose.name==='skill'||f.combat.foe.pose.name==='ultimate'||f.combat.foe.pose.name==='technique')s.keys.add(dir);
              else s.keys.delete(dir);}
            if(frames%7===1)s.attack();
            if(frames%12===1){s.castSkill('E');s.castSkill('R');if(s.element===2||s.element===3)s.castSkill('Q');}
            if(frames%38===1)s.setElement([0,2,3,4,1][Math.floor(frames/38)%5]);
            step();
          }s.keys.clear();return {frames,hits:s.combat.totalHits-hits,won:f.controls.panel?.won,detail:f.controls.panel?.message};}""")
        print('battle',id,line,flush=True);audit[id]=line
        assert line['won'],line
        panel.get_by_text('回到岛上',exact=True).click()
    assert page.evaluate("Object.values(f.book.wins).every(n=>n===1)&&Object.keys(f.book.wins).length===3")
    page.evaluate("s.teleport([2,s.world.terrain(2,60),60]);s.yaw=0;s.forward=[0,0,-1];step(4);g.interact()")
    page.wait_for_timeout(1800)  # Scenery is sampled after the previous encounter's floating damage labels expire.
    for id,key in [('phoebe','ArrowRight'),('guardian','ArrowDown'),('florolo','ArrowLeft')]:
        page.keyboard.down('Tab');page.locator('.form-wheel:visible').wait_for()
        page.keyboard.press(key);page.keyboard.up('Tab')
        page.wait_for_function('id=>f.combat.form===id',arg=id,timeout=60000)
        page.evaluate("""()=>{step(7);view(s.position);}""")
        capture(page,'morph-'+id)
        page.evaluate("step(12);s.setMenuPointer('forms',false)")
        assert page.evaluate("""()=>{s.pressUltimate();return !s.qDown &&
          ['E','R','Q'].every(slot=>s.castSkill(slot)===null);}"""),id
        page.keyboard.press('q')
        assert page.evaluate("f.combat.playerPose.name")== 'ultimate'
        page.evaluate("step(4)")
        if id=='phoebe':
            page.wait_for_function("f.bodies.get('phoebe').actor.shot",timeout=90000)
        if id=='phoebe':
            audit['cinematicFrameMs']=page.evaluate("""()=>{const times=[];a.renderer.getContext().finish();for(let i=0;i<8;i++){
              step(12);const start=performance.now();a.step(.016);a.renderer.getContext().finish();
              times.push(Math.round(performance.now()-start));}return times;}""")
        else:
            page.evaluate("step("+('12' if id=='guardian' else '48')+");view(s.position)")
        capture(page,'skill-'+id)
        page.evaluate('step(230)')
    # An unlocked form can actually start a new fight, then switch with damaged health and used resources.
    page.evaluate("visit('phoebe')")
    page.wait_for_function("f.npcs.get('phoebe')?.actor",timeout=90000)
    page.evaluate("step(2);g.interact()");page.keyboard.press('f')
    panel.get_by_text('开始挑战',exact=True).click()
    page.keyboard.press('e')
    page.evaluate("step(35)")
    before=page.evaluate("({hp:f.combat.hp,cool:f.combat.cooldowns.skill,notes:f.combat.notes})")
    page.keyboard.down('Tab');page.locator('.form-wheel:visible').wait_for()
    assert page.evaluate("f.prepare(.04)")==.01
    page.keyboard.press('ArrowRight');page.keyboard.up('Tab')
    page.wait_for_function("f.combat.form==='phoebe'")
    assert page.evaluate("f.combat.hp")==before['hp']
    page.evaluate("step(20)")
    page.keyboard.press('Escape');panel.get_by_text('认输',exact=True).click()
    panel.get_by_text('回到岛上',exact=True).click()
    page.evaluate("step(1)")
    page.keyboard.press('v');page.evaluate("step(2)")
    build=page.evaluate("({state:g.state,human:s.humanoid,form:f.combat.form,modal:f.controls.modalOpen})")
    assert build=={'state':'build','human':False,'form':'slime','modal':False},build
    page.keyboard.press('v');page.evaluate("step(160)")
    page.wait_for_function("f.combat.form==='phoebe'")
    page.evaluate("step(20)")
    assert page.evaluate("g.state==='play'&&s.humanoid&&f.bodies.get('phoebe').actor.root.visible")
    audit['buildRestored']=True
    # Enter each island using the production travel and streaming functions.
    audit['outerIslands']=[]
    for island in ['cangque','atlantis','four-harbors']:
        page.evaluate("""id=>{const o=__ocean;const dest=o.islands.outer.find(site=>site.map.id===id)?.map;
          o.enterGate(true,dest);}""",island)
        page.wait_for_function("""()=>{const o=__ocean;o.arriveAtQuay();return !o.gateDeadline;}""",timeout=65000)
        assert page.evaluate("Math.hypot(s.position[0],s.position[2])>480"),island
        page.evaluate("step(20)")
        assert page.evaluate("s.humanoid&&f.combat.form==='phoebe'"),island
        walk=page.evaluate("""()=>{const from=[...s.position];s.keys.add('KeyW');step(6);s.keys.delete('KeyW');
          const meters=Math.hypot(s.position[0]-from[0],s.position[2]-from[2]);s.jump();step(2);
          const rise=s.position[1]-from[1];return {from,meters,rise};}""")
        assert walk['meters']>.03 and walk['rise']>.02,(island,walk)
        page.keyboard.press('k');assert page.evaluate("f.combat.playerPose.name==='heavy'"),island
        audit['outerIslands'].append({'id':island,'walk':walk,'heavy':True})
        page.evaluate("__ocean.enterGate(false);step(20)")
    audit['discovery']=page.evaluate("f.book.visits")
    audit['wallet']=page.evaluate("g.save.data.life.coins")
    audit['models']=list(model_requests.values())
    assert {entry['asset'] for entry in audit['models'] if 'loadMs' in entry}>={'Phoebe.glb','Qgirl.glb','Florolo.glb','bellfall.glb'},audit['models']
    audit['errors']=errors
    assert not errors,errors
    page.reload(wait_until='domcontentloaded',timeout=180000)
    page.wait_for_function("__game?.forms?.combat.form==='phoebe' && __slime.humanoid",timeout=150000)
    assert page.evaluate("__game.save.data.life.forms.visits")==audit['discovery']
    assert page.evaluate("__game.save.data.life.coins")==audit['wallet']
    audit['reloadRestored']=True
    page.clock.set_fixed_time('2026-12-03T12:00:00+08:00')
    page.evaluate("__game.forms.checkIn=0")
    page.wait_for_function("__game.forms.book.date==='2026-12-03'&&__game.forms.locations.size===3")
    audit['nextDay']=page.evaluate("""()=>{const f=__game.forms;return {selected:f.book.selected,wins:f.book.wins,
      claims:f.book.claims,visits:f.book.visits};}""")
    assert audit['nextDay']['wins']=={'phoebe':1,'guardian':1,'florolo':1}
    assert audit['nextDay']['selected']=='phoebe'
    assert audit['nextDay']['claims']=={'2026-12-02':7}
    assert audit['nextDay']['visits']!=audit['discovery']
    assert all(not visit['found'] for visit in audit['nextDay']['visits'].values())
    unlocked_save=page.evaluate("localStorage.getItem('slimefable.web.save.v1')")
    ctx.close()
    return audit,unlocked_save

def forest_route(browser,base,delay_model=False):
    viewport={'width':412,'height':844} if delay_model else {'width':1080,'height':720}
    ctx=browser.new_context(viewport=viewport,has_touch=delay_model,timezone_id='Asia/Shanghai')
    fixture={'v':1,'quality':'low','meta':{'createdAt':1777777777700},'life':{'home':{'ranch':{'starter':'capybara'}},'forms':{
        'date':'2026-12-03','visits':{'florolo':{'district':'forest','index':4,'found':False}}}}}
    ctx.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve();if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',"+json.dumps(json.dumps(fixture))+");")
    if delay_model:
        ctx.add_init_script("""const modelReady=new Promise(resolve=>window.allowFlorolo=resolve);
          const fetchAsset=window.fetch.bind(window);
          window.fetch=async(resource,...args)=>{
            if(new URL(resource.url??resource,location.href).pathname==='/forms/Florolo.glb')await modelReady;
            return fetchAsset(resource,...args);
          };""")
    page=ctx.new_page();page.set_default_timeout(90000)
    page.clock.set_fixed_time('2026-12-03T07:50:00+08:00')
    page.goto(base,wait_until='domcontentloaded')
    page.wait_for_function("window.__game?.state==='play' && __slime.ready")
    page.evaluate("document.querySelector('dialog[open] [data-action=close]')?.click()")
    page.wait_for_function("__game.forms.locations.size===3")
    initial=page.evaluate("""()=>{
      document.querySelector('dialog[open] [data-action=close]')?.click();
      window.g=__game;window.s=__slime;window.f=g.forms;window.m=g.historyMap;
      window.a=g.app;a.renderer.setAnimationLoop(null);
      const x=-62,z=67;s.teleport([x,s.world.support(x,z,s.world.terrain(x,z)+1,true),z]);
      for(let i=0;i<4;i++)a.step(.04);
      const marker=f.markers().find(p=>p.id.endsWith('-florolo')),feet=f.locations.get('florolo');
      return {bundle:[...document.scripts].map(i=>i.src).find(u=>u.includes('/home-')),
        landmark:[...s.position],feet,question:marker.position,visit:f.book.visits.florolo,
        distance:Math.hypot(x-feet[0],z-feet[2]),id:marker.id};
    }""")
    assert initial['visit']['district']=='forest' and not initial['visit']['found'] and initial['distance']>10,initial
    print('Forest visit:',initial,flush=True)
    if delay_model:
        page.evaluate("a.director.mode='snow';a.director.setTime(470);a.director.weather.cover=.84;a.director.weather.snow=1")
        page.get_by_role('button',name='展开大地图').tap()
    else:page.keyboard.press('m')
    page.get_by_label('选择地图标记').select_option(initial['id'])
    if not delay_model:capture(page,'forest-search-map')
    page.locator('.hm-card').get_by_role('button',name='追踪',exact=True).click()
    page.evaluate("""async()=>{
      for(let i=0;i<600&&!m.arrows.visible;i++){a.step(.04);await new Promise(r=>setTimeout(r,0));}
      if(!m.arrows.visible)throw Error('No ground arrows on the tracked route');
      const p=s.position,aim=m.segments.slice(Math.max(1,m.cursor)).find(q=>Math.hypot(q[0]-p[0],q[2]-p[2])>1);
      if(aim)s.yaw=Math.atan2(p[0]-aim[0],p[2]-aim[2]);
      for(let i=0;i<24;i++)a.step(.04);
    }""")
    page.evaluate("""()=>{
      let foundAt=null,walked=0,waitingFrames=0;
      g.ui.dismissKeysHint();
      const player=s.position.slice();
      window.followForest=async(stopForPhoto)=>{
      for(let i=0;i<3600;i++){
        const path=m.segments,p=s.position;
        if(!m.tracked)break;
        const next=path.slice(Math.max(1,m.cursor)).find(q=>Math.hypot(q[0]-p[0],q[2]-p[2])>.36);
        if(next){
          const dx=next[0]-p[0],dz=next[2]-p[2],d=Math.hypot(dx,dz);
          s.setGardenWalk([dx/d,dz/d]);s.yaw=Math.atan2(-dx,-dz);
        }else s.setGardenWalk(null);
        a.step(.04);
        if(window.allowFlorolo&&!f.book.visits.florolo.found&&
           Math.hypot(s.position[0]-f.locations.get('florolo')[0],s.position[2]-f.locations.get('florolo')[2])<2.4){
          if(!m.tracked)throw Error('Tracking ended before the character loaded');
          if(++waitingFrames===25)window.allowFlorolo();
        }
        walked+=Math.hypot(s.position[0]-player[0],s.position[2]-player[2]);
        player.splice(0,3,...s.position);
        if(f.book.visits.florolo.found&&foundAt===null)foundAt=[...s.position];
        if(stopForPhoto&&walked>=12)return;
        if(i%6===0)await new Promise(resolve=>setTimeout(resolve,0));
      }
      s.setGardenWalk(null);g.interact();
      return {foundAt,walked,waitingFrames,tracked:m.tracked,kind:f.markers().find(p=>p.id.endsWith('-florolo')).kind,
        player:[...s.position],visible:!!f.npcs.get('florolo')?.actor?.root.visible,focus:g.focus?.spot?.id};
      };
    }""")
    page.evaluate('followForest(true)')
    arrows=page.evaluate("""()=>{
      const mat=a.camera.matrix.clone(),path=[s.position,...m.segments.slice(m.cursor)];
      let aligned=0;
      for(let i=0;i<m.arrows.count;i++){
        m.arrows.getMatrixAt(i,mat);const e=mat.elements,tip=Math.hypot(e[8],e[10]);
        let best=Infinity,alignment=-1;
        for(let j=1;j<path.length;j++){
          const from=path[j-1],to=path[j],x=to[0]-from[0],z=to[2]-from[2],length=Math.hypot(x,z);
          if(length<.01)continue;
          const t=Math.max(0,Math.min(1,((e[12]-from[0])*x+(e[14]-from[2])*z)/(length*length)));
          const distance=Math.hypot(e[12]-from[0]-t*x,e[14]-from[2]-t*z);
          if(distance<best){best=distance;alignment=(-e[8]*x-e[10]*z)/(tip*length);}
        }
        if(alignment>.95)aligned++;
      }
      return {count:m.arrows.count,aligned};
    }""")
    assert arrows['count']>=3 and arrows['aligned']>=arrows['count']-1,arrows
    capture(page,'forest-trail-'+('phone' if delay_model else 'desktop'))
    result=page.evaluate('followForest(false)')
    result['groundArrows']=arrows
    assert page.evaluate('!m.arrows.visible && !m.dots.visible && !m.arrows.count && !m.dots.count')
    print(json.dumps(dict(initial=initial,result=result),ensure_ascii=False),flush=True)
    assert result['kind']=='known' and result['visible'] and result['focus']=='invite-florolo' and not result['tracked'],result
    if delay_model:assert result['waitingFrames']>=25,result
    else:capture(page,'forest-search-found')
    page.keyboard.press('f')
    panel=page.locator('.form-dialog[open]')
    panel.get_by_text('开始挑战',exact=True).click()
    assert page.evaluate("f.combat.foe?.form")== 'florolo'
    suffix='-loading' if delay_model else ''
    (OUT/f'island-forms-forest-search{suffix}.json').write_text(json.dumps(dict(initial=initial,result=result,opponent='florolo'),ensure_ascii=False,indent=2),encoding='utf8')
    ctx.close()

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--base',default='http://127.0.0.1:5278')
    parser.add_argument('--forest-route',action='store_true');args=parser.parse_args()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
        if args.forest_route:
            forest_route(browser,args.base);forest_route(browser,args.base,delay_model=True);browser.close();raise SystemExit(0)
        audit,unlocked_save=run(browser,args.base)
        audit['mobile']={mode:run(browser,args.base,mode,unlocked_save) for mode in ('portrait','landscape')}
        browser.close()
    (OUT/'island-forms-results.json').write_text(json.dumps(audit,ensure_ascii=False,indent=2),encoding='utf-8')
