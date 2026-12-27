"""Observe six movement source starts in an isolated Web build, then audition the cues at those intervals."""
from pathlib import Path
import numpy as np, soundfile as sf
import subprocess,json
from record import DistServer,sync_playwright,CHROME_ARGS
dst=Path('qa/evidence/steam/angling')
dst.mkdir(parents=True,exist_ok=True)
server=DistServer()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,channel='chrome',args=CHROME_ARGS)
  p=b.new_page(viewport={'width':1000,'height':640})
  p.add_init_script(r"""(()=>{
    Element.prototype.requestPointerLock=()=>Promise.resolve()
    localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low',homeClockMinute:720}))
    localStorage.setItem('slimefable.locale.v1','zh-CN')
    window.keysPlayed=[];window.available=[];window.frame=0
    const locations=new WeakMap(),gains=new WeakMap()
    const read=Response.prototype.arrayBuffer
    Response.prototype.arrayBuffer=async function(){const bytes=await read.call(this);locations.set(bytes,this.url);return bytes}
    const decode=BaseAudioContext.prototype.decodeAudioData
    BaseAudioContext.prototype.decodeAudioData=async function(bytes,...rest){
      const url=locations.get(bytes),buf=await decode.call(this,bytes,...rest)
      if(url&&/slime\/(landing|jump-jelly)[.]ogg/.test(url)){
        const name=url.split('/').pop()
        locations.set(buf,name);available.push(name)
      }
      return buf
    }
    const wire=AudioNode.prototype.connect
    AudioNode.prototype.connect=function(dest,...rest){if(dest instanceof GainNode)gains.set(this,dest);return wire.call(this,dest,...rest)}
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){
      const file=locations.get(this.buffer)
      if(file)keysPlayed.push({file,frame,duration:this.buffer.duration,gain:gains.get(this).gain.value})
      return start.apply(this,args)
    }
   })()""")
  p.goto(server.base+'/',wait_until='domcontentloaded')
  p.wait_for_function("window.__game?.state==='play'&&__slime.ready",timeout=180000)
  later=p.get_by_text('暂时不养',exact=True).first
  if later.is_visible():later.click()
  p.keyboard.press('Shift')
  p.wait_for_function("available.length>=2 && __game.sound.ctx?.state==='running'",timeout=25000)
  p.evaluate("""()=>{__app.renderer.setAnimationLoop(null)
    window.s=__slime;window.tick=n=>{for(let i=0;i<n;i++){window.frame++;__app.step(1/60)}}
    s.teleport([2,s.world.support(2,17,100,true)??0,17]);tick(26);keysPlayed.length=0}""")
  print('READY',p.evaluate('[s.grounded,s.swimming,available]'),flush=True)
  for j in range(3):
   p.wait_for_timeout(240)
   p.keyboard.down('Space')
   p.evaluate('tick(4)')
   p.keyboard.up('Space')
   p.evaluate('tick(68)')
   print(j,p.evaluate('[s.grounded,s.swimming,keysPlayed.slice(-2)]'),flush=True)
  events=p.evaluate('keysPlayed')
  assert not p.evaluate('!!document.pointerLockElement')
  b.close()
finally:server.close()
assert [k['file'] for k in events]==['jump-jelly.ogg','landing.ogg']*3,events
for f in ['landing.ogg','jump-jelly.ogg']:
 src=Path('public/audio/slime')/f
 assert src.read_bytes()==(Path('dist/audio/slime')/f).read_bytes()==(Path('.cache/steam/web/audio/slime')/f).read_bytes()
rate=48000
mix=np.zeros((rate*4,2))
for k in events:
 data,sr=sf.read(Path('public/audio/slime')/k['file'])
 assert sr==rate and abs(k['duration']-len(data)/rate)<.005
 start=round((k['frame']-events[0]['frame'])/60*rate)+4800
 mix[start:start+len(data)] += data*k['gain']
assert max(abs(mix.flatten()))<.65
(dst/'movement.json').write_text(json.dumps(events,indent=2))
sf.write(dst/'movement.wav',mix,rate,subtype='PCM_24')
subprocess.run(['ffmpeg','-v','error','-y','-i',str(dst/'movement.wav'),'-b:a','256k',str(dst/'movement.mp3')],check=True)
print('PASS 3 jumps, 3 landings, shared sources')
