"""Mirror Lake production smoke test. Independent save and no pointer lock."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(Path('qa/promo/scripts').resolve()))
from engine import DistServer

sys.stdout.reconfigure(encoding='utf8')
out=Path('qa/evidence/lake-lotus')
out.mkdir(exist_ok=True,parents=True)
en='en' in sys.argv
server=DistServer(Path('.cache/lake-lotus/web' if 'isolated' in sys.argv else 'dist'))
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
    page=b.new_page(viewport={'width':1160,'height':750},has_touch=True,locale='en-US' if en else 'zh-CN')
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
        localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'high',life:{home:{ranch:{starter:'later'}}}}))""")
    page.clock.set_fixed_time('2026-12-26T12:00:00+08:00')
    errors=[]
    page.on('pageerror',lambda e:(errors.append(str(e)),print('error',e.stack,flush=True)))
    page.goto(server.base+'/?date=0925',wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.ready && window.__game?.state==='play'",timeout=150000)
    ev=page.evaluate
    print(ev(r"""async()=>{
      window.g=__game;window.s=g.slime;window.a=g.app;
      await g.sportsPark.ready;a.renderer.setAnimationLoop(null);
      a.director.setTime(790);a.director.mode='clear';__homeCalib.setInstantExposure(true);
      window.obj=n=>a.scene.getObjectByName(n);
      window.step=(n=1)=>{for(let i=0;i<n;i++)a.step(.035)};
      window.go=(x,z,y=s.world.support(x,z,1))=>{s.yaw=Math.PI;s.pitch=.32;s.teleport([x,y+.04,z]);step(10)};
      a.ctx.onUpdate(()=>{if(window.shot){a.camera.position.fromArray(shot[0]);a.camera.lookAt(...shot[1]);a.camera.updateMatrixWorld()}});
      window.focusID=()=>g.focus?.spot?.id;
      window.life=g.save.data.life;
      window.data=()=>[s.position,s.swimming,s.element,focusID(),s.latest?.count,life.bag['forage-lotus-dew']];
      a.director.update(a.director.weather.time+80);
      return [document.documentElement.lang,document.querySelector('script[type=module]').src];
    }"""),flush=True)
    def photo(name,eye=None,target=None):
        ev('v=>{window.shot=v;step(3);g.interact()}',[eye,target] if eye else None)
        page.wait_for_timeout(300)
        ev('step(3)')
        page.screenshot(path=out/(name+('-en' if en else '')+'.jpg'),quality=94)
        print(name,ev('data()'),flush=True)
    page.add_style_tag(content=".toast,.immersive-hint{display:none!important}")
    ev('go(8.5,117.8)')
    print('pads',ev('''()=>{
      const pads=s.world.boxes.filter(b=>b.name?.startsWith("lake-lily-pad-"));
      if(pads.length!==7) throw Error("Missing pad supports: "+pads.length);
      return pads.map(b=>{const x=(b.min[0]+b.max[0])/2,z=(b.min[2]+b.max[2])/2;
        go(x,z);let ok=true;
        for(let i=0;i<20;i++){step();ok&&=s.grounded&&!s.swimming&&Math.abs(s.position[1]-b.max[1])<.001}
        if(!ok)throw Error(b.name+" unstable");return b.name});
    }'''),flush=True)
    ev('go(2.52,108.22)')
    page.keyboard.down('w')
    cross=ev('''()=>{
      const pads=s.world.boxes.filter(b=>b.name?.startsWith("lake-lily-pad-")).sort((a,b)=>a.min[2]-b.min[2]);
      const visited=[];
      for(const b of pads){
        const x=(b.min[0]+b.max[0])/2,z=(b.min[2]+b.max[2])/2;
        for(let i=0;i<26;i++){
          const dx=x-s.position[0],dz=z-s.position[2];
          if(Math.hypot(dx,dz)<.18)break;
          s.yaw=Math.atan2(-dx,-dz);step();
          if(s.swimming)throw Error("Fell in at "+s.position.join(','));
        }
        visited.push(Math.hypot(x-s.position[0],z-s.position[2]));
      }
      return visited;
    }''')
    page.keyboard.up('w')
    print('pier to flower',cross,flush=True)
    assert max(cross)<.2
    ev('go(8.5,117.8)')
    photo('lotus-play')
    rest=ev("""()=>{
      const rows=[];
      for(let i=0;i<70;i++){
        step(); const box=document.querySelector('.prompt[data-act=interact]').getBoundingClientRect();
        rows.push([s.position[1],s.swimming,focusID(),box.top,box.left,a.camera.position.y]);
      }
      return [0,1,2,3,4,5].map(j=>[...new Set(rows.map(r=>r[j]))].slice(0,6));
    }""")
    print('rest',rest,flush=True)
    assert all(len(a)==1 for a in rest) and rest[1]==[False] and rest[2]==['lake-center-lotus']
    page.keyboard.press('F3')
    photo('lotus',[9.74,1.05,116.67],[8.68,-.06,117.96])
    photo('leaves-low',[5.5,.21,110.18],[6.68,-.39,114.33])
    photo('leaves-far',[10,5.8,111],[5.8,-.3,113.6])
    page.keyboard.press('F3')
    ev('window.shot=null;step(5)')
    page.locator('.prompt[data-act=interact]').tap(timeout=4000)
    ev('step(5)')
    print('gathered',ev('data()'),flush=True)
    assert ev("life.bag['forage-lotus-dew']===2 && !obj('lake-center-lotus-fx').visible")
    ev('go(-6.5,115.8)')
    photo('casket-play')
    page.keyboard.press('F3')
    photo('casket',[-5.12,1.02,115.47],[-6.5,.17,117.5])
    photo('casket-low',[-7.7,-.12,115.46],[-6.5,.14,117.5])
    page.keyboard.press('F3')
    ev('window.shot=null;go(-6.5,97)')
    page.keyboard.press('3')
    ev('step(4);s.beginPrimary(60)')
    page.wait_for_timeout(490)
    ev('step(24)')
    print('cast',ev('[data(),s.magic?.point,s.magic?.channelDuration,Object.keys(s.world.definition.magicFloor?.ice??{}).length]'),flush=True)
    page.keyboard.down('w')
    rows=[]
    for i in range(50):
        row=ev('()=>{step(4);return [...data(),s.magic?.environment?.inspect(s.position[0],s.position[2])?.ice]}')
        rows.append(row)
        if i%6==0: print('walking',row,flush=True)
        if row[0][2]>115.4:break
    page.keyboard.up('w')
    ev('s.endPrimary(60);step(6)')
    photo('ice-arrival')
    print('swimming',sum(r[1] for r in rows),flush=True)
    page.keyboard.press('F3')
    photo('ice-far',[-1,6,112],[-6,-.4,113])
    photo('ice-low',[-4,.07,113],[-6.5,-.22,116])
    page.keyboard.press('F3')
    ev('window.shot=null;step(4)')
    page.keyboard.press('2')
    photo('fire-prompt')
    if en:page.locator('.prompt[data-act=interact]').tap(timeout=4000)
    else:page.keyboard.press('f')
    ev('step(34)')
    page.keyboard.press('F3')
    photo('open',[-5.08,1.2,115.32],[-6.5,.26,117.5])
    page.keyboard.press('F3')
    assert ev("life.bag['forage-lotus-dew']===5 && life.records['island-secret-lake-frost']===1")
    assert not any(r[1] for r in rows)
    ev('window.shot=null;step(3)')
    page.keyboard.press('1')
    spots=ev("g.zones.interactables.filter(o=>o.id.startsWith('forest-f-')).map(o=>[o.id,...o.position])")
    assert len(spots)==6
    for ident,x,y,z in spots:
        ev('v=>{window.shot=null;go(...v)}',[x-.57,z-.64,y+.06])
        photo(ident+'-play')
        page.keyboard.press('F3')
        photo(ident,[x+.63,y+.86,z-1.33],[x,y+.29,z])
        if ident=='forest-f-pinenut-1':
            photo('pine-side',[x+1.12,y+.32,z+.81],[x,y+.28,z])
            photo('pine-far',[x+1.85,y+1.78,z-3.6],[x,y+.55,z])
        page.keyboard.press('F3')
        ev('window.shot=null;step(4)')
        assert ev('focusID()')==ident,ev('data()')
        page.keyboard.press('f')
        ev('step(4)')
        assert ev('id=>!obj(id.slice(7)).parent.visible',ident)
    print('inventory',ev("Object.entries(life.bag).filter(([k])=>k.startsWith('forage-'))"),flush=True)
    assert ev("life.bag['forage-pine-nut']>=4&&life.bag['forage-moss-dew']>=2&&life.bag['forage-matsutake']>=2")
    page.keyboard.press('F3')
    for name in ['lake-mortar','forest-cache','forest-stars','farm-steam']:
        x,y,z=ev("n=>obj('secret-secret-'+n).position.toArray()",name)
        ev("v=>go(...v)",[x-1.5,z,y])
        photo(name,[x+1.29,y+1.58,z+(2.34 if name=='forest-cache' else -2.34)],[x,y+.63,z])
    page.keyboard.press('F3')
    ev('window.shot=null;go(8.5,117.8)')
    for portrait in [False,True]:
        pos=ev('s.position.slice()')
        if portrait:
            page.set_viewport_size({'width':412,'height':820});ev('step(2)')
            page.locator('.hud-buttons [data-act=guide]').tap()
        else:page.keyboard.press('F1')
        page.locator('[data-guide-sec=ecology]').click(timeout=4500)
        card=page.locator('.g-card',has_text='blue casket' if en else '蓝色莲匣')
        for line in card.locator('li').all():
            line.scroll_into_view_if_needed(timeout=4500)
        card.locator('li').nth(2).evaluate("el=>el.scrollIntoView({block:'center'})")
        page.wait_for_timeout(500)
        assert not page.locator('.form-controls:visible,.ad-coach:visible,.slime-hud:visible').count()
        page.screenshot(path=out/('help-'+('tall' if portrait else 'wide')+('-en' if en else '')+'.jpg'))
        page.locator('.guide-modal [data-act=close]').last.click()
        assert ev('p=>g.state==="play"&&Math.hypot(s.position[0]-p[0],s.position[2]-p[2])<.1',pos)
    ev('go(-3,113);step(8)')
    assert ev('s.swimming')
    page.keyboard.press('3')
    ev('step(5);s.beginPrimary(61)')
    page.wait_for_timeout(480)
    ev('step(18);s.endPrimary(61)')
    print('ice recovery',ev('data()'),flush=True)
    assert ev('!s.swimming&&s.grounded&&Math.abs(s.position[1]+.4)<.001')
    assert not errors,errors
    b.close()
    server.close()
    print('PASS')
