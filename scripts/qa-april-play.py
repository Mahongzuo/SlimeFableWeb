"""Play a selection through the public input handlers. No teleport or state edits."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import argparse,sys,time
sys.stdout.reconfigure(encoding='utf-8')
root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence/april-overhaul'
parser=argparse.ArgumentParser()
parser.add_argument('ids',nargs='+')
parser.add_argument('--right',action='store_true')
parser.add_argument('--base',default='http://127.0.0.1:5245')
args=parser.parse_args()
failed=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(headless=True,channel='chrome',args=['--enable-unsafe-swiftshader'])
 for id in args.ids:
  c=b.new_context(viewport={'width':980,'height':620},has_touch=True,locale='zh-CN',reduced_motion='reduce')
  c.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
    localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low'}))""")
  p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.set_default_timeout(65000)
  try:
   p.goto(args.base+'/level.html?id='+id,wait_until='domcontentloaded')
   p.wait_for_function("window.__slime?.ready && __slime.latest?.count>0 && __level.stage.time>1.3")
   def shot(s):p.screenshot(path=out/(id+('-right' if args.right else '')+'-'+s+'.jpg'),quality=86)
   shot('start')
   p.evaluate("""()=>{
    window.stats=()=>[__level.phase,__level.game?.wave,__level.board?.stage,__level.run?.index,__level.puzzle?.step,__level.puzzle?.ready,__level.puzzle?.contact,__level.done?.size,__level.battle?.round,document.querySelector('.dec-point b')?.innerText, __slime.position.map(v=>v.toFixed(1)),document.querySelector('main aside p')?.innerText];
    window.tap=sel=>document.querySelector(sel)?.click();
    window.choose=()=>{
      const l=__level,a=__slime,s=l.spec;
      if(l.run){
        const label=document.querySelector('[data-sign]').textContent;
        if(l.phase==='ready')tap('.atlas-actions button');
        else if(label.includes('换道'))tap(label.includes('←')?'[data-move="-1"]':'[data-move="1"]');
        else if(label.includes('弹跳'))tap('[data-hop]');
        else if(label.includes('摊开'))tap('[data-fold]');
      }else if(l.game){
        if(['setup','interval'].includes(l.phase)){tap('[data-plan]');tap('[data-action]');}
        if(l.phase==='wave'&&document.querySelector('[data-speed]').textContent==='1×')tap('[data-speed]');
        if(['finale','won'].includes(l.phase))tap('[data-action]');
        for(let i=0;i<18&&l.phase==='wave';i++)l.step(.1);
      }else if(l.board){
        if(l.phase==='play'){tap('[data-match-hint]');tap('[data-demo="1"]');tap('[data-demo="2"]');}
        if(l.phase==='finale')tap('[data-match-keep]');
        if(l.phase==='lost')tap('[data-match-retry]');
      }else{
        const q=l.puzzle;
        if(q){
         const e=s.mode==='tide'?(q.step?0:1):s.mode==='circuit'&&!q.step?(s.element+1)%6:s.element;
         if(a.element!==e){
          const code='Digit'+[3,1,2,4,6,5][e];
          for(const kind of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(kind,{code,bubbles:true}));
          return;
         }
         if(a.latest.shots.some(v=>v.phase==='flying'))return;
        }
        if(l.phase==='lost')tap('[data-start]');
        if(l.done && (a.latest.shots.length>=5 || a.latest.shots.some(v=>v.phase==='flying'))){
          if(a.latest.shots.length>=5)tap('[data-do=recall]');
          return;
        }
        tap('.dec-point:not([hidden])');
      }
    }
   }""")
   prev=None;stable=0;start=time.monotonic();mid=False;chose=False
   for n in range(420):
    data=p.evaluate('stats()')
    if args.right and not chose and (data[0]=='route' or data[7]==1):
     p.keyboard.down('d')
     p.wait_for_function('__slime.position[0]>.65',timeout=20000)
     p.keyboard.up('d')
     chose=True
    if data!=prev:
     stable=0;prev=data;print(id,data,flush=True)
    else:stable+=1
    if p.evaluate("!!document.querySelector('.mode-keepsake[open]')||(__level.run||__level.puzzle)&&__level.phase==='done'"):break
    if stable>46 and data[0]!='wave' or time.monotonic()-start>230:raise AssertionError(data)
    if n>=6 and not mid:shot('middle');mid=True
    p.evaluate('choose()');p.wait_for_timeout(130 if data[0]=='wave' else 330)
   else:raise AssertionError('No ending')
   if args.right and id.endswith('-rpg'):assert p.evaluate('__level.battle.route===1')
   shot('end')
   p.keyboard.press('F1')
   p.locator('#gate-help[open] summary').click(timeout=20000)
   p.keyboard.press('Escape')
   assert not errors,errors
   print(id,'FINISHED',flush=True)
  except Exception as e:
   failed.append(id);print(id,'FAIL',str(e)[:400],errors[:3],flush=True)
   try:shot('stuck')
   except Exception:pass
  finally:c.close()
 b.close()
if failed:raise SystemExit(','.join(failed))
