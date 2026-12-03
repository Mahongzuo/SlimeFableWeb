"""Isolated production check. Seed an old save, shorten travel and advance the live duel clock."""
from pathlib import Path
import json, sys
from playwright.sync_api import sync_playwright

out=Path(__file__).resolve().parents[1]/'qa/evidence'
base=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:5278/'
report=[]
win='--win' in sys.argv
def run(browser,size,opponents):
    mobile=size[0]<1000
    ctx=browser.new_context(viewport=dict(zip(('width','height'),size)),has_touch=mobile,is_mobile=mobile)
    ctx.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low',meta:{createdAt:1777777777700},life:{coins:0}}))""")
    p=ctx.new_page()
    p.set_default_timeout(120000)
    p.clock.set_fixed_time('2026-12-02T12:00:00+08:00')
    errors=[]
    def error(e):
        errors.append(str(e))
        if len(errors)<5:print('ERROR',e,flush=True)
    p.on('pageerror',error)
    p.on('console',lambda m:error(m.text) if 'Shader Error' in m.text or '挑战特效加载失败' in m.text else None)
    p.on('response',lambda r:error(r.url) if r.status>=400 and '/forms/' in r.url else None)
    p.goto(base,wait_until='domcontentloaded')
    p.wait_for_function("window.__game?.state==='play' && __slime.ready")
    starter=p.locator('dialog[open] [data-action=close]')
    if starter.count():starter.first.evaluate('b=>b.click()')
    p.evaluate("""()=>{window.g=__game;window.s=__slime;window.f=g.forms;window.c=f.combat;
      g.graphics.set('low');g.app.director.setTime(800);g.app.director.mode='clear';
      window.advance=f.update.bind(f);window.hold=false;f.update=dt=>advance(hold?0:dt);
      window.tick=n=>{for(let i=0;i<n;i++)advance(1/30)};
      window.face=()=>{const q=c.foe.position;s.pitch=.29;s.arm=6;
        s.yaw=Math.atan2(s.position[0]-q[0],s.position[2]-q[2])+.38};
    }""")
    p.wait_for_function('f.locations.size===3')
    def click(loc):
        if mobile:loc.tap()
        else:loc.click()
    def label(t):return p.get_by_text(t,exact=True).locator('visible=true').first
    def shot(name):p.screenshot(path=out/f'island-tiers-{name}.jpg',quality=88)
    def help_check():
        before=p.evaluate('c.elapsed')
        if mobile:click(label('F1 帮助'))
        else:p.keyboard.press('F1')
        p.get_by_text('六系接力',exact=True).last.wait_for()
        assert p.locator('.form-dialog-body').evaluate('e=>{e.scrollTop=e.scrollHeight;return e.scrollTop+e.clientHeight>=e.scrollHeight-1}')
        click(label('返回'))
        assert p.evaluate('c.elapsed')==before
    for id,tier in opponents:
        print(size,id,tier,flush=True)
        p.evaluate("""id=>{hold=false;const q=f.locations.get(id);s.teleport([q[0],s.world.support(q[0],q[2]+2,q[1]+2,true),q[2]+2]);s.yaw=0;s.pitch=.25}""",id)
        p.wait_for_function("id=>g.focus?.spot?.id==='invite-'+id",arg=id)
        if mobile:click(p.locator('[data-act=interact]'))
        else:p.keyboard.press('f')
        click(p.locator('[data-tier='+tier+']'))
        help_check()
        assert p.locator('[data-tier='+tier+']').get_attribute('aria-pressed')=='true'
        p.wait_for_function('id=>!!f.npcs.get(id)?.actor?.elemental?.study',arg=id)
        if not win and (tier!='medium' or mobile):shot('invite-'+str(size[0]))
        p.evaluate('hold=true')
        click(label('开始挑战'))
        p.wait_for_function('c.active')
        caps=[1150,950,800,900,700,1500]
        assert p.evaluate('c.healthByElement')==caps
        assert p.evaluate('c.foeMaxHp')==dict(medium=1800,hard=2600,nightmare=3600)[tier]
        help_check()
        p.locator('.form-party').wait_for(state='visible')
        p.wait_for_function('!f.controls.paused && s.skills.switchCd<=.001')
        if mobile:click(p.locator('[data-member="2"]'))
        else:p.keyboard.press('2')
        assert p.evaluate('s.element')==2
        p.wait_for_function("document.querySelector('[aria-label=玩家生命]').max===800")
        assert p.evaluate("Array.from(document.querySelectorAll('.form-member-bar i')).every(e=>e.style.transform==='scaleX(1)')")
        assert p.locator('.form-member-face:visible').count()==6
        assert p.evaluate("""()=>{const box=sel=>document.querySelector(sel).getBoundingClientRect(),
          a=box('.form-party'),b=box('.form-stick');
          return a.left>=0 && a.bottom<=innerHeight && (!b.height||a.bottom<=b.top)
            && !document.querySelector('.form-party').innerText.includes('1000')}""")
        print(p.evaluate("""()=>{const q=f.match.center,x=q[0],z=q[2]+3.5,y=s.world.support(x,z,q[1]+2,true);
          s.teleport([x,y,z]);tick(1);face();return [q,s.position,s.world.terrain(x,z)]}"""),flush=True)
        if '--profiles' in sys.argv:
            # Hold the same unguarded opponent still. Reset position, aura, energy
            # and cooldowns between actions, leaving real hit callbacks intact.
            for el in [1,2,0,3,5,4]:
                row=p.evaluate("""el=>{
                  const q=f.match.center,dt=1/60,totals={};c.ai=()=>{};
                  const frames=n=>{for(let i=0;i<n;i++){s.update(s.elapsed+dt,dt);advance(dt)}};
                  for(const action of ['primary','E','R','Q',...([1,4].includes(el)?['heldQ']:[])]){
                    const slot=action==='heldQ'?'Q':action;
                    c.start('phoebe',[...q],q,'nightmare');
                    s.cancelMagicInput();s.skills.reset();s.combat.reset();s.skillVfx.reset();
                    s.setElement(el,true);s.skills.addEnergy(100);
                    const z=q[2]+(el===1&&slot==='E'?4:1.8);
                    s.teleport([q[0],s.world.support(q[0],z,q[1]+2,true),z]);
                    s.yaw=0;s.pitch=.22;s.forward=[0,0,-1];s.grounded=true;
                    frames(10);
                    const target=c.proxy,from=target.health;
                    if(slot==='primary'){
                      for(let k=0;k<4;k++){s.attack();frames(51)}
                    }else{
                      if(!s.castSkill(slot))throw Error('cast denied '+el+slot);
                      if(action==='heldQ'){s.magic.qHold(true);frames(180);s.magic.qHold(false)}
                      if(s.magic.cutting){
                        const cam=g.app.camera;cam.updateMatrixWorld();
                        const v=cam.position.clone().fromArray(q);v.y+=.55;v.project(cam);
                        s.magic.cut('start',v.x-.23,v.y);s.magic.cut('end',v.x+.23,v.y);
                      }
                    }
                    frames(265);
                    totals[action]={hits:target.hits,damage:from-target.health};
                  }
                  return {el,hp:c.maxHp,...totals};
                }""",el)
                print(row,flush=True)
                report.append(row)
            dark=next(r for r in report if r['el']==4)
            assert dark['heldQ']['damage']>dark['Q']['damage'],dark
            assert all(r['primary']['hits']==4 for r in report)
            assert all(r[k]['damage']>0 for r in report for k in ['primary','E','R','Q']),report
            assert not errors,errors
            continue
        if win:
            result=p.evaluate("""()=>{let frames=0;const hits=s.combat.totalHits;
              while(c.active&&frames++<3500){
                const q=c.foe.position,dx=q[0]-s.position[0],dz=q[2]-s.position[2];
                s.yaw=Math.atan2(-dx,-dz);s.forward=[-Math.sin(s.yaw),0,-Math.cos(s.yaw)];
                if(Math.hypot(dx,dz)>(s.primaryReach?3.3:1.5))s.keys.add('KeyW');else s.keys.delete('KeyW');
                if(frames%7===1)s.attack();
                if(frames%12===1){s.castSkill('E');s.castSkill('R');if([2,3].includes(s.element))s.castSkill('Q')}
                if(frames%38===1)s.setElement([0,2,3,4,1][Math.floor(frames/38)%5]);
                const dt=f.prepare(.04);if(dt)s.update(s.elapsed+.04,dt);advance(dt);
              }
              s.keys.clear();return {frames,hits:s.combat.totalHits-hits,won:f.controls.panel?.won,
                detail:f.controls.panel?.message,unlocked:!!f.book.wins[f.controls.panel?.id]}}""")
            print(result,flush=True)
            assert result['won'] and result['unlocked'] and not errors
            report.append(dict(id=id,tier=tier,**result))
            help_check();click(label('回到岛上'))
            continue
        seen=set()
        for i in range(200):
            state=p.evaluate("""seen=>{for(let j=0;j<80;j++){
              tick(3);const r=c.repertoire,a=r.cast;
              if(a&&!seen.includes(a.move.motif)&&a.t>=a.beats[0]+.09){
                if(a.move.motif==='lotus')tick(22);
                face();return [a.move.motif,a.t,a.beats[0],c.hp,c.element]
              }
            }return [null,0,0,c.hp,c.element]}""",list(seen))
            motif,t,at,hp,el=state
            if motif and t>=at and motif not in seen:
                seen.add(motif)
                print(motif,hp,el,flush=True)
                p.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
                if motif in ['cage','lotus','comet','ridge','lance'] or mobile and len(seen)==1:shot(id+'-'+motif+'-'+str(size[0]))
                if len(seen)==(7 if tier=='nightmare' else 3):break
        assert len(seen)==(7 if tier=='nightmare' else 3),seen
        assert p.evaluate('c.healthByElement')!=caps,id
        assert p.evaluate("""()=>{const box=sel=>document.querySelector(sel).getBoundingClientRect(),
          a=box('.form-vital-player'),b=box('.skills-dock');
          return a.top>=b.bottom||a.right<=b.left}""")
        if tier=='nightmare':
            assert p.evaluate('c.healthByElement[2]===0 && !s.setElement(2) && s.element!==2')
            p.wait_for_function("document.querySelector('[data-member=\"2\"]').disabled")
        report.append(dict(size=size,id=id,tier=tier,moves=sorted(seen),hp=p.evaluate('c.healthByElement')))
        click(label('挑战菜单'));click(label('认输'));help_check()
        click(label('再挑战一次'))
        assert p.evaluate('c.healthByElement')==caps and p.evaluate('c.tier')==tier
        click(label('挑战菜单'));click(label('认输'));click(label('回到岛上'))
        assert not errors,errors[:3]
    ctx.close()
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
    if '--profiles' in sys.argv:
        run(b,(1280,720),[('phoebe','nightmare')])
        (out/'island-tiers-profiles.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
        b.close()
        raise SystemExit(0)
    if win:
        run(b,(1280,720),[('guardian','medium'),('phoebe','hard'),('florolo','nightmare')])
        (out/'island-tiers-wins.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
        b.close()
        raise SystemExit(0)
    run(b,(1280,720),[(id,tier) for id in ['guardian','phoebe','florolo'] for tier in ['nightmare','medium']])
    run(b,(390,844),[('guardian','hard')])
    run(b,(852,393),[('phoebe','medium')])
    b.close()
(out/'island-tiers-results.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
