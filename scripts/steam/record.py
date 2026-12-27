"""Record real gameplay in temporary Chromium contexts, one game step per frame."""
import sys,base64,subprocess,time,json,os
from pathlib import Path
sys.path.insert(0,str(Path('qa/promo/scripts').resolve()))
from engine import DistServer,CHROME_ARGS
from playwright.sync_api import sync_playwright
OUT=Path('.cache/steam/reels');OUT.mkdir(parents=True,exist_ok=True)
sites=json.loads(Path('qa/evidence/build-upgrade/worlds/sites.json').read_text(encoding='utf8'))['regions']
def run(fn,save=None,stop=True):
 server=DistServer()
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(channel='chrome',headless=True,args=CHROME_ARGS+['--disable-background-timer-throttling','--disable-renderer-backgrounding'])
   p=b.new_page(viewport=dict(width=1920,height=1080),device_scale_factor=1,timezone_id='Asia/Shanghai')
   p.set_default_timeout(120000)
   p.on('pageerror',lambda err:print('ERR',str(err)[:230],flush=True))
   save=save or dict(v=1,homeClockMinute=600,homeWeather='clear',quality='high',life=dict(coins=100000,earnedShells=100000))
   p.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.renderStyle','classic');localStorage.setItem('slimefable.locale.v1','zh-CN');localStorage.setItem('slimefable.web.save.v1',JSON.stringify("""+json.dumps(save)+"));")
   p.goto(server.base+'/?style=classic&date=0925',wait_until='domcontentloaded')
   p.wait_for_function("window.__slime?.ready&&__game.state==='play'",timeout=190000)
   e=p.evaluate
   p.wait_for_timeout(700)
   later=p.get_by_text('暂时不养',exact=True).first
   if later.is_visible():later.click()
   e("""async stop=>{Object.assign(window,{a:__app,g:__game,s:__slime,v:__game.stars,at:__game.atlas,life:__game.save.data.life});
   if(stop)a.renderer.setAnimationLoop(null);
   window.cv=a.renderer.domElement;cv.dataset.film='yes';window.draw=(n=1)=>{for(let i=0;i<n;i++)a.step(1/30)};
   window.__homeCalib?.setInstantExposure(true);if(stop)draw(3);await v.pad.ready}""",stop)
   print('READY',e("[cv.width,cv.height,document.pointerLockElement===null,performance.getEntriesByType('resource').find(x=>x.name.includes('/home-'))?.name]"),flush=True)
   cdp=p.context.new_cdp_session(p)
   def clip(name,seconds,js='',ui=False,before='',step=True):
    dest=OUT/(name+'.mp4')
    frames=round(seconds*30)
    if before:e(before)
    e("window.director=(t,i)=>{"+js+"};void 0")
    if dest.exists():
     if name in ('plan','facade','interior','blueprint','sow','growth'):
      e('n=>{for(let i=0;i<n;i++)director(i/(n-1),i);draw(3)}',frames)
     return
    if ui:e("document.getElementById('cinema')?.remove()")
    else:e("""()=>{if(!document.getElementById('cinema')){let style=document.createElement('style');style.id='cinema';style.textContent="body *{visibility:hidden!important}canvas[data-film=yes]{visibility:visible!important}";document.head.append(style)}}""")
    cmd=['ffmpeg','-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','-','-vf','scale=1920:1080:flags=lanczos,format=yuv420p','-an','-c:v','h264_nvenc','-preset','p4','-rc','constqp','-qp','13','-g','30',str(dest.with_suffix('.part.mp4'))]
    start=time.time()
    proc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
    try:
     for i in range(frames):
      data=e("""([t,i,step,direct])=>{director(t,i);if(step)a.step(1/30);return direct?cv.toDataURL('image/jpeg',.95).split(',')[1]:null}""",[i/max(1,frames-1),i,step,not ui])
      if not data:data=cdp.send("Page.captureScreenshot",{"format":"jpeg","quality":94,"optimizeForSpeed":True})['data']
      buf=base64.b64decode(data)
      if i in (0,frames//2,frames-1):(OUT/(name+'-'+str(i//(frames/2) if i!=frames-1 else 2).split('.')[0]+'.jpg')).write_bytes(buf)
      proc.stdin.write(buf)
    finally:
     proc.stdin.close();assert proc.wait()==0
    dest.with_suffix('.part.mp4').replace(dest)
    print(name,frames,round(time.time()-start,1),flush=True)
   fn(p,e,clip)
   b.close()
 finally:server.close()

def travel(p,e,clip):
 if not (OUT/'lift.mp4').exists():
  e("v.open();draw(3);v.action('go');draw(1)")
  p.wait_for_function("v.phase==='launch'")
  clip('lift',9.6)
  e("v.elapsed=10.1;draw(3)")
  p.wait_for_function("v.phase==='chart'")
  clip('starchart',3,'',True)
  e('v.home();draw(4)')
 for pid in 'jiangnan shroom saturn sun whale bamboo ginkgo sakura nile ice dream io fjord aegean wisteria coral jupiter'.split():
  if (OUT/('walk-'+pid+'.mp4')).exists():continue
  status=e("""async id=>{v.open();v.atlasUI.open(id);let preset=v.atlasUI.g.p;v.atlasUI.action('close');await v.land(preset);return v.phase}""",pid)
  print('landing',pid,status,flush=True)
  if status!='landing':break
  if pid in ['jiangnan','saturn','shroom']:clip('land-'+pid,5.8)
  e("""()=>{v.elapsed=6.02;draw(9);v.pitch=.24;v.zoom=13;draw(5)}""")
  assert e("v.phase==='walk'")
  if pid in ['jiangnan','saturn','shroom','whale','ice','dream','jupiter']:
   clip('globe-'+pid,3.4,'v.yaw=.22+t*.94;v.zoom=v.walker.ground.r*(3.45-.6*t);v.pitch=.38-.17*t',before='v.zoom=v.walker.ground.r*3.45;v.yaw=.22;v.pitch=.38;draw(6)')
  e("v.walker.reset();v.yaw=.22;v.pitch=.25;v.zoom=12;draw(10)")
  clip('walk-'+pid,4.2 if pid in ['jiangnan','saturn','shroom','whale'] else 2.8,'v.native.stick[1]=-.82;v.yaw=.22+t*.52;v.pitch=.25-.13*t;v.zoom=12-t*4',pid in ['whale','saturn','sun'])
  e('v.native.stick[1]=0;v.home();draw(4)')
if __name__=='__main__':run(travel)
