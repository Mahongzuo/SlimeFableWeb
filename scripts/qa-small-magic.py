"""Headless production acceptance for the Small Magic port. No desktop input or pointer lock."""
import argparse
import base64
import importlib.util
import json
import subprocess
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "qa/evidence"
spec = importlib.util.spec_from_file_location("orchard_qa", ROOT / "scripts/qa-home-orchard.py")
home = importlib.util.module_from_spec(spec)
spec.loader.exec_module(home)

SETUP = """async () => {
  const s=__slime, a=__app;
  a.renderer.setAnimationLoop(null);
  a.renderer.setPixelRatio(.8);
  __homeCalib.setInstantExposure(true);
  const x=-86,z=102, y=s.world.terrain(x,z)??0;
  s.teleport([x,y+.05,z]); s.position=[x,y+.05,z]; s.forward=[0,0,-1]; s.yaw=0;
  const V=s.T.Vector3;
  const qa=window.magicQA={x,z,y,s,a,near:false,pin:false};
  qa.at=(dx,up,dz)=>new V(x+dx,(s.world.terrain(x+dx,z+dz)??y)+up,z+dz);
  qa.look=(eye,point)=>{a.camera.position.copy(eye);a.camera.lookAt(point);a.camera.updateMatrixWorld();};
  qa.castView=()=>qa.look(qa.at(0,1.4,2.1),qa.at(0,.1,-4.5));
  qa.showView=()=>qa.look(qa.near?qa.at(2,1.8,1.6):qa.at(4,3.0,3.6),qa.at(0,1.1,-3.2));
  a.ctx.onUpdate(()=>{if(qa.pin)qa.showView()});
  qa.frame=()=>{qa.pin=true;a.step(1/32);return a.renderer.domElement.toDataURL('image/jpeg',.86).split(',')[1];};
  qa.step=(seconds)=>{for(let i=0;i<Math.round(seconds*30);i++)s.magic.update(1/30)};
  qa.cast=(el)=>{qa.pin=false;s.setElement(el,true);s.skills.reset();qa.castView();return !!s.castSkill('Q')};
  const style=document.createElement('style');
  style.id='magic-qa-hud';style.textContent='body>div:not(:has(canvas)),body>aside,body>section,body>nav{visibility:hidden!important}';
  document.head.append(style);
  qa.pin=true;
  for(let i=0;i<12;i++){a.step(1/30);await new Promise(r=>setTimeout(r,15));}
  if(!s.latest?.count || !s.grounded) throw Error('史莱姆未在溪边落脚');
  return s.latest.count;
}"""


def picture(page, filename):
    filename.write_bytes(base64.b64decode(page.evaluate("magicQA.frame()")))


def cards(frames, destination, title):
    images = [Image.open(p).convert("RGB") for p in frames]
    w, h = 480, 300
    sheet = Image.new("RGB", (w*3, 2*(h+25)+38), "#18252b")
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.truetype("msyh.ttc", 16)
    draw.text((12,7), title, font=font, fill="white")
    for i, img in enumerate(images):
        x,y = (i%3)*w, 38+(i//3)*(h+25)
        sheet.paste(img.resize((w,h)),(x,y))
        draw.text((x+8,y+h+2), ("近景" if i>=3 else "游玩距离")+" · "+["起势","峰值","收尾"][i%3],font=font,fill="white")
    sheet.save(destination,quality=89)


def casts(page, tmp, report):
    examples = [(4,"hole","蚀界黑洞",[.4,1.55,2.4],5.2),
                (1,"twister","天穹龙卷",[.5,2.1,3.4],5.0),
                (2,"blast","天坠爆炎",[1.6,3.35,10.5],20.0)]
    seq = 0
    for el, slug, title, times, duration in examples:
        stills=[]
        for near in [False,True]:
            page.evaluate("v=>magicQA.near=v",near)
            page.evaluate("__slime.magic.endExploration()")
            assert page.evaluate("el=>magicQA.cast(el)",el), title
            captures=[round(t*8) for t in times]
            for frame in range(round(duration*8)+1):
                page.evaluate("for(let i=0;i<3;i++)__slime.magic.update(1/32)")
                path=tmp/f"f{seq:04}.jpg";picture(page,path);seq+=1
                if frame in captures: stills.append(path)
        cards(stills,OUT/f"small-magic-{slug}.jpg",title)
        report[slug] = {"samples":6,"vertices":page.evaluate("__slime.latest?.count")}
        print(title,flush=True)
    subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-y","-framerate","8","-i",str(tmp/"f%04d.jpg"),
                    "-frames:v",str(seq),"-c:v","libvpx-vp9","-b:v","0","-crf","34","-pix_fmt","yuv420p",str(OUT/"small-magic-casts.webm")],check=True)


