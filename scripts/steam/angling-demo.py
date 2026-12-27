"""Record the HUD and the actual keys. No fishing timers, rolls or progress are edited."""
from record import run
from pathlib import Path
import subprocess,base64
def demo(p,e,clip):
 p.set_viewport_size(dict(width=1280,height=720))
 e("""()=>{const [x,,z]=g.zones.interactables.find(v=>v.id==='fish-harbor-pier').position;
 window.rod=g.oceanAdventure.angling
 s.teleport([x,s.world.support(x,z,Infinity,true)??.45,z]);s.yaw=0;draw(10)
 const label=document.createElement('div')
 label.style.cssText='position:fixed;left:22px;top:24px;padding:11px 18px;border-radius:14px;background:#122d2bf2;color:#fff9e4;font:600 18px/1.6 "Microsoft YaHei";z-index:30000;pointer-events:none;box-shadow:0px 5px 18px #16292744'
 label.innerHTML='<div style="font-size:12px;letter-spacing:3px;color:#9ce4bf">柳岸垂钓　/　轻松拉线</div><div></div>'
 window.note=label.lastElementChild;document.body.append(label)
 }""")
 p.keyboard.press('f')
 e("draw(34)")
 assert e('rod.active&&!rod.isStardewMode()')
 root=Path('qa/evidence/steam/angling')
 c=p.context.new_cdp_session(p)
 out=root/'how-to-fish.mp4'
 tmp=out.with_suffix('.part.mp4')
 ff=subprocess.Popen(['ffmpeg','-v','error','-y','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','-','-an','-c:v','h264_nvenc','-preset','p4','-pix_fmt','yuv420p','-cq','18','-movflags','+faststart',str(tmp)],stdin=subprocess.PIPE)
 held=False
 landed=0
 last=''
 try:
  for i in range(850):
   phase,elapsed,cue=e("()=>{const f=rod.session;return [f?.phase||'aim',f?.biteElapsed,rod.cueLabel.innerText]}")
   if phase=='aim':
    label='轻按 F　·　直接抛竿'
    if i==45:p.keyboard.press('f')
   elif phase in ['cast','wait']:label='先等一等　·　轻啄别提竿'
   elif phase=='bite':
    label='红色提示出现　·　按 F 提竿'
    if elapsed>=.43:
     p.keyboard.down('f')
     held=True
     assert e("rod.session.phase==='reel'&&!rod.session.perfectHook")
   elif phase=='reel':
    if i%4==0:
     if held and cue=='松手':
      p.keyboard.up('f')
      held=False
     elif not held and cue=='按住':
      p.keyboard.down('f')
      held=True
    label='按住 F　·　看浮漂上方的圈' if held else '松开 F　·　等提示变绿再按'
   elif phase=='caught':
    if held:p.keyboard.up('f')
    held=False
    label='鱼已入袋　·　按 F 再来一竿'
    landed+=1
   else:raise AssertionError(phase)
   if last!=label:
    print(i,label,flush=True)
    last=label
   e("caption=>{note.textContent=caption;draw()}",label)
   buf=base64.b64decode(c.send('Page.captureScreenshot',dict(format='jpeg',quality=93,optimizeForSpeed=True))['data'])
   ff.stdin.write(buf)
   if phase=='bite' or landed==50 or (phase=='reel' and not held):
    (root/('demo-'+phase+'.jpg')).write_bytes(buf)
   if landed>=85:break
 finally:
  ff.stdin.close()
  assert ff.wait()==0
 assert landed and e('life.bag[rod.session.catch.fish]===1')
 tmp.replace(out)
 print('PASS',i+1,e('rod.session.catch.fish'))
if __name__=='__main__':run(demo)
