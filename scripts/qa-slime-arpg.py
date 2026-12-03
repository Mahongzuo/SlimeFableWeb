"""Production combat comparison. Chrome is headless and pointer lock is disabled before navigation."""
import argparse
import base64
import importlib.util
import json
import re
import subprocess
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'qa/evidence'
DAY = '2026-12-02T13:30:00+08:00'
SAVE = {'v': 1, 'quality': 'low', 'homeClockMinute': 810, 'homeWeather': 'clear',
        'meta': {'createdAt': 1777777777700}, 'life': {'home': {'ranch': {'starter': 'capybara', 'animals': []}},
        'forms': {'date':'2026-12-02','visits':{'guardian':{'district':'park','index':0,'found':True}}}}}
NO_LOCK = 'Element.prototype.requestPointerLock=()=>Promise.resolve()'


def suite(name):
    spec = importlib.util.spec_from_file_location(name, Path(__file__).with_name(name + '.py'))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


# Duplicate the final game mix in memory. Each game AudioContext retains its own processing graph.
AUDIO = """const qaConnect=AudioNode.prototype.connect, qaMaster=new AudioContext(), qaMix=qaMaster.createMediaStreamDestination();
const qaBuses=new Map();
AudioNode.prototype.connect=function(to,...args){
  if(to===this.context.destination && this.context instanceof AudioContext){
    let bus=qaBuses.get(this.context);
    if(!bus){
      bus=this.context.createMediaStreamDestination();qaBuses.set(this.context,bus);
      qaConnect.call(qaMaster.createMediaStreamSource(bus.stream),qaMix);
    }
    qaConnect.call(this,bus,...args);
  }
  return qaConnect.call(this,to,...args);
};
window.qaAudio=qaMix;window.qaResume=()=>Promise.all([qaMaster,...qaBuses.keys()].map(c=>c.resume()));"""

SETUP = """id=>{window.g=__game;window.a=g.app;window.f=g.forms;window.s=__slime;
  document.querySelector('dialog[open] [data-action=close]')?.click();
  a.director.mode='clear';a.director.setTime(810);
  const p=f.locations.get(id);s.teleport([p[0],p[1],p[2]+2.9]);s.yaw=0;s.pitch=.18;s.arm=4.1;
  s.forward=[0,0,-1];}"""

RECORD = r"""async ({id,video})=>{
  const c=f.combat, n=120, fps=30;
  const start=[...s.position], target=[...c.foe.position], events=[], hits=[], positions=[], labels=[];
  if(video){
    // A fixed three-quarter camera keeps both feet and the defender's shield in the comparison.
    const center=[(start[0]+target[0])/2,(start[1]+target[1])/2+.73,(start[2]+target[2])/2];
    const offset=[[4.1,2.25,1.45],[-4.1,2.25,1.45],[3.2,3.4,2.25]].find(d=>
      !s.world.cast(center,center.map((p,i)=>p+d[i]),.10,true))??[3,3,2];
    a.ctx.onUpdate(()=>{a.camera.position.set(...center.map((p,i)=>p+offset[i]));
      a.camera.lookAt(...center);a.camera.updateMatrixWorld();});
  }
  const fx=s.combatImpact, hit=fx.hit.bind(fx), text=s.spawnFloatingText.bind(s), event=c.host.event.bind(c.host);
  let frame=0, firstImage=null, chunks=[], finish, recorder;
  fx.hit=(...args)=>{hits.push({frame,weight:args[0],slot:args[3]?.slot,step:args[3]?.step});return hit(...args);};
  c.host.event=(side,form,e)=>{events.push({frame,type:e.type,side,form,damage:e.damage});return event(side,form,e);};
  s.spawnFloatingText=(p,t,...args)=>{if(/\d/.test(t))labels.push({frame,text:t});return text(p,t,...args);};
  const canvas=a.renderer.domElement;
  if(video){
    await qaResume();const stream=canvas.captureStream(fps);
    stream.addTrack(qaAudio.stream.getAudioTracks()[0].clone());
    recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8,opus',videoBitsPerSecond:4500000});
    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
    finish=new Promise(resolve=>{recorder.onstop=resolve;});recorder.start();
  }
  const begin=performance.now();
  for(frame=0;frame<n&&c.active;frame++){
    // The same targets, combat clock and input sequence in both builds. AI remains live.
    if([6,14,22,30,38,46,54,62,70,78,86,94,102].includes(frame))s.attack();
    if(frame===59)s.castSkill('E');
    for(let i=0;i<2;i++)a.step(1/60);
    const gap=Math.hypot(s.position[0]-c.foe.position[0],s.position[2]-c.foe.position[2]);
    positions.push({frame,gap,feet:[...s.position],hp:c.foeHp,guard:c.foeGuard});
    if(video&&!firstImage&&hits.some(h=>h.frame===frame&&h.weight!=='cast')){
      firstImage=canvas.toDataURL('image/jpeg',.94).split(',')[1];
    }
    if(video)await new Promise(r=>setTimeout(r,Math.max(0,begin+(frame+1)*1000/fps-performance.now())));
  }
  let webm;
  if(video){
    recorder.stop();await finish;
    const blob=new Blob(chunks,{type:'video/webm'});
    webm=await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.readAsDataURL(blob);});
  }
  return {id,frames:frame,start,target,events,hits,labels,positions,firstImage,webm};
}"""