def guide(page, report):
    page.evaluate("document.querySelector('#magic-qa-hud')?.remove();__slime.magic.cancel();__app.run()")
    for w,h,name in [(960,600,"guide"),(390,844,"portrait")]:
        page.set_viewport_size({"width":w,"height":h})
        if name == "guide": page.keyboard.press("F1")
        else: page.locator('.hud-buttons [data-act="guide"]').click(timeout=4500)
        page.wait_for_function("__game.state==='guide'")
        page.locator('[data-guide-sec="combat"]').click()
        for label in ["凝时回澜","天穹龙卷","天坠爆炎","万钧雷狱","蚀界黑洞","断界一线"]:
            row=page.locator("article.g-card li").filter(has_text=label).first
            row.scroll_into_view_if_needed();assert row.is_visible(),label
        page.screenshot(path=OUT/f"small-magic-{name}.jpg",quality=85)
        page.keyboard.press("F1");page.wait_for_function("__game.state==='play'")
        report[name]=True


def depth_check(page,report):
    """Read the actual production pass with a patterned background and a near silhouette."""
    metrics=page.evaluate("""()=>{
      const q=magicQA, actor=q.s, T=actor.T, r=q.a.renderer;
      actor.magic.cancel();q.cast(4);q.step(.6);q.frame();
      const pass=actor.magic.screen.page, n=64,w=n*n*4;
      const image=new Uint8Array(w),depth=new Uint8Array(w);
      for(let y=0;y<n;y++)for(let x=0;x<n;x++){
        const i=(y*n+x)*4,front=x>=31&&x<=37&&y>=10&&y<=54;
        image.set(front?[230,40,80,255]:[(x%7)*31,(y%9)*29,90,255],i);
        depth.set(front?[225,225,225,255]:[255,255,255,255],i);
      }
      const tex=new T.DataTexture(image,n,n),dep=new T.DataTexture(depth,n,n);
      const target=new T.WebGLRenderTarget(n,n,{depthBuffer:false});
      const cam=new T.PerspectiveCamera(60,1,.04,60),at=new T.Vector3(0,0,-5);
      cam.updateMatrixWorld();tex.needsUpdate=dep.needsUpdate=true;
      pass.white=pass.ink=pass.heat=pass.blaze=pass.doom=pass.rewind=0;pass.wave=9;
      pass.cleave(null);pass.shock(cam,at,0,0);
      const read=power=>{
        pass.hole(cam,at,.5,power,power*.3);
        pass.composite(tex,dep,n,n,target,1);
        const out=new Uint8Array(w);r.readRenderTargetPixels(target,0,0,n,n,out);return out;
      };
      const before=read(0),after=read(1);let foregroundDelta=0,backgroundPixelsChanged=0;
      for(let i=0;i<w;i+=4){
        const d=Math.max(...[0,1,2].map(k=>Math.abs(before[i+k]-after[i+k])));
        if(depth[i]<255)foregroundDelta=Math.max(foregroundDelta,d);
        else if(d>2)backgroundPixelsChanged++;
      }
      r.setRenderTarget(null);target.dispose();tex.dispose();dep.dispose();actor.magic.cancel();
      return {foregroundDelta,backgroundPixelsChanged};
    }""")
    assert metrics['foregroundDelta']<=1 and metrics['backgroundPixelsChanged']>100,metrics
    report['holeDepth']=metrics


