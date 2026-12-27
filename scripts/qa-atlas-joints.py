"""Headless screenshots from production atlas mounts. No desktop input or pointer lock."""
from pathlib import Path
import argparse, base64, json, re, subprocess
from playwright.sync_api import sync_playwright

out = Path('qa/evidence/atlas-joints')
out.mkdir(exist_ok=True, parents=True)
parser = argparse.ArgumentParser()
parser.add_argument('--base', default='http://127.0.0.1:5180')
parser.add_argument('--bundle', type=Path, help='single Beijing bundle for comparisons')
parser.add_argument('--tag', default='after')
parser.add_argument('--local', action='store_true', help='use locally staged production volumes')
parser.add_argument('--ui-only', action='store_true')
parser.add_argument('--volumes', nargs='+',type=int)
parser.add_argument('--ui', action='store_true')
parser.add_argument('--film', action='store_true')
args = parser.parse_args()
init = """Element.prototype.requestPointerLock=()=>Promise.resolve();"""
mount = """async n=>{
 const {mount}=await import('/atlas/vol'+n+'.js');
 const frame=document.querySelector('iframe');
 const st=window.st=await mount(frame,true);
 const {world:w,T}=st;
 window.w=w;
 window.draw=spec=>frame.contentWindow.debugView(spec);
 window.scout=i=>{
   const ctx=w.ctx[i], candidates=[], counts={};
   draw({w:i,p:[1200,70,0],l:[1300,10,0],t:20});
   function push(q){
     if(!Number.isFinite(q.y)||q.hidden||q.x<0||Math.abs(q.z)>q.x*.414) return;
     counts[q.act]=(counts[q.act]||0)+1;
     candidates.push(q);
   }
   for(const [name,set] of w.sets){
     if(!name.startsWith('p:'))continue;
     const v=set.levels[0].run?.sorted;
     if(!v)continue;
     for(let k=0;k<v.length;k+=12){
       const x=ctx.c*v[k]-ctx.s*v[k+2],z=ctx.s*v[k]+ctx.c*v[k+2];
       push({name,x,z,y:v[k+1],yaw:v[k+3]-ctx.rot,scale:v[k+5],seed:v[k+7],act:Math.floor(v[k+11]/16),
         color:(-v[k+8]).toString(16),hair:Math.floor(v[k+10]/4096).toString(16)});
     }
   }
   for(const m of w.life.movers){
     if(m.ctx!==ctx||m.type!==0||!m.name.startsWith('p:'))continue;
     const q={}; w.life.pedestrians.sample(m,20,q,true);
     push({...q,name:m.name,seed:m.seed,scale:m.scale});
   }
   const score=q=>Math.abs(q.x-1320)/90+Math.abs(q.z)/120+(q.act===6?-10:q.act===5?-6:q.act===1?-4:0);
   candidates.sort((a,b)=>score(a)-score(b));
   if (n===2 && i===5) {
     const group=candidates.filter(q=>q.x>1080 && q.x<1280 && q.z<145);
     const buried=group.filter(q=>{
       const dx=q.x-1194,dz=q.z-97;
       return Math.abs(dx*Math.cos(.12)-dz*Math.sin(.12))<27.5 &&
         Math.abs(dx*Math.sin(.12)+dz*Math.cos(.12))<15.5;
     });
     window.clearance={count:group.length,buried:buried.length,
       minX:Math.min(...group.map(q=>q.x)),maxX:Math.max(...group.map(q=>q.x))};
   }
   const photos=candidates.filter(q=>q.name==='p:photog'&&q.act===6&&q.x>=1124&&q.x<=1189&&Math.abs(q.z)<40);
   const target=n===3&&i===0?(photos.find(q=>q.color==='1f6f6c')||photos[0]):n===2&&i===5?candidates.find(q=>q.seed===5.448207855224609):candidates[({'1-3':7,'1-4':12,'1-7':10,'2-0':12,'2-4':4,'2-5':7,'2-7':8})[n+'-'+i]||0];
   window.target=target;
   window.view=(angle,distance,height,aim,t=20)=>{
      const {x,y,z,yaw,scale}=target, az=angle-yaw, d=distance*scale;
      const spec={p:[x+d*Math.cos(az),y+height*scale,z+d*Math.sin(az)],l:[x,y+aim*scale,z],w:i,fov:39,t};
      draw(spec);return spec;
   };
   return {target,counts,clearance:n===2&&i===5?window.clearance:undefined,photos:n===3&&i===0?photos:undefined};
 };
}"""