SHIELDS = r"""()=>{
  const c=f.combat,rows=[],labels=[],sounds=[],events=[];
  const text=s.spawnFloatingText.bind(s), sound=s.combatImpact.sound, emit=c.host.event.bind(c.host);
  s.spawnFloatingText=(point,t,...rest)=>{if(/\d/.test(t))labels.push(t);return text(point,t,...rest);};
  s.combatImpact.sound=cue=>{sounds.push(cue.weight);sound?.(cue);};
  c.host.event=(side,form,e)=>{events.push(e.type);return emit(side,form,e);};
  // Hold each actual defense pose while the same water projectile crosses the short lane.
  // The live film above separately exercises autonomous AI and the normal render loop.
  c.ai=()=>{};
  const p=f.locations.get('guardian');
  for(const mode of ['front','rear','break','dodge']){
    s.teleport([p[0],p[1],p[2]+1.75]);s.forward=[0,0,-1];s.yaw=0;
    c.start('guardian',[...p]);s.combat.reset();s.setElement(0,true);
    const foe=c.opponent, proxy=c.proxy;
    if(mode==='rear')foe.yaw+=Math.PI;
    if(mode==='break')foe.resources.guardian.guard=1;
    if(mode==='dodge'){c.begin(foe,'dodge');foe.action.time=.07;}
    events.length=labels.length=sounds.length=0;
    const before=c.foeHp;s.attack();
    for(let i=0;i<34;i++){s.update(s.elapsed+1/60,1/60);c.update(1/60);s.renderCombat(()=>{});}
    rows.push({mode,damage:before-c.foeHp,guard:c.foeGuard,aura:proxy.aura,events:[...events],labels:[...labels],sounds:[...sounds]});
  }
  return rows;
}"""


def pursuit_interrupt(page):
    # Keep real pointer/key handling. Stop the render loop between inputs so E lands in the first windup frame.
    canvas=page.locator('canvas').first
    point=canvas.bounding_box()
    x,y=point['x']+point['width']*.48,point['y']+point['height']*.48
    assert page.evaluate("([x,y])=>document.elementFromPoint(x,y)===a.renderer.domElement",[x,y])
    def setup():
        page.evaluate("""()=>{const q=f.combat.foe.position;s.teleport([q[0],q[1],q[2]+2.9]);s.forward=[0,0,-1];s.yaw=0;
          s.grounded=true;s.velocity=[0,0,0];s.skills.reset();s.setElement(1,true);s.keys.clear();
          window.anim=n=>{for(let i=0;i<n;i++){const dt=f.prepare(1/60);if(dt)s.update(s.elapsed+dt,dt);f.update(dt)}};
          window.startFoot=[...s.position];}""")
        page.mouse.click(x,y)
        assert page.evaluate("s.combat.active && !!s.pursuit")
    setup()
    page.keyboard.press('e')
    first=page.evaluate("""()=>{const end=[...s.position],cancelled=!s.combat.active&&!s.pursuit;
      anim(3);return {cancelled,travel:Math.hypot(end[0]-startFoot[0],end[2]-startFoot[2]),
        rebound:Math.hypot(end[0]-s.position[0],end[2]-s.position[2])};}""")
    assert first['cancelled'] and first['travel']>1 and first['rebound']<.08,first
    page.mouse.click(x,y)
    assert page.evaluate("s.combat.active&&s.combat.index===0")
    setup()
    page.mouse.click(x,y,button='right')
    assert page.evaluate("s.isDashing&&!s.pursuit")
    page.mouse.click(x,y)
    buffered=page.evaluate("""()=>{const queued=s.attackAfterDodge&&!s.combat.active;let frames=0;
      while(s.isDashing&&frames++<80)anim(1);anim(1);
      return {queued,frames,started:s.combat.active,firstStep:s.combat.index};}""")
    assert buffered['queued'] and buffered['started'] and buffered['firstStep']==0,buffered
    return {'bundle':page.evaluate("[...document.scripts].map(x=>x.src).find(x=>x.includes('/home-'))"),
            'dashSkill':first,'homeDodge':buffered}


