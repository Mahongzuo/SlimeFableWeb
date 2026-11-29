"""Same-camera, post-lighting regression for fire on a planted bed and its soil."""
import argparse
import base64
import importlib.util
import io
import json
from pathlib import Path
from statistics import median

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "qa/evidence"
spec = importlib.util.spec_from_file_location("orchard", ROOT / "scripts/qa-home-orchard.py")
home = importlib.util.module_from_spec(spec)
spec.loader.exec_module(home)

SETUP = """() => {
  const a=__app, s=__slime, registry=__game.farmRegistry;
  a.renderer.setAnimationLoop(null);
  const T=s.T, v=(x,y,z)=>new T.Vector3(x,y,z);
  const plot=registry.plots.get('farm-2-1'), {x,z}=plot.spec;
  const y=plot.group.getWorldPosition(v(0,0,0)).y;
  const life=registry.host.life, id=plot.spec.id, now=Date.now();
  life.plots[id]={crop:'seed-tomato',planted:now-360001,watered:now,grown:360000,ripeSince:now};
  registry.draw(plot);
  const initial=JSON.stringify(life.plots[id]);
  const eye=v(x+.8,y+2.8,z+4.65), focus=v(x,y+.2,z);
  const look=(e,p)=>{a.camera.position.copy(e);a.camera.lookAt(p);a.camera.updateMatrixWorld()};
  s.teleport([x+2.65,y+.15,z]);s.position=[x+2.65,y+.15,z];s.forward=[-1,0,0];
  a.ctx.onUpdate(()=>look(eye,focus));
  __homeCalib.setView(eye.toArray(),focus.toArray(),810,'clear');
  const m=s.magic;
  function aim(el) {
    s.setElement(el,true);
    const origin=v(x+2.65,y+.15,z);
    s.position=origin.toArray();s.forward=[-1,0,0];
    look(v(x+3.1,y+2.8,z),v(x,y,z));
  }
  function hold(seconds){
    const start=performance.now();
    for(let i=0;i<seconds*30;i++){
      if(s.element===1){
        const t=i/(seconds*30);
        look(v(x+2.9,y+3.1,z+.9),v(x+2.8*Math.sin(4*Math.PI*t),y,z+1.25*Math.cos(2*Math.PI*t)));
      }
      s.press.step(start+i*1000/30,1/30);m.update(1/30)
    }
  }
  function advance(seconds){for(let i=0;i<seconds*30;i++)m.update(1/30)}
  function grab(){
    for(let i=0;i<3;i++)a.step(1/30);
    return a.renderer.domElement.toDataURL('image/png').split(',')[1];
  }
  function project(p){p.project(a.camera);return [(p.x+1)/2,(1-p.y)/2]}
  window.scorchQA={aim,hold,advance,grab,plot,registry,initial,
    samples:()=>({leaf:project(v(x,y+.28,z)),soil:project(v(x+.67,y+.01,z+.20))}),
    sample:()=>m.environment?.inspect(x,z),same:()=>initial===JSON.stringify(life.plots[id]),
    harvest:()=>{s.setElement(2,true);const n=life.bag['crop-tomato']||0;plot.interactable.act();return (life.bag['crop-tomato']||0)-n}};
  return {id,x,z,plants:plot.bodyMesh.count,fruit:plot.accentMesh.count};
}"""

def frame(page):
    return Image.open(io.BytesIO(base64.b64decode(page.evaluate('scorchQA.grab()')))).convert("RGB")

def brightness(img, uv):
    x,y=[round(a*b) for a,b in zip(uv,img.size)]
    region=img.crop((x-3,y-3,x+4,y+4)).convert("L")
    return median(region.tobytes())

def channel(page,element,seconds):
    # The harvest prompt covers the middle of the screen when the actor is next to this bed.
    point=page.evaluate("""()=>{
      const canvas=__app.renderer.domElement;
      for(let y=120;y<420;y+=35)for(let x=200;x<700;x+=35)
        if(document.elementFromPoint(x,y)===canvas)return [x,y];
      throw Error('场景画布未接收指针');
    }""")
    page.mouse.move(*point)
    page.evaluate("el=>scorchQA.aim(el)",element)
    page.mouse.down()
    try:
        assert page.evaluate("__slime.press.pointer!==null"),page.evaluate("[__slime.mode,__slime.aiming,__slime.canChannel,__slime.inputLock,[...__slime.pointerMenus],__game.state]")
        page.evaluate("s=>scorchQA.hold(s)",seconds)
    finally:
        page.mouse.up()

