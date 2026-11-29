"""Six-element arena exercise in a private headless browser; deterministic unlocked save."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT=Path(__file__).resolve().parents[1]/'qa/evidence'
PEOPLE=[('einstein','爱因斯坦'),('li-qingzhao','李清照'),('frida-kahlo','弗里达·卡洛'),
        ('zhang-heng','张衡'),('hildegard','希尔德加德'),('xuanzang','玄奘')]

def run(browser,base,fixture=False):
    context=browser.new_context(viewport={'width':900,'height':600},has_touch=True)
    context.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
    p=context.new_page()
    errors=[]
    p.on('pageerror',lambda e:(errors.append(str(e)),print('PAGE',str(e),flush=True)))
    p.on('console',lambda m: errors.append(m.text) if any(k in m.text for k in ['THREE.WebGLProgram: Shader Error','WebGL: INVALID_','FRAMEBUFFER_INCOMPLETE']) else None)
    if fixture:
        p.route('**/qa-duel',lambda r:r.fulfill(content_type='text/html',body="""<meta charset="utf-8"><body><script type="module">
import {HistoryDuel} from '/src/home/people/duel.ts';
const home={mode:'play',inputLock:false,keys:new Set,element:1,quality:'balanced',position:[7,1,19],pause(){this.mode='paused'},setMenuPointer(){}};
const game=window.__game={state:'play',save:{data:{life:{coins:20,earnedShells:20,people:{known:{},following:'einstein'}}}},slime:home};
game.duel=new HistoryDuel({slime:home,beginMatch:()=>1,finishMatch:(id,seq,won)=>{if(won){game.save.data.life.coins+=8;game.save.data.life.earnedShells+=8;}return won?8:0;}});
</script></body>"""))
    p.goto(base+('/qa-duel' if fixture else '/'),wait_until='domcontentloaded')
    p.wait_for_function("window.__game?.state==='play'&&__game.duel",timeout=180000)
    p.evaluate("""()=>{window.g=__game;window.d=g.duel;if(g.app){g.app.renderer.setAnimationLoop(null);g.graphics.set('low');}
      window.life=g.save.data.life;window.duelEntryPoint=[...g.slime.position];}""")
    if not fixture:
        for b in p.locator('dialog[open] [data-action=close]').all():b.click()
    results=[]
    for el,(id_,name) in enumerate(PEOPLE):
        print('testing',el,id_,flush=True)
        p.set_viewport_size({'width':420,'height':780} if el==4 else {'width':900,'height':600})
        p.evaluate("""([id,el])=>{life.people.known[id]={date:'2026-11-29',element:el};life.people.following=id;
        if(!g.people)d.open(id,el);}""",[id_,el])
        if not fixture:
            p.keyboard.press('KeyB')
            p.locator('[data-people]').click()
            p.locator('.people-panel button').filter(has_text=name).first.click()
            p.get_by_role('button',name='约一场切磋',exact=True).click()
            p.get_by_role('button',name='进入练习场',exact=True).click()
        p.evaluate("""async()=>{for(let i=0;!d.actor.ready&&i<320;i++){d.update(.035);await new Promise(r=>setTimeout(r,12));}
          d.update(.035);if(!d.actor.ready)throw Error('actor not ready');}""")
        if el in [0,4]:
            p.locator('.duel-card').get_by_text('F1 帮助',exact=True).click()
            p.screenshot(path=OUT/('history-duel-help-'+('portrait' if el==4 else 'wide')+'.jpg'),quality=85)
            p.keyboard.press('F1')
        p.get_by_role('button',name='开始切磋',exact=True).click()
        p.evaluate("""()=>{window.hpBefore=d.foe.player.health;window.shellsBefore=life.coins;window.earnedBefore=life.earnedShells;
          window.visited=[];window.casts=[];window.rawRender=d.stage.render.bind(d.stage);
          // Keep real simulation and geometry but draw chosen frames only, so GPU speed doesn't set the test clock.
          d.stage.render=()=>{};window.realCast=d.foe.skills.cast.bind(d.foe.skills);
          d.foe.skills.cast=(el,slot)=>{const def=realCast(el,slot);if(def)casts.push(slot);return def;};
          window.advance=(n,damage=false)=>{for(let i=0;i<n&&d.phase==='fight';i++){
            if(damage&&i%8===0){d.actor.attack();if(i%24===0)d.actor.castSkill('E');}
            d.update(.045);
            if(d.foe.cast&&!visited.includes(d.foe.cast.slot))visited.push(d.foe.cast.slot);
          }};
          window.draw=()=>rawRender(d.actor,d.time);
        }""")
        p.keyboard.down('KeyW');p.evaluate('advance(9)');p.keyboard.up('KeyW')
        # A stationary drill partner allows all three skills enough time to land; normal HP remains active.
        p.evaluate("""async()=>{for(let i=0;i<850&&d.phase==='fight'&&!casts.includes('Q');i++){
          advance(1);if(i%20===0)await new Promise(r=>setTimeout(r,12));
        }advance(6);
        for(let i=0;i<140&&!d.actor.latest?.count;i++){d.update(.012);await new Promise(r=>setTimeout(r,16));}
        draw();}""")
        snap=p.evaluate("""()=>({casts:[...casts],telegraphs:[...visited],player:d.foe.player.health,foe:d.foe.target.health,
          mesh:d.actor.latest?.count??0,position:[...d.foe.target.position],workers:d.actor.workerErrors})""")
        assert set(snap['casts'])=={'E','R','Q'},(id_,snap)
        assert snap['player']<160 and snap['mesh']>0 and not snap['workers'],snap
        p.screenshot(path=OUT/f'history-duel-element-{el}.jpg',quality=84)
        if el==4:
            stick=p.locator('.duel-stick').bounding_box()
            x=stick['x']+.88*stick['width'];y=stick['y']+.5*stick['height']
            touch=context.new_cdp_session(p)
            touch.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
            moved=p.evaluate("""()=>{const x=d.actor.position[0];advance(7);return d.actor.position[0]-x;}""")
            touch.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});touch.detach()
            assert moved>.1,moved
            p.locator('.duel-board').get_by_role('button',name='F1 帮助').tap()
            elapsed=p.evaluate('d.time');p.evaluate('d.update(.05)');assert p.evaluate('d.time')==elapsed
            p.get_by_role('button',name='回到现场',exact=True).tap()
            p.locator('.duel-moves').get_by_role('button',name='普攻').tap()
            assert p.evaluate('d.actor.combat.active')
            snap['touchMoveMeters']=round(moved,3)
        if el==0:
            assert p.evaluate("d.actor.dodgeMotion===null&&Math.abs(d.actor.position[2]-3)<3"),'water knockback must settle'
            # A real melee/skill spar from the rendered fight. Record damage then finish a fresh rematch as the winner.
            p.evaluate('advance(2500);draw()')
            assert p.evaluate("d.phase==='result'&&d.foe.player.health===0&&life.coins===shellsBefore")
            p.get_by_role('button',name='再来一场',exact=True).click()
            p.evaluate("""async()=>{for(let i=0;i<1200&&d.phase==='fight';i++){
              if(i%8===0)d.actor.attack();
              if(i%20===0)d.actor.castSkill('E');
              if(i%30===0)d.actor.castSkill('R');
              if(i%45===0)d.actor.castSkill('Q');
              d.update(.045);if(i%28===0)await new Promise(r=>setTimeout(r,5));
            }draw();}""")
            won=p.evaluate("""()=>({result:d.result,coins:life.coins-shellsBefore,earned:life.earnedShells-earnedBefore,
              hits:d.foe.target.hits,hp:d.foe.target.health})""")
            assert won['coins']==won['earned']==8 and won['hits']>0 and won['hp']==0,won
            snap['win']=won
            p.screenshot(path=OUT/'history-duel-reward.jpg',quality=85)
            p.get_by_role('button',name='结束切磋',exact=True).click()
        elif p.evaluate("d.phase==='fight'"):
            p.get_by_role('button',name='退出切磋',exact=True).click()
            assert p.evaluate('life.coins===shellsBefore')
        else:p.get_by_role('button',name='结束切磋',exact=True).click()
        snap['restored']=p.evaluate("""id=>!d.active&&duelEntryPoint.every((v,i)=>v===g.slime.position[i])&&g.slime.mode==='play'&&
          life.people.following===id&&!document.querySelector('.history-duel')&&!life.people.pending""",id_)
        if not fixture and el==0:
            snap['bundle']=p.evaluate("()=>document.querySelector('script[type=module][src*=home-]')?.src")
            assert snap['bundle'],snap
        assert snap['restored'],snap
        results.append(snap)
    assert not errors,errors
    context.close()
    return results

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--base',default='http://127.0.0.1:5180');parser.add_argument('--fixture',action='store_true')
    args=parser.parse_args();OUT.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
        data=run(b,args.base.rstrip('/'),args.fixture);b.close()
    (OUT/('history-duel-dev.json' if args.fixture else 'history-duel-results.json')).write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf-8')
