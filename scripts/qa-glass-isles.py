"""Exercise the release in isolated Chrome, never the desktop."""
import base64, functools, http.server, json, threading, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence'/('glass-life' if '--life' in sys.argv else 'glass-gardens/checks' if '--gardens' in sys.argv else 'glass-isles')
out.mkdir(exist_ok=True, parents=True)
class Files(http.server.SimpleHTTPRequestHandler):
    def translate_path(self,path):
        file=Path(super().translate_path(path))
        if '--public' in sys.argv and not file.exists():
            return str(root/'public'/file.relative_to(self.directory))
        return str(file)
    def log_message(self,*args): pass
    def handle(self):
        try: super().handle()
        except (BrokenPipeError,ConnectionResetError,ConnectionAbortedError): pass
class Preview(http.server.ThreadingHTTPServer):
    request_queue_size=128
server=Preview(('127.0.0.1',0),functools.partial(Files,directory=sys.argv[sys.argv.index('--dist')+1] if '--dist' in sys.argv else str(root/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
errors=[]
def message(m):
    if m.type=='error' or 'Shader Error' in m.text:
        print(m.location,m.text[:750],flush=True)
        errors.append(m.text[:1800])
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    if '--ui' in sys.argv:
        for lang in ['zh-CN','en']:
            p=browser.new_page(has_touch=True,viewport={'width':1180,'height':690})
            p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
              localStorage.setItem('slimefable.locale.v1','"""+lang+"""');
              localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium',homeWeather:'clear',homeClockMinute:930}));""")
            p.on('pageerror',lambda e: errors.append(str(e)))
            p.on('console',message)
            p.route('**/favicon.ico',lambda r:r.fulfill(status=204,body=''))
            p.goto(f'http://127.0.0.1:{server.server_port}',wait_until='domcontentloaded')
            p.wait_for_function("window.__slime?.ready && __game.state==='play'",timeout=180000)
            later=p.get_by_text('暂时不养' if lang=='zh-CN' else 'Not yet',exact=True)
            if later.is_visible():later.tap()
            for key,w,h in [('crystal-palace',1100,670),('cliff-house',420,860)]:
                p.set_viewport_size({'width':w,'height':h})
                p.keyboard.press("m")
                dialog=p.locator('dialog.history-map-dialog:not(.orbit-map)[open]')
                tab=dialog.locator('[data-region="'+key+'"]')
                tab.tap()
                dialog.locator('select').first.select_option(value=key+'/quay')
                p.screenshot(path=out/(key+'-map-'+lang+'.jpg'))
                dialog.locator('.hm-warp').tap()
                p.wait_for_function("id=>!__slime.inputLock&&Math.abs(__slime.position[0]-__game.anchors.byId(id+'/quay').land[0])<1",arg=key)
                for touch in [False,True]:
                    if touch:p.locator('[data-act="guide"]:visible').first.tap()
                    else:p.keyboard.press('F1')
                    modal=p.locator('.guide-modal')
                    modal.locator('[data-guide-sec="ecology"]').tap()
                    card=modal.locator('.g-card').filter(has_text='Crystal Palace, Cliff House' if lang=='en' else '水晶宫、悬崖浴场')
                    card.wait_for(state='visible',timeout=6000)
                    card.locator('li').last.scroll_into_view_if_needed(timeout=5000)
                    if touch:p.screenshot(path=out/(key+'-help-'+lang+'.jpg'))
                    if touch:modal.locator('.g-close').tap()
                    else:p.keyboard.press('F1')
                    p.wait_for_function("__game.state==='play'")
                print(lang,key,'map warp, F1 and touch help',flush=True)
            p.close()
        (out/'ui.json').write_text(json.dumps(dict(errors=errors,locales=['zh-CN','en'],map=True,help=True)),encoding='utf8')
        assert not errors,errors[:2]
        browser.close()
        sys.exit(0)
    def inspection_page(server):
        page=browser.new_page(viewport={'width':1280,'height':720},has_touch=True)
        page.on('pageerror',lambda e: (print(str(e),flush=True),errors.append(str(e))))
        page.on('console',message)
        page.on('requestfailed',lambda r: print('failed',r.url[:150],r.failure,flush=True) if 'ERR_ABORTED' not in str(r.failure) else None)
        page.route('**/favicon.ico',lambda r:r.fulfill(status=204,body=''))
        page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
          localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'%s',homeWeather:'clear',homeClockMinute:%d}));""" % (sys.argv[sys.argv.index('--preset')+1] if '--preset' in sys.argv else 'high',1320 if '--night' in sys.argv else 944))
        if '--english' in sys.argv:
            page.add_init_script("localStorage.setItem('slimefable.locale.v1','en')")
        page.goto(f'http://127.0.0.1:{server.server_port}',wait_until='domcontentloaded')
        page.wait_for_function("window.__slime?.ready && __game.state==='play'",timeout=150000)
        later=page.get_by_text('Not yet' if '--english' in sys.argv else '暂时不养',exact=True)
        if later.is_visible():later.tap()
        page.evaluate("""()=>{
          Object.assign(window,{a:__app,g:__game,s:__slime,o:__ocean,eye:null,look:null});
          a.renderer.setAnimationLoop(null);a.pipeline.time=18;g.ui.setImmersive(true,false);
          window.frame=()=>a.step(.025);
          window.move=(x,y,z)=>[x+m.center[0],y-.38,z+m.center[1]];
          a.ctx.onUpdate(()=>{if(eye){a.camera.position.fromArray(eye);a.camera.lookAt(...look);a.camera.updateMatrixWorld();}});
          window.enter=id=>{
            window.site=o.islands.outer.find(i=>i.map.id===id);window.m=site.map;
            // The game normally follows the player before the QA camera hook runs.
            // Move the inspection camera also at the start of the island's LOD pass.
            if(!site.qaCamera){
              const animate=site.animate.bind(site);
              site.animate=(t,p)=>{
                if(eye)a.camera.position.fromArray(eye);
                animate(t,p);
              };
              site.qaCamera=true;
            }
            o.enterGate(true,m);o.arriveAtQuay();g.syncHomeBoxes();
            for(let i=0;i<4;i++)frame();
            if(s.inputLock||Math.hypot(s.position[0]-m.center[0],s.position[2]-m.center[1]-96)>2)throw Error('Arrival failed '+s.position);
            return {id,pos:s.position,boxes:site.boxes.length,fluids:site.build.fluids.length};
          };
          window.shot=([x,y,z,X,Y,Z])=>{
            eye=move(x,y,z);look=move(X,Y,Z);
            a.camera.fov=53;a.camera.updateProjectionMatrix();
            for(let i=0;i<6;i++)frame();
            return a.renderer.domElement.toDataURL('image/jpeg',.93).split(',')[1];
          };
        }""")
        return page
    page=inspection_page(server)
    if '--life' in sys.argv and '--quest' not in sys.argv:
        import runpy
        runpy.run_path(str(root/'scripts/qa-glass-life.py'),init_globals=dict(page=page,out=out,errors=errors))
        assert not errors,errors[:2]
        browser.close()
        sys.exit(0)
    if '--capture' in sys.argv:
        import runpy
        def record():
            runpy.run_path(str(root/'scripts/qa-glass-gardens.py'),init_globals=dict(page=page,root=root,errors=errors))
        if '--paired' in sys.argv:
            old_page=page
            second=Preview(('127.0.0.1',0),functools.partial(Files,directory=sys.argv[sys.argv.index('--paired')+1]))
            threading.Thread(target=second.serve_forever,daemon=True).start()
            new_page=inspection_page(second)
            for preset in ('low','medium','high','ultra'):
                sys.argv[sys.argv.index('--preset')+1]=preset
                for target in (old_page,new_page):
                    target.evaluate('p=>{g.graphics.set(p);for(let j=0;j<9;j++)frame()}',preset)
                for repeat in range(3):
                    versions=[('before',old_page),('after',new_page)]
                    for phase,page in (versions[::-1] if repeat%2 else versions):
                        sys.argv[sys.argv.index('--capture')+1]=phase
                        runpy.run_path(str(root/'scripts/qa-glass-gardens.py'),init_globals=dict(page=page,root=root,errors=errors,repeat=repeat))
            second.shutdown()
        elif '--matrix' in sys.argv:
            for preset in ('low','medium','high','ultra'):
                sys.argv[sys.argv.index('--preset')+1]=preset
                page.evaluate('p=>{g.graphics.set(p);for(let j=0;j<9;j++)frame()}',preset)
                record()
        else:
            record()
        assert not errors,errors[:2]
        browser.close()
        sys.exit(0)
    rows=[]
    for key,views in [('crystal-palace',{'palace':[0,24,162,0,15,-18],'terrace':[1,6,61,-10,10,2],'hall':[0,11,2,0,15,-34]}),
                     ('cliff-house',{'cliff':[28,28,144,7,11,-7],'baths':[-4,8,18,-42,6,-4],'surf':[-51,5,59,-14,2,31],'spray':[-34,4.8,48,-43,1.2,32],'reef':[16,-2.6,110,24,-4.1,125]})]:
        if key=='cliff-house' and '--palace' in sys.argv:break
        row=page.evaluate("id=>enter(id)",key)
        page.wait_for_function("site.build.root.userData.gardenReady!==false&&site.build.root.userData.headlandReady!==false")
        if key=='crystal-palace':
            page.wait_for_function("site.build.root.userData.palaceReady===true",timeout=30000)
            views.update({'facade':[39,10,49,4,18,-4],'nave':[0,10,-16,0,16,-40],
                          'court':[26,10.36,-20.6,50,12.74,-21],'palm':[31,9.22,-20.95,52,11.75,-21],
                          'stairs':[4,5.7,38,14,8,6],'entry':[3,8.6,6,-8,13,-10],
                          'promenade':[13,6.5,30,36,11,15]})
            row['meshes']=page.evaluate("site.build.root.getObjectByName('Crystal Palace').children.length")
        print(row,flush=True)
        rows.append(row)
        page.evaluate("()=>{o.travelTo(g.anchors.byId(m.id+'/quay'));o.finishLanding();frame();if(s.inputLock)throw Error('anchor');}")
        if '--quest' in sys.argv:
            page.set_default_timeout(8000)
            lang='en' if '--english' in sys.argv else 'zh'
            panel=page.locator('dialog.palace-dialog[open]')
            page.evaluate('()=>{g.ui.setImmersive(false,false);frame()}')
            def snapshot(name):
                page.evaluate("""()=>{window.pump=true;function tick(){if(pump){frame();requestAnimationFrame(tick)}}tick()}""")
                page.wait_for_timeout(550)
                page.screenshot(path=out/(name+'-'+lang+'.jpg'))
                page.evaluate('window.pump=false')
            def visit(i,touch=False):
                focus=page.evaluate("""i=>{
                    const p=g.nocturne.spots[i].position;
                    s.teleport([p[0]-.35,p[1]+.22,p[2]+2.07]);s.velocity=[0,0,0];
                    eye=[p[0]-1.04,p[1]+1.52,p[2]+4.7];look=[p[0],p[1]+1,p[2]];
                    for(let j=0;j<6;j++)frame();
                    return [g.focus?.spot?.id,s.position,s.inputLock,g.state];
                }""",i)
                print('focus',focus,flush=True)
                assert focus[0]=='nocturne-'+str(i)
                if touch:page.locator('[data-act=interact]').tap()
                else:page.keyboard.press('f')
                panel.wait_for()
            def help_check():
                before=panel.inner_text()
                page.keyboard.press('F1')
                assert '12' in panel.inner_text()
                panel.locator('div').last.scroll_into_view_if_needed()
                panel.locator('button').first.tap()
                assert before==panel.inner_text()
                panel.locator('button').first.tap()
                page.keyboard.press('F1')
                assert before==panel.inner_text()
            def leave():
                page.keyboard.press('Escape')
                assert page.evaluate('!s.inputLock && !g.nocturne.open')
            before=page.evaluate("g.save.data.life.coins")
            visit(2)
            assert not panel.locator('[data-main]').count()
            leave()
            visit(0)
            snapshot('keeper')
            help_check()
            panel.locator('[data-main]').tap()
            leave()
            visit(1,True)
            page.keyboard.press('1')
            page.set_viewport_size({'width':420,'height':850})
            help_check()
            snapshot('valves')
            for i in range(2):panel.locator('button').last.tap()
            assert page.evaluate('g.nocturne.score.step')==2
            leave()
            page.set_viewport_size({'width':1280,'height':720})
            visit(2)
            page.keyboard.press('1')
            assert page.evaluate('g.nocturne.score.missed')
            for note in [2,1,3,2,3]:page.keyboard.press(str(note))
            help_check()
            snapshot('conduct')
            page.keyboard.press('Enter')
            assert page.evaluate('!s.inputLock && g.nocturne.score.step===3')
            finale=page.evaluate('()=>shot([0,10,-9,0,14,-35])')
            (out/('encore-'+lang+'.jpg')).write_bytes(base64.b64decode(finale))
            visit(2)
            for note in [2,1,3,2,3]:panel.locator('button').nth(note+1).tap()
            panel.locator('[data-main]').tap()
            assert page.evaluate('g.save.data.life.coins')==before+12
            assert page.evaluate("""JSON.parse(localStorage.getItem('slimefable.web.save.v1')).life.records['palace/nocturne']""")==3
            assert not errors,errors[:1]
            print('Quest passed',lang,flush=True)
            (out/('quest-'+lang+'.json')).write_text(json.dumps(dict(reward=12,repeat=0,help=True,errors=errors)),encoding='utf8')
            browser.close()
            sys.exit(0)
        if '--night' in sys.argv:
            row['daylight']=page.evaluate("a.ctx.U.uDaylight.value")
            print('daylight',row['daylight'],flush=True)
            views={'night':[39,10,49,4,18,-4],'night-hall':[0,11,1,0,15,-34],
                   'night-court':[26,10.36,-20.6,50,12.74,-21],'night-water':[36,6.63,32.7,30,6.32,22],
                   'night-quay':[13,3,118,0,5,57],'night-path':[2,6.6,36,2,10,-3],
                   'night-edge':[30,6.25,35,32,6,23],'night-wall':[18,3.9,44,30,5,36],'night-wide':[0,20,124,0,11,0]}
        else:page.screenshot(path=out/(key+'-play.png'))
        for name,view in views.items():
            data=page.evaluate("v=>shot(v)",view)
            (out/(name+'.jpg')).write_bytes(base64.b64decode(data))
            print(name,flush=True)
            if name=='spray':
                row['shore']=page.evaluate("""()=>{
                   const {breakers,material:{uniforms:u}}=a.ctx.ocean;
                   return {coast:u.uFixedCoast.value.toArray(),count:breakers.mesh.geometry.drawRange.count,time:u.uTime.value};
                }""")
                print(row['shore'],flush=True)
                page.evaluate('()=>{for(let i=0;i<22;i++)frame()}')
                (out/'backwash.jpg').write_bytes(base64.b64decode(page.evaluate('v=>shot(v)',view)))
        if key=='crystal-palace':
            row['lod']=page.evaluate("""()=>{
                const root=site.build.root.getObjectByName('Crystal Palace');
                const triangles=z=>{
                    eye=move(0,8,z);a.camera.position.fromArray(eye);site.animate(18,eye);
                    return root.children.reduce((n,b)=>n+b.count*b.geometry.index.count/3,0);
                };
                return [triangles(12),triangles(282),triangles(12)];
            }""")
            print('LOD',row['lod'],flush=True)
            assert row['lod'][0]==row['lod'][2]>row['lod'][1]>0
            if '--night-tour' in sys.argv:
                import subprocess
                assert '--night' in sys.argv
                clips=[
                    (70,[42,10.7,51,5,18,-4],[36.3,9.3,47,3,17,-3]),
                    (55,[34,6.56,34.3,30,6.53,24],[30,6.21,35,33,6.35,25]),
                    (55,[14,3.3,118,0,5,57],[9,2.6,113,0,6,57]),
                    (60,[-1.5,10,2,0,15,-34],[1.4,10.7,-6,0,15,-35]),
                ]
                cmd=['ffmpeg','-hide_banner','-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg',
                     '-framerate','20','-i','-','-an','-vcodec','libx264','-threads','4','-crf','16',
                     '-pix_fmt','yuv420p','-movflags','+faststart',str(out/'nocturne.mp4')]
                movie=subprocess.Popen(cmd,stdin=subprocess.PIPE)
                for count,start,end in clips:
                    for i in range(count):
                        img=page.evaluate("""([start,end,t])=>{
                            const v=start.map((p,j)=>p+(end[j]-p)*t);
                            eye=move(...v.slice(0,3));look=move(...v.slice(3));frame();frame();
                            return a.renderer.domElement.toDataURL('image/jpeg',.95).split(',')[1]
                        }""",[start,end,i/(count-1)])
                        movie.stdin.write(base64.b64decode(img))
                    print('recorded',count,flush=True)
                movie.stdin.close()
                assert movie.wait()==0
            if '--tour' in sys.argv:
                import subprocess
                movie=subprocess.Popen(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate','20','-i','-','-an','-vcodec','libx264','-threads','4','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',str(out/'palace.mp4')],stdin=subprocess.PIPE)
                for view,start,end in [('facade',[47,11,54,2,18,-2],[36,9,46,1,17,-1]),('garden',[-7,11,83,0,15,-13],[4,8,62,0,16,-11]),('court',[24,10.4,-20,54,12,-21],[32,9.4,-21,54,11.8,-21]),('hall',[0,9.7,.48,0,14,-35],[0,11,-10,0,16.6,-37])]:
                    print('tour',view,flush=True)
                    for i in range(70):
                        img=page.evaluate("""([a0,a1,t])=>{
                           const v=a0.map((p,j)=>p+(a1[j]-p)*t);
                           eye=move(...v.slice(0,3));look=move(...v.slice(3));frame();frame();
                           return a.renderer.domElement.toDataURL('image/jpeg',.95).split(',')[1]
                        }""",[start,end,i/69])
                        movie.stdin.write(base64.b64decode(img))
                movie.stdin.close()
                assert movie.wait()==0
        if key=='cliff-house':
            for label,x,y,z in [('splash',14,0,108),('pool',-23,3.64,9)]:
                result=page.evaluate("""async ([x,y,z])=>{
                  const w=a.ctx.waterWaves;
                  eye=move(x+2.3,y+1.37,z+2.75);look=move(x,y+.21,z);
                  s.teleport(move(x,y+1.18,z));s.velocity=[0,-5,0];s.grounded=s.swimming=false;
                  for(let i=0;i<16;i++){frame();if(s.swimming)break;}
                  s.keys.add("KeyW");
                  for(let i=0;i<6;i++){frame();await new Promise(r=>requestAnimationFrame(r))}
                  const hit=w.events.filter(v=>Math.hypot(v.x-s.position[0],v.y-s.position[2])<3).map(v=>v.w);
                  s.keys.delete("KeyW");
                  return {wet:s.swimming,hit,pos:s.position,level:s.world.fluid(s.position[0],s.position[2])};
                }""",[x,y,z])
                print(label,result,flush=True)
                row[label]=result
                page.screenshot(path=out/(label+'.jpg'))
                page.evaluate("()=>{for(let i=0;i<19;i++)frame()}")
            row['slide']=page.evaluate("""()=>{
                eye=move(-37,8,11);look=move(-44,4,5);
                s.teleport(move(-44,11.33,-13.5));s.grounded=true;s.swimming=false;
                let frames=0;
                for(;frames<170&&!s.swimming;frames++)frame();
                return {frames,wet:s.swimming,pos:s.position};
            }""")
            print('slide',row['slide'],flush=True)
            page.screenshot(path=out/'slide.jpg')
        page.evaluate("()=>{eye=null;o.enterGate(false);frame();if(site.hasTerrain)throw Error('failed to release island')}")
        if key=='crystal-palace' and '--palace' in sys.argv:
            page.evaluate("()=>enter('crystal-palace')")
            page.wait_for_function("site.build.root.userData.palaceReady===true",timeout=30000)
            page.evaluate("()=>{frame();o.enterGate(false);frame();if(site.hasTerrain)throw Error('return')}")
    if '--film' in sys.argv:
        import subprocess
        enc=subprocess.Popen(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate','20','-i','-','-an','-vcodec','libx264','-threads','3','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',str(out/'water.mp4')],stdin=subprocess.PIPE)
        page.evaluate("()=>{enter('cliff-house');a.camera.fov=53;a.camera.updateProjectionMatrix()}")
        for section,total in [('coast',80),('swim',55),('reef',50),('sail',85)]:
            print(section,flush=True)
            for i in range(total):
                data=page.evaluate("""([k,i,n])=>{
                  const t=i/n;
                  if(k==='coast'){eye=move(-51+9*t,4.4-1.8*t,58-9*t);look=move(-16-13*t,1.6,33)}
                  if(k==='swim'){
                    if(!i){s.teleport(move(14,1.86,116));s.grounded=false;s.swimming=false;s.yaw=0;s.keys.add('KeyW')}
                    const z=s.position[2]-m.center[1];eye=move(16+t,1.5,z+2.84);look=move(14,.25,z-.69)
                  }
                  if(k==='reef'){
                    s.keys.delete('KeyW');eye=move(16+t,-2.6-.46*t,110+2*t);look=move(24,-4.1,125)
                  }
                  if(k==='sail'){
                    if(!i){o.begin(m.center[0]-25,m.center[1]+134,0,true);o.keys.add('KeyW')}
                    const r=o.run;
                    eye=[r.x+10,6.3,r.z-14];look=[r.x,.55,r.z-3]
                  }
                  frame();frame();return a.renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1]
                }""",[section,i,total])
                img=base64.b64decode(data)
                if section=='sail' and i==total-1:(out/'sail.jpg').write_bytes(img)
                enc.stdin.write(img)
        enc.stdin.close()
        assert enc.wait()==0
        row['boat']=page.evaluate("()=>({speed:o.boatSpeed,active:a.ctx.ocean.material.uniforms.uWakeOn.value})")
        print(row['boat'],flush=True)
    browser.close()
    if '--palace' in sys.argv:
        (out/('night.json' if '--night' in sys.argv else 'palace.json')).write_text(json.dumps(dict(rows=rows,errors=errors),indent=2),encoding='utf8')
        assert not errors and rows[0]['meshes']>20,errors[:2]
        sys.exit(0)
    (out/'checks.json').write_text(json.dumps(dict(rows=rows,errors=errors),indent=2),encoding='utf8')
    assert not errors,errors[:2]
    assert row['shore']['count']>0 and row['slide']['wet'],row
    for check in ('pool','splash'):
        assert row[check]['wet'] and max(row[check]['hit'])>.32,row
server.shutdown()