def soil_sequence(page):
    info=page.evaluate("""()=>{
      const s=__slime,a=__app,m=s.magic,T=s.T,V=(x,y,z)=>new T.Vector3(x,y,z);
      m.channel(1,'start',0); const env=m.environment;
      const points=[];
      for(let z=82;z<=108;z++)for(let x=-100;x<=-75;x++){
        const g=s.world.terrain(x,z),st=env.inspect(x,z),top=s.world.support(x,z,100,true);
        if(g!=null&&!st.water&&st.cover<.34&&env.softSoil(x,z,g)&&!env.protected(x,z)&&Math.abs(top-g)<.2)
          points.push({x,z,g,cover:st.cover});
      }
      points.sort((p,q)=>p.cover-q.cover||Math.hypot(p.x+87,p.z-101)-Math.hypot(q.x+87,q.z-101));
      if(!points.length)throw Error('溪边找不到裸土地面');
      const {x,z,g,cover}=points[0],focus=V(x,g+.03,z),eye=V(x+.6,g+3.4,z+2.7);
      const look=(e,p)=>{a.camera.position.copy(e);a.camera.lookAt(p);a.camera.updateMatrixWorld()};
      s.teleport([x+1.6,g+.15,z]);s.position=[x+1.6,g+.15,z];
      a.ctx.onUpdate(()=>look(eye,focus));__homeCalib.setView(eye.toArray(),focus.toArray(),810,'clear');
      const paint=(el)=>{s.setElement(el,true);s.position=[x+1.6,g+.15,z];s.forward=[-1,0,0];
        look(V(x+2,g+2.4,z),focus);m.channel(el,'start',0);
        for(let i=0;i<100;i++){m.channel(el,'hold',1/30);m.update(1/30)}
        m.channel(el,'release',0);scorchQA.advance(7)};
      window.soilQA={paint,sample:()=>env.inspect(x,z),center:()=>{const p=focus.clone().project(a.camera);return [(1+p.x)/2,(1-p.y)/2]}};
      return {x,z,cover};
    }""")
    frames=[frame(page)]
    coords=page.evaluate("soilQA.center()")
    page.evaluate("soilQA.paint(2)")
    info["burnt"]=page.evaluate("soilQA.sample()")
    frames.append(frame(page))
    page.evaluate("soilQA.paint(1)")
    frames.append(frame(page))
    info["restored"]=page.evaluate("soilQA.sample()")
    info["luma"]=[brightness(img,coords) for img in frames]
    sheet_save(frames,["松果林溪边的泥土","喷火后的炭痕","复绿后的地面"],"small-magic-soil.jpg")
    return info


def sheet_save(frames,labels,filename):
    w,h=560,350
    sheet=Image.new("RGB",(w*3,h+35),"#172126")
    draw=ImageDraw.Draw(sheet)
    font=ImageFont.truetype("msyh.ttc",18)
    for i,(img,label) in enumerate(zip(frames,labels)):
        sheet.paste(img.resize((w,h)),(w*i,35))
        draw.text((w*i+10,5),label,fill='white',font=font)
    sheet.save(OUT/filename,quality=92)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--base',default='http://127.0.0.1:5180')
    args=parser.parse_args()
    errors=[]
    with home.sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True,args=['--use-gl=angle','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'])
        page=home.new_home(browser,args.base,errors=errors)
        later=page.locator("dialog.companion-book[open] button",has_text="暂时")
        if later.count():later.first.click()
        page.wait_for_function("!__slime.inputLock")
        report=page.evaluate(SETUP)
        frames=[frame(page)]
        uv=page.evaluate("scorchQA.samples()")
        channel(page,2,2.8)
        page.evaluate("scorchQA.advance(7)")
        report['burnt']=page.evaluate('scorchQA.sample()')
        frames.append(frame(page))
        channel(page,1,12)
        page.evaluate("scorchQA.advance(2)")
        report['regrown']=page.evaluate('scorchQA.sample()')
        frames.append(frame(page))
        report['growthDataPreserved']=page.evaluate('scorchQA.same()')
        report['harvest']=page.evaluate('scorchQA.harvest()')
        report['luma']={key:[brightness(img,p) for img in frames] for key,p in uv.items()}
        report['bareSoil']=soil_sequence(page)
        report['shaderErrors']=page.evaluate("(__app.renderer.info.programs??[]).filter(p=>p.diagnostics?.runnable===false).map(p=>p.name)")
        report['errors']=errors
        browser.close()
    sheet_save(frames,['成熟番茄与田土','火焰熄灭后','复苏之风扫过后'],'small-magic-crops.jpg')
    (OUT/'small-magic-crops.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps(report,ensure_ascii=False),flush=True)
    assert report['plants'] and report['fruit'] and report['growthDataPreserved'] and report['harvest']>0
    assert report['burnt']['ash']>.8 and report['burnt']['fire']==0 and report['regrown']['ash']<.15
    for before,burnt,after in report['luma'].values():
        assert burnt < before*.75 and after > burnt*1.3,report['luma']
    before,burnt,after=report['bareSoil']['luma']
    assert burnt < before*.75 and after > burnt*1.3,report['bareSoil']
    assert not errors and not report['shaderErrors'], report

if __name__=='__main__':
    main()