def volume(browser, n):
    p = browser.new_page(viewport={'width':960,'height':720})
    p.add_init_script(init)
    errors = []
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.on('console',lambda m: errors.append(m.text[:1900]) if m.type=='error' and '404' not in m.text else None)
    p.route('**/rig-check',lambda r:r.fulfill(body='<style>body,iframe{margin:0;border:0;width:100%;height:100%;overflow:hidden}</style><iframe></iframe>',content_type='text/html'))
    if args.local:
        p.route('**/atlas/vol*.js',lambda r:r.fulfill(path=out/f'vol{n}.js',content_type='application/javascript'))
    if args.bundle:
        p.route('**/atlas/vol3.js',lambda r:r.fulfill(path=args.bundle,content_type='application/javascript'))
    p.goto(args.base+'/rig-check')
    e=p.evaluate
    e(mount,n)
    names=re.findall('regions/([^/]+)/region',next(Path('src/world-atlas/series/world-slices').glob(f'vol0{n}-*/manifest.ts')).read_text('utf8'))
    assert len(names)==8
    rows=[]
    def shot(name):
        p.screenshot(path=out/(args.tag+'-'+name+'.jpg'),quality=94)
        assert not errors,errors
    for i,name in enumerate(names[:1] if args.bundle else names):
        info=e('i=>scout(i)',i)
        print(n,name,info.get('target'),info.get('counts'),flush=True)
        if name=='greece':
            print('terrace',info['clearance'],flush=True)
            assert info['target'] and info['clearance']['count']==52 and not info['clearance']['buried']
        if not info.get('target'):
            rows.append(dict(name=name,**info))
            continue
        info['spec']=e('()=>view(.54,2.88,1.38,.91)')
        if name in ('usa','brazil','kenya','china','switzerland','greece','mexico'):
            for key,angle in [('left',-.84),('right',1.18)]:
                e('a=>view(a,2.77,1.35,.93)',angle)
                shot(name+'-'+key)
            e('()=>view(.54,2.88,1.38,.91)')
        info['detail']=e('()=>w.models.stats.people')
        shot(name)
        rows.append(dict(name=name,**info))
        if name=='beijing':
            for label,angle in [('front',.43),('side',1.48),('back',-2.25)]:
                e('a=>view(a,1.86,1.45,1.31)',angle)
                shot(label)
            if args.film:
                reel(p)
    (out/f'{args.tag}-{n}.json').write_text(json.dumps(rows,indent=2))
    assert not errors,errors
    p.close()

