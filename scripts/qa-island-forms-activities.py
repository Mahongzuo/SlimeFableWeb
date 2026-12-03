"""Production round trips. Isolated profile with one unlocked form; travel between destinations is shortened."""
import argparse
import json
from pathlib import Path

from playwright.sync_api import sync_playwright


OUT = Path(__file__).resolve().parents[1] / 'qa' / 'evidence'


def capture(page, name):
    page.screenshot(path=OUT / ('island-forms-activities-' + name + '.jpg'), type='jpeg', quality=88)


def harbor(page):
    page.wait_for_function("window.__slime?.ready && ['play','title'].includes(window.__game?.state)")
    if page.evaluate("__game.state==='title'"):
        page.locator('[data-act=start]:visible').first.click()
    newcomer = page.locator('dialog[open] [data-action=close]')
    if newcomer.count():
        newcomer.first.evaluate('b=>b.click()')
    page.wait_for_function("window.__game?.forms.combat.form==='phoebe' && __slime.humanoid")
    page.evaluate('window.f=__game.forms;window.s=__slime;window.g=__game;')


def history(page):
    # Put the player within interaction range on the front side of door one.
    page.evaluate("""()=>{const p=g.portals[0].slot;
      s.teleport([p.position[0]+1.7*Math.sin(p.yaw),p.position[1],p.position[2]+1.7*Math.cos(p.yaw)]);}""")
    page.wait_for_function("g.focus?.kind==='portal' && g.focus.portal.slot.slot===1")
    page.keyboard.press('f')
    page.wait_for_url('**/level.html?id=0101-1864')
    page.wait_for_function("window.__level?.phase==='play' && __slime?.latest?.count>100 && __slime.grounded")
    assert page.evaluate("!__slime.humanoid && __slime.renderer.bodyVisible && !document.querySelector('.form-controls')")
    page.evaluate("""()=>{window.s=__slime;window.sample=()=>{
      const g=s.renderer.geometry,n=g.drawRange.count,v=g.attributes.position.array;
      let low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity];
      for(let i=0;i<n;i++)for(let k=0;k<3;k++){const p=v[i*3+k];low[k]=Math.min(low[k],p);high[k]=Math.max(high[k],p);}
      return {count:n,extent:high.map((p,k)=>p-low[k]),position:[...s.position],received:s.received};
    };window.rest=sample();window.flight=[];
    const listen=()=>{if(window.flight.length>=90)return;flight.push(sample());requestAnimationFrame(listen)};
    window.traceJump=()=>requestAnimationFrame(listen);}""")
    page.evaluate('traceJump()')
    page.keyboard.press('Space')
    page.wait_for_function("""flight.some(p=>p.position[1]>rest.position[1]+.20 && p.received>rest.received &&
      p.count>100 && Math.abs(p.extent[1]-rest.extent[1])>.015)""")
    detail=page.evaluate("""()=>({title:document.title,rest,
      jump:flight.find(p=>p.position[1]>rest.position[1]+.20 && p.received>rest.received && p.count>100 &&
        Math.abs(p.extent[1]-rest.extent[1])>.015)})""")
    capture(page,'history-slime')
    page.locator('[data-pause]:visible').click()
    with page.expect_navigation(url='**/?from=0101-1864&date=0101',wait_until='commit'):
        page.locator('[data-home]:visible').click()
    harbor(page)
    detail['returnDistance']=page.evaluate("""()=>{const p=g.portals[0].slot.position;return Math.hypot(p[0]-s.position[0],p[2]-s.position[2]);}""")
    assert detail['returnDistance'] < 3.5, detail
    page.wait_for_function("!f.changing && f.bodies.get('phoebe')?.actor?.root.visible")
    detail['returnedForm']=page.evaluate('f.combat.form')
    detail['returnedSkinnedMeshes']=page.evaluate("""()=>{let count=0;
      f.bodies.get('phoebe').actor.root.traverse(n=>{if(n.isSkinnedMesh&&n.visible)count++;});return count;}""")
    assert detail['returnedSkinnedMeshes']>=1
    # Stand at the return point and look across the threshold for the evidence frame.
    page.keyboard.press('F3')
    page.evaluate("""()=>{s.yaw=g.portals[0].slot.yaw+Math.PI/2;s.pitch=.17;s.arm=3.4;}""")
    page.wait_for_function("Math.abs(s.currentArm-3.4)<.15")
    capture(page,'return-form')
    page.keyboard.press('F3')
    return detail


