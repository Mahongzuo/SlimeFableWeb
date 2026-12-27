"""Observe a dry glide, a stop and a real water entry."""
from pathlib import Path
import json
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
    localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low',homeWeather:'clear',homeClockMinute:720}))
    localStorage.setItem('slimefable.locale.v1','zh-CN')
    window.keysPlayed=[];window.available=[];window.frame=0;window.footsteps=[]
    const locations=new WeakMap(),gains=new WeakMap()
    const read=Response.prototype.arrayBuffer
    Response.prototype.arrayBuffer=async function(){const bytes=await read.call(this);locations.set(bytes,this.url);return bytes}
    const decode=BaseAudioContext.prototype.decodeAudioData
    BaseAudioContext.prototype.decodeAudioData=async function(bytes,...rest){
      const url=locations.get(bytes),buf=await decode.call(this,bytes,...rest)
      if(url&&/(slime\/(ue-crawl|water-in|water-loop)|fairy\/move)[.]ogg/.test(url)){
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
      if(file==='move.ogg' && args[1]>=2.619 && args[1]<4.49)footsteps.push(args[1])
      if(file)keysPlayed.push({file,frame,duration:this.buffer.duration,gain:gains.get(this).gain.value})
      return start.apply(this,args)
    }
   })()""")
  p.goto(server.base+'/?date=0925',wait_until='domcontentloaded')
  p.wait_for_function("window.__game?.state==='play'&&__slime.ready",timeout=180000)
  p.wait_for_timeout(1150)
  later=p.get_by_text('暂时不养',exact=True).first
  if later.is_visible():later.click()
  p.keyboard.press('Shift')
  p.wait_for_function("available.includes('ue-crawl.ogg') && __game.sound.ctx?.state==='running'",timeout=25000)
  p.evaluate("""()=>{__app.renderer.setAnimationLoop(null)
    window.s=__slime;window.tick=n=>{for(let i=0;i<n;i++){window.frame++;__app.step(1/60)}}
    s.teleport([2,s.world.support(2,17,100,true)??0,17]);tick(26);keysPlayed.length=0}""")
  print('READY',p.evaluate('[s.grounded,s.swimming,available]'),flush=True)

  p.evaluate('''()=>{window.a=__game.sound;window.g=__game;window.layers=a.movement.layers
    window.surfaces=[];const old=a.surface.bind(a);a.surface=(name,...args)=>{surfaces.push(name);return old(name,...args)}
    window.__app.director.weather.wind=.1
  }''')
  if later.is_visible():later.click()
  print('pre-input',p.evaluate('[g.state,s.inputLock,s.mode,document.activeElement.tagName]'),flush=True)
  p.keyboard.down('w')
  p.evaluate('tick(14)')
  print(p.evaluate('[s.velocity,s.position,keysPlayed]'),flush=True)
  p.evaluate('tick(36)')
  p.keyboard.up('w')
  p.evaluate('tick(42)')
  assert p.evaluate("!layers.has('slime/ue-crawl.ogg')")
  assert p.evaluate("keysPlayed.filter(x=>x.file==='ue-crawl.ogg').length===1"),p.evaluate('keysPlayed')
  rates=p.evaluate('''()=>{
   const w=__app.director.weather;w.cover=0;w.wet=1;w.wind=.1
   const values=[]
   for(const speed of [1,2,4,6]){
    s.velocity=[speed,0,0];s.grounded=true
    for(let i=0;i<8;i++)g.updateSound(.2)
    const v=layers.get('slime/ue-crawl.ogg')
    values.push([v.level,v.rate])
   }
   return values
  }''')
  assert all(x[0]<y[0] and x[1]<y[1] for x,y in zip(rates,rates[1:]))
  assert p.evaluate('surfaces.length===0'),p.evaluate('surfaces')
  assert p.evaluate('footsteps.length===0'),p.evaluate('footsteps')
  p.evaluate('''()=>{
    s.teleport([2,s.world.fluid(2,-63)+.4,-63]);s.grounded=false;s.swimming=false;s.velocity=[0,-1,0]
    tick(36)
  }''')
  p.keyboard.down('w')
  p.evaluate('tick(18)')
  p.keyboard.up('w')
  p.wait_for_function("keysPlayed.some(x=>x.file==='water-loop.ogg')",timeout=8000)
  assert p.evaluate("s.swimming && !layers.has('slime/ue-crawl.ogg') && !document.pointerLockElement")
  report=dict(events=p.evaluate('keysPlayed'),rates=rates,stepOffsets=p.evaluate("footsteps"))
  print('PASS',report)
  (dst/'glide.json').write_text(json.dumps(report,indent=2))
  b.close()
finally:server.close()
