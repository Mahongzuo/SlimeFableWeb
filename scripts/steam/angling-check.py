"""Only use simulated game time and real browser controls in an isolated, unlocked tab."""
from record import run
from pathlib import Path
import sys,json,math
baseline='before' in sys.argv
portrait='portrait' in sys.argv
touch='touch' in sys.argv or portrait
boat='boat' in sys.argv
root=Path('qa/evidence/steam/angling');root.mkdir(parents=True,exist_ok=True)
if touch or boat:
 root=root/('boat' if boat else 'portrait' if portrait else 'touch')
 root.mkdir(exist_ok=True)
def test(p,e,clip):
 p.set_viewport_size({'width':1100,'height':700})
 e("""()=>{const [x,,z]=g.zones.interactables.find(v=>v.id==='fish-harbor-pier').position;
 window.rod=g.oceanAdventure.angling;window.cam=a.camera;
 s.teleport([x,s.world.support(x,z,Infinity,true)??.45,z]);s.yaw=0;draw(8)}""")
 if boat:
  e("""()=>{life.sailing={flag:4205,waters:307,reserve:0,run:null};draw(8)}""")
  p.locator('[data-voyage=launch]').click(timeout=10000)
  e('draw(3)')
  assert e("__ocean.mode==='boat'")
  p.keyboard.press('f')
  assert e("__ocean.mode==='deck'")
  p.keyboard.press('r')
  assert e("__ocean.mode==='fishing'")
 else:p.keyboard.press('f')
 e('draw(60)')
 assert e('rod.active')
 def shot(key):
  p.screenshot(path=root/(key+'.jpg'),quality=91)
 def orbit():
  yaw=[]
  for i in range(62):
   p.mouse.move(430+155*math.sin(i*.2),350+113*math.cos(i*.2))
   yaw.append(e('()=>{draw(2);return Math.atan2(cam.matrixWorld.elements[8],cam.matrixWorld.elements[10])}'))
  return round(sum(abs(math.remainder(y-x,math.tau)) for x,y in zip(yaw,yaw[1:]))*180/math.pi,3)
 print('start',e('[rod.isStardewMode(),rod.target,rod.site.direction,rod.site.castPoint]'))
 shot('before' if baseline else 'aim')
 moved=orbit()
 print('Aim accumulated yaw, degrees:',moved,flush=True)
 p.keyboard.down('f')
 e('draw(15)')
 p.keyboard.up('f')
 print('cast',e('[rod.session?.phase,rod.session?.mode,rod.target]'))
 if baseline:
  shot('before-cast')
  return
 assert moved<.3
 play(p,e,shot)