def challenges(page):
    panel=page.locator('.form-dialog[open]')
    page.wait_for_function('f.locations.size===3')
    page.evaluate("""()=>{const p=f.locations.get('florolo');s.teleport([p[0],p[1],p[2]+1.8]);}""")
    page.wait_for_function("g.focus?.spot?.id==='invite-florolo'")
    page.keyboard.press('f')
    panel.get_by_text('开始挑战',exact=True).click()
    page.wait_for_function('f.combat.active')
    before=page.evaluate("({wins:{...f.book.wins},wallet:g.save.data.life.coins})")
    # Move near the boundary on connected dry terrain; use W to cross the line.
    exit_route=page.evaluate("""()=>{const p=f.match.center,w=s.world;
      for(let i=0;i<48;i++){
        const angle=i*Math.PI/24,dx=Math.sin(angle),dz=Math.cos(angle),along=r=>[p[0]+dx*r,p[1],p[2]+dz*r];
        const start=along(10.25),end=along(15.2);let last=null,ok=true;
        for(let r=10.25;r<=15.3;r+=.5){
          const at=along(r),h=w.terrain(at[0],at[2]),water=w.fluid(at[0],at[2]);
          if(h===null||(water!==null&&water>=h-.05)||Math.abs((w.support(at[0],at[2],h+2,true)??100)-h)>.15){ok=false;break;}
          at[1]=h+.08;if(last&&(Math.abs(last[1]-at[1])>.25||w.cast([last[0],last[1]+.6,last[2]],[at[0],at[1]+.6,at[2]],.32))){ok=false;break;}
          if(!last)start[1]=at[1];last=at;
        }
        if(ok){s.teleport(start);s.yaw=Math.atan2(-dx,-dz);return {start,end,center:p.slice()};}
      }
      throw Error('No dry exit stride from this clearing');}""")
    page.keyboard.down('w')
    try:
        page.wait_for_function("f.match && Math.hypot(s.position[0]-f.match.center[0],s.position[2]-f.match.center[2])>12")
    finally:
        page.keyboard.up('w')
    page.wait_for_function("!f.combat.active && f.controls.panel?.kind==='result' && !f.controls.panel.won")
    exit_route['outside']=page.evaluate('s.position.slice()')
    panel.get_by_text('再挑战一次',exact=True).click()
    page.wait_for_function('f.combat.active && !f.controls.paused')
    exit_route['retryDistance']=page.evaluate("Math.hypot(s.position[0]-f.match.center[0],s.position[2]-f.match.center[2])")
    assert exit_route['retryDistance'] < 4
    # Drop above an actual fluid surface. The player's normal physics must report swimming.
    water=page.evaluate("""()=>{const p=f.match.center,w=s.world;
      for(let r=2;r<180;r+=2)for(let i=0;i<60;i++){
        const x=p[0]+r*Math.cos(i*Math.PI/30),z=p[2]+r*Math.sin(i*Math.PI/30);
        const h=w.fluid(x,z);if(h===null)continue;
        const solid=w.support(x,z,h+1,true);if(solid===null||solid>h-.35)continue;
        const wave=s.oceanWaveSampler?.(x,z,s.elapsed);
        const pos=[x,(wave?wave.seaLevel+wave.height:h)+.14,z];
        window.qaSwam=false;g.app.ctx.onUpdate(()=>{if(s.swimming)window.qaSwam=true;});
        s.teleport(pos);return {position:pos,fluid:h,solid};
      }throw Error('No water surface found');}""")
    page.wait_for_function("window.qaSwam && !f.combat.active && f.controls.panel?.kind==='result' && !f.controls.panel.won")
    water['landed']=page.evaluate("""()=>({position:s.position.slice(),swimming:s.swimming,
      returnDistance:Math.hypot(s.position[0]-f.locations.get('florolo')[0],s.position[2]-f.locations.get('florolo')[2]),
      hasRing:!!f.ring,targets:s.combat.targets.filter(t=>t.name==='糯糯').length})""")
    assert water['landed']['returnDistance'] < .5 and not water['landed']['swimming']
    assert not water['landed']['hasRing'] and water['landed']['targets']==0
    capture(page,'water-return')
    panel.get_by_text('回到岛上',exact=True).click()
    assert before==page.evaluate("({wins:{...f.book.wins},wallet:g.save.data.life.coins})")
    page.wait_for_function("s.humanoid && !f.controls.modalOpen && g.focus?.spot?.id==='invite-florolo'")
    return {'exit':exit_route,'water':water,'saveAfterLoss':before}


