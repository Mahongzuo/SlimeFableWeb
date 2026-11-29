"""Headless production QA. Serve the current build on an isolated ephemeral port."""
import argparse, functools, http.server, json, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence'
parser=argparse.ArgumentParser()
parser.add_argument('--ground-only',action='store_true')
parser.add_argument('--dist',type=Path,default=root/'dist')
args=parser.parse_args()
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
    def handle(self):
        try: super().handle()
        except (BrokenPipeError,ConnectionResetError,ConnectionAbortedError): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(args.dist)))
threading.Thread(target=server.serve_forever,daemon=True).start()
results={}
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-webgpu','--ignore-gpu-blocklist'])
    page=browser.new_page(viewport={'width':1000,'height':650},device_scale_factor=1)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('**/favicon.ico',lambda route:route.fulfill(status=204,body=''))
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
    localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low',homeWeather:'clear',homeClockMinute:790}));""")
    page.goto(f'http://127.0.0.1:{server.server_port}/',wait_until='domcontentloaded')
    page.wait_for_function("window.__game?.state==='play' && __slime.ready",timeout=180000)
    decline=page.get_by_text('暂时不养',exact=True)
    if decline.is_visible():decline.click()
    page.evaluate("""()=>{window.g=__game;window.s=__slime;window.a=__app;window.hm=g.historyMap;
      a.renderer.setAnimationLoop(null);s.teleport([1.5,.01,17]);hm.update(.7);
      window.pump=async(n=1600)=>{for(let i=0;i<n;i++){hm.update(.08);if(i%20===0)await new Promise(r=>setTimeout(r,0));if(!hm.solving)break;}hm.update(.4);};
    }""")
    page.keyboard.press('m')
    dialog=page.get_by_role('dialog',name='群岛地图')
    dialog.wait_for()
    select=dialog.get_by_label('选择地图标记')
    for id in ['park-swing','park-mushrooms','sports-football','sports-basketball','fish-harbor-pier']:
        assert select.locator(f'option[value="{id}"]').count(),id
    select.select_option('sports-basketball')
    dialog.get_by_role('button',name='追踪',exact=True).click()
    page.evaluate('pump()')
    results['home']=page.evaluate("()=>({points:hm.segments.length,dots:hm.dots.count,counts:hm.spots.reduce((a,m)=>(a[m.kind]=(a[m.kind]??0)+1,a),{}),status:hm.status.textContent})")
    print('HOME',results['home'],flush=True)
    assert results['home']['dots']>0
    page.evaluate('window.way=hm.segments.map(p=>p.slice())')
    def ground_shot(index,destination):
        page.evaluate("""async(index)=>{
          const stand=way[index],ahead=way[index+1];s.teleport(stand);
          g.ui.dismissKeysHint();s.arm=3.8;s.currentArm=s.arm;s.pitch=.51;
          s.yaw=Math.atan2(stand[0]-ahead[0],stand[2]-ahead[2]);
          s.forward=[-Math.sin(s.yaw),0,-Math.cos(s.yaw)];
          hm.track('sports-basketball');await pump();
          for(let i=0;i<7;i++){a.step(.02);hm.update(.25);await new Promise(r=>setTimeout(r,35));}
        }""",index)
        page.wait_for_timeout(900)
        page.screenshot(path=destination,quality=91)
    ground_shot(0,out/'history-map-ground.jpg')
    if args.ground_only:
        browser.close();server.shutdown();raise SystemExit(0)
    page.locator('.hm-status').get_by_text('取消追踪').click()
    assert page.evaluate("!hm.tracked&&!hm.dots.count&&!hm.arrows.count")
    page.evaluate('()=>{s.teleport([1.5,.01,17]);hm.update(.7)}')
    page.keyboard.press('m')
    dialog.get_by_role('button',name='亚特兰蒂斯',exact=True).click()
    unknown=page.evaluate("hm.spots.find(m=>m.island==='atlantis'&&m.kind==='unknown').id")
    select.select_option(unknown)
    page.evaluate('hm.update(.4)')
    page.wait_for_timeout(100)
    page.evaluate('hm.update(.4)')
    page.screenshot(path=out/'history-map-wide.jpg',quality=91)
    dialog.get_by_text('追踪',exact=True).click()
    page.evaluate('pump()')
    results['transfer']=page.evaluate("()=>({points:hm.segments.length,leg:hm.leg,status:hm.status.textContent})")
    assert '航图' in results['transfer']['leg'] and results['transfer']['points']>0,results
    page.set_viewport_size({'width':390,'height':844})
    page.locator('.hm-mini').click()
    dialog.get_by_role('button',name='亚特兰蒂斯',exact=True).click()
    select.select_option(unknown)
    page.evaluate('hm.update(.4)')
    page.screenshot(path=out/'history-map-portrait.jpg',quality=91)
    dialog.get_by_text('F1 帮助',exact=True).click()
    assert dialog.get_by_text('地图与路线',exact=True).is_visible()
    page.keyboard.press('F1')
    dialog.get_by_text('取消追踪',exact=True).click()
    page.keyboard.press('m')
    assert not page.evaluate('hm.open||!!hm.tracked||s.inputLock')
    results['hud']=[]
    for width,height in [(960,640),(390,844)]:
        page.set_viewport_size({'width':width,'height':height})
        page.evaluate('()=>{for(let i=0;i<8;i++)hm.update(.1);}');page.locator('.hm-mini').wait_for(state='visible')
        gap=page.evaluate("()=>document.querySelector('.hm-mini').getBoundingClientRect().top-document.querySelector('#life-ui .coins').getBoundingClientRect().bottom")
        results['hud'].append({'width':width,'height':height,'gap':gap})
        assert gap>=4,results['hud']
    results['homeWalks']=page.evaluate('''async()=>{
      const records=[];
      const markers=hm.spots.filter(m=>m.island==='home'&&m.kind!=='companion');
      for(const m of markers){
        s.teleport([1.5,.01,17]);hm.track(m.id);await pump(6200);
        const path=hm.segments.slice();let p=s.position.slice(),stuck=false;
        for(const goal of path.slice(1)){
          for(let i=0;i<200;i++){
            const d=Math.hypot(goal[0]-p[0],goal[2]-p[2]);if(d<.008)break;
            const t=Math.min(1,.14/d),q=s.world.moveCapsule(p,[(goal[0]-p[0])*t,0,(goal[2]-p[2])*t]).position;
            const h=s.world.support(q[0],q[2],p[1]+.325,q[2]<=218);
            if(h==null||Math.hypot(q[0]-p[0],q[2]-p[2])<.002||i===199){stuck=true;break;}
            p=[q[0],h,q[2]];
          }
          if(stuck)break;
        }
        records.push({id:m.id,steps:path.length,stuck,remaining:Math.hypot(p[0]-m.position[0],p[2]-m.position[2]),at:p,radius:m.radius});hm.cancel();
      }
      return records;
    }''')
    print('HOME WALKS',results['homeWalks'],flush=True)
    assert all(r['steps'] and not r['stuck'] and r['remaining']<=r['radius']+.05 for r in results['homeWalks']),results['homeWalks']
    results['seaWalks']=page.evaluate("""async()=>{
      const host=hm.host,original=host.player,mode=host.sailing,berth=host.homeBerth();
      host.sailing=()=>true;host.player=()=>berth;const output=[];
      try{
        for(const island of ['cangque','atlantis','four-harbors']){
          const m=hm.spots.find(m=>m.island===island&&m.kind==='unknown');hm.track(m.id);await pump(12000);
          const path=hm.segments.slice();let samples=0,blocked=0;
          for(let i=1;i<path.length;i++){
            const a=path[i-1],b=path[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/4));
            for(let j=0;j<=n;j++){samples++;if(!host.canSail(a[0]+(b[0]-a[0])*j/n,a[2]+(b[2]-a[2])*j/n))blocked++;}
          }
          output.push({island,points:path.length,samples,blocked});hm.cancel();
        }
      }finally{host.player=original;host.sailing=mode;}
      return output;
    }""")
    print('SEA WALKS',results['seaWalks'],flush=True)
    assert all(r['points'] and not r['blocked'] for r in results['seaWalks']),results['seaWalks']
    results['errors']=errors
    assert not errors,errors
    browser.close()
server.shutdown()
(out/'history-map-ui.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf8')
