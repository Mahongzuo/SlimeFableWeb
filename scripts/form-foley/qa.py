"""Isolated gameplay capture, real Q input and renderer callbacks. Run from repository root."""
import json,sys,runpy
from pathlib import Path
from playwright.sync_api import sync_playwright
tag,base=sys.argv[1:3]
out=Path('qa/evidence/form-foley')/tag
out.mkdir(exist_ok=True,parents=True)
probe=runpy.run_path('scripts/qa-element-audio.py')['PROBE']
report={}
def record(k,val):
    report[k]=val
    print(k,str(val)[:370],flush=True)
    (out/'result.json').write_text(json.dumps(report,indent=2),encoding='utf8')
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    p=b.new_page(viewport={'width':1120,'height':630})
    p.set_default_timeout(300000)
    errors=[]
    p.on('pageerror',lambda err:(print(str(err)[:300]),errors.append(str(err)[:300])))
    p.on('response',lambda r:print(r.status,r.url[:180]) if r.status>=400 else None)
    p.on('console',lambda m:print(m.text[:200]) if 'Shader Error' in m.text else None)
    p.add_init_script(probe+"""
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,quality:'medium',homeWeather:'clear',homeClockMinute:810,
        journey:{marks:['free-start','first/hint/meet']},life:{home:{ranch:{starter:'later'}}}}))""")
    atlas='city=' in base
    p.goto(base,wait_until='domcontentloaded')
    e=p.evaluate
    wait=p.wait_for_function
    wait('window.__game?.atlas?.active && __game.atlas.local && !__game.atlas.loading' if atlas else "window.__game?.state==='play'&&__slime.ready")
    p.keyboard.press('Shift')
    record('build',e("document.querySelector('script[src*=home-]').src"))
    e("""()=>{Object.assign(window,{g:__game,s:__slime,f:__game.forms,c:__app.director,a:__game.atlas});
      document.querySelector('dialog[open] [data-action=close]')?.click();g.ui.dismissKeysHint();
      window.frames=async n=>{while(n-->0)await new Promise(requestAnimationFrame)};
      window.clim=(m)=>{c.mode=m;c.setTime(810);c.update(c.weather.time+600);a.stage?.climate.draw()};
      clim('snow');s.yaw=0;s.pitch=.27;s.arm=5;
      return frames(16)}""")
    def choose(id):
        wait("!f.changing&&f.combat.canSwitch&&f.available()")
        e('async id=>{await f.choose(id);}',id)
        record('form-'+id,e('[f.combat.form,s.grounded,c.weather.cover]'))
        wait("!f.changing&&f.combat.form==='"+id+"'",timeout=14000)
    choose('phoebe')
    e("""async()=>{window.hero=f.bodies.get('phoebe').actor;await hero.warm();
        window.draws=0;window.log=[];
        hero.shot.objects.Duelist.traverse(o=>{if(!o.isMesh)return;
          const original=o.onBeforeRender;o.onBeforeRender=function(...args){draws++;original.apply(this,args)}});
        function sample(){
          if(hero.shot.scene.visible)log.push([f.combat.playerPose?.shotTime,hero.rig.root.visible,
            f.atlasObjects().includes(hero.shot.scene),draws]);
          draws=0;requestAnimationFrame(sample)
        }sample();notes.length=0}""")
    p.keyboard.press('q')
    wait("hero.shot.scene.visible",timeout=20000)
    for t in (1,6,11):
        wait('f.combat.playerPose?.shotTime>='+str(t)+'||!hero.shot.scene.visible',timeout=40000)
        p.screenshot(path=out/f'phoebe-{t}.jpg',quality=91)
    wait('!hero.shot.scene.visible',timeout=40000)
    record('shot',e("""()=>({frames:log.length,borrowed:log.filter(r=>r[2]).length,drawn:log.filter(r=>r[3]).length,
        restored:hero.root.visible&&hero.rig.root.visible,errors:log.filter(r=>!r[3]).slice(0,3)})"""))
    record('errors',errors)
    if tag=='before':
        b.close()
        sys.exit(0)
    assert report['shot']['drawn']>report['shot']['frames']*.85 and report['shot']['restored']
    bank=json.loads(Path('src/audio/performers.json').read_text())
    def read():
        return [next((k for k,(t,_) in bank.items() if abs(t-start)<.0001),'unknown') if file=='performers.ogg' else file
                for file,start,_ in e('notes.slice()')]
    e("""()=>{window.contacts=[];const fn=g.snow.shoePrint.bind(g.snow);
        g.snow.shoePrint=(s,side)=>{let hit=fn(s,side);contacts.push([side,hit,...s.position]);return hit};
        // The home spawn faces a raised planter. Use the same open snow
        // stretch as the island audio audit for a snow-to-snow jump.
        window.place=a.active?s.position.slice():[5,s.world.terrain(5,62)+.22,62];
        window.readPressure=()=>Math.max(0,...[...g.snow.field.tiles.values()].filter(t=>t.pressure).map(t=>Math.max(...t.pressure)));
    }""")
    for id in ('phoebe','guardian','florolo'):
        if id!='phoebe':choose(id)
        e("""async()=>{s.teleport(place.slice());s.pitch=.43;s.arm=4.6;s.yaw=0;clim('snow');await frames(28);notes.length=contacts.length=0}""")
        p.keyboard.down('w')
        wait('contacts.length>=3',timeout=18000)
        p.keyboard.press('Space')
        wait('!s.grounded',timeout=4500)
        wait('s.grounded',timeout=11000)
        p.keyboard.up('w')
        e('frames(8)')
        record(id+'Snow',dict(clips=read(),contact=e('contacts'),pressure=e('readPressure()')))
        p.screenshot(path=out/(id+'-snow.jpg'),quality=92)
        e("""async()=>{clim('clear');c.weather.cover=0;s.teleport(place.slice());await frames(24);notes.length=contacts.length=0}""")
        p.keyboard.down('w')
        wait('contacts.length>=3',timeout=18000)
        p.keyboard.press('Space')
        wait('!s.grounded',timeout=4500)
        wait('s.grounded',timeout=11000)
        p.keyboard.up('w')
        e('frames(8)')
        record(id+'Dry',read())
    e('s.teleport(place.slice());frames(30)')
    for key in ('light','heavy','e','r','q'):
        wait('f.combat.canSwitch&&!f.combat.player.action')
        e('notes.length=0')
        if len(key)==1:p.keyboard.press(key)
        else:assert e('key=>f.combat.command(key)',key)
        e('frames(6)')
        wait('!f.combat.player.action&&!f.combat.playerUltimate')
        record(key,read())
    record('errors',errors)
    b.close()
    assert not errors
    for id in ('phoebe','guardian','florolo'):
        dry=report[id+'Dry'];snow=report[id+'Snow']
        assert id+'Land' in dry and id+'SnowLand' in snow['clips'] and snow['pressure']>0
        for group in (dry,snow['clips']):
            assert id+'Jump' in group and not {'jump-jelly.ogg','landing.ogg','ue-crawl.ogg'}.intersection(group)
    for k,expected in dict(light='pluck0',heavy='gather',e='bloom',r='whirl',q='coda').items():
        assert expected in report[k],report[k]
