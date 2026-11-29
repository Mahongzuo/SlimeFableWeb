"""Production UI, wallet and shared human rig acceptance in isolated headless Chrome."""
import argparse, functools, http.server, json, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence'
out.mkdir(parents=True,exist_ok=True)
parser=argparse.ArgumentParser()
parser.add_argument('--base')
parser.add_argument('--measure',action='store_true')
args=parser.parse_args()
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
    def copyfile(self,src,dst):
        try:super().copyfile(src,dst)
        except (ConnectionAbortedError,ConnectionResetError,BrokenPipeError):pass
if not args.base:
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root/'dist')))
    threading.Thread(target=server.serve_forever,daemon=True).start()
base=args.base or f'http://127.0.0.1:{server.server_port}'
report={}
def shot(p,name):
    p.evaluate("warm()")
    p.screenshot(path=out/('history-'+name+'.jpg'),type='jpeg',quality=89)
def write():
    (out/('history-'+('performance' if args.measure else 'social')+'.json')).write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
    page=browser.new_page(viewport={'width':960,'height':640},device_scale_factor=1)
    errors=[]
    page.on('pageerror',lambda e:(errors.append(str(e)),print(str(e),flush=True)))
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low',homeClockMinute:840,homeWeather:'clear',life:{coins:0,bag:{},dex:{},records:{},plots:{},requests:null,people:{date:'',known:{},visits:[],matchSeq:0,lastSeen:Object.fromEntries(['frida-kahlo','marie-curie','tagore','raman','mozart','hokusai','van-gogh'].map(id=>[id,'2026-01-01']))}}}));""")
    page.goto(base,wait_until='domcontentloaded')
    page.wait_for_function("window.__game?.state==='play' && __slime.ready",timeout=180000)
    pet=page.get_by_text('暂时不养',exact=True)
    if pet.is_visible():pet.click()
    page.evaluate("""async()=>{
      Object.assign(window,{g:__game,s:__slime,o:__ocean,a:__app,T:__app.ctx.THREE});
      await g.sportsPark.ready;
      a.renderer.setAnimationLoop(null);a.pipeline.time=18;
      window.frame=()=>a.step(.035);window.life=g.save.data.life;window.book=life.people;
      window.warm=async()=>{for(let j=0;j<12;j++){await new Promise(r=>requestAnimationFrame(r));frame();}};
      window.clock=()=>performance.now()/1000;
      window.floorAt=async(x,y,z)=>{
        let start=performance.now(),site=o.islands.outer.find(i=>i.map.id==='atlantis');
        while(performance.now()-start<60000){
          o.syncSea(x,z);if(site.readyAt(x,z)&&Math.abs((s.world.support(x,z,y+.25,true)??-99)-y)<1)break;
          await new Promise(r=>setTimeout(r,18));
        }
        g.syncHomeBoxes();
      };
      window.place=async()=>{
        const v=g.people.markers().find(m=>m.id==='visitor-einstein');
        if(!v)throw Error('fixture did not select Einstein');
        const [x,y,z]=v.position;await floorAt(x,y,z);s.teleport([x+.9,y+.04,z]);
        g.people.update(clock(),.04,true);g.interact();return v;
      };
      window.aim=null;a.ctx.onUpdate(()=>{if(aim){a.camera.position.fromArray(aim[0]);a.camera.lookAt(...aim[1]);a.camera.updateMatrixWorld();}});
      window.look=(e,l)=>{aim=[e,l];for(let j=0;j<2;j++)frame();};
      window.nearActor=(id)=>{const m=g.people.actors.get(id).model.group,p=m.position,y=m.rotation.y;look([p.x+2.8*Math.sin(y+.32),p.y+1.48,p.z+2.8*Math.cos(y+.32)],[p.x,p.y+1,p.z]);};
      window.localVisit=(spot)=>{s.teleport([...spot.position]);g.people.update(clock(),.04,true);g.interact();};
    }""")
    if args.measure:
        report['method']='低画质生产构建，同一访客旁往返短路、固定相机。地块就绪后预热，A/B/B/A 各两轮，逐帧允许异步任务运行并用 gl.finish 计时。'
        report['cold']=page.evaluate("""async()=>{
          const start=performance.now();const map=o.islands.outer.find(i=>i.map.id==='atlantis').map;
          o.enterGate(true,map);
          while(o.gateDeadline){o.arriveAtQuay();await new Promise(r=>setTimeout(r,20));}
          const load=performance.now()-start,first=performance.now();frame();a.renderer.getContext().finish();
          return {assetsMs:load,firstFrameMs:performance.now()-first,arrival:[...s.position]};
        }""")
        report['visit']=page.evaluate('place()')
        report['comparison']=page.evaluate("""async()=>{
          const self=g.people,map=g.historyMap,peopleUpdate=self.update.bind(self),mapUpdate=map.update.bind(map);
          const start=s.position.slice(),cx=start[0],cy=start[1],cz=start[2];
          look([cx+2.4,cy+1.5,cz+3.2],[cx,cy+.8,cz]);
          const site=o.islands.outer.find(i=>i.map.id==='atlantis');
          for(let i=0;i<320;i++){o.syncSea(cx,cz);if(i>16&&!site.pending.size&&!site.queue.length&&!site.dirty)break;await new Promise(r=>setTimeout(r,16));}
          const wait=()=>new Promise(r=>requestAnimationFrame(r));
          for(let j=0;j<45;j++){await wait();frame();}
          const visitorsMs=[],mapMs=[],blocks=[];
          async function batch(enabled){
            self.update=enabled?(...args)=>{const begin=performance.now();peopleUpdate(...args);visitorsMs.push(performance.now()-begin);}:()=>{};
            map.update=enabled?(...args)=>{const begin=performance.now();mapUpdate(...args);mapMs.push(performance.now()-begin);}:()=>{};
            if(!enabled){for(const a of self.actors.values())a.model.group.visible=false;self.shadows.visible=false;}
            const times=[];for(let i=0;i<60;i++){
              await wait();
              const delta=Math.sin(i*Math.PI/30)*.9,pos=s.world.moveCapsule(start,[delta,0,0]).position;
              s.position=[pos[0],s.world.support(pos[0],pos[2],cy+.1,true)??cy,pos[2]];
              const begin=performance.now();frame();a.renderer.getContext().finish();if(i>=10)times.push(performance.now()-begin);
            }
            blocks.push({enabled,median:times.slice().sort((a,b)=>a-b)[25],p95:times.slice().sort((a,b)=>a-b)[47]});
            return times;
          }
          const on=[],off=[];for(const enabled of [false,true,true,false,false,true,true,false]) (enabled?on:off).push(...await batch(enabled));
          self.update=peopleUpdate;map.update=mapUpdate;
          const sample=xs=>({p50:xs.sort((a,b)=>a-b)[Math.floor(xs.length*.50)],p95:xs[Math.floor(xs.length*.95)],samples:xs.length});
          return {on:sample(on),off:sample(off),visitorsCpu:sample(visitorsMs),mapCpu:sample(mapMs),blocks};
        }""")
        write()
        report['transfers']=page.evaluate("""async()=>{
          const rows=[];
          for(let i=0;i<10;i++){
            const id=['atlantis','four-harbors','cangque'][i%3],map=o.islands.outer.find(v=>v.map.id===id)?.map;
            o.enterGate(true,map);while(o.gateDeadline){o.arriveAtQuay();await new Promise(r=>setTimeout(r,15));}
            frame();
            const visit=g.people.markers().find(v=>v.island===id&&v.kind==='unknown');
            if(!visit)throw Error('missing visitors '+id);
            o.enterGate(false);frame();
            const count=g.people.actors.size;if(count!==0)throw Error('island actors persisted on return '+count);
            rows.push({id,actorsAfterReturn:count,spot:visit.detail});
          }
          return rows;
        }""")
        write();browser.close();raise SystemExit(0)
    print('external encounter',flush=True)
    page.keyboard.press('m')
    chart=page.locator('.history-map-dialog')
    chart.get_by_text('亚特兰蒂斯',exact=True).click()
    chart.get_by_label('选择地图标记').select_option('visitor-einstein')
    chart.get_by_text('追踪',exact=True).click()
    assert page.evaluate("g.historyMap.tracked")== 'visitor-einstein'
    page.evaluate("localVisit(o.gates.spots.find(v=>v.id==='outer-chart'));g.interact()")
    page.keyboard.press('f')
    page.get_by_role('button',name='亚特兰蒂斯 · 南港').click()
    page.evaluate("""async()=>{while(o.gateDeadline){o.arriveAtQuay();await new Promise(r=>setTimeout(r,20));}frame();}""")
    report['visit']=page.evaluate('place()')
    assert page.evaluate("g.focus?.spot.id")== 'person-einstein',page.evaluate("g.focus?.spot?.id")
    page.evaluate("""async()=>{const island=o.islands.outer.find(i=>i.map.id==='atlantis'),[x,,z]=s.position;
      for(let i=0;i<220;i++){o.syncSea(x,z);if(i>12&&!island.pending.size&&!island.queue.length&&!island.dirty)break;await new Promise(r=>setTimeout(r,18));}
      g.ui.setImmersive(true,false);nearActor('einstein');}""")
    shot(page,'einstein-island')
    page.evaluate('g.ui.setImmersive(false,false);g.interact()')
    page.keyboard.press('f')
    dlg=page.locator('.people-panel')
    dlg.locator('summary').first.wait_for()
    dlg.locator('summary').first.click()
    assert '光电' in dlg.inner_text()
    shot(page,'first-conversation')
    before=page.evaluate('({coins:life.coins,known:book.known.einstein,earned:life.earnedShells})')
    assert before['coins']==3
    report['firstMeet']=before
    dlg.get_by_text('邀请同行',exact=True).click()
    page.evaluate("aim=null;o.gates.spots.find(v=>v.id==='atlantis-homeward').act();frame();")
    assert page.evaluate("g.people.markers().filter(m=>m.id.includes('einstein')).length") == 1
    print('sports',flush=True)
    for sport in ['football','basketball','tennis','badminton','swim']:
        page.evaluate("id=>{const spot=g.sportsPark.spots.find(s=>s.id==='sports-'+id);localVisit(spot);}",sport)
        page.keyboard.press('f')
        panel=page.locator('.sports-panel:not(.sports-help)')
        if sport=='badminton':
            panel.get_by_text('单打 · 切换双打').click()
        if sport in ('football','badminton'):
            participant_id=page.evaluate("g.sports.choices.find(c=>c.personId==='einstein').id")
            slot='对手 1' if sport=='football' else '我的队伍 · 史莱姆 1'
            panel.get_by_role('combobox',name=slot,exact=True).select_option(participant_id)
        panel.get_by_text('开始比赛').click()
        participant=page.evaluate("()=>{for(let i=0;i<78;i++)g.sports.update(.04);const m=g.sports.match;return m.players.findIndex(p=>p.athlete.personId==='einstein');}")
        assert participant>0,sport
        partner=page.evaluate("i=>{const m=g.sports.match,p=m.players[i];return {team:p.team,lineup:m.players.length};}",participant)
        if sport=='football':assert partner['team']==1,partner
        if sport=='badminton':assert partner=={'team':0,'lineup':4},partner
        report.setdefault('sports',{})[sport]=partner
        if sport in ('basketball','swim'):
            page.evaluate("""i=>{const ss=g.sports;if(ss.match.sport==='swim'){ss.act(0,true);for(let j=0;j<85;j++)ss.update(.045);}
              const p=ss.models[i-1].group.position;look([p.x+2.8,p.y+1.7,p.z+3.1],[p.x,p.y+.6,p.z]);}""",participant)
            shot(page,'together-'+sport)
        if sport=='basketball':
            reward=page.evaluate("()=>{const prev=life.coins,ss=g.sports;ss.match.score=[11,8];ss.match.rank=1;ss.update(.03);ss.update(.03);return life.coins-prev;}")
            assert reward==14
            report['basketballWin']=reward
        page.evaluate('aim=null;g.sports.stop();frame()')
    print('swing',flush=True)
    page.evaluate("""()=>{s.teleport([-9.5,1,68.65]);g.people.update(clock(),.04,true);const spot=g.people.spots().find(s=>s.id==='history-swing');spot.act();for(let i=0;i<6;i++)frame();}""")
    swing=page.locator('.people-swing')
    swing.get_by_text('推一下 F').click()
    page.evaluate("for(let i=0;i<9;i++)frame();look([-5.7,3,73.2],[-9.5,1.4,69.9]);")
    shot(page,'together-swing')
    swing.get_by_role('button',name='交换位置',exact=True).click()
    page.evaluate('for(let i=0;i<35;i++)frame()')
    assert page.evaluate("a.ctx.companionSwing.rider")== 'player'
    report['swingSeatDistance']=page.evaluate("Math.hypot(...s.position.map((v,i)=>v-a.ctx.companionSwing.seat[i]))")
    assert report['swingSeatDistance']<.15,report['swingSeatDistance']
    swing.get_by_text('F1 帮助').click()
    assert swing.locator('small').is_visible()
    page.keyboard.press('F1')
    assert swing.locator('small').is_hidden()
    swing.get_by_text('结束',exact=True).click()
    assert not page.evaluate('s.inputLock')
    print('fishing',flush=True)
    page.evaluate("""()=>{aim=null;const spot=g.zones.interactables.find(s=>s.id==='fish-harbor-pier');localVisit(spot);spot.act();for(let i=0;i<35;i++)frame();
      const at=g.people.actors.get('einstein').model.group.position;look([at.x+4,at.y+1.9,at.z+3.9],[at.x,at.y+.72,at.z]);}""")
    assert page.evaluate("!!g.people.rod && !!o.angling.site")
    report['fishingCatch']=page.evaluate("""()=>{
      const rod=g.people.rod,at=g.people.actors.get('einstein').model.group.position,coins=life.coins;
      for(let i=0;i<270&&!rod.catchFish.visible;i++)rod.update(.04,o.angling,at);
      return {onLine:rod.catchFish.visible,playerShellsChanged:life.coins-coins};
    }""")
    assert report['fishingCatch']=={'onLine':True,'playerShellsChanged':0}
    shot(page,'together-fishing')
    page.evaluate('o.angling.stop();aim=null;frame()')
    print('ship',flush=True)
    report['deck']=page.evaluate("""async()=>{
      const dock=g.historyMap.spots.find(m=>m.id==='harbor-dock');s.teleport([...dock.position]);o.action('launch');
      for(let i=0;i<7;i++){frame();await new Promise(r=>setTimeout(r,20));}
      o.startBoatFishing();for(let i=0;i<10;i++){frame();await new Promise(r=>setTimeout(r,20));}
      if(!o.angling.site?.onBoat)throw Error('deck angling unavailable');
      const m=g.people.actors.get('einstein').model.group.position;
      const pos=o.boatGroup.worldToLocal(m.clone()).toArray();
      const r={local:pos,rod:!!g.people.rod,distance:m.distanceTo(new T.Vector3(...s.position))};
      const eye=o.boatGroup.localToWorld(new T.Vector3(-4.5,3.2,3.6));
      look(eye.toArray(),[m.x,m.y+.8,m.z]);return r;
    }""")
    assert report['deck']['rod'] and report['deck']['distance']>.65,report['deck']
    shot(page,'together-ship-fishing')
    page.evaluate('aim=null;o.angling.stop();o.returnHome(true);frame()')
    page.keyboard.press('b');page.locator('[data-people]').click();dlg.get_by_text('爱因斯坦',exact=False).last.click()
    dlg.locator('summary').first.wait_for()
    for width,height in [(960,640),(420,820)]:
        page.set_viewport_size({'width':width,'height':height})
        page.keyboard.press('F1')
        assert dlg.get_by_text('寻访与同行',exact=True).is_visible()
        dlg.get_by_text('返回',exact=True).click()
        assert dlg.locator('summary').first.is_visible()
        shot(page,'journal-'+str(width))
    print('sparring with the invited partner',flush=True)
    page.evaluate("window.returnTo=[...s.position];window.beforeDuel=life.coins")
    dlg.get_by_role('button',name='约一场切磋').click()
    dlg.get_by_role('button',name='进入练习场').click()
    page.evaluate("""async()=>{const d=g.duel;
      for(let i=0;!d.actor.ready&&i<400;i++){d.update(.02);await new Promise(r=>setTimeout(r,15));}
      d.update(.02);
    }""")
    page.get_by_role('button',name='开始切磋',exact=True).click()
    report['spar']=page.evaluate("""async()=>{
      const d=g.duel,render=d.stage.render.bind(d.stage);d.stage.render=()=>{};
      for(let i=0;i<1600&&d.phase==='fight';i++){
        if(i%8===0)d.actor.attack();if(i%20===0)d.actor.castSkill('E');
        if(i%30===0)d.actor.castSkill('R');if(i%45===0)d.actor.castSkill('Q');
        d.update(.045);if(i%18===0)await new Promise(r=>setTimeout(r,7));
      }
      render(d.actor,d.time);d.stage.render=render;
      return {result:d.result,hits:d.foe.target.hits,delta:life.coins-beforeDuel};
    }""")
    assert report['spar']['hits']>0 and report['spar']['delta']==8, report['spar']
    page.get_by_role('button',name='结束切磋',exact=True).click()
    assert page.evaluate("life.people.following==='einstein'&&returnTo.every((v,i)=>v===s.position[i])")
    page.evaluate("g.save.write()")
    page.reload(wait_until='domcontentloaded');page.wait_for_function("window.__slime?.ready",timeout=150000)
    rest=page.evaluate("()=>{const l=__game.save.data.life;return {coins:l.coins,element:l.people.known.einstein.element,following:l.people.following};}")
    assert rest['coins']==25 and rest['element']==before['known']['element'] and rest['following']=='einstein',rest
    report['restored']=rest;report['pageErrors']=errors;write();assert not errors,errors
    browser.close()
