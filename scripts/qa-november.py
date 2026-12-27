"""Use a private localhost build and a pointer-lock-free headless context."""
from pathlib import Path
import sys,json,threading,http.server,time,traceback
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence/november-overhaul'
site=out/('ready' if 'ready' in sys.argv else 'checked' if 'checked' in sys.argv else 'final' if 'final' in sys.argv else 'site')
class Files(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,path):
  name=Path(super().translate_path(path)).relative_to(root)
  f=site/name
  if not f.is_file(): f=root/'public'/name
  return str(f)
 def log_message(self,*args): pass
class Server(http.server.ThreadingHTTPServer):
 request_queue_size=128
server=Server(('127.0.0.1',0),Files)
threading.Thread(target=server.serve_forever,daemon=True).start()
base='http://127.0.0.1:'+str(server.server_port)+'/level.html?id='
days=json.loads((root/'docs/level-catalog.json').read_text(encoding='utf-8-sig'))['days']
ids=[]
for day,v in days.items():
 if day.startswith('11'):
  ids.extend([c['id'] for c in v['chapters'] if c['playPath']][:2]+[day+'-'+k for k in ['defense','match','skirmish','rpg']])
args=sys.argv[1:]
if 'all' not in args:ids=[i for i in args if i in ids]
if 'daily' in args:
 # One more live route per date absent from the six-gate and translation checks.
 ids=[]
 for n in range(1,31):
  if n in [1,5,10,12,16,18,23,29,30]:continue
  day=str(1100+n)
  history=[c['id'] for c in days[day]['chapters'] if c['playPath']]
  ids.append([*history[:2],day+'-skirmish',day+'-rpg'][n%4])