def main():
    p=argparse.ArgumentParser();p.add_argument("--dir",type=Path,default=ROOT/"dist");p.add_argument("--base")
    p.add_argument("--only",choices=["casts","guide","world","depth"])
    args=p.parse_args(); errors=[]; report={}
    from contextlib import nullcontext
    with home.sync_playwright() as pw, (nullcontext(args.base) if args.base else home.serve(args.dir.resolve())) as base, tempfile.TemporaryDirectory() as tmp:
        browser=pw.chromium.launch(channel="chrome",headless=True,args=["--use-gl=angle","--enable-webgl","--ignore-gpu-blocklist","--enable-unsafe-swiftshader"])
        page=home.new_home(browser,base,errors=errors)
        later=page.locator("dialog.companion-book[open] button",has_text="暂时")
        if later.count():later.first.click()
        page.wait_for_function("!__slime.inputLock")
        report["vertices"]=page.evaluate(SETUP)
        try:
            if args.only in [None,"casts"]:casts(page,Path(tmp),report)
            if args.only in [None,"depth"]:depth_check(page,report)
            if args.only in [None,"world"]:world(page,report)
            if args.only in [None,"guide"]:guide(page,report)
            report["failedShaders"]=page.evaluate("(__app.renderer.info.programs??[]).filter(p=>p.diagnostics?.runnable===false).map(p=>p.name)")
            report["errors"]=errors
            assert not report["failedShaders"] and not errors,report
            report["build"]=page.evaluate("[...document.scripts].find(s=>s.type==='module'&&s.src.includes('/assets/'))?.src.split('/').pop()??'dev'")
            file=OUT/"small-magic-report.json"
            if args.only and file.exists():
                previous=json.loads(file.read_text(encoding="utf-8"))
                if previous.get('build',report["build"])==report["build"]:report={**previous,**report}
            file.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
        finally:
            browser.close()

