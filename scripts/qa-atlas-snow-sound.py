"""Atlas-only production checks. The real renderer must deliver the audio cues."""
from pathlib import Path
import argparse, json, re, runpy
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
audio=runpy.run_path(str(root/'scripts/qa-element-audio.py'))
regions=re.findall(r'world-slices/vol(\d+)/([\w-]+)',(root/'docs/world-atlas/regions.md').read_text(encoding='utf8'))
samples=['beijing','japan','france','norway','new-york']
parser=argparse.ArgumentParser()
parser.add_argument('--summary',action='store_true')
parser.add_argument('--controls',action='store_true')
parser.add_argument('--elements',action='store_true',help='Check all six elements at the first location')
parser.add_argument('--before',action='store_true')
parser.add_argument('--base',default='http://127.0.0.1:5180/')
parser.add_argument('--all',action='store_true')
parser.add_argument('--volumes',nargs='+')
parser.add_argument('cities',nargs='*')
args=parser.parse_args()
targets=args.cities or ([x for _,x in regions] if args.all else samples)
if args.volumes: targets=[x for v in args.volumes for n,x in regions if int(n)==int(v)]
out=root/'qa/evidence/atlas-snow-sound'/('before' if args.before else 'after')
out.mkdir(exist_ok=True,parents=True)
if args.summary:
    from PIL import Image, ImageChops, ImageStat
    directory=out.parent
    items=[]
    builds=set()
    for vol,slug in regions:
        record=json.loads((out/(slug+'.json')).read_text())
        assert record['night']['region'].endswith('/'+slug) and record['night']['tiles']>0
        assert record['clear'] and record['night']['cover']>.99
        builds.add(record['build'].split('/')[-1])
        counts=record['actions']
        assert all(counts.get(k)==1 for k in ('basic1','E','R','Q')), (slug,counts)
        assert (out/(slug+'-night.jpg')).is_file()
        row=dict(city=slug,volume=vol,casts=counts,tiles=record['night']['tiles'])
        if slug in samples:
            assert record['motion']['snow']['pressure']>0
            assert record['night']['eye']==record['far']['eye']
            assert record['night']['depth']>0 and record['far']['depth']==0
            def diff(phase):
                def read(view):
                    with Image.open(directory/phase/(slug+'-'+view+'.jpg')) as im:
                        return im.convert('RGB').crop((345,230,805,450))
                return round(sum(ImageStat.Stat(ImageChops.difference(read('night'),read('far'))).mean)/3,2)
            sounds=record['motion']['sounds']
            assert 'ue-crawl.ogg' in sounds and any(s.startswith('snow-') for s in sounds)
            row.update(motion=sounds)
            if (directory/'before'/(slug+'-night.jpg')).exists():
                row.update(before=diff('before'),after=diff('after'))
        items.append(row)
    assert len(items)==40 and len(builds)==1
    report=dict(build=builds.pop(),areas=items)
    returns=[json.loads(f.read_text()) for f in out.glob('return-*.json')]
    current=[r for r in returns if r['build'].endswith(report['build'])]
    assert current and all(r['actions']==dict(basic1=1,E=1) for r in current)
    print(report['build'],len(items),'areas',sum(sum(r['casts'].values()) for r in items),'casts')
    print([(r['city'],r['before'],r['after']) for r in items if 'before' in r])
    (directory/'summary.json').write_text(json.dumps(report,indent=2))
    raise SystemExit
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    p=b.new_page(viewport=dict(width=1152,height=648))
    p.set_default_timeout(280000)
    errors=[]
    def issue(error):
        errors.append(str(error)[:1150])
        print(errors[-1],flush=True)
    p.on('pageerror',lambda error:issue(error.stack or error))
    p.on('console',lambda m:issue(m.text) if m.type=='error' and 'shader' in m.text.lower() else None)
    p.add_init_script(audio['PROBE']+"""
      localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,quality:'medium',homeWeather:'clear',homeClockMinute:1320,
        journey:{marks:['free-start','first/hint/meet']},life:{home:{ranch:{starter:'later'}}}}));""")
    if args.controls:
        p.add_init_script("""
        localStorage.setItem('slimefable.sound.v1', JSON.stringify({effects:.7,music:0,ambient:0}));
        const taps=[],link=AudioNode.prototype.connect;
        AudioNode.prototype.connect=function(target,...rest){
          if(target===this.context.destination){
            const tap=this.context.createAnalyser();tap.fftSize=4096;
            taps.push(tap);link.call(this,tap);
          }
          return link.call(this,target,...rest);
        };
        window.startPeak=()=>{
          window.peak=0;let buffer=new Float32Array(4096);
          window.timer=setInterval(()=>{
            for(const tap of taps){
              tap.getFloatTimeDomainData(buffer);
              for(const x of buffer)window.peak=Math.max(window.peak,Math.abs(x));
            }
          },18);
        };""")
    p.on('response',lambda r:print('HTTP',r.status,r.url,flush=True) if r.status>=400 else None)
    p.goto(args.base+'?city='+targets[0],wait_until='domcontentloaded')
    p.wait_for_function('window.__game?.atlas?.active && __game.atlas.local && !__game.atlas.loading')
    e=p.evaluate
    print('entered',targets[0],flush=True)
    p.keyboard.press('Shift')
    e("""()=>{
      Object.assign(window,{g:__game,s:__slime,a:__game.atlas,c:__app.director,eye:null});
      window.frames=async n=>{while(n-->0)await new Promise(requestAnimationFrame)};
      window.clim=(m,t)=>{c.mode=m;c.setTime(t);c.update(c.weather.time+600);a.stage.climate.draw()};
      const camera=s.camera.bind(s);
      s.camera=dt=>{camera(dt);if(eye){let cam=a.ctx.camera;cam.position.fromArray(eye);cam.lookAt(...aim);cam.updateMatrixWorld()}};
      window.checkSnow=()=>({region:a.region.id,player:s.position,eye,aim,night:a.stage.G.uNight.value,
        depth:g.snow.depth(...[aim[0],aim[2],aim[1]]),tiles:g.snow.field.tiles.size,cover:c.weather.cover,
        pressure:Math.max(0,...[...g.snow.field.tiles.values()].filter(t=>t.pressure).map(t=>Math.max(...t.pressure)))});
      window.place=async pos=>{
        const [x,y,z]=pos;
        a.stream(pos);let h=s.world.support(x,z,y+5,true,true)??y;
        s.teleport([x,h+.09,z]);await frames(38);
      };
    }""")
    p.wait_for_function("decoded.has('water.ogg')")
    build=e("document.querySelector('script[src*=home-]').src")
    print(build,flush=True)
    if not args.controls:p.add_style_tag(content='.wa-hud,.wa-mini,.wa-prompt,.wa-controls,.wa-anchor,.wa-help,.wa-title,.wa-banner,.wa-side,.wa-status,.wa-book,#toast{visibility:hidden!important}')
    def actions(keys=('basic1','E','R','Q'),index=0):
        bank=audio['ELEMENTS'][index]
        result={}
        for k in keys:
            actual=e("""async ([key,index])=>{
              s.cancelMagicInput();s.skills.reset();s.combat.reset();s.setElement(index,true);
              await frames(3);notes.length=0;
              if(key==='basic1')s.attack();else if(!s.castSkill(key))throw Error('cast rejected '+key);
              await frames(5);
              return notes;
            }""",[k,index])
            if bank=='stone' and k=='basic1':
                result[k]=sum(n[0]=='attack.ogg' for n in actual)
            else:
                offset,duration=audio['REGIONS'][bank][k]
                result[k]=sum(n[0]==bank+'.ogg' and abs(n[1]-offset)<1e-5 and abs(n[2]-duration)<1e-5 for n in actual)
            print(k,result[k],actual[:3],flush=True)
        return result
    if args.elements:
        e("clim('snow',1320);frames(36)")
        banks={bank:actions(index=i) for i,bank in enumerate(audio['ELEMENTS'])}
        (out/'elements.json').write_text(json.dumps(dict(build=build,city=targets[0],banks=banks),indent=2))
        assert all(n==1 for row in banks.values() for n in row.values()),banks
        targets=[]
    if args.controls:
        info=dict(build=build)
        e("""()=>{
            const fn=s.combatImpact.sound;
            window.timing=[];
            s.combatImpact.sound=function(cue){
              const start=performance.now();
              fn(cue);
              queueMicrotask(()=>timing.push([cue.weight,cue.source?.slot,performance.now()-start]));
            };
            clim('snow',1320);return frames(36);
        }""")
        for k in ['basic1','E','R','Q']:
            e("()=>{s.cancelMagicInput();s.skills.reset();s.combat.reset();s.setElement(0,true)}")
            e("frames(5)")
            e("timing.length=0;notes.length=0;startPeak()")
            if k=='basic1':p.mouse.click(576,352)
            else:p.keyboard.press(k.lower())
            e("frames(9)")
            info[k]=e("clearInterval(timer);({peak,clips:notes.slice(0,12),timing})")
            print(k,info[k],flush=True)
        e("g.pauseGame()")
        p.locator('[data-sound-mute]').first.evaluate('b=>b.click()')
        e("g.resume(false);frames(8)")
        p.wait_for_timeout(320)
        e("startPeak()")
        info['mute']=actions(['basic1','E'])
        info['mutePeak']=e("clearInterval(timer);peak")
        print('mute',info['mute'],info['mutePeak'],flush=True)
        e("g.pauseGame()")
        p.locator('[data-sound-mute]').first.evaluate('b=>b.click()')
        e("g.resume(false);frames(6)")
        info['resumed']=actions(['basic1','E'])
        (out/'controls.json').write_text(json.dumps(info,indent=2))
        for w,h in [(844,390),(390,844)]:
            p.set_viewport_size(dict(width=w,height=h))
            if w>h:p.keyboard.press('F1')
            else:
                p.keyboard.press('m')
                p.locator('dialog.wa-book').get_by_role('button',name=re.compile('F1')).first.click(timeout=15000)
            p.wait_for_function('a.book.help && a.book.dialog.open',timeout=10000)
            p.locator('.wa-help-main').evaluate('v=>v.scrollTop=v.scrollHeight')
            p.keyboard.press('Escape')
            p.wait_for_function("!a.book.dialog.open&&g.state==='play'",timeout=10000)
        info['help']=True
        (out/'controls.json').write_text(json.dumps(info,indent=2))
        assert all(info[k]['peak']>.001 and any(r[0]=='water.ogg' and abs(r[1]-audio['REGIONS']['water'][k][0])<.00001 for r in info[k]['clips']) for k in ['basic1','E','R','Q'])
        assert info['mutePeak']<.001 and not any(info['mute'].values()) and all(v==1 for v in info['resumed'].values())
        targets=[]
    for i,loc in enumerate(targets):
        if i:e("id=>{eye=null;if(!a.visitCity(id))throw Error(id)}",loc)
        p.wait_for_function("id=>!a.loading && a.region?.id.endsWith('/'+id)&&s.grounded",arg=loc)
        info=dict(build=build)
        if loc not in samples:
            e("""async()=>{
                clim('snow',1320);await frames(10);
                const [x,y,z]=s.position;window.aim=[x,s.world.support(x,z,y+.25,true,true)??y,z];
                eye=[x-7,y+14,z+24];await frames(14);
            }""")
            info['night']=e("checkSnow()")
            p.screenshot(path=out/(loc+'-night.jpg'),quality=85)
            e("eye=null")
            info['actions']=actions()
            e("clim('clear',760);frames(4)")
            info['clear']=e("!s.world.definition.snow&&!g.snow.surface")
            print(loc,info['night']['tiles'],info['actions'],flush=True)
            (out/(loc+'.json')).write_text(json.dumps(info,indent=2))
            continue
        e("""async()=>{
          g.ui.setImmersive(true,false);clim('snow',1320);
          await frames(8);const [x,y,z]=s.position;
          window.aim=[x,s.world.support(x,z,y+.3,true,true)??y,z];
          eye=[x-7,y+14,z+24];await frames(38);
        }""")
        print(loc,e("checkSnow()"),flush=True)
        def shot(key):
            info[key]=e("checkSnow()")
            p.screenshot(path=out/(loc+'-'+key+'.jpg'),quality=93)
        shot('night')
        e("place([aim[0]+27,aim[1],aim[2]])")
        shot('far')
        e("place(aim)")
        e("clim('snow',760);frames(12)")
        shot('day')
        e("eye=null;notes.length=0")
        p.keyboard.down('w')
        e("frames(22)")
        p.keyboard.up('w')
        e('frames(6)')
        info['motion']=e("({snow:checkSnow(),sounds:notes.map(n=>n[0])})")
        e("window.eye=[aim[0]-3,aim[1]+3,aim[2]+6];frames(4)")
        shot('tracks')
        e("eye=null")
        info['actions']=actions()
        e("clim('clear',760);frames(8)")
        info['clear']=e("!s.world.definition.snow&&!g.snow.surface")
        (out/(loc+'.json')).write_text(json.dumps(info,indent=2))
        print(loc,info['motion']['sounds'][:8],info['clear'],flush=True)
    e('()=>{a.home()}')
    p.wait_for_function('!a.active && s.ready')
    e('frames(12)')
    if not args.before and targets:
        returned=actions(['basic1','E'])
        (out/('return-'+targets[-1]+'.json')).write_text(json.dumps(dict(build=build,actions=returned)))
    b.close()
    assert not errors,errors