def encounter(browser, base, label, enemy, video, shields=False, interrupt=False):
    ctx = browser.new_context(viewport={'width': 960, 'height': 540}, timezone_id='Asia/Shanghai')
    ctx.add_init_script(NO_LOCK + ';localStorage.setItem("slimefable.web.save.v1",' + json.dumps(json.dumps(SAVE)) + ');')
    ctx.add_init_script(AUDIO)
    page = ctx.new_page()
    page.set_default_timeout(150000)
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.clock.set_fixed_time(DAY)
    page.goto(base + '/?style=classic', wait_until='domcontentloaded')
    page.wait_for_function("window.__game?.state==='play'&&__slime.ready&&__game.forms.locations.size===3")
    page.evaluate(SETUP, enemy)
    page.wait_for_function("id=>f.npcs.get(id)?.actor?.root.visible", arg=enemy)
    page.evaluate("""async id=>{await f.npcs.get(id).actor.warm();a.renderer.setAnimationLoop(null);a.renderer.setPixelRatio(1);
      for(let i=0;i<12;i++)a.step(1/60);g.interact();}""", enemy)
    page.keyboard.press('f')
    panel = page.locator('.form-dialog[open]')
    panel.get_by_text('开始挑战', exact=True).click()
    assert page.evaluate('f.combat.active && f.combat.form==="slime"')
    page.evaluate("""id=>{s.keys.clear();s.setElement(id==='florolo'?0:1,true);
        const q=f.combat.foe.position;s.yaw=Math.atan2(s.position[0]-q[0],s.position[2]-q[2]);
        s.forward=[-Math.sin(s.yaw),0,-Math.cos(s.yaw)];}""", enemy)
    print(label, 'recording', enemy, flush=True)
    if interrupt:
        result=pursuit_interrupt(page)
        assert not errors,errors
        ctx.close()
        return result
    if shields:
        rows=page.evaluate(SHIELDS)
        if label=='after':
            for row in rows:
                mode=row['mode'];kind={'front':'block','rear':'hit','break':'break','dodge':'perfect'}[mode]
                assert kind in row['events'],row
                if mode=='dodge':
                    assert row['damage']==0 and not row['labels'] and not set(row['sounds'])-{'cast'},row
                else:
                    assert len(row['labels'])==1 and int(re.search(r'\d+',row['labels'][0])[0])==row['damage'],row
                assert (row['aura'] is None)==(mode in ('front','dodge')),row
        assert not errors,errors
        ctx.close()
        return rows
    row = page.evaluate(RECORD, {'id': enemy, 'video': video})
    row['bundle'] = page.evaluate("Array.from(document.scripts,s=>s.src).find(s=>s.includes('/home-')).split('/').pop()")
    raw, image = row.pop('webm', None), row.pop('firstImage', None)
    if video:
        prefix = OUT / f'slime-arpg-{label}-{enemy}'
        with tempfile.TemporaryDirectory() as tmp:
            source = Path(tmp) / 'source.webm'
            source.write_bytes(base64.b64decode(raw))
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(source), '-map', '0:v:0', '-map', '0:a:0',
                            '-vf', 'fps=30', '-c:v', 'libx264', '-preset', 'fast', '-crf', '20', '-c:a', 'aac', '-movflags',
                            '+faststart', '-pix_fmt', 'yuv420p', str(prefix.with_suffix('.mp4'))], check=True)
        if image:
            prefix.with_suffix('.jpg').write_bytes(base64.b64decode(image))
        volume = subprocess.run(['ffmpeg','-hide_banner','-i',str(prefix.with_suffix('.mp4')),'-vn','-af',
                                 'volumedetect','-f','null','-'],capture_output=True,text=True,check=True)
        peak = float(re.search(r'max_volume: ([-\d.]+) dB',volume.stderr)[1])
        assert peak > -55,peak
        row['audioPeakDb'] = peak
    assert not errors, errors
    ctx.close()
    return row


