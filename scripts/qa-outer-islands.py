"""Exercise the production harbour in an isolated headless Chrome session."""
import argparse,random,base64,io,subprocess,functools,http.server,json,math,threading,time
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont

root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence'
out.mkdir(parents=True,exist_ok=True)
parser=argparse.ArgumentParser()
parser.add_argument('--island',choices=['atlantis','four-harbors','both'],default='both')
parser.add_argument('--quality',choices=['low','medium','high'],default='medium')
parser.add_argument('--switch-check',action='store_true')
parser.add_argument('--seams-only',action='store_true')
parser.add_argument('--detail-only',action='store_true')
parser.add_argument('--home-check',action='store_true')
parser.add_argument('--voyage-only',action='store_true')
parser.add_argument('--exercise-only',action='store_true')
parser.add_argument('--podium',choices=['before','after'])
args=parser.parse_args()
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
    def copyfile(self,src,dst):
        try:super().copyfile(src,dst)
        except (ConnectionAbortedError,ConnectionResetError,BrokenPipeError):pass
for port in random.sample(range(22000,48000),64):
    try:
        server=http.server.ThreadingHTTPServer(('127.0.0.1',port),functools.partial(Quiet,directory=str(root/'dist')))
        break
    except OSError:continue
else:raise RuntimeError('无法分配本地验收端口')
threading.Thread(target=server.serve_forever,daemon=True).start()
def save(name,obj):
    (out/('outer-islands-'+name+'.json')).write_text(json.dumps(obj,ensure_ascii=False,indent=2).replace('Infinity','null'),encoding='utf8')
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-webgpu','--ignore-gpu-blocklist'])
    p=browser.new_page(viewport={'width':960,'height':540},device_scale_factor=1)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    def console(m):
        if 'Context Lost' in m.text:errors.append(m.text)
        if m.type=='error' or ('Shader Error' in m.text):
            if 'favicon' not in m.location.get('url',''):
                errors.append(m.text[:2500]);print('browser',m.text[:400],flush=True)
    p.on('console',console)
    p.route('**/favicon.ico',lambda r:r.fulfill(status=204,body=''))
    p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'"+args.quality+"',homeWeather:'clear',homeClockMinute:940}));")
    p.goto(f'http://127.0.0.1:{server.server_port}',wait_until='domcontentloaded')
    p.wait_for_function("window.__slime?.ready && __game.state==='play'",timeout=180000)
    decline=p.get_by_text('暂时不养',exact=True)
    if decline.is_visible():decline.click()
    p.evaluate("""()=>{Object.assign(window,{a:__app,g:__game,s:__slime,o:__ocean,T:__app.ctx.THREE,eye:null,look:null});
      a.renderer.setAnimationLoop(null);a.pipeline.time=18;a.renderer.debug.onShaderError=(gl,program,vs,fs)=>console.error('Shader Error diagnostics',gl.isContextLost(),gl.getProgramParameter(program,gl.LINK_STATUS),gl.getProgramInfoLog(program),gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs));g.ui.setImmersive(true,false);
      window.point=(x,y,z)=>{const c=Math.cos(m.yaw),n=Math.sin(m.yaw);return [m.center[0]+c*x+n*z,y-.38,m.center[1]-n*x+c*z]};
      window.settle=async(x,z)=>{const start=performance.now();let n=0;
        while(performance.now()-start<95000){
         o.syncSea(x,z);if(n++>15&&site.manifest&&!site.pending.size&&!site.queue.length&&!site.dirty&&site.shadows?.inspect().ready)break;
         await new Promise(r=>setTimeout(r,16));}
        return {ms:Math.round(performance.now()-start),grounds:site.grounds.size,tiles:site.tiles.size,boxes:site.boxes.length,pending:site.pending.size,queue:site.queue.length,shadow:site.shadows?.inspect(),grass:site.grass.size};};
      a.ctx.onUpdate(()=>{if(eye){a.camera.position.fromArray(eye);a.camera.lookAt(...look);a.camera.updateMatrixWorld();}});
      window.timings=[];window.frame=()=>{const t=performance.now();a.step(.016);a.renderer.getContext().finish();timings.push(performance.now()-t);};
      window.shot=async(v)=>{eye=point(...v.slice(0,3));look=point(...v.slice(3,6));a.camera.fov=m.id==='atlantis'?60:50;a.camera.updateProjectionMatrix();
        const p=eye;s.teleport([p[0],(site.bed(p[0],p[2])??10)+.2,p[2]]);await settle(p[0],p[2]);
        for(let j=0;j<3;j++)frame();return a.renderer.domElement.toDataURL('image/jpeg',.9).split(',')[1];};
      window.spot=id=>o.gates.spots.find(x=>x.id===id);
      window.at=async(x,y,z)=>{const p=point(x,y,z);s.teleport(p);await settle(p[0],p[2]);g.syncHomeBoxes();return p;};
      window.visit=async()=>{const p=point(...m.arrival);const stats=await settle(p[0],p[2]);g.syncHomeBoxes();o.arriveAtQuay();
        return {stats,pos:s.position.slice(),expected:p,locked:s.inputLock,floor:s.world.support(p[0],p[2],p[1]+.25,true)};};
      window.measureSun=direction=>{const pipeline=a.pipeline;baseLight??=pipeline.updateAtmosphereAndLights.bind(pipeline);
        pipeline.updateAtmosphereAndLights=args=>{args.sunDir.fromArray(direction);a.ctx.U.uSunDir.value.copy(args.sunDir);baseLight(args);};};
      window.baseLight=null;window.__homeCalib?.setInstantExposure(true);
    }""")
    if args.switch_check:
        records=p.evaluate("""async()=>{const entries=[];
          const sample=()=>({geometry:a.renderer.info.memory.geometries,textures:a.renderer.info.memory.textures,
            waters:a.ctx.waterWaves.surfaces.size,shadows:a.scene.userData.outerShadows?.size??0,
            loaded:o.islands.outer.filter(i=>!!i.root.parent||!!i.assets||i.pending.size||i.grass.size||i.props).length});
          for(let k=0;k<5;k++)a.step(.016);const baseline=sample();
          for(const id of ['atlantis','four-harbors','atlantis','four-harbors']){
            window.site=o.islands.outer.find(i=>i.map.id===id);window.m=site.map;spot('outer-chart').act();
            const buttons=[...document.querySelector('dialog[open]').querySelectorAll('button')];
            buttons.find(b=>b.textContent.includes(m.name)).click();const entry=await visit();
            const t=performance.now();frame();const ms=performance.now()-t;const island=sample();
            spot(id+'-homeward').act();for(let k=0;k<2;k++)frame();
            entries.push({id,entryMs:entry.stats.ms,firstFrameMs:ms,island,home:sample()});
          }return {baseline,entries};}""")
        save('switches',records)
        assert all(v['home']['waters']==records['baseline']['waters'] and v['home']['loaded']==0 and v['home']['shadows']==0 for v in records['entries']),records
    if args.home_check:
        panel=p.locator('.guide-modal')
        p.keyboard.press('F1');panel.wait_for(state='visible');p.keyboard.press('F1');panel.wait_for(state='hidden')
        p.set_viewport_size({'width':436,'height':820})
        p.evaluate('g.ui.setImmersive(false,false)')
        p.locator('[data-act=guide]').click();panel.wait_for(state='visible')
        panel.locator('.g-scroll').evaluate('el=>el.scrollTop=el.scrollHeight')
        panel.locator('.g-close').click();panel.wait_for(state='hidden')
        old=p.evaluate("""async()=>{const dest=spot('cangque-homeward').position;
          spot('outer-chart').act();[...document.querySelector('dialog[open][aria-label="外海航图"]').querySelectorAll('button')].find(b=>b.textContent.includes('沧阙岛')).click();
          for(let i=0;i<900;i++){o.syncSea(dest[0],dest[2]);o.arriveAtQuay();if(!s.inputLock)break;await new Promise(r=>setTimeout(r,12));}
          const landing=s.position.slice();spot('cangque-homeward').act();return {landing,home:s.position.slice()};}""")
        assert old['landing'][2]<-1000 and abs(old['home'][0])<20,old
        p.close()
        p=browser.new_page(viewport={'width':900,'height':540})
        p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
          localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'balanced',life:{sailing:{flag:71,waters:307,reserve:0,run:{seed:17,x:-2814,z:0,yaw:0,ammo:9,purchased:0,hp:5,farthest:1450,threshold:1800,cargo:4,cleared:1,enemy:null,reload:[0,0]}}}}));""")
        p.goto(f'http://127.0.0.1:{server.server_port}',wait_until='domcontentloaded')
        p.wait_for_function('window.__slime?.ready&&__game.state==="play"',timeout=150000)
        restored=p.evaluate("""async()=>{const o=__ocean,a=__app;a.renderer.setAnimationLoop(null);
          const q=o.islands.outer.find(i=>i.map.id==='four-harbors');
          for(let j=0;j<1200;j++){o.syncSea(o.run.x,o.run.z);if(q.bed(o.run.x,o.run.z)<-1.26&&!o.checkSavedIslandBerth)break;await new Promise(r=>setTimeout(r,12));}
          o.deckFoot.set(.05,1.29,-2.68);o.action('helm');let start=[o.run.x,o.run.z];o.keys.add('KeyW');
          for(let i=0;i<10;i++)o.prepareHull(i*.05,.05);o.keys.clear();return {start,end:[o.run.x,o.run.z],hp:o.run.hp,ammo:o.run.ammo,cargo:o.run.cargo,flag:o.deps.life.sailing.flag,bed:q.bed(...start)};
          }""")
        assert restored['hp']==5 and restored['ammo']==9 and restored['cargo']==4 and restored['flag']==71 and restored['bed']< -1.26 and restored['start']!=restored['end'],restored
        save('home-controls',{'landscapeF1':True,'portraitHelpButton':True,'oldPortal':old,'oldVoyage':restored})
    for id in ([] if args.home_check or args.switch_check else ['atlantis','four-harbors'] if args.island=='both' else [args.island]):
        result={}
        tag=id+'-'+args.quality
        m=json.loads((root/'src/home/islands'/id/'placement.json').read_text())
        print('enter',tag,flush=True)
        if args.voyage_only:
            p.evaluate("id=>{window.site=o.islands.outer.find(i=>i.map.id===id);window.m=site.map}",id)
            p.add_script_tag(content=(root/'scripts/qa-outer-islands-voyage.js').read_text(encoding='utf8'))
            result=p.evaluate('sailOuterIsland()');save(tag+'-voyage',result);print(result,flush=True)
            if result['blocked']:raise AssertionError(result)
            continue
        p.evaluate("id=>{window.site=o.islands.outer.find(i=>i.map.id===id);window.m=site.map;eye=null;spot('outer-chart').act();}",id)
        p.get_by_role('button',name=('亚特兰蒂斯 · 南港' if id=='atlantis' else '四津岛 · 东钟港')).click()
        result['arrival']=p.evaluate('visit()')
        print('arrival',result['arrival'],flush=True)
        if args.podium:
            assert id=='atlantis'
            label=tag+'-podium-'+args.podium
            if args.podium=='after':
                raw=p.evaluate('shot',[27,28,96,15,28,56])
                (out/('outer-islands-'+label+'-daylight.jpg')).write_bytes(base64.b64decode(raw))
                raw=p.evaluate('shot',[22.4,21.35,72.2,36,22,59])
                (out/('outer-islands-'+label+'-terrace.jpg')).write_bytes(base64.b64decode(raw))
                dx,dy,dz=m['sun'];c,n=math.cos(m['yaw']),math.sin(m['yaw'])
                p.evaluate('measureSun',[c*dx+n*dz,dy,-n*dx+c*dz])
            for name,view in [('face',[27,28,96,15,28,56]),('grazing',[23,21.35,72,36,22,59]),('pool',[8,44,49,2,39.95,32])]:
                raw=p.evaluate('shot',view)
                (out/('outer-islands-'+label+'-'+name+'.jpg')).write_bytes(base64.b64decode(raw))
            p.add_script_tag(content=(root/'scripts/qa-outer-islands-podium.js').read_text(encoding='utf8'))
            report=p.evaluate('testPodium()')
            save(label,report);print(report,flush=True)
            if args.podium=='after':
                assert all(abs(w['offset']-.22)<.16 for w in report['walls']),report['walls']
                assert report['swam'] and report['ripples'] and report['jumped'] and report['backOnLand'],report
                assert .1<report['walkIntoWall']<.38 and not errors,(report,errors)
                (out/('outer-islands-'+label+'-swimming.jpg')).write_bytes(base64.b64decode(p.evaluate('window.poolPhoto')))
                if args.quality=='medium':
                    sheet=Image.new('RGB',(1440,2*296),(32,36,38));draw=ImageDraw.Draw(sheet)
                    font=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',16)
                    for row,name in enumerate(['face','grazing']):
                        for col,(title,file) in enumerate([
                            ('原项目','original-podium-'+name+'.png'),
                            (('修复后 · 从露台沿墙移动','medium-podium-after-terrace.jpg') if row else ('移植修复前 · 港口日照','medium-podium-before-face.jpg')),
                            ('移植修复后 · 原作太阳方向','medium-podium-after-'+name+'.jpg')]):
                            im=Image.open(out/('outer-islands-atlantis-'+file)).resize((480,270),Image.Resampling.LANCZOS)
                            draw.text((col*480+8,row*296+2),title,font=font,fill='white')
                            sheet.paste(im,(col*480,row*296+26))
                    sheet.save(out/'outer-islands-atlantis-podium-comparison.jpg',quality=93)
            continue
        if not (args.exercise_only or args.detail_only or args.seams_only):save(tag,result)
        assert not result['arrival']['locked'] and math.dist(result['arrival']['expected'],result['arrival']['pos'])<.4
        if args.exercise_only:
            if id=='four-harbors':
                fixture=json.loads(subprocess.check_output(['node',str(root/'scripts/qa-outer-islands-doors.mjs')],cwd=root));p.evaluate('f=>window.houses=f',fixture)
            p.add_script_tag(content=(root/'scripts/qa-outer-islands-exercise.js').read_text(encoding='utf8'))
            result['exercise']=p.evaluate('exerciseOuterIsland()')
            save(tag+'-exercise',result);v=result['exercise'];print('exercise',v,flush=True)
            assert v['fire']['fire']>0 and v['extinguish']['fire']==0 and v['growth']['ash']==0 and v['volt']>0
            assert v['soil']['pit']>0 and v['cutPieces']==2 and v['rock'][2] and v['grab'] and v['throw'] and v['ice'] and v['rewind']['fire']>0
            assert v['reload']['state'][2] and not v['reload']['collision']
            walks=[v['canal'],v['podium']] if id=='atlantis' else [*v['quays'],v['gallery']]
            assert all(w['blocked'] is None for w in walks),walks
            if id=='four-harbors':assert len(v['doors'])==40 and all(not x['blocked'] for x in v['doors']+v['links']),v['doors']+v['links']
            p.evaluate("()=>{eye=null;spot(m.id+'-homeward').act()}");continue
        result['route']=p.evaluate("""async()=>{const data=[];const places=m.id==='atlantis'?[[0,40,52],[0,10,125],[0,10,260]]:[[4,18,0],[0,18,112],[0,10,151]];
          for(const v of places){const p=await at(...v);data.push({v,ground:s.world.support(p[0],p[2],p[1]+.8,true),water:site.inlandLevel(p[0],p[2])??null});}return data;}""")
        print('landmarks',result['route'],flush=True)
        d=m['sun'];c=math.cos(m['yaw']);n=math.sin(m['yaw'])
        p.evaluate('measureSun',[d[0]*c+d[2]*n,d[1],-d[0]*n+d[2]*c])
        views={'overview':m['views'][0 if id=='atlantis' else 5],'landmark':m['views'][3 if id=='atlantis' else 4],
               'shore':([24,3,484,20,9,449] if id=='atlantis' else [477,2.9,-4.3,435,10,-4.3]),
               'shore-side':([39,4,479,16,1.4,485] if id=='atlantis' else [473,3,-17,474,1.75,12])}
        views['detail']=[12,43,47,0,46,8] if id=='atlantis' else [54,56,63,0,54,0]
        if args.seams_only:
            a=views['shore'];b=views['shore-side'];sheet=Image.new('RGB',(1080,480),(32,36,38));draw=ImageDraw.Draw(sheet)
            for row,view in enumerate([a,b]):
                title=['上岸视角','贴岸斜角'][row]
                for col,dist in enumerate([-1.2,0,1.2]):
                    v=view.copy();v[0]+=dist;v[3]+=dist*.3
                    if row:v[1]-=.7
                    frame=Image.open(io.BytesIO(base64.b64decode(p.evaluate('shot',v))))
                    draw.text((col*360+8,row*240+4),title+'  '+str(dist)+' m',font=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',17),fill='white')
                    sheet.paste(frame.resize((360,203),Image.Resampling.LANCZOS),(col*360,row*240+32))
            sheet.save(out/f'outer-islands-{id}-quay-seams.jpg',quality=91)
        for label,v in views.items():
            if args.seams_only:continue
            if args.detail_only and label!='detail':continue
            encoded=p.evaluate('shot',v)
            (out/('outer-islands-'+tag+'-'+label+'.jpg')).write_bytes(base64.b64decode(encoded))
            print('shot',label,flush=True)
        result['frameMs']=p.evaluate('timings.splice(0)');result['render']=p.evaluate("()=>({calls:a.renderer.info.render.calls,triangles:a.renderer.info.render.triangles,vertices:s.latest?.count,shadows:site.shadows.inspect()})")
        p.evaluate("()=>{a.pipeline.updateAtmosphereAndLights=baseLight;eye=null;spot(m.id+'-homeward').act();}")
        result['released']=p.evaluate("!site.controller&&!site.root.parent&&!site.solids.size&&!site.grass.size")
        result['errors']=errors
        if not (args.detail_only or args.seams_only):save(tag,result)
        assert result['released'] and result['render']['triangles']>0 and not errors,result
    browser.close()
server.shutdown()