name='practice' if 'practice' in args else 'daily' if 'daily' in args else 'signal' if 'signal' in args else 'recheck' if 'checked' in args else 'english' if 'en' in args else 'verified' if 'final' in args else 'audit' if 'all' in args else 'second' if 'second' in args else 'sample'
def check(i,c):
 p=c.new_page()
 p.set_default_timeout(120000)
 errors=[]
 p.on('pageerror',lambda e:(errors.append(str(e)),print('ERROR',str(e),e.stack,flush=True)))
 p.goto(base+i+('&practice=leaf' if 'practice' in args else ''),wait_until='domcontentloaded')
 p.wait_for_function("window.__slime?.ready&&__slime?.latest?.count>0&&document.querySelector('.gate-help-launch')",polling=200)
 p.evaluate("""()=>{window.LV=__level;window.actor=__slime;window.ST=LV.stage||actor.ctx;
 window.R=LV.game?.diagnostics?.state;window.report=()=>({phase:LV.phase,fluid:actor.latest.count,step:R?.index,
 pos:actor.position.slice(),text:document.querySelector('main').innerText.slice(0,450)});
 window.tick=(n)=>{for(let j=0;j<n;j++)LV.step(.05)};
 window.tap=s=>{let b=document.querySelector(s);if(!b||b.disabled)throw Error(s);b.click()};
 if(ST.renderer)ST.renderer.setAnimationLoop(null);if(R||LV.board){ST.time=1.4;tick(2)}else{ST.time=1.4;LV.step(.05);ST.render?.(.05,actor)}
 }""")
 res=p.evaluate("report()")
 def shot(tag):
  p.screenshot(path=out/(i+tag+'.jpg'),quality=84,timeout=90000)
 if name not in ('audit','daily','practice'):shot('-play')
 if 'views' in args and i in ['1101-1923','1129-2022']:
  for view in ['low','far','play']:
   p.evaluate("v=>{const fn=ST.render;ST.render=()=>{};R.view=v;tick(30);ST.render=fn;tick(1)}",view)
   shot('-start-'+view)
 if name=='verified' and i.endswith(('1923','rpg')) or name=='recheck' and i.endswith('skirmish'):
  p.set_viewport_size(dict(width=390,height=844))
  p.evaluate("()=>new Promise(ok=>requestAnimationFrame(()=>{tick(2);requestAnimationFrame(()=>ok(true))}))")
  shot('-portrait')
 for w,h,method in [(390,844,'button'),(900,550,'F1')]:
  p.set_viewport_size(dict(width=w,height=h))
  p.evaluate("()=>{if(R)tick(2)}")
  if method=='F1':p.keyboard.press('F1')
  else:p.locator('.gate-help-launch').click(timeout=15000)
  help=p.evaluate("""()=>{const d=document.querySelector('#gate-help');if(!d.open)throw Error('no dialog');
    d.querySelector('summary').click();const box=d.querySelector('.gh-scroll');box.scrollTop=box.scrollHeight;
    return [box.scrollWidth-box.clientWidth,box.scrollHeight-box.clientHeight-box.scrollTop,d.innerText.slice(0,210)]}""")
  res[method]=help
  if method=='button' and name not in ('audit','daily','practice'):shot('-help')
  if method=='button':p.locator('.gh-back').click()
  else:p.keyboard.press('F1')
  assert p.evaluate("!document.querySelector('#gate-help').open && report().step===undefined||!document.querySelector('#gate-help').open&&report().step===0")
 if i.endswith('-defense'):
  res['finish']=p.evaluate("""()=>{for(let k=0;k<6;k++){tap('[data-suggest]');tap('[data-action]');for(let j=0;j<600&&LV.phase==='wave';j++)LV.step(.1);}
    if(LV.phase!=='finale')throw Error('tower '+LV.phase);
    tick(110);tap('[data-action]');tick(50);tap('[data-action]');return [LV.phase,!!document.querySelector('.mode-keepsake')]}""")
 elif i.endswith('-match'):
  if 'play' in args:
   p.evaluate("()=>{window.fast=window.setTimeout;window.setTimeout=(f,t,...a)=>fast(f,Math.min(20,t),...a)}")
   for k in range(50):
    phase=p.evaluate("LV.phase")
    if phase=='finale':break
    if phase=='lost':p.evaluate("tap('[data-match-retry]')");continue
    p.evaluate("""()=>{tap('[data-match-hint]');tap('[data-demo="1"]');tap('[data-demo="2"]')}""")
    p.wait_for_function("['play','lost','finale'].includes(LV.phase)",polling=100,timeout=30000)
   p.evaluate("tap('[data-match-keep]')")
   res['finish']=p.evaluate("[LV.phase,!!document.querySelector('.mode-keepsake')]")
 else:
  p.evaluate("""()=>{window.draw=ST.render;ST.render=()=>{};window.moves=[];
  window.stepTag=async()=>{let s=R.index;for(let j=0;j<200;j++){
   if(!R.busy&&j%7===0)tap('.dec-point');
   tick(1);if(actor.busy)await new Promise(r=>actor.worker.addEventListener('message',r,{once:true}));if(R.index!==s||R.end>=0){moves.push([s,j,actor.spread]);return;}
  }throw Error(JSON.stringify(report()))}}""")
  for k in range(p.evaluate("R.page.actions.length")):
   p.evaluate("stepTag()")
   if k==1 and name not in ('audit','daily','practice'):
    p.evaluate("ST.render=draw;tick(1);ST.render=()=>{}");shot('-middle')
  p.evaluate("tick(40);ST.render=draw;tick(1)")
  res['finish']=p.evaluate("[LV.phase,moves]")
  if name not in ('audit','daily','practice'):shot('-end')
  if 'views' in args and i.endswith(('1923','2022','1512')):
   for v in ['low','far']:
    p.evaluate("v=>{ST.render=()=>{};R.view=v;tick(25);ST.render=draw;tick(1)}",v);shot('-'+v)
 res['errors']=errors
 assert not errors,errors
 if 'finish' in res:
  assert res['finish'][0] in ('won','finale','done') and res['finish'][1],res['finish']
  if name in ('signal','practice'):
   save=p.evaluate("JSON.parse(localStorage.getItem('slimefable.web.save.v1'))")
   key=next((m['saveId'] for m in days[i[:4]]['dailyModes'] if m['id']==i),i)
   res['save']=[key,key in save['completed'],key in save['souvenirs']]
   assert res['save'][1:]==[name!='practice']*2,res['save']
   if key!=i:
    wins=key+('-practice' if name=='practice' else '-daily')+'-wins'
    assert save['life']['records'].get(wins)==1,wins
    res['record']=wins
 if p.evaluate("!!document.querySelector('.mode-keepsake[open]')"):
  p.keyboard.press('F1')
  assert p.evaluate("document.querySelector('#gate-help').open")
  p.keyboard.press('Escape')
  res['receiptHelp']=True
 p.close()
 return res
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader','--disable-background-timer-throttling'])
 c=b.new_context(reduced_motion='reduce',viewport={'width':1000,'height':600},locale='en-US' if 'en' in args else 'zh-CN')
 c.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
 localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low'}));
 localStorage.setItem('slimefable.locale.v1',navigator.language==='en-US'?'en':'zh-CN');""")
 data={}
 for i in ids:
  try:
   data[i]=check(i,c);print(i,str(data[i].get('finish'))[:92],flush=True)
  except Exception as e:
   print(i,str(e)[:440],flush=True);data[i]={'error':str(e)}
   for p in c.pages:
    try:p.screenshot(path=out/(i+'-error.jpg'),timeout=4000);p.close()
    except Exception: pass
  (out/(name+'.json')).write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf8')
 b.close()
server.shutdown()