def home_and_duel(browser,base):
    ctx=browser.new_context(viewport={'width':960,'height':600},timezone_id='Asia/Shanghai')
    ctx.add_init_script(NO_LOCK+';localStorage.setItem("slimefable.web.save.v1",'+json.dumps(json.dumps(SAVE))+');')
    page=ctx.new_page()
    page.clock.set_fixed_time(DAY)
    page.goto(base+'/?date=1021',wait_until='domcontentloaded')
    page.wait_for_function("window.__game?.state==='play'&&__slime.latest?.count",timeout=150000)
    page.evaluate("document.querySelector('dialog[open] [data-action=close]')?.click()")
    page.keyboard.press('F1')
    page.locator('[data-guide-sec="combat"]').click()
    page.locator('article.g-card').last.scroll_into_view_if_needed()
    page.keyboard.press('F1')
    page.wait_for_function("__game.state==='play'")
    page.evaluate("""()=>{window.s=__slime;window.g=__game;g.app.renderer.setAnimationLoop(null);
      window.exercise=(count)=>{for(let i=0;i<count;i++){s.update(s.elapsed+1/60,1/60);s.renderCombat(()=>{});}};
      const t=s.combat.targets[0],q=t.position;t.maxHealth=t.health=5000;
      const d=3;for(let i=0;i<24;i++){
        const yaw=i*Math.PI/12,x=q[0]+d*Math.sin(yaw),z=q[2]+d*Math.cos(yaw),y=s.world.terrain(x,z);
        if(y==null||Math.abs(y-q[1])>.25||s.combat.blocked([x,y,z],q))continue;
        s.teleport([x,y,z]);s.yaw=yaw;s.forward=[-Math.sin(yaw),0,-Math.cos(yaw)];break;
      }s.setElement(1,true);exercise(4);window.qaStart=[...s.position];
    }""")
    point=suite('qa-combat-feedback').home_pointer(page)
    for _ in range(4):
        page.mouse.click(*point)
        page.evaluate('exercise(40)')
    dummy=page.evaluate("""()=>{const t=s.combat.targets[0];return {hits:t.hits,
      distance:Math.hypot(s.position[0]-qaStart[0],s.position[2]-qaStart[2]),hp:t.health,
      fluidSurface:s.latest.count};}""")
    assert dummy['hits']>=4 and dummy['distance']>1.4 and dummy['fluidSurface']>0,dummy
    page.evaluate("""()=>{const people=g.save.data.life.people;
      people.known.einstein={date:'2026-11-30',element:1};people.following='einstein';window.d=g.duel;}""")
    page.keyboard.press('B')
    page.locator('[data-people]').click()
    page.locator('.people-panel button').filter(has_text='爱因斯坦').first.click()
    page.get_by_role('button',name='约一场切磋',exact=True).click()
    page.get_by_role('button',name='进入练习场',exact=True).click()
    page.wait_for_function('()=>{d.update(.032);return d.actor.ready}',polling=32,timeout=90000)
    page.evaluate('d.update(.032)')
    page.get_by_role('button',name='开始切磋',exact=True).click()
    page.locator('.duel-board').get_by_role('button',name='F1 帮助').click()
    page.keyboard.press('F1')
    page.evaluate("""()=>{d.actor.setElement(4,true);d.actor.yaw=0;d.actor.forward=[0,0,-1];}""")
    hp=page.evaluate('d.foe.target.health')
    for _ in range(4):
        page.locator('.duel-moves').get_by_role('button',name='普攻').click()
        page.evaluate('()=>{for(let i=0;i<38 && d.phase==="fight";i++)d.update(1/60);}')
    landed=page.evaluate('d.foe.target.hits')
    damage=hp-page.evaluate('d.foe.target.health')
    assert landed>0 and damage>0,(landed,damage)
    ctx.close()
    return {'training':dummy,'historyVisitor':{'hits':landed,'damage':damage,'guideReturned':True}}