def reel(p):
    # Only isolate the actor and the lighting. Use the live material's vertex shader,
    # including its weights, instance attributes and exact production action numbers.
    p.evaluate("""()=>{
      const T=st.T, mesh=[...w.models.batches.values()].find(b=>b.mesh.visible&&b.mesh.name.startsWith('atelier/p/')&&
        Math.abs(b.buffer.array[7]-target.seed)<1e-6).mesh;
      const src=mesh.geometry;
      const geo=new T.InstancedBufferGeometry();
      for(const k of ['position','normal','uv','aColor','aMat'])geo.setAttribute(k,src.attributes[k]);
      geo.setIndex(src.index);
      for(const k of ['iPos','iScale','iTint'])geo.setAttribute(k,new T.InstancedBufferAttribute(new Float32Array(4),4));
      geo.instanceCount=1;
      const mat=new T.ShaderMaterial({vertexShader:mesh.material.vertexShader,
       uniforms:{uOffset:{value:0},uTime:{value:0}},side:T.DoubleSide,
       fragmentShader:`varying vec3 vN; varying vec3 vColor;
       void main(){vec3 n=normalize(vN);
        vec3 lit=vColor*(vec3(.59,.61,.68)+max(0.,dot(n,normalize(vec3(.7,1.,-.45))))*vec3(.94,.9,.81)
           +max(0.,dot(n,normalize(vec3(-.85,.6,.3))))*.42);
        gl_FragColor=vec4(lit,1.);
        #include <colorspace_fragment>
       }`});
      const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
      const sc=new T.Scene(),cam=new T.OrthographicCamera(-.74,.74,1.19,-1.19,.01,40);
      const actor=new T.Mesh(geo,mat);actor.frustumCulled=false;sc.add(actor);
      sc.background=new T.Color(0xf1ede5);
      const grid=new T.GridHelper(14,56,0xbcb8b4,0xdbd7cf);sc.add(grid);
      const {iTint,iPos,iScale}=geo.attributes;
      iScale.setXYZW(0,1,1,1,target.seed);
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
      window.frame=(acts,cols,sz,t,az,labels)=>{
        const h=sz*1.6;
        canvas.width=sz*cols;canvas.height=h*Math.ceil(acts.length/cols);
        if(r.domElement.width!==sz)r.setSize(sz,h);
        for(const [j,a] of acts.entries()){
          const phase=t*(a===2?8:5);
          mat.uniforms.uTime.value=t;
          iPos.setXYZW(0,0,0,-.0001,0);
          iTint.setXYZW(0,src.attributes.iTint.getX(0),1,1,16*a+phase%(Math.PI*2));
          iPos.needsUpdate=iTint.needsUpdate=true;
          cam.zoom=a===12?.69:a===11||a===14?.85:.98;
          cam.updateProjectionMatrix();
          const y=a===11?1.31:a===12?.43:a===13?.68:a===3||a===7?.78:1.01;
          const x=a===12?.05:a===3||a===7||a===4?.2:0;
          const angle=a===12?1.25:az;
          cam.position.set(x+4*Math.cos(angle),y+.54,4*Math.sin(angle));
          cam.lookAt(x,y,0);
          r.render(sc,cam);
          const left=j%cols*sz,top=Math.floor(j/cols)*h;
          ctx.drawImage(r.domElement,left,top);
          ctx.fillStyle='#262a34';ctx.font='bold 16px Arial';
          ctx.fillText(labels[j],left+12,top+24);
        }
        return canvas.toDataURL('image/jpeg',.94).split(',')[1];
      };
    }""")
    labels='待机 步行 跑步 坐姿 劳作 招手 拍照 划桨 撒网 攀登 冲浪 排球 平躺 盘坐 风筝 骑行 搬运'.split()
    def frame(actions,cols,sz,t,az):
        return base64.b64decode(p.evaluate('v=>frame(...v)',[actions,cols,sz,t,az,[labels[j] for j in actions]]))
    for j,(t,angle) in enumerate([(3.9,.6),(4.05,1.39),(6.9,-2.4)]):
        (out/f'poses-{j}.jpg').write_bytes(frame(list(range(17))+[6],6,220,t,angle))
    cmd=['ffmpeg','-v','error','-y','-f','image2pipe','-framerate','24','-vcodec','mjpeg','-i','-',
         '-c:v','libx264','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',str(out/'movement.mp4')]
    proc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
    for j in range(216):
        proc.stdin.write(frame([6,5,1,2],4,320,j/24,.36+j/173))
    proc.stdin.close()
    assert proc.wait()==0

def check_ui(browser):
    p=browser.new_page(viewport={'width':1200,'height':760},has_touch=True)
    p.add_init_script(init+"""localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,quality:'medium',
    homeWeather:'clear',homeClockMinute:810,journey:{marks:['free-start','first/hint/meet']},
    life:{home:{ranch:{starter:'later'}}}}))""")
    p.goto(args.base+'/?city=beijing',wait_until='domcontentloaded')
    wait=p.wait_for_function
    wait("window.__game?.atlas?.local && !__game.atlas.loading && __slime.ready",timeout=180000)
    p.evaluate("window.a=__game.atlas;void 0")
    for name in ['workshops','residents']:
        p.evaluate("""async name=>{
          const {x,y,z}=a.local[name].entries[0];
          const yaw=name==='workshops'?Math.PI:0;
          a.move([x,y+.15,z+Math.cos(yaw)*1.65]);
          __slime.yaw=yaw;__slime.arm=4;__slime.pitch=.29;__slime.play(false);
          for(let i=0;i<35;i++)await new Promise(requestAnimationFrame)
        }""",name)
        p.screenshot(path=out/(name+'.jpg'),quality=93)
    for w,h in [(390,844),(844,390)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.locator('#game-ui .hud-buttons [data-act=guide]:visible').first.tap(timeout=10000)
        wait('a.book.dialog.open && a.book.help')
        p.locator('dialog.wa-book[open] main p').last.scroll_into_view_if_needed()
        p.screenshot(path=out/f'help-{w}.jpg')
        p.locator('dialog.wa-book .wa-go').tap()
        wait('!a.book.dialog.open')
        p.keyboard.press('F1')
        wait('a.book.dialog.open && a.book.help')
        p.keyboard.press('F1')
        wait('!a.book.dialog.open && a.active')
    print('UI passed',p.evaluate("document.querySelector('script[src*=home-]').src"),flush=True)
    p.close()

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    if not args.ui_only:
        for n in (args.volumes or ([3] if args.bundle else [3,1,2,4,5])):
            volume(browser,n)
    if args.ui or args.ui_only:
        check_ui(browser)
    browser.close()
