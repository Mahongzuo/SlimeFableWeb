"""Fixed-step production captures. Keep staging builds and frame sequences out of evidence."""
import argparse
import base64
import importlib.util
import json
import sys
import statistics
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
WATER = '--water' in sys.argv
ELEMENT = 0 if WATER else 1
EDITION = 'water' if WATER else 'wind'
OUT = ROOT / 'qa/evidence' / (EDITION+'-vfx')
TMP = ROOT / 'qa/shots' / (EDITION+'-vfx')
for folder in (OUT, TMP):
    folder.mkdir(parents=True, exist_ok=True)


def load(name):
    spec = importlib.util.spec_from_file_location(name, ROOT / f'scripts/qa-{name}.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


qa = load('element-combat')
home = qa.home
# Harbor preloads many textures at once, especially during a cold browser launch.
home.ThreadingHTTPServer.request_queue_size = 128
CAMERAS = {'A': ([-1.9, 2.62, -2.85], [0, .56, .38]),
         'E': ([4.45, 2.55, -.9], [0, .6, 2.25]),
         'R': ([-1.15, 3.25, -3.95], [0, .84, 3.65])}
LENGTH = {'1': 11, '2': 11, '3': 12, '4': 16, 'E': 18, 'R': 43}

if WATER:
    CAMERAS = {'A': ([-2.6,2.5,1.35],[0,.88,4.5]),
               '1': ([-3.2,1.6,.45],[0,.58,2.75]),
               'E': ([-3.15,2.2,.62],[0,.91,4.04]),
               'R': ([-2.0,4.25,-2.1],[0,.56,4.6])}
    LENGTH = {'1':20,'2':18,'3':23,'4':29,'E':45,'R':31}

STEP = """([dt,capture])=>{
 const a=__slime,r=__app.renderer;
 const start=performance.now();
 __app.step(dt);
 const cost=performance.now()-start;
 return {cost,calls:r.info.render.calls,geos:r.info.memory.geometries,
   count:a.skillVfx.pAliveCount+a.slashVfx.particleMesh.geometry.drawRange.count,
   skill:a.skillVfx.activeCount,swings:a.slashVfx.activeSwings,hits:a.combat.totalHits,
   image:capture?r.domElement.toDataURL('image/jpeg',.96).split(',')[1]:null};
}"""


def capture(version, directory, profile=False, grass=False, timed=False):
    errors, report = [], {}
    with home.sync_playwright() as pw, home.serve(directory.resolve()) as base:
        browser = pw.chromium.launch(channel='chrome', headless=True, args=[
            '--use-gl=angle','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--mute-audio'])
        page = home.new_home(browser, base, errors=errors)
        later = page.locator("dialog.companion-book[open] button", has_text="暂时")
        if later.count():
            later.first.click()
        page.wait_for_function("!__slime.inputLock")
        page.evaluate("()=>{__app.renderer.setAnimationLoop(null);__slime.quality='high'}")
        page.evaluate(qa.SETUP, [qa.STAND, qa.FACING, [[4.5,0],[6.4,2.55],[6.3,-2.55]] if WATER else [[1.48,0],[5.3,2.4],[5.3,-2.4]]])
        page.evaluate("""()=>{qaFx.held=false;__slime.camera=()=>{};
            window.placeWind=(view,offset)=>{
              const f=qaFx, a=__slime; a.combat.reset();a.combatImpact.clear();
              a.cancelMagicInput();a.slashVfx.reset();a.skillVfx.reset();a.skills.reset();
              a.teleport(f.at(.02,offset,0));a.forward=[f.dir[0],0,f.dir[1]];
              a.yaw=Math.atan2(-f.dir[0],-f.dir[1]); a.velocity=[0,0,0];
              f.view=view.map(([right,up,d])=>f.at(up,right+offset,d));
              for(const t of a.combat.targets){t.health=t.maxHealth=10000;t.aura=null;}
              f.held=false;f.clock=0;
            }
        }""")
        def step(dt=1/30, path=None):
            data = page.evaluate(STEP, [dt,bool(path)])
            image = data.pop('image')
            if path:
                path.write_bytes(base64.b64decode(image))
            return data

        def cast(key, offset=0):
            page.evaluate('([cam,d])=>placeWind(cam,d)', [CAMERAS.get(key,CAMERAS['A']), offset])
            for _ in range(6):
                step()
            assert page.evaluate(qa.CAST, [ELEMENT,'swing',int(key)-1] if key.isdigit() else [ELEMENT,'skill',key]), key

        if timed:
            # Single browser, warm all six shaders, no JPEG readback or draw instrumentation.
            rounds=[]
            for i in range(3):
                timings={}
                for key,n in LENGTH.items():
                    cast(key)
                    timings[key]=[step()['cost'] for _ in range(n)]
                if i:
                    rounds.append(timings)
                    print(version, i, statistics.median(t for series in timings.values() for t in series),flush=True)
            for _ in range(60):
                last=step()
            assert not last['skill'] and not last['swings'] and not last['count'], last
            browser.close()
            assert not errors,errors
            path=OUT/f'{version}.json'
            data=json.loads(path.read_text())
            data['warmStepMs']=rounds
            path.write_text(json.dumps(data,indent=2))
            return
        if grass:
            # Sample both sides of the path to avoid obscuring most of the cast with the stall.
            page.evaluate("__homeCalib.setView([0,9,0],[1,9,0],810,'clear')")
            for offset in (3.6,5.6,-2.6):
                for key in ('2','E','R'):
                    cast(key,offset)
                    for _ in range({'2':3,'E':14,'R':9}[key]):
                        step()
                    step(path=TMP/f'{version}-lawn{offset}-{key}.jpg')
            browser.close()
            assert not errors,errors
            return
        if profile:
            # Count actual submissions for the effect subtrees, excluding terrain / reflection work.
            page.evaluate("""()=>{
              const r=__app.renderer,send=r.renderBufferDirect;
              window.windDraws=0;
              window.dropCount=0;
              r.renderBufferDirect=function(...args){
                if(args[4]?.name==='tidal-spray')dropCount=Math.max(dropCount,args[4].count);
                for(let m=args[4];m;m=m.parent){
                  if(['slime-skill-vfx','slime-slash-vfx','confirmed-element-impact-fx'].includes(m.name)){
                    windDraws++;break;
                  }
                }
                return send.apply(this,args);
              };
            }""")
            path=OUT/f'{version}.json'
            data=json.loads(path.read_text())
            counts={}
            droplets={}
            for key,n in LENGTH.items():
                cast(key)
                result=page.evaluate("""n=>{
                  const series=[],drops=[];
                  for(let i=0;i<n;i++){
                    windDraws=dropCount=0;__app.step(1/30);
                    series.push(windDraws);drops.push(dropCount);
                  }
                  return {series,drops};
                }""",n)
                counts[key]=result['series']
                droplets[key]=result['drops']
                print(version,key,'peak',max(counts[key]),flush=True)
            data['effectDraws']=counts
            if WATER:
                data['instancedDrops']=droplets
            browser.close()
            assert not errors,errors
            path.write_text(json.dumps(data,indent=2))
            return
        if WATER:
            page.evaluate("__homeCalib.setView([0,9,0],[1,9,0],810,'clear')")
        for key,n in LENGTH.items():
            cast(key)
            frames = [step(path=TMP/f'{version}-{key}-{i}.jpg') for i in range(n)]
            print(key,frames[3],flush=True)
            report[key] = frames
            if errors:
                raise RuntimeError(errors[:3])
        if '--daylight' in sys.argv:
            browser.close()
            assert not errors,errors
            return
        for label, minute, offset in [('grass',810,-3.7),('night',1270,0)]:
            page.evaluate("m=>__homeCalib.setView([0,9,0],[1,9,0],m,'clear')",minute)
            for key in ('2','E','R'):
                cast(key,offset)
                for _ in range(14 if WATER and key=='E' else 9 if key=='R' else 3):
                    step()
                step(path=TMP/f'{version}-{label}-{key}.jpg')
        page.set_viewport_size({'width':432,'height':768})
        page.emulate_media(reduced_motion='reduce')
        page.evaluate("__slime.quality='balanced'")
        cast('R')
        for _ in range(11):
            step()
        report['portrait'] = step(path=TMP/f'{version}-portrait.jpg')
        for _ in range(66):
            last = step()
        report['settled'] = last
        assert not last['skill'] and not last['swings'] and not last['count'], last
        assert page.evaluate("!document.pointerLockElement")
        browser.close()
    report['errors'] = errors
    (OUT/f'{version}.json').write_text(json.dumps(report,indent=2))
    assert not errors,errors


def combat(directory):
    feedback = load('combat-feedback')
    errors = []
    with home.sync_playwright() as pw, home.serve(directory.resolve()) as base:
        browser = pw.chromium.launch(channel='chrome',headless=True,args=[
            '--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--mute-audio'])
        context = feedback.new_context(browser)
        page = context.new_page()
        page.on('pageerror',lambda error:errors.append(str(error)))
        page.goto(base+'/level.html?id=1021-rpg', wait_until='domcontentloaded')
        page.wait_for_function("window.__slime?.latest?.count && __level.phase==='play'",timeout=120000)
        # Reuse the real battle fixture, passing hit direction through unmodified.
        observe = """a=>{
          const log={hits:[]},fx=a.combatImpact,hit=fx.hit.bind(fx);
          fx.hit=(...args)=>{log.hits.push(args[3]);return hit(...args)};
          return log;
        }"""
        page.evaluate(feedback.FIELD.replace('observe=>','()=>',1).replace('observe(a)',f'({observe})(a)',1))
        for key,d in [('basic',1.5),('E',3.7),('R',5.8)]:
            page.evaluate('([el,d])=>feedbackQA.setup(el,d)',[ELEMENT,d])
            page.wait_for_function('__slime.magicInputAvailable')
            if key=='basic':
                feedback.attack(page)
            else:
                page.keyboard.press(key)
            page.wait_for_function('key=>feedbackQA.hits.some(h=>h?.kind===key||h?.slot===key)',arg=key)
            print('RPG',key,page.evaluate('feedbackQA.hits'),flush=True)
            if key=='R':
                page.screenshot(path=TMP/'rpg.jpg',quality=94)
        wall = page.evaluate("""el=>{
          const a=__slime;
          feedbackQA.setup(el,4.3);
          const [x,y,z]=a.position;
          a.world.boxes.push({min:[x-2,y-.2,z-1.6],max:[x+2,y+3,z-1.1],name:'test wall'});
          a.world.refreshBoxes(); a.forward=[0,0,-1]; a.yaw=0;
          a.battleAim.target=null;
          const cast=a.castSkill('E');
          return {cast:cast?.name, travel:Math.hypot(a.position[0]-x,a.position[2]-z), hits:feedbackQA.hits};
        }""",ELEMENT)
        if WATER:
            page.wait_for_function('__slime.skillVfx.activeCount===0')
            wall['hits']=page.evaluate('feedbackQA.hits')
        print('wall' ,wall,flush=True)
        assert wall['cast'] and wall['travel']<1.1 and not wall['hits'],wall
        context.close()

        page=home.new_home(browser,base,errors=errors)
        later = page.locator("dialog.companion-book[open] button", has_text="暂时")
        if later.count():
            later.first.click()
        page.evaluate("""()=>{
          const life=__game.save.data.life;
          life.people.known.einstein={date:'2026-11-30',element:1};
          life.people.following='einstein';
          window.duelQA=__game.duel;
          duelQA.open('einstein',1);
        }""")
        page.wait_for_function("duelQA.actor?.ready",timeout=90000)
        page.get_by_role('button',name='开始切磋',exact=True).click()
        page.evaluate("""el=>{
          const d=duelQA;
          d.foe.step=()=>{};
          d.actor.setElement(el,true);d.actor.yaw=0;d.actor.pitch=.12;
        }""",ELEMENT)
        for key in ('R','E','basic'):
            start=page.evaluate('duelQA.foe.target.hits')
            if key=='basic':
                page.mouse.click(480,315)
            else:
                page.keyboard.press(key)
            page.wait_for_function('n=>duelQA.foe.target.hits>n',arg=start,timeout=10000)
            if key=='R':
                page.screenshot(path=TMP/'duel.jpg',quality=94)
            page.wait_for_function('duelQA.actor.skillVfx.activeCount===0')
            print('duel',key,page.evaluate('duelQA.foe.target.hits'),flush=True)
        assert not errors,errors
        browser.close()


def compose():
    font=ImageFont.truetype('msyh.ttc',23)
    small=ImageFont.truetype('msyh.ttc',17)
    ink='#091821'
    ice='#97f6e1'

    def pair(label, frame, width):
        height=int(width*.625)
        out=Image.new('RGB',(2*width+4,height+48),ink)
        draw=ImageDraw.Draw(out)
        for i,(version,caption) in enumerate([('before','原版   BEFORE'),('after','重制   AFTER')]):
            x=i*(width+4)
            source=TMP/f'{version}-{frame}.jpg'
            with Image.open(source) as shot:
                out.paste(shot.resize((width,height),Image.Resampling.LANCZOS),(x,48))
            draw.text((x+16,10),caption,font=small,fill=ice if i else '#b3c4ca')
            draw.text((x+width-16,22),label,font=font,fill='#edf7fa',anchor='rm')
        return out

    def sheet(filename,lines):
        images=[pair(label,frame,720) for label,frame in lines]
        w,h=images[0].size
        out=Image.new('RGB',(w,h*len(images)),ink)
        for i,img in enumerate(images):
            out.paste(img,(0,i*h))
        out.save(OUT/filename,quality=94,subsampling=0)

    if WATER:
        sheet('combo.jpg',[('01  水枪','1-5'),('02  水蛇','2-3'),('03  涌泉','3-8'),('04  浪砸 · 起浪','4-3'),('04  浪砸 · 落水','4-10')])
        sheet('prison.jpg',[('E  飞行','E-3'),('E  水牢','E-15'),('E  破裂','E-23'),('E  水冠','E-28')])
        sheet('surge.jpg',[('R  起涌','R-3'),('R  卷浪','R-8'),('R  回落','R-14')])
    else:
        sheet('combo.jpg', [('01  风戳','1-3'),('02  风扫','2-4'),('03  风挑','3-5'),('04  风砸','4-5')])
        sheet('dash.jpg',[('E  起步 · 0.07 s','E-1'),('E  风道 · 0.13 s','E-3'),('E  消散 · 0.30 s','E-8')])
        sheet('return.jpg',[('R  飞出 · 0.20 s','R-5'),('R  旋切 · 0.37 s','R-10'),
                            ('R  折返 · 0.63 s','R-18'),('R  回收 · 1.03 s','R-30')])
    daylight=[('草地   '+key,('lawn-2.6' if key=='2' else 'lawn3.6')+'-'+key)
              for key in ['2','E','R']] if WATER else [('草地   '+key,'grass-'+key) for key in ['2','E','R']]
    sheet('light.jpg',daylight+[('夜景   '+key,'night-'+key) for key in ['2','E','R']])
    combat_sheet=Image.new('RGB',(1400,960),ink)
    for i,(filename,title) in enumerate([('duel','人物切磋'),('rpg','关原雾阵'),('after-portrait','竖屏 · 平衡画质 · 减少动态效果')]):
        x,y,w,h = (960,0,440,960) if i==2 else (0,i*480,960,480)
        with Image.open(TMP/(filename+'.jpg')) as src:
            src.thumbnail((w-8,h-52),Image.Resampling.LANCZOS)
            combat_sheet.paste(src,(x+(w-src.width)//2,y+48))
        ImageDraw.Draw(combat_sheet).text((x+18,y+9),title,font=font,fill=ice)
    combat_sheet.save(OUT/'combat.jpg',quality=94)

    with subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24',
            '-s','1924x648','-framerate','15/2','-i','pipe:0','-vf','fps=30','-an',
            '-c:v','libx264','-pix_fmt','yuv420p','-crf','16','-movflags','+faststart',str(OUT/(EDITION+'.mp4'))],
            stdin=subprocess.PIPE) as ff:
        names=['水枪','水蛇','涌泉','浪砸','水牢泡','回澜'] if WATER else ['风戳','风扫','风挑','风砸','疾风步','岚刃回旋']
        for name,(key,n) in zip(names,LENGTH.items()):
            for i in range(n):
                label=f'{key}   {name}      ×0.25     {(i+1)/30:.2f} s'
                frame=pair(label,f'{key}-{i}',960)
                ff.stdin.write(frame.tobytes())
        ff.stdin.close()
        assert ff.wait()==0

    for version in ('before','after'):
        data=json.loads((OUT/f'{version}.json').read_text())
        for key in LENGTH:
            series=data[key]
            print(version,key, *(round(statistics.median(s[field] for s in series),2)
                                for field in ['cost','calls']),max(s['count'] for s in series))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--water', action='store_true')
    parser.add_argument('--daylight', action='store_true')
    parser.add_argument('version',choices=['before','after','profile','combat','compose','grass','timed'])
    parser.add_argument('--dir', type=Path, default=ROOT/'dist')
    args = parser.parse_args()
    if args.version=='compose':
        compose()
    elif args.version=='timed':
        capture('before', ROOT/'qa/shots'/(EDITION+'-base'),timed=True)
        capture('after',args.dir,timed=True)
    elif args.version=='grass':
        capture('before', ROOT/'qa/shots'/(EDITION+'-base'),grass=True)
        capture('after',args.dir,grass=True)
    elif args.version=='profile':
        capture('before', ROOT/'qa/shots'/(EDITION+'-base'), True)
        capture('after',args.dir,True)
    elif args.version=='combat':
        combat(args.dir)
    else:
        capture(args.version,args.dir)