def field_access(browser, base, mode):
    touch = mode != 'desktop'
    size = {'portrait': (390,844), 'landscape': (844,390), 'desktop': (960,600)}[mode]
    ctx=browser.new_context(viewport=dict(zip(('width','height'),size)),has_touch=touch,
                            is_mobile=touch,reduced_motion='reduce' if mode=='landscape' else 'no-preference')
    ctx.add_init_script(NO_LOCK)
    page=ctx.new_page()
    page.goto(base+'/level.html?id=1021-rpg',wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.latest?.count && __level.phase==='play'", timeout=120000)
    page.locator('.gate-help-launch').wait_for()
    if touch: page.locator('.gate-help-launch').tap()
    else: page.keyboard.press('F1')
    panel=page.locator('#gate-help[open]')
    panel.wait_for()
    summary=panel.locator('summary')
    if summary.count():summary.first.click()
    panel.locator('li').last.scroll_into_view_if_needed()
    clock=page.evaluate('__level.encounter.clock')
    page.wait_for_timeout(120)
    assert page.evaluate('__level.encounter.clock')==clock
    panel.locator('.gh-back').click()
    assert page.evaluate('__level.phase')=='play'
    feedback=suite('qa-combat-feedback')
    page.evaluate(feedback.FIELD.replace('observe=>','()=>',1).replace('observe(a)',f'({feedback.OBSERVE})(a)',1))
    page.evaluate('feedbackQA.setup(0,5.5)')
    for i in range(4):
        pos=(size[0]//2,size[1]//2)
        if touch:page.touchscreen.tap(*pos)
        else:page.mouse.click(*pos)
        page.wait_for_function("step=>feedbackQA.hits.some(h=>h.source?.kind==='basic'&&h.source.step===step)",arg=i)
    record=page.evaluate("({hits:feedbackQA.target.target.hits,kick:feedbackQA.view,restore:feedbackQA.restore,body:__slime.latest.count})")
    assert record['hits']==4 and record['body'] and record['restore'] < 1e-6, record
    assert record['kick'] < 1e-6 if mode=='landscape' else record['kick'] > .025,record
    ctx.close()
    return record


def field_interrupt(browser,base):
    ctx=browser.new_context(viewport={'width':960,'height':600})
    ctx.add_init_script(NO_LOCK+""";const raf=window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame=cb=>raf(t=>{if(window.parkFrame)window.pendingFrames.push(cb);else cb(t)});
      window.pendingFrames=[];""")
    page=ctx.new_page()
    page.goto(base+'/level.html?id=1021-rpg',wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.latest?.count&&__level.phase==='play'",timeout=120000)
    qa=suite('qa-combat-feedback')
    page.evaluate(qa.FIELD.replace('observe=>','()=>',1).replace('observe(a)',f'({qa.OBSERVE})(a)',1))
    page.evaluate("window.parkFrame=true")
    page.wait_for_function('window.pendingFrames.length>0',polling=25)
    page.evaluate("""()=>{window.s=__slime;feedbackQA.setup(1,3);s.grounded=true;
        const start=s.combat.onSwingStart;window.starts=[];
        s.combat.onSwingStart=e=>{start(e);starts.push({step:e.comboIndex,clock:__level.encounter.clock,feet:[...s.position]})};}""")
    page.mouse.click(480,315)
    assert page.evaluate('s.combat.active&&!!s.pursuit')
    page.keyboard.press('Alt')
    page.mouse.click(480,315)
    assert page.evaluate('s.attackAfterDodge&&s.dodgeMotion!==null&&starts.length===1')
    page.evaluate("""()=>{window.parkFrame=false;for(const callback of window.pendingFrames.splice(0))requestAnimationFrame(callback)}""")
    page.wait_for_function('starts.length===2',timeout=20000)
    row=page.evaluate('({starts,bufferCleared:!s.attackAfterDodge,rollEnded:s.dodgeMotion===null})')
    assert row['bufferCleared'] and row['rollEnded'] and row['starts'][1]['step']==0,row
    ctx.close()
    return row


def field_matrix(browser,base):
    ctx=browser.new_context(viewport={'width':960,'height':600})
    ctx.add_init_script(NO_LOCK)
    page=ctx.new_page();page.set_default_timeout(120000)
    page.goto(base+'/level.html?id=1021-rpg',wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.latest?.count && __level.phase==='play'")
    qa=suite('qa-combat-feedback')
    page.evaluate(qa.FIELD.replace('observe=>','()=>',1).replace('observe(a)',f'({qa.OBSERVE})(a)',1))
    page.evaluate("""()=>{window.s=__slime;s.ctx.renderer.setAnimationLoop(null);
      window.runFrames=count=>{for(let i=0;i<count;i++){
        s.update(s.elapsed+1/60,1/60);s.renderCombat(()=>{});
      }};}""")
    result=[]
    for el in range(6):
        distance=4 if el in (0,2,4) else 1.65
        page.evaluate('args=>feedbackQA.setup(...args)',[el,distance])
        for step in range(4):
            row=page.evaluate("""step=>{const q=feedbackQA,t=q.target.target,prev=t.hits, hp=t.health;
              q.hits.length=0;s.attack();runFrames(54);
              return {step,landed:t.hits-prev,damage:hp-t.health,events:q.hits.slice()};
            }""",step)
            assert row['landed'] and row['damage']>0,(el,row)
            result.append({'element':el,**row})
        for slot in 'ERQ':
            page.evaluate('args=>feedbackQA.setup(...args)',[el,distance])
            row=page.evaluate("""slot=>{const q=feedbackQA,t=q.target.target,hp=t.health;
              s.skills.addEnergy(100);s.camera(.05);
              const def=s.castSkill(slot);if(!def)throw Error('cast denied '+slot);
              if(s.magic.cutting){
                const camera=s.ctx.camera, ndc=camera.position.clone().fromArray(t.position);
                ndc.y+=.52;ndc.project(camera);
                s.magic.cut('start',ndc.x-.22,ndc.y);s.magic.cut('end',ndc.x+.22,ndc.y);
              }
              runFrames(225);
              return {slot,archetype:def.archetype,landed:t.hits,damage:hp-t.health,
                events:q.hits.map(h=>({weight:h.weight,beat:h.source?.beat}))};
            }""",slot)
            assert row['landed']>0 and row['damage']>0,(el,row)
            result.append({'element':el,**row})
        print('contact matrix',el,'7 actions passed',flush=True)
    ctx.close()
    return result


def action_shot(browser,base):
    ctx=browser.new_context(viewport={'width':1440,'height':810})
    ctx.add_init_script(NO_LOCK)
    page=ctx.new_page()
    page.goto(base+'/level.html?id=1021-rpg',wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.latest?.count && __level.phase==='play'",timeout=120000)
    qa=suite('qa-combat-feedback')
    page.evaluate(qa.FIELD.replace('observe=>','()=>',1).replace('observe(a)',f'({qa.OBSERVE})(a)',1))
    page.evaluate("""()=>{const s=__slime,q=feedbackQA;q.setup(1,3);s.ctx.renderer.setPixelRatio(1);
      s.yaw+=.64;s.arm=2.7;s.pitch=.37;
      const render=s.renderCombat.bind(s);let count=0;
      s.renderCombat=draw=>{render(draw);
        if(q.hits.some(h=>h.source?.step===3)&&++count===2){s.ctx.renderer.setAnimationLoop(null);q.captured=true;}
      };
    }""")
    for i in range(4):
        page.mouse.click(710,405)
        page.wait_for_function("step=>feedbackQA.hits.some(h=>h.source?.step===step)",arg=i,timeout=12000)
    page.wait_for_function('feedbackQA.captured')
    shot=OUT/'slime-arpg-action.jpg'
    page.screenshot(path=shot,type='jpeg',quality=93)
    result=page.evaluate("({element:__slime.element,hits:feedbackQA.hits,vertices:__slime.latest.count,bundle:Array.from(document.scripts,s=>s.src).find(x=>x.includes('/level-'))})")
    ctx.close()
    return result


def comparison_movie():
    from PIL import Image, ImageDraw, ImageFont
    output=OUT/'slime-arpg-comparison.mp4'
    cmd=['ffmpeg','-hide_banner','-loglevel','error','-y']
    filters=[]
    frames=0
    with tempfile.TemporaryDirectory() as tmp:
        for i,(label,caption) in enumerate([('before','修复前'),('after','修复后')]):
            source=OUT/f'slime-arpg-{label}-guardian.mp4'
            info=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',str(source)]))
            video=next(x for x in info['streams'] if x['codec_type']=='video')
            audio=next(x for x in info['streams'] if x['codec_type']=='audio')
            assert abs(float(audio['start_time']))<.005
            frames+=int(video['nb_frames'])
            # The recorder's audio clock starts slightly before the first delivered video frame.
            # Hold that first frame during pre-roll so the original game audio stays in sync.
            lead=float(video['start_time'])
            tag=Image.new('RGBA',(115,43))
            draw=ImageDraw.Draw(tag)
            draw.rounded_rectangle((0,0,114,42),radius=7,fill=(16,23,27,210))
            draw.text((57,21),caption,font=ImageFont.truetype('msyhbd.ttc',24),anchor='mm',fill='white')
            image=Path(tmp)/f'{label}.png'
            tag.save(image)
            cmd+=['-i',str(source),'-i',str(image)]
            filters+= [f'[{2*i}:v]setpts=PTS-STARTPTS,tpad=start_mode=clone:start_duration={lead}[base{i}]',
                       f'[base{i}][{2*i+1}:v]overlay=18:16[v{i}]',
                       f'[{2*i}:a]asetpts=PTS-STARTPTS[a{i}]']
        filters.append('[v0][a0][v1][a1]concat=n=2:v=1:a=1[v][a]')
        subprocess.run(cmd+['-filter_complex',';'.join(filters),'-map','[v]','-map','[a]',
                            '-c:v','libx264','-crf','17','-preset','fast','-r','30','-c:a','aac','-b:a','192k',
                            '-pix_fmt','yuv420p','-movflags','+faststart',str(output)],check=True)
    subprocess.run(['ffmpeg','-v','error','-xerror','-i',str(output),'-f','null','-'],check=True)
    final=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',str(output)]))
    assert {x['codec_name'] for x in final['streams']}=={'h264','aac'}
    count=int(next(x for x in final['streams'] if x['codec_type']=='video')['nb_frames'])
    assert count>=frames,(count,frames)
    return {'output':output.name,'sourceFrames':frames,'framesWithPreroll':count}


def main():
    cli=argparse.ArgumentParser()
    cli.add_argument('--base',default='http://127.0.0.1:5278')
    cli.add_argument('--label',choices=['before','after'],default='after')
    cli.add_argument('--suite',choices=['film','entries','controls','audio','contacts','shields','shot','interrupt','comparison'],default='film')
    args=cli.parse_args()
    if args.suite=='comparison':
        print(comparison_movie(),flush=True)
        return
    base=args.base.rstrip('/')
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist','--enable-unsafe-swiftshader',
                                                                         '--autoplay-policy=no-user-gesture-required'])
        if args.suite=='film':
            result=[encounter(browser,base,args.label,'guardian',True)]
        elif args.suite=='shields':
            result=encounter(browser,base,args.label,'guardian',False,shields=True)
        elif args.suite=='interrupt':
            result={'island':encounter(browser,base,args.label,'guardian',False,interrupt=True),
                    'field':field_interrupt(browser,base)}
        elif args.suite=='entries':
            result={id:encounter(browser,base,args.label,id,False) for id in ['phoebe','florolo']}
            result['homeAndDuel']=home_and_duel(browser,base)
        elif args.suite=='controls':
            result={mode:field_access(browser,base,mode) for mode in ['desktop','portrait','landscape']}
        elif args.suite=='contacts':
            result=field_matrix(browser,base)
        elif args.suite=='shot':
            result=action_shot(browser,base)
        else:
            audio=suite('qa-element-audio')
            result={scene:audio.scene(browser,base+'/',scene=='home') for scene in ['home','rpg']}
        browser.close()
    (OUT/f'slime-arpg-{args.label}-{args.suite}.json').write_text(json.dumps(result,ensure_ascii=False,indent=1),encoding='utf8')


if __name__=='__main__':
    main()
