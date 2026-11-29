"""Render the released geometry and drive the live capsule across bridge joints and into quay walls."""
import base64, io, json, math, subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence'
fixture=json.loads(subprocess.check_output(['node','scripts/qa-island-masonry-fixtures.mjs'],cwd=root))
report={'houseTypes':len(fixture['homes']),'geometryRays':fixture['probes'],'walks':[],'walls':[]}
errors=[]
font=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',17)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist','--enable-unsafe-webgpu'])
    p=browser.new_page(viewport={'width':900,'height':525},device_scale_factor=1)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
       localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium',homeClockMinute:850,homeWeather:'clear'}))""")
    p.goto('http://127.0.0.1:5180',wait_until='domcontentloaded')
    p.wait_for_function("window.__slime?.ready&&__game.state==='play'",timeout=180000)
    p.evaluate("""()=>{Object.assign(window,{a:__app,o:__ocean,g:__game,s:__slime,eye:null,look:null});
      a.renderer.setAnimationLoop(null);a.pipeline.time=18;g.ui.setImmersive(true,false);
      a.ctx.onUpdate(()=>{if(eye){a.camera.position.fromArray(eye);a.camera.lookAt(...look);a.camera.updateMatrixWorld();}});
      window.worldPt=([x,y,z])=>[cx+x*C+z*S,y-.38,cz-x*S+z*C];
      window.loadAt=async(x,y,z)=>{const q=worldPt([x,y,z]);s.teleport(q);
        const start=performance.now();
        for(let i=0;i<1800;i++){
          o.syncSea(q[0],q[2]);
          if(i>24&&site.manifest&&!site.pending.size&&!site.queue.length&&!site.dirty)break;
          await new Promise(r=>setTimeout(r,12));
          if(performance.now()-start>80000)throw Error('island streaming timed out');
        }g.syncHomeBoxes();return q;
      };
      window.trial=async({start,end,wall})=>{
        const q=await loadAt(...start),goal=worldPt(end),len=Math.hypot(goal[0]-q[0],goal[2]-q[2]);
        const dx=(goal[0]-q[0])/len,dz=(goal[2]-q[2])/len;
        let here=q,steps=0,maxRise=0,blocked=false;
        for(let i=0;i<Math.ceil(len/.10);i++){
          const n=s.world.moveCapsule(here,[dx*.10,0,dz*.10]).position;
          if(!wall){const y=s.world.support(n[0],n[2],here[1]+.326,true);if(y!=null)n[1]=y;}
          maxRise=Math.max(maxRise,Math.abs(n[1]-here[1]));
          const progress=(n[0]-here[0])*dx+(n[2]-here[2])*dz;
          here=n;steps++;if(progress<.015){blocked=true;break;}
        }
        return {blocked,steps,maxRise,travel:(here[0]-q[0])*dx+(here[2]-q[2])*dz,final:here};
      };}""")
    for island in ['atlantis','four-harbors','cangque']:
        cfg=json.loads((root/f'src/home/islands/{island}/placement.json').read_text())
        cx,cz=cfg.get('center',[0,cfg.get('z',0)])
        yaw=cfg.get('yaw',0)
        p.evaluate("""([id,x,z,angle])=>{Object.assign(window,{cx:x,cz:z,C:Math.cos(angle),S:Math.sin(angle),
          site:id==='cangque'?o.islands.cangque:o.islands.outer.find(i=>i.map.id===id)});}""",[island,cx,cz,yaw])
        def trial(label,start,end,wall=False):
            result=p.evaluate('trial',dict(start=start,end=end,wall=wall))
            report['walls' if wall else 'walks'].append(dict(island=island,label=label,**result))
        def sheet(label,views):
            panel=Image.new('RGB',(1350,len(views)*287),(35,37,40))
            draw=ImageDraw.Draw(panel)
            for row,(name,cam,target) in enumerate(views):
                p.evaluate('xyz=>loadAt(...xyz)',target)
                for col,shift in enumerate([-.65,0,.65]):
                    eye=[cam[0]+shift,cam[1],cam[2]]
                    data=p.evaluate("""([cam,t])=>{eye=worldPt(cam);look=worldPt(t);
                      const x=eye[0]+(eye[0]-look[0])*.6,z=eye[2]+(eye[2]-look[2])*.6;
                      s.teleport([x,s.world.support(x,z,eye[1],true)??eye[1],z]);
                      a.camera.fov=55;a.camera.updateProjectionMatrix();
                      for(let f=0;f<4;f++)a.step(.016);return a.renderer.domElement.toDataURL('image/jpeg',.92).split(',')[1];}""",[eye,target])
                    img=Image.open(io.BytesIO(base64.b64decode(data))).resize((450,262),Image.Resampling.LANCZOS)
                    panel.paste(img,(col*450,row*287+25))
                    draw.text((col*450+7,row*287+1),f'{name}   {shift:+.2f} m',font=font,fill='white')
            panel.save(out/f'island-masonry-{label}.jpg',quality=93)
        if island=='atlantis':
            for bank in fixture['banks']:
                angle,r,side=bank['angle'],bank['r'],bank['dry']
                normal=lambda d:[math.cos(angle)*r+bank['normal'][0]*d,6.1,math.sin(angle)*r+bank['normal'][1]*d]
                trial(bank['name'],normal(-1.8*side),normal(1.8*side),True)
                for i,r in enumerate(bank['radii']):
                    a=math.pi/2+i*math.pi/3
                    at=lambda u:[math.cos(a)*u-math.sin(a),10.37,math.sin(a)*u+math.cos(a)]
                    trial(f"{bank['name']} · {i+1}",at(r+side*2.6),at(r-side*2.6))
            z=fixture['banks'][-1]['south']
            sheet(island,[('环渠桥头 · 行走',[2,12.2,z+6],[2,10.3,z]),('同一桥头 · 临水斜看',[10,8.7,z-4],[5,10.25,z]),('接岸全景',[18,17,z+15],[0,10,z-5])])
        elif island=='four-harbors':
            for angle in fixture['stairs']:
                at=lambda r,y:[math.sin(angle)*r,y,math.cos(angle)*r]
                trial('水阶下行',at(124,18.03),at(153,10))
                trial('水阶上行',at(153,10.03),at(124,18))
            for angle in [.22,.45,1.8,2.6,3.5,4.5,5.6]:
                for r,sgn in [(150,1),(127,-1)]:
                    trial('环渠墙',at(r-1.8*sgn,6.3),at(r+1.8*sgn,6.3),True)
            for angle in [0,math.pi/2,math.pi,1.5*math.pi]:
                trial('四港主桥',at(154,10.02),at(123,18))
            angle=fixture['stairs'][0]
            trans=lambda r,y,u:[math.sin(angle)*r+math.cos(angle)*u,y,math.cos(angle)*r-math.sin(angle)*u]
            target=trans(149,10,5)
            sheet(island,[('系缆桩梯脚 · 上岸',trans(144,12.6,4),target),('同一梯脚 · 水侧斜看',trans(146,9.3,12),target),('水阶与环渠',trans(158,18,15),trans(139,12,0))])
            h=next(h for h in fixture['homes'] if h['key']=='0-1')
            room=h['rooms'][-1]
            def house(u,y,v):
                return [h['x']+h['k']*(u*h['c']+v*h['s']),10+h['k']*y,h['z']+h['k']*(-u*h['s']+v*h['c'])]
            w,d=room['w']/2,room['d']/2
            top=room['y']+3.5*room['n']
            sheet('housing',[('钟匠街楼 · 柱墙转角',house(-w-3,top-2.1,d+4),house(-w,top-2,d)),('同一住宅 · 檐底仰视',house(-w-2.4,top-1.5,d+2),house(-w,top,d)),('街楼全景与出檐',house(-w-3,top+.7,d+8),house(0,top*.70,0))])
        else:
            for z,sgn in [(198,-1),(226,1),(-198,1),(-226,-1)]:
                trial('宫城护城河',[24,6.2,z-1.8*sgn],[24,6.2,z+1.8*sgn],True)
            trial('南御桥',[0,10.03,231],[0,10,193])
            trial('西坊石桥',[-291,10.03,-18],[-257,10,-18])
            sheet(island,[('南御桥 · 行走',[2,12,231],[1,10.2,224]),('同一桥台 · 临水斜看',[12,8.4,221],[7,10,226]),('南御桥全景',[23,19,244],[0,10,218])])
    browser.close()
report['errors']=errors
(out/'island-masonry-checks.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
bad=[w for w in report['walks'] if w['blocked'] or w['maxRise']>.34]+[w for w in report['walls'] if not w['blocked'] or not .7<w['travel']<2.2]
if bad or errors:raise AssertionError((bad,errors))
summary=Image.new('RGB',(900,574),(35,37,40))
draw=ImageDraw.Draw(summary)
for i,(name,title,row) in enumerate([('atlantis','亚特兰蒂斯 · 环渠桥台',1),
                                      ('four-harbors','四津岛 · 系缆桩平台与陆地',0),
                                      ('cangque','沧阙岛 · 南御桥接岸',1),
                                      ('housing','四津岛 · 钟匠街楼柱头与屋檐',1)]):
    image=Image.open(out/f'island-masonry-{name}.jpg')
    x,y=(i%2)*450,(i//2)*287
    draw.text((x+7,y+2),title,font=font,fill='white')
    summary.paste(image.crop((450,row*287+25,900,(row+1)*287)),(x,y+25))
summary.save(out/'island-masonry-overview.jpg',quality=94)