def world(page, report):
    """Drive the actual channel and Q controllers at the creek; compare terrain/vegetation state."""
    page.evaluate("""() => {
      const q=magicQA,s=q.s,m=s.magic,V=s.T.Vector3;
      m.endExploration();
      s.setElement(1,true);m.channel(1,'start',0);
      const env=m.environment;
      const heights=(x,z)=>s.world.terrain(x,z)??0;
      const near=(x,z)=>Math.hypot(x+86,z-102);
      const cells=[];
      for(let x=-98;x<=-76;x++)for(let z=92;z<=114;z++){
        const t=env.inspect(x,z);if(t.cover>.5&&!t.water)cells.push([x,z])
      }
      cells.sort((a,b)=>near(...a)-near(...b));
      if(!cells.length)throw Error('松果林溪边未找到可燃野草');
      const grass=cells[0];
      const place=(x,z)=>{
        const pos=new V(x,heights(x,z)+.05,z+1.9);
        pos.y=heights(pos.x,pos.z)+.05;s.teleport(pos.toArray());s.position=pos.toArray();
        s.forward=[0,0,-1];s.yaw=0;return pos;
      };
      const aim=(x,z)=>{const p=place(x,z),to=new V(x,heights(x,z)+.035,z);
        q.look(p.clone().add(new V(0,1.8,1.5)),to);};
      const paint=(el,x,z,t)=>{
        s.setElement(el,true);aim(x,z);m.channel(el,'start',0);
        for(let i=0;i<Math.ceil(t*30);i++){
          m.channel(el,'hold',1/30);m.update(1/30)
        }
        m.channel(el,'release',0);m.update(1/30);
      };
      const view=(x,z,near=false)=>{
        q.showView=()=>q.look(new V(x+2.4,heights(x,z)+(near?1.0:2.4),z+3.5),new V(x,heights(x,z)+.25,z));
      };
      const objects=env.targets(),pitSites=[];
      for(let x=-84;x<=-60;x++)for(let z=99;z<=121;z++){
        const state=env.inspect(x,z),ground=heights(x,z);
        if(state.water || env.protected(x,z) || !env.softSoil(x,z,ground))continue;
        if(objects.some(o=>Math.hypot(o.x-x,o.z-z)<3.5))continue;
        const boxes=s.world.definition.boxes;
        if(boxes.some(b=>b.max[1]>ground+.4 &&
          Math.hypot(Math.max(0,b.min[0]-x,x-b.max[0]),Math.max(0,b.min[2]-z,z-b.max[2]))<3.8))continue;
        pitSites.push({x,z,cover:state.cover});
      }
      pitSites.sort((a,b)=>Math.hypot(a.x+72,a.z-110)-Math.hypot(b.x+72,b.z-110));
      if(!pitSites.length)throw Error('溪边找不到开阔软土');
      const pit=[pitSites[0].x,pitSites[0].z];
      window.wildQA={env,grass,pit,aim,paint,view,heights,place};
    }""")
    def sample():
        return page.evaluate("wildQA.env.inspect(...wildQA.grass)")
    before=sample()
    page.evaluate("wildQA.paint(2,...wildQA.grass,2.2);wildQA.view(...wildQA.grass)")
    burnt=sample()
    picture(page,OUT/"small-magic-forest.jpg")
    page.evaluate("wildQA.paint(0,...wildQA.grass,2)")
    chilled=sample()
    page.evaluate("wildQA.paint(1,...wildQA.grass,2.5)")
    green=sample()
    report["grass"]={"point":page.evaluate("wildQA.grass"),"before":before,"burnt":burnt,"chilled":chilled,"green":green}
    assert burnt["fire"]>before["fire"] or burnt["ash"]>before["ash"],report["grass"]
    assert chilled["frost"]>burnt["frost"] and green["ash"]<=chilled["ash"],report["grass"]

    report["crater"]=page.evaluate("""()=>{
      const w=wildQA,[x,z]=w.pit,h=w.heights(x,z);
      w.paint(5,x,z,1.1);w.view(x,z,true);
      return {point:w.pit,before:h,after:w.heights(x,z),...w.env.inspect(x,z)}
    }""")
    pit_views=Image.new("RGB",(1320,305),"#192622")
    draw=ImageDraw.Draw(pit_views)
    font=ImageFont.truetype("msyh.ttc",16)
    with tempfile.TemporaryDirectory() as directory:
        for i,(view,label) in enumerate([([1.7,2.5,2.4],"游玩距离"),([-1.9,.97,1.1],"坑沿斜看"),([.35,5.2,1.25],"高处俯看")]):
            page.evaluate("""([dx,up,dz])=>{
              const q=magicQA,w=wildQA,[x,z]=w.pit,V=q.s.T.Vector3;
              q.showView=()=>q.look(new V(x+dx,w.heights(x+dx,z+dz)+up,z+dz),new V(x,w.heights(x,z)+.12,z));
            }""",view)
            path=Path(directory)/f"pit-{i}.jpg";picture(page,path)
            with Image.open(path) as img:pit_views.paste(img.resize((440,275)),(i*440,30))
            draw.text((i*440+10,3),label,font=font,fill="white")
    pit_views.save(OUT/"small-magic-crater.jpg",quality=90)
    assert report["crater"]["after"]<report["crater"]["before"]-.03,report["crater"]
    report["rewind"]=page.evaluate("""()=>{
      const s=__slime,m=s.magic,w=wildQA,[x,z]=w.pit;
      s.setElement(0,true);s.skills.reset();s.pressUltimate();s.releaseUltimate();
      const atFreeze=s.skills.energy;s.pressUltimate();
      for(let i=0;i<130;i++)m.update(1/30);
      s.releaseUltimate();const after=w.heights(x,z),paused=m.timeMode;
      s.pressUltimate();s.releaseUltimate();
      return {after,paused,resumed:m.timeMode,energyAtFreeze:atFreeze,energyAfter:s.skills.energy}
    }""")
    assert report["rewind"]["paused"]=="frozen" and report["rewind"]["resumed"]=="idle"
    assert report["rewind"]["energyAtFreeze"]==report["rewind"]["energyAfter"]
    assert report["rewind"]["after"]>=report["crater"]["before"]-.03,report["rewind"]
    report["ice"]=page.evaluate("""()=>{
      const w=wildQA,s=__slime;
      for(let z=97;z<=110;z+=.5)for(let x=-91;x<=-77;x+=.5){
        if(!w.env.inspect(x,z).water)continue;
        w.paint(0,x,z,.8);
        const cell=w.env.inspect(x,z);
        if(cell.ice>0){w.view(x,z,true);return {x,z,...cell,support:s.world.support(x,z,100,true)};}
      }
      throw Error('松果林溪内冰未承重');
    }""")
    picture(page,OUT/"small-magic-ice.jpg")
    print("野外元素路线",flush=True)


if __name__=="__main__":
    main()
