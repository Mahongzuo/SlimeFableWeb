"""Run before and after on the same background Chrome, local saves only."""
import sys,json,re,statistics
from playwright.sync_api import sync_playwright
from pathlib import Path
out=Path('qa/evidence/living-homes')
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':1100,'height':720})
 p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.locale.v1','zh-CN');
 localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low',homeWeather:'clear',homeClockMinute:650}))""")
 p.route_web_socket('**/*',lambda ws:None)
 p.goto(sys.argv[1],wait_until='domcontentloaded')
 p.wait_for_function("window.__slime?.ready&&__game.state==='play'",timeout=180000)
 later=p.get_by_text('暂时不养',exact=True)
 if later.is_visible():later.click()
 p.keyboard.press('v')
 data=p.evaluate("""async()=>{
 const a=__app,b=__game.builder,l=__game.save.data.life;a.renderer.setAnimationLoop(null);l.home.creative=true;
 if(!b.confirmExpand('tile_-2_2'))throw Error('lot');
 const [x,_,z]=b.camFocus;const draw=async()=>{a.step(.032);await new Promise(requestAnimationFrame)};
 const result={build:performance.getEntriesByType('resource').map(r=>r.name.split('/').pop()).filter(s=>/^home-.*js$/.test(s))};
 for(const n of [0,1,12]){
 while(l.home.placed.filter(p=>p.house).length<n){
 const i=l.home.placed.filter(p=>p.house).length;b.studioAction('house');const w=b.workshop;
 Object.assign(w.d,{width:i?4:7,depth:i?4:7,floors:i?1:5,porch:false,height:3});
 search:for(let j=0;j<42;j++)for(let k=0;k<42;k++){
 const px=x+(k%2?1:-1)*Math.ceil(k/2),pz=z+(j%2?1:-1)*Math.ceil(j/2);
 w.pos.set(px,b.host.ground(px,pz),pz);if(!w.issue())break search}
 w.refresh();if(w.issue()){result.site=w.issue();w.close();break}w.action('confirm')}
 b.camFocus=[x,b.host.ground(x,z)+2,z];b.camDist=45;b.camPitch=.57;await draw();result[n]=[];
 for(let i=0;i<3;i++){
 let t=performance.now();b.studioAction('house');let w=b.workshop;await draw();const open=performance.now()-t;
 const dt=[],editor=[];for(let j=0;j<22;j++){t=performance.now();w.d.width=8+.1*j;w.refresh(true);editor.push(performance.now()-t);await draw();dt.push(performance.now()-t)}
 t=performance.now();w.refresh();await draw();result[n].push({open,p95:dt.sort((a,b)=>a-b)[20],commit:performance.now()-t,count:l.home.placed.filter(p=>p.house).length,editorP95:editor.sort((a,b)=>a-b)[20],light:b.living?.light?.visible});w.close()}
 }return result
 }""")
 print(data,flush=True);(out/(sys.argv[2]+'.json')).write_text(json.dumps(data,indent=2,ensure_ascii=False),encoding='utf8')
 b.close()
