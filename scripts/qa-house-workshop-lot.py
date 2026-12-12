"""The 36 presets rendered by the production home builder on a purchased vacant lot."""
from pathlib import Path
import os
import json,statistics
from playwright.sync_api import sync_playwright
out=Path('qa/evidence/house-workshop')
samples=[a for a in json.loads((out/'models.json').read_text()) if not a['view']]
with sync_playwright() as pw:
 browser=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
 p=browser.new_page(viewport={'width':1080,'height':720})
 p.route_web_socket('**/*',lambda ws:None)
 errors=[]
 p.on('pageerror',lambda e:(errors.append(str(e)),print(e,flush=True)))
 p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.locale.v1','zh-CN');
 localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium',homeWeather:'clear',homeClockMinute:645}))""")
 p.goto(os.environ.get('HOUSE_URL','http://127.0.0.1:5180/'),wait_until='domcontentloaded',timeout=120000)
 p.wait_for_function("window.__slime?.ready&&__game.state==='play'",timeout=190000)
 later=p.get_by_text("暂时不养",exact=True)
 if later.is_visible():later.click()
 e=p.evaluate
 p.keyboard.press('v')
 print('lot',e("""async()=>{
 window.g=__game;window.a=__app;window.b=g.builder;window.life=g.save.data.life;
 a.renderer.setAnimationLoop(null);life.home.creative=true;
 if(!b.confirmExpand('tile_-2_2'))throw Error('expansion failed');
 window.cx=b.camFocus[0];window.cz=b.camFocus[2];window.cy=b.host.ground(cx,cz);
 b.setTool('move');b.camDist=23;b.camPitch=.55;b.camYaw=.6;
 window.draw=async(n=2)=>{let t=performance.now();for(let i=0;i<n;i++){a.step(.034);await new Promise(r=>setTimeout(r,15))}return Math.round((performance.now()-t)/n)};
 await draw(3);
 document.querySelector('#build-ui').style.display='none';
 window.make=async(d,i)=>{
  if(b.workshop)b.workshop.close();
  b.studioAction('house');let w=b.workshop;w.data.design=d;w.pos.set(cx,cy,cz);w.refresh();
  if(w.issue())throw Error(w.issue());
  w.handles.visible=false;
  b.camFocus=[cx,cy+d.floors*d.height*.47,cz];b.camDist=2.34*Math.max(d.width,d.depth,d.floors*d.height+4);b.camPitch=.47+(i%3)*.06;b.camYaw=(i%2?-1:1)*.56;
  return draw(3)
 };
 return [cx,cy,cz]
 }"""),flush=True)
 for row in samples:
  key=str(row['style'])+'-'+str(row['i'])
  row['previewMs']=p.evaluate('([d,i])=>make(d,i)',[row['d'],row['i']])
  p.screenshot(path=out/('lot-'+key+'.jpg'),quality=91,timeout=60000)
  print(key,row['previewMs'],flush=True)
 assert not errors
 browser.close()
print('median with 15ms pacing',statistics.median(r['previewMs'] for r in samples))
(out/'lots.json').write_text(json.dumps(samples,indent=2))
html=(out/'index.html').read_text(encoding='utf8')
html=html.replace('同一套生成器在测试场地渲染。','游戏实景，取自凝露港扩建地的建造预览。').replace('每组最后两张为第二栋的贴地与远景。','每组最后两张为第二栋在独立试景中的贴地与远景。')
for row in samples:
 key=str(row['style'])+'-'+str(row['i'])
 html=html.replace('sample-'+key+'-0.jpg','lot-'+key+'.jpg')
(out/'homes.html').write_text(html,encoding='utf8')