def play(p,e,shot):
 cdp=p.context.new_cdp_session(p)
 def finger(locator,down):
  points=[]
  if down:
   r=locator.bounding_box()
   points=[dict(x=r['x']+r['width']/2,y=r['y']+r['height']/2)]
  cdp.send('Input.dispatchTouchEvent',dict(type='touchStart' if down else 'touchEnd',touchPoints=points))
 def yaw():return e("Math.atan2(cam.matrixWorld.elements[8],cam.matrixWorld.elements[10])")
 results=[]
 def land(key,button=False):
  assert e("rod.session.mode==='angling'")
  fish=e("rod.session.catch.fish")
  initial=e("life.bag[rod.session.catch.fish]||0")
  angle=yaw()
  e("""()=>{for(let i=0;i<600 && rod.session.phase!=='bite';i++)draw()}""")
  assert e("rod.session.phase==='bite'")
  assert e("rod.sideHud.dataset.cue==='hook' && !rod.sideHud.hidden")
  shot(key+'-bite')
  hit=p.locator('#harbor-angling [data-act=pull]')
  def control(down):
   if button and touch:
    finger(hit,down)
    return
   if button:
    if down:
     r=hit.bounding_box()
     p.mouse.move(r['x']+r['width']/2,r['y']+r['height']/2)
     p.mouse.down()
    else:p.mouse.up()
   elif down:p.keyboard.down("f")
   else:p.keyboard.up("f")
  control(True)
  assert e("rod.session.phase==='reel'")
  held=True
  turn=0
  for i in range(170):
   phase,cue=e("()=>{draw(4);return [rod.session.phase,rod.cueLabel.innerText]}")
   if phase!='reel':break
   turn=max(turn,abs(math.remainder(yaw()-angle,math.tau))*180/math.pi)
   if i==4:shot(key+'-reel')
   if portrait and i==5 and button:
    def tap(act):
     item=p.locator('#harbor-angling [data-act='+act+']')
     finger(item,True)
     finger(item,False)
    # Test the optional panel independently of the current reel hold.
    if held:control(False)
    tap('tricks')
    assert e("rod.showTricks && !rod.button('skill').hidden && !rod.button('left').hidden")
    shot('skills')
    tap('tricks')
    assert e("!rod.showTricks && rod.button('skill').hidden")
    tap('help')
    assert e('rod.help && rod.sideHud.hidden')
    saved=e("rod.session.progress")
    e('draw(10)')
    assert e("rod.session.progress")==saved
    p.keyboard.press('F1')
    if held:control(True)
   assert cue in ('松手','按住') and e('!rod.sideHud.hidden')
   if (held and cue=='松手') or (not held and cue=='按住'):
    if held and i<14:shot(key+'-release')
    held=not held
    control(held)
  if held:control(False)
  assert phase=='caught' and turn<1.1,(phase,cue,turn)
  assert e("!rod.isStardewMode()"),"Releasing over the new toolbar changed mode"
  assert e('rod.sideHud.hidden')
  e('draw(40)')
  shot(key+'-landed')
  assert e("life.bag[rod.session.catch.fish]") == initial+1
  results.append(dict(test=key,fish=fish,after=initial+1,maxYaw=turn))
  print('BAG',results[-1],flush=True)
 land('charged')
 p.keyboard.press('f')
 e('draw(52)')
 assert e("!rod.session && !rod.isStardewMode()")
 for w,h in [(390,844),(844,390),(1100,700)]:
  p.set_viewport_size({'width':w,'height':h})
  e('draw(3)')
  p.keyboard.press('F1')
  assert e("rod.help && rod.note.textContent.includes('70%')")
  shot('help-'+str(w))
  p.locator('#harbor-angling [data-act=help]').click()
  assert e('!rod.help && !rod.session')
 mode=p.locator('#harbor-angling [data-act=mode]')
 mode.click()
 assert e("rod.isStardewMode() && life.records['angling-mode']===0")
 mode.click()
 assert e("!rod.isStardewMode() && life.records['angling-mode']===1")
 # Ocean waves set the float's y and the boat can drift during the tap.
 offset="rod.target.clone().sub(rod.origin).setY(0).toArray()" if boat else "rod.target.toArray()"
 before=e(offset)
 if touch:
  cdp.send('Emulation.setTouchEmulationEnabled',dict(enabled=True,maxTouchPoints=2))
  p.set_viewport_size(dict(width=390,height=844) if portrait else dict(width=844,height=390))
  e('draw(5)')
  btn=p.locator('#harbor-angling [data-act=pull]')
  finger(btn,True)
  e('draw(3)')
  finger(btn,False)
 else:
  p.keyboard.down('Space')
  e('draw(3)')
  p.keyboard.up('Space')
 assert math.dist(e(offset),before)<1e-5,(before,e(offset))
 land('quick',True)
 if touch:
  cdp.send('Emulation.setTouchEmulationEnabled',dict(enabled=False))
  p.set_viewport_size(dict(width=1100,height=700))
 p.keyboard.press('f')
 e('draw(58)')
 mode.click()
 p.keyboard.press('f')
 assert e("rod.session.mode==='stardew'")
 e("()=>{for(let i=0;i<600&&rod.session.phase!=='bite';i++)draw()}")
 p.keyboard.press('f')
 e('draw(4)')
 assert e("rod.sideHud.dataset.cue==='chase' && rod.vTrack.clientHeight>90")
 shot('vertical')
 p.keyboard.press('F1')
 assert e("rod.sideHud.hidden && rod.help")
 p.keyboard.press('F1')
 e("draw(1)")
 assert e("!rod.sideHud.hidden && rod.session.phase==='reel'")
 p.keyboard.press('Escape')
 assert e("!rod.active && !document.pointerLockElement")
 if boat:assert e("__ocean.mode==='deck'")
 (root/'catches.json').write_text(json.dumps(results,indent=2))
 print('PASS')
if __name__=='__main__':run(test)
