"""Run against built Home in an isolated headless Chrome profile."""
import argparse, json, re
from pathlib import Path
from playwright.sync_api import sync_playwright
OUT=Path(__file__).resolve().parents[1]/'qa/evidence/sports-overhaul'
OUT.mkdir(parents=True,exist_ok=True)
def run(browser,base,mode):
    phone=mode.startswith('phone')
    ctx=browser.new_context(viewport={'width':390 if phone else 1080,'height':844 if phone else 690},has_touch=phone,locale='en-US' if mode.endswith('en') else 'zh-CN')
    ctx.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.locale.v1',navigator.language.startsWith('en')?'en':'zh-CN');
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium',life:{home:{ranch:{animals:[],starter:'later'}}}}))""")
    p=ctx.new_page()
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda e:(print('error',e.location,e.text[:180],flush=True),errors.append(e.text)) if e.type=='error' else None)
    p.on('response',lambda r:print('http',r.status,r.url,flush=True) if r.status>=400 else None)
    p.goto(base,wait_until='domcontentloaded')
    p.wait_for_function("window.__game?.state==='play' && window.__slime?.ready",timeout=160000)
    p.evaluate("""async()=>{
      Object.assign(window,{g:__game,s:__slime,a:__game.app,ss:__game.sports});
      await g.sportsPark.ready;a.renderer.setAnimationLoop(null);g.graphics.set('medium');
      a.director.setTime(840);a.director.mode='clear';a.director.update(a.director.weather.time+80);
      window.__homeCalib?.setInstantExposure(true);
      window.step=(n=1)=>{for(let i=0;i<n;i++)a.step(.025)};
      window.advance=t=>{for(let i=0;i<Math.round(t*100);i++)ss.update(.01)};
      window.frame=async(n=3)=>{for(let i=0;i<n;i++){
        while(s.busy)await new Promise(r=>setTimeout(r,6));a.step(.012)
      }};
      a.ctx.onUpdate(()=>{if(window.eye){a.camera.position.fromArray(eye);a.camera.lookAt(...aim);a.camera.updateMatrixWorld();
        ss.hud.update(m,ss.charge,ss.held,ss.intro,a.camera,s.position)}});
      window.visit=id=>{const c=g.sportsPark.courts.find(c=>c.sport===id),[x,y,z]=c.gate;
        s.teleport([x,y,z+.7]);a.camera.position.set(x,y+2.4,z+4.2);a.camera.lookAt(x,y+.95,z);a.camera.updateMatrixWorld();g.interact();
        if(g.focus?.spot.id!=='sports-'+id)throw Error('Gate '+g.focus?.spot.id);
      };
    }""")
    print(mode,p.evaluate("[document.documentElement.lang,performance.getEntriesByType('resource').map(o=>o.name).find(n=>/home-[\\w-]+.js/.test(n))]"),flush=True)
    if p.locator('dialog[open] [data-action=close]').count():p.locator('dialog[open] [data-action=close]').first.click()
    panel=p.locator('.sports-panel:not(.sports-help)')
    def snap(name):
        p.evaluate("frame()")
        report=p.evaluate("""()=>{
          const panel=document.querySelector('.sports-panel:not([hidden])');
          if(!panel)return ['no panel'];
          const bad=[...panel.querySelectorAll('button,.sport-label,.sport-banner,.sport-hint,.sport-world-meter,.sport-rank-strip')].filter(el=>{
            const r=el.getBoundingClientRect();
            return r.width&&(el.scrollWidth>el.clientWidth+1||r.x<0||r.right>innerWidth+1||r.top<0||r.bottom>innerHeight+1)
          }).map(el=>el.textContent);
          if([...document.querySelectorAll('.toast,#toast')].some(el=>el.getBoundingClientRect().width))bad.push('toast');
          const meter=panel.querySelector('.sport-world-meter:not([hidden])');
          if(meter){
            const r=meter.getBoundingClientRect(),b=panel.getBoundingClientRect();
            if(r.left<b.right&&r.right>b.left&&r.top<b.bottom&&r.bottom>b.top)bad.push('meter overlaps');
          }
          if(!s.latest?.count||s.latest.generation!==s.generation)bad.push('no fluid mesh');
          return bad;
        }""")
        if report:errors.append([name,report])
        english()
        p.screenshot(path=OUT/(mode+'-'+name+'.jpg'),quality=88)
        print(mode,name,flush=True)
    def english():
        if mode.endswith('en'):
            p.evaluate("()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))")
            text=p.locator('.sports-panel:not([hidden])').inner_text()
            bad=[line for line in text.splitlines() if re.search('[一-龥]',line)]
            if bad:errors.append([sport,bad])
    def help_check(mouse):
        before=p.evaluate('[m.time,m.players[0].distance,m.score.slice()]')
        if mouse:panel.locator('button',has_text='F1').first.click()
        else:p.keyboard.press('F1')
        help=p.locator('.sports-help')
        help.wait_for(state='visible',timeout=3000)
        english()
        if sport=='football':assert ('off-screen' if mode.endswith('en') else '画外') in help.inner_text()
        if sport=='basketball':assert ('low dribble' if mode.endswith('en') else '运球低') in help.inner_text()
        if sport=='basketball':assert ('pump fake' if mode.endswith('en') else '虚晃') in help.inner_text()
        if sport=='tennis':assert ('9–9' if mode.endswith('en') else '9 平') in help.inner_text()
        if sport=='badminton':assert ('eight shots' if mode.endswith('en') else '8 拍') in help.inner_text()
        if sport=='swim':assert all(t in help.inner_text() for t in ['18.5','38.5'])
        if sport in ['tennis','badminton']:assert ('the T.' if mode.endswith('en') else 'T 点') in help.inner_text()
        help.evaluate("el=>el.scrollTop=el.scrollHeight")
        p.evaluate('advance(.25)')
        assert before==p.evaluate('[m.time,m.players[0].distance,m.score.slice()]')
        if mouse:help.locator('button').click()
        else:p.keyboard.press('F1')
        assert panel.is_visible()
    for sport in ['football','basketball','tennis','badminton','swim']:
        p.evaluate("id=>visit(id)",sport)
        p.keyboard.press('f')
        panel.wait_for(state='visible',timeout=4000)
        english()
        p.evaluate("window.defaultTeams=[ss.my.slice(),ss.them.slice()]")
        for preset in [0,1]:
            panel.locator('.sport-presets button').nth(preset).click()
            assert p.evaluate("new Set([...ss.my,...ss.them]).size===ss.my.length+ss.them.length")
            english()
        p.evaluate("[ss.my,ss.them]=defaultTeams;ss.lobby()")
        if sport=='swim':
            panel.locator('.sport-styles:not(.sport-formats) button').nth(1).click()
            p.screenshot(path=OUT/(mode+'-styles.jpg'),quality=88)
        if sport=='football' and not phone:
            panel.locator('.sport-formats button').first.click()
            english()
            p.screenshot(path=OUT/(mode+'-formats.jpg'),quality=88)
        start=panel.locator('.sport-actions').last.locator('button').first
        if phone:start.tap()
        else:start.click()
        p.evaluate("window.m=ss.match;window.c=ss.court;window.fx=n=>ss.vfx.root.getObjectByName(n);advance(m.sport==='swim'?1.15:2.69)")
        print(sport,'match',p.evaluate("[ss.active,ss.models.length,ss.match?.time]"),flush=True)
        p.wait_for_function("ss.models.every(o=>o.group.children.some(q=>q.children.length))",timeout=22000)
        p.evaluate('frame(4)')
        help_check(True);help_check(False)
        before=p.evaluate('s.latest.radii[0].slice()')
        if sport=='swim':
            assert p.evaluate("m.swimDistance===50&&m.swimStyle==='butterfly'")
            assert p.evaluate("m.swimPhase==='ready'&&[0,1,2].every(i=>fx('startLamp'+i).visible)")
            snap('ready')
            p.evaluate("advance(m.waiting-.45)")
            assert p.evaluate("m.swimPhase==='set'")
            snap('set')
            p.evaluate("advance(m.waiting+.02)")
            snap('go')
            if phone:panel.locator('.sport-alt').tap()
            else:p.keyboard.press('Space')
            assert p.evaluate("m.swimStarted&&m.reactionMs<=240")
            if phone:panel.locator('.sport-main').tap()
            else:p.keyboard.press('f')
            p.evaluate('advance(.26)')
            p.keyboard.down('f')
            p.evaluate('advance(.34)')
            assert p.evaluate("m.dolphinKicks===2&&!fx('finishSprintLine').visible")
            snap('dive')
            p.evaluate('for(let i=0;i<200&&m.players[0].distance<3.5;i++)ss.update(.01)')
            p.keyboard.press('Space')
            snap('breakout')
            p.evaluate('advance(2.3)')
            snap('rhythm')
            assert panel.locator('.sport-world-meter').is_visible() and panel.locator('.sport-rank-strip').is_visible()
            assert p.evaluate("fx('turnBuoys').visible&&!fx('finishSprintLine').visible")
            p.evaluate("""()=>{window.savedLane={...m.players[1]};const q=m.players[1],me=m.players[0];
              q.distance=me.distance+1.6;q.x=me.x+1.6}""")
            snap('draft')
            assert p.evaluate("m.draftLeader>0&&fx('draftWake').visible")
            p.evaluate("Object.assign(m.players[1],savedLane)")
            p.evaluate('for(let i=0;i<1000&&m.players[0].distance<23.55;i++)ss.update(.01)')
            snap('turn')
            assert p.evaluate("""m.canFlip&&ss.hud.track.classList.contains('swim-action')&&
              ss.hud.tiny.classList.contains('in-zone')&&ss.hud.marker.style.left===ss.hud.cursor.style.left""")
        else:
            p.keyboard.down('f')
            p.evaluate("advance(.65)")
            if sport in ['tennis','badminton']:p.keyboard.down('d')
            snap(sport)
            assert p.evaluate("""()=>{const fill=document.querySelector('.sport-world-meter .sport-fill');
              return fill.getBoundingClientRect().width>50&&fill.style.width===ss.hud.fill.style.width}""")
            if sport in ['football','basketball']:
                assert panel.locator('.sport-world-meter').is_visible()
                assert p.evaluate("fx('controlRing').visible")
            else:assert p.evaluate("fx('aimArc').visible&&fx('aimCentre').visible")
            if sport=='football':
                assert p.evaluate("m.quickFootball")== (not phone)
                assert p.evaluate("m.passTargetIndex()!==4&&Math.abs(a.camera.position.z-ss.look.z)<26&&fx('footballGlow').visible")
        english()
        if mode=='zh':
            p.evaluate("""()=>{window.mark=ss.vfx.root.children.find(o=>o.visible&&['passRing','aimReticle','turnWallRing'].includes(o.name));
              if(!mark||mark.material.depthWrite||!mark.material.polygonOffset)throw Error('marker');
              window.aim=[c.x+mark.position.x,c.y+mark.position.y,c.z+mark.position.z];
              ss.help=true}""")
            for name,h,r in [('low',.85,4),('far',14,19)]:
                p.evaluate("([h,r])=>{for(let j=0;j<4;j++){window.eye=[aim[0]+r*.54+j*.1,aim[1]+h,aim[2]+r];step()}}",[h,r])
                snap(sport+'-'+name)
            p.evaluate("window.eye=null;ss.help=false")
        if sport=='swim':
            p.keyboard.press('Space')
            assert p.evaluate('m.perfectTurns===1')
            p.evaluate('advance(.17)')
            snap('flip')
            assert p.evaluate("fx('flipWave').visible&&fx('turnSpray').visible&&Math.abs(ss.swimCap.rotation.z)>1")
            p.keyboard.up('f')
            p.keyboard.press('f');p.evaluate('advance(.24)');p.keyboard.down('f')
            p.evaluate('advance(6.1)')
            assert p.evaluate("m.dolphinKicks===2&&fx('finishSprintLine').visible&&!fx('turnBuoys').visible&&m.swimPhase==='finalSprint'")
            snap('sprint')
            p.evaluate('advance(12)')
            p.keyboard.up('f')
            assert p.evaluate("!!ss.result&&g.save.data.life.records['sports-pb-swim-ms']>0")
            snap('results')
            english();help_check(True)
            p.evaluate("window.pb50=g.save.data.life.records['sports-pb-swim-ms']")
            panel.locator('.sport-actions button').nth(1).click()
            panel.locator('.sport-formats button').nth(1).click()
            english()
            p.screenshot(path=OUT/(mode+'-endurance.jpg'),quality=88)
            start.click()
            p.evaluate("""async()=>{window.m=ss.match;
              // Returning from results teleports the character and invalidates the previous mesh.
              for(let i=0;i<24&&s.latest?.generation!==s.generation;i++){
                await new Promise(resolve=>setTimeout(resolve,20));await frame(2);
              }
              if(!s.latest?.count||s.latest.generation!==s.generation)throw Error('endurance mesh');
              advance(ss.intro+.05);advance(m.waiting+.03)}""")
            assert p.evaluate("m.swimDistance===100&&m.pbMs===38500")
            p.keyboard.press('Space')
            if phone:
                # Press the second action while the first finger still holds Stroke.
                cdp=ctx.new_cdp_session(p)
                def finger(button,number):
                    box=panel.locator('.sport-'+button).bounding_box()
                    return dict(x=box['x']+box['width']/2,y=box['y']+box['height']/2,id=number)
                first=finger('main',1)
                cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[first]})
                p.evaluate("for(let i=0;i<200&&!m.canBreakout;i++)ss.update(.01)")
                assert p.evaluate("ss.held&&m.canBreakout&&m.dolphinKicks===1")
                snap('breakout-window')
                cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[first,finger('alt',2)]})
                assert p.evaluate("ss.held&&!m.players[0].underwater&&m.swimPhase==='surface'")
                cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
                assert not p.evaluate("ss.held")
                cdp.detach()
            p.keyboard.down('f')
            for leg in range(3):
                p.evaluate("for(let i=0;i<1600&&!m.canFlip;i++)ss.update(.01)")
                assert p.evaluate("m.canFlip&&!fx('finishSprintLine').visible")
                p.evaluate('frame(3)')
                if leg==1:snap('turn-50')
                p.keyboard.press('Space')
                p.evaluate("advance(.2)")
                assert p.evaluate("i=>m.players[0].turns===i&&m.splits.length===i&&fx('finishSprintLine').visible===(i===3)",leg+1)
            p.evaluate("for(let i=0;i<1200&&m.players[0].distance<92;i++)ss.update(.01)")
            snap('endurance-sprint')
            p.evaluate("advance(8)")
            p.keyboard.up('f')
            assert p.evaluate("""!!ss.result&&m.perfectTurns===3&&g.save.data.life.records['sports-pb-swim-ms']===pb50&&
              g.save.data.life.records['sports-pb-swim-100-ms']>30000""")
            snap('endurance-results')
            help_check(False)
        else:
            if sport in ['tennis','badminton']:p.evaluate("m.random=()=>0")
            p.keyboard.up('f');p.keyboard.up('d')
            p.evaluate('frame(6)')
            if sport in ['tennis','badminton']:
                assert p.evaluate("m.flight?.powerServe&&Math.abs(m.flight.to.z/m.width+.22)<1e-6&&m.flight.duration<1&&m.shotKmh>50")
                snap(sport+'-serve')
                p.evaluate("for(let i=0;i<250&&!m.aces;i++)ss.update(.01)")
                assert p.evaluate("m.aces===1")
                snap(sport+'-ace')
                p.evaluate("m.waiting=0;m.random=()=>.5")
                p.evaluate("""()=>{const q=m.players[0];m.owner=-1;m.ball={x:q.x,y:1.45,z:q.z};
                  m.flight={from:{x:4,z:0},to:{x:q.x,z:q.z},height:1.55,startY:1.25,endY:0,duration:1.5,age:1.32,kind:'rally',hitter:1,serve:false,chance:true};
                  q.cool=0;q.x+=1.18;ss.render(.01)}""")
                snap(sport+'-timing')
                p.evaluate("""()=>{const q=m.players[0];q.x=-3;q.z=0;q.cool=0;
                  Object.assign(m.flight,{from:{x:4,z:0},to:{x:-3,z:0},age:.1,duration:1.5,chance:false});
                  m.ball={x:3.5,y:1.3,z:0};m.focus=1;ss.render(.4)}""")
                p.keyboard.press('f');p.keyboard.down('f');p.evaluate("advance(.87)")
                snap(sport+'-aim')
                assert p.evaluate("""()=>{const h=ss.hud;return h.tiny.getBoundingClientRect().width>0&&
                  h.target.style.left==='75%'&&h.target.style.width==='25%'&&h.marker.style.left===h.cursor.style.left}""")
                assert p.evaluate("!m.canDive&&!/Dive|鱼跃/.test(ss.hud.alt.textContent)")
                p.evaluate("m.flight.chance=true;advance(.21)")
                assert p.evaluate("m.netTimingState().inSweetSpot&&fx('aimArc').visible")
                snap(sport+'-release')
                assert p.evaluate("""()=>{
                  const h=ss.hud,v=ss.ball.position.clone().project(a.camera),x=(1+v.x)*innerWidth/2,y=(1-v.y)*innerHeight/2;
                  const r=h.world.getBoundingClientRect();
                  return r.width>0&&h.hint.innerText===h.badge.innerText&&/Release F|松开 F/i.test(h.hint.innerText)
                    &&(x<r.left-5||x>r.right+5||y<r.top-5||y>r.bottom+5)
                }""")
                p.keyboard.up('f')
                assert p.evaluate("m.flight?.perfect&&m.shotKmh>0&&m.flight.spin==='power'")
                snap(sport+'-power')
                assert 'km/h' in panel.locator('.sport-banner').inner_text()
                english()
            else:
                snap(sport+'-shot')
                p.evaluate("""()=>{m.flight=null;m.banner=null;m.owner=1;m.players[1].cool=0;
                  m.trackOwner();ss.render(.65)}""")
                snap(sport+'-call')
                if phone:panel.locator('.sport-main').tap()
                else:p.keyboard.press('f')
                assert p.evaluate("m.flight?.called&&m.flight.receiver===0")
                p.evaluate('advance(.02)')
                english()
        if mode=='zh' and sport=='basketball':
            p.evaluate("""()=>{m.owner=0;m.flight=null;m.cleared=true;m.random=()=>.4;
              Object.assign(m.players[0],{x:9.8,z:0,cool:0});
              for(const q of m.players.slice(3))Object.assign(q,{x:2,z:-6});
              ss.render(.1)}""")
            p.keyboard.press('Space')
            p.keyboard.press('f')
            assert p.evaluate('m.flight?.dunk')
            p.evaluate('advance(.28)')
            snap('dunk')
            assert panel.locator('.sport-main').is_disabled()
            p.evaluate("advance(.34)")
            assert p.evaluate("m.flight?.kind==='netDrop'&&m.breakInPlay")
            snap('dunk-net')
            p.evaluate('advance(1.2)')
            assert p.evaluate('m.dunks===1')
        if sport=='basketball':
            p.evaluate("""()=>{m.waiting=m.slowmo=m.hitstop=0;m.flight=m.banner=null;m.cleared=true;m.random=()=>.99;
              Object.assign(m.players[3],{x:9,z:0,cool:0});m.take(3);
              Object.assign(m.players[0],{x:10.4,z:2,cool:0});
              for(const q of [m.players[1],m.players[2]])q.stumble=4;
              for(let i=0;i<220&&!m.windup;i++)ss.update(.01);
              if(m.windup)advance(.16)}""")
            snap('warning')
            assert p.evaluate("!!m.windup&&fx('shotWarning').visible&&m.ball.y>1.1")
            p.evaluate("Object.assign(m.players[0],{x:m.players[3].x+.65,z:m.players[3].z,cool:0})")
            p.keyboard.press('Space');p.evaluate("advance(.22)")
            assert p.evaluate("m.blocks===1")
            snap('block')
            p.evaluate("""()=>{m.slowmo=m.hitstop=0;m.random=()=>.01;m.cleared=true;
              for(const q of m.players.slice(3))Object.assign(q,{x:2,z:-5,stumble:4});
              Object.assign(m.players[0],{x:8,z:0,boost:0,cool:0});m.trackOwner();ss.render(.2)}""")
            p.keyboard.down('f');p.evaluate('advance(.7)');p.keyboard.up('f')
            p.evaluate("for(let i=0;i<300&&!m.greenMakes;i++)ss.update(.01);advance(.12)")
            assert p.evaluate("m.greenMakes===1&&fx('rimWave').visible")
            snap('swish')
        if mode=='zh' and sport=='football':
            p.evaluate("""()=>{m.owner=0;m.flight=null;m.random=()=>.5;
              Object.assign(m.players[0],{x:36,z:0,cool:0});m.players[9].z=20;ss.render(.8)}""")
            p.keyboard.down('f');p.evaluate('advance(.72)');p.keyboard.up('f')
            p.evaluate('advance(.66)')
            assert p.evaluate("m.curvedGoals===1&&fx('goalWave').visible")
            snap('goal')
            assert panel.locator('.sport-main').is_disabled()
            p.evaluate("""()=>{m.waiting=m.slowmo=0;m.kickoffTeam=null;m.owner=0;m.flight=null;
              const [me,mate]=m.players;Object.assign(me,{x:1,z:0,cool:0});Object.assign(mate,{x:9,z:0});
              m.players.slice(2).forEach(q=>Object.assign(q,{x:-5,z:-6,stumble:4}));ss.render(.8)}""")
            p.keyboard.press('v');p.keyboard.press('f')
            p.evaluate("for(let i=0;i<80&&m.owner<0;i++)ss.update(.01)")
            assert p.evaluate('m.canCall'),p.evaluate("[m.owner,m.waiting,m.slowmo,m.flight,m.ball,m.message,m.players[0].x,m.players[1].x,ss.held]")
            p.keyboard.press('f')
            assert p.evaluate('m.flight?.giveAndGo')
            p.evaluate("for(let i=0;i<80&&m.owner<0;i++)ss.update(.01)")
            assert p.evaluate('m.owner===0&&m.players[0].boost>0')
            snap('give-go')
            p.evaluate("""()=>{m.score[0]=2;m.players[0].x=36;m.players[9].z=24;m.trackOwner();ss.render(.9)}""")
            p.keyboard.down('f');p.evaluate('advance(.72)');p.keyboard.up('f');p.evaluate('advance(1.5)')
            assert p.evaluate("m.rank===1&&m.score[0]===3&&!!ss.result")
            snap('quick-win');help_check(True)
        if sport=='football' and phone:
            p.evaluate("""()=>{
              m.waiting=m.slowmo=m.hitstop=0;m.kickoffTeam=null;m.lastAim={x:1,z:0};
              Object.assign(m.players[0],{x:0,z:0});Object.assign(m.players[1],{x:24,z:0});
              for(const q of m.players.slice(2,5))Object.assign(q,{x:-12,z:0});
              m.take(0);ss.render(1);
            }""")
            snap('pass-edge')
            assert p.evaluate("""()=>{const h=ss.hud,r=h.edge.getBoundingClientRect();
              return m.passTargetIndex()===1&&r.width>0&&r.x>innerWidth/2&&r.right<=innerWidth&&
                r.bottom<h.panel.getBoundingClientRect().top&&h.distance.innerText.endsWith(' m')}""")
            p.keyboard.press('f')
            p.evaluate("frame(2)")
            assert p.evaluate("ss.hud.edge.hidden&&m.flight?.receiver===1")
        if sport=='basketball':
            p.evaluate("""()=>{
              m.waiting=m.slowmo=m.hitstop=0;m.cleared=true;m.outletUsed=false;
              const xy=[[5,-1.4],[6,-6],[2,-5],[5,0],[5,4],[2,-5]];
              m.players.forEach((q,i)=>Object.assign(q,{x:xy[i][0],z:xy[i][1],cool:0,boost:0,stumble:i===3||i===4?0:2}));
              m.take(3);ss.render(.5);
            }""")
            snap('dribble')
            assert p.evaluate("/球低时|low dribble/i.test(ss.hud.hint.innerText)")
            p.evaluate("advance(.31)")
            snap('outlet')
            assert p.evaluate("m.flight?.receiver===4&&/拦截|Cut off/.test(ss.hud.hint.innerText)")
            # Reuse the previous successful block to trigger an adaptive pump fake.
            p.evaluate("""()=>{
              m.take(3);m.cleared=true;
              Object.assign(m.players[0],{x:10.2,z:0,cool:0,lift:0,blocking:0});
              Object.assign(m.players[3],{x:9,z:0,stumble:0});
              for(const j of [1,2,4,5])m.players[j].stumble=4;
              for(let i=0;i<200&&!m.windup;i++)ss.update(.01);
              advance(.14)
            }""")
            snap('pump-fake')
            assert p.evaluate("m.faking&&!ss.hud.alt.classList.contains('lit')&&fx('shotWarning').material.color.getHex()===0xffdd39")
            help_check(False)
            p.evaluate("advance(.59)")
            snap('second-lift')
            assert p.evaluate("!m.faking&&m.windup&&ss.hud.alt.classList.contains('lit')&&fx('shotWarning').material.color.getHex()===0xff1746")
        if sport=='tennis':
            p.evaluate("m.score=[9,8];m.hitstop=0;m.point(1);ss.render(.04)")
            snap('decider')
            assert p.evaluate("m.decidingPoint&&/决胜分|Decider/.test(ss.hud.board.textContent)")
            help_check(True)
            p.evaluate("m.point(0);advance(.1)")
            assert p.evaluate("m.rank===1&&m.score[0]===10&&ss.result!==null")
            snap('decider-result')
        after=p.evaluate('s.latest.radii[0]')
        assert max(abs(x-y) for x,y in zip(before,after))>.0001
        print('mesh',before,after,flush=True)
        p.keyboard.press('Escape')
        assert p.evaluate("!ss.active&&!ss.group.getObjectByName('sports-tactics')&&!document.pointerLockElement")
    print(mode,'errors',errors,flush=True)
    ctx.close()
    return errors

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--base',default='http://127.0.0.1:5180/')
    ap.add_argument('--modes',nargs='+',default=['zh','en','phone','phone-en'])
    args=ap.parse_args()
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
        results={mode:run(b,args.base,mode) for mode in args.modes}
        b.close()
        assert not any(results.values()),results