def sports_and_boat(page):
    def body():
        return page.evaluate("""()=>({form:f.combat.form,humanoid:s.humanoid,softBody:s.renderer.bodyVisible,
          mesh:s.renderer.geometry.drawRange.count,saved:g.save.data.life.forms.selected})""")

    def verify_slime():
        page.wait_for_function("f.combat.form==='slime' && !s.humanoid && s.renderer.bodyVisible && s.renderer.geometry.drawRange.count>100")
        result=body()
        assert result['saved']=='phoebe',result
        return result

    def verify_restored():
        page.wait_for_function("f.combat.form==='phoebe' && s.humanoid && !f.changing && f.bodies.get('phoebe')?.actor.root.visible")
        return body()

    page.evaluate("""async()=>{await g.sportsPark.ready;
      const [x,y,z]=g.sportsPark.courts.find(c=>c.sport==='badminton').gate;s.teleport([x,y,z+.7]);}""")
    page.wait_for_function("g.focus?.spot?.id==='sports-badminton'")
    page.keyboard.press('f')
    lobby=verify_slime()
    page.get_by_role('button',name='开始比赛',exact=True).click()
    page.wait_for_function("g.sports.match?.sport==='badminton' && g.sports.match.waiting<=0 && g.sports.match.owner===0")
    page.keyboard.press('f')
    page.wait_for_function("g.sports.match.touches>0")
    sports={'lobby':lobby,'playing':body(),'touches':page.evaluate('g.sports.match.touches')}
    capture(page,'badminton')
    page.get_by_role('button',name='退出比赛',exact=True).click()
    sports['exit']=verify_restored()
    assert not page.evaluate('g.sports.active')

    page.evaluate("""()=>{const x=-11.1,z=8;s.teleport([x,s.world.support(x,z),z]);}""")
    launch=page.locator('[data-voyage="launch"]:visible')
    print('Badminton passed; launching at the dock',flush=True)
    launch.click()
    page.wait_for_function("__ocean.mode==='boat'")
    boat={'launch':verify_slime()}
    page.locator('[data-voyage="helm"]:visible').click()
    page.wait_for_function("__ocean.mode==='deck'")
    boat['deck']=verify_slime()
    page.locator('[data-voyage="helm"]:visible').click()
    page.wait_for_function("__ocean.mode==='boat'")
    page.keyboard.down('w')
    try:
        page.wait_for_function("Math.abs(__ocean.boatSpeed)>.4")
    finally:
        page.keyboard.up('w')
    boat['helm']=body()
    boat['speed']=page.evaluate('__ocean.boatSpeed')
    capture(page,'helm')
    page.locator('[data-voyage="land"]:visible').click()
    page.wait_for_function("__ocean.mode==='idle' && !__ocean.run && !s.inputLock")
    boat['land']=verify_restored()
    return {'badminton':sports,'voyage':boat}


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--base', default='http://127.0.0.1:5278')
    parser.add_argument('--sports-and-boat',action='store_true',help='Run the two specialist activities in a fresh profile')
    args=parser.parse_args()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome', headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
        context=browser.new_context(viewport={'width':900,'height':600})
        context.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
          if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',JSON.stringify({
          v:1,quality:'low',meta:{createdAt:1777777777700},selectedDay:'0101',life:{coins:0,forms:{wins:{phoebe:1},selected:'phoebe'}}}));""")
        page=context.new_page()
        page.set_default_timeout(150000)
        errors=[]
        def page_error(error):
            message=str(error)
            if message not in errors:
                errors.append(message)
                print('Page error:',message[:350],flush=True)
        page.on('pageerror',page_error)
        print('Loading production harbor',flush=True)
        page.goto(args.base.rstrip('/')+'/?date=0101',wait_until='domcontentloaded')
        print('Document loaded',flush=True)
        harbor(page)
        proof={'fixture':'Isolated save with Phoebe already won once and selected. Travel shortened; keyboard, combat, swimming and worker mesh are live.',
               'date':page.evaluate('f.book.date'),
               'homeBundle':page.evaluate("Array.from(document.scripts,s=>s.src).find(s=>/home-[^/]+\\.js$/.test(s))")}
        if not args.sports_and_boat:
            print('Starting history round trip',flush=True)
            proof['history']=history(page)
            print('History passed; testing challenge exits',flush=True)
            proof['challenges']=challenges(page)
        print('Testing badminton and sailing',flush=True)
        proof['activities']=sports_and_boat(page)
        proof['errors']=errors
        assert not errors, errors
        output='island-forms-activities-sports-boat.json' if args.sports_and_boat else 'island-forms-activities.json'
        (OUT/output).write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
        print(json.dumps(proof,ensure_ascii=False),flush=True)
        context.close()
        browser.close()


if __name__=='__main__':
    main()
