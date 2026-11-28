"""Compare identical views of the pool deck with and without the slime trail."""
import argparse
from io import BytesIO
from pathlib import Path
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

def check(browser, base, out):
    ctx=browser.new_context(viewport={'width':960,'height':620})
    ctx.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
    p=ctx.new_page()
    p.on('console',lambda m: print(m.text[:1800],flush=True) if m.type=='error' else None)
    p.goto(base,wait_until='domcontentloaded')
    p.wait_for_function("window.__game?.state==='play'&&__slime.ready",timeout=150000)
    close=p.locator('dialog[open] [data-action=close]')
    if close.count():close.first.click()
    p.keyboard.press('F3')
    data=p.evaluate("""async()=>{const g=__game,a=g.app,s=g.slime,T=a.ctx.THREE,r=a.renderer;await g.sportsPark.ready;
      r.setAnimationLoop(null);g.graphics.set('medium');a.director.setTime(820);a.director.mode='clear';__homeCalib.setInstantExposure(true);
      const c=g.sportsPark.courts.find(c=>c.sport==='swim'),x=c.x-15.3,z=c.z+3;
      s.teleport([x,c.y+.08,z]);s.yaw=0;s.keys.clear();s.element=1;
      const camera=()=>{a.camera.position.set(x-5.2,c.y+2.35,z-5.7);a.camera.lookAt(x,c.y+.16,z-2.9);a.camera.updateMatrixWorld();};
      a.ctx.onUpdate(camera);const trail=s.decals,initial=trail.stamps,contacts=[];
      const render=a.pipeline.render.bind(a.pipeline);let args;a.pipeline.render=(...v)=>{args=v;return render(...v);};
      for(let i=0;i<85;i++){if(i===22)s.keys.add('KeyW');if(i===74)s.keys.clear();a.step(.032);
        // Let the worker return this contact surface before advancing the test clock.
        for(let wait=0;s.busy&&wait<120;wait++)await new Promise(resolve=>setTimeout(resolve,4));
        if(i>=22)for(const d of trail.contacts)if(d.id===0)contacts.push(d.center.slice());}
      const rt=trail.targets[trail.current],origin=trail.origin,buf=new Uint16Array(4);
      const texels=[];for(let dz=.4;dz<3.9;dz+=.25){
        const ix=Math.floor((x-origin[0])/16*rt.width),iy=Math.floor((z-dz-origin[1])/16*rt.height);
        if(ix<0||iy<0||ix>=rt.width||iy>=rt.height)continue;
        r.readRenderTargetPixels(rt,ix,iy,1,1,buf);texels.push(T.DataUtils.fromHalfFloat(buf[0]));}
      window.drawFilm=(on)=>{trail.mesh.visible=on;camera();render(0,...args.slice(1));};
      const model=a.scene.getObjectByName('SM_SW_Deck');model.updateWorldMatrix(true,true);
      const ray=new T.Raycaster(new T.Vector3(x,4,z-2),new T.Vector3(0,-1,0));ray.layers.enableAll();
      return {stamps:trail.stamps-initial,contacts:contacts.length,floor:contacts.at(-1)?.[1],tile:ray.intersectObject(model,true)[0]?.point.y,
        atlas:Math.max(0,...texels),dry:s.world.fluid(x,z)===null,wet:s.swimming,moved:z-s.position[2]};}""")
    print(data,flush=True)
    images=[]
    for on in [False,True]:
        p.evaluate('on=>drawFilm(on)',on)
        images.append(Image.open(BytesIO(p.screenshot())).convert('RGB'))
    delta=ImageChops.difference(*images).convert('L')
    changed=sum(delta.histogram()[10:]);print('changed pixels',changed,flush=True)
    images[1].save(out/'home-sports-verge-pool-trail.jpg',quality=90)
    assert data['dry'] and not data['wet'] and data['moved']>2 and data['stamps']>=4
    assert abs(data['tile']-data['floor'])<.025 and data['atlas']>.18 and changed>100,data
    ctx.close()
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--base',default='http://127.0.0.1:5180')
    parser.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'qa/evidence')
    args=parser.parse_args()
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
        check(b,args.base,args.out);b.close()
