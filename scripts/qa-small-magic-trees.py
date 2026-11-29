"""Capture one real woodland instance through ignition, crown burn, shattering and rewind."""
import argparse
from contextlib import nullcontext
import base64
import importlib.util
import io
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("magic_qa",ROOT/"scripts/qa-small-magic.py")
qa=importlib.util.module_from_spec(spec)
spec.loader.exec_module(qa)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--dir",type=Path,default=ROOT/"dist")
    parser.add_argument("--base",help="Running production preview URL")
    args=parser.parse_args()
    errors=[]
    with qa.home.sync_playwright() as pw,(nullcontext(args.base) if args.base else qa.home.serve(args.dir)) as base:
        browser=pw.chromium.launch(channel="chrome",headless=True,args=["--use-gl=angle","--enable-webgl","--ignore-gpu-blocklist","--enable-unsafe-swiftshader"])
        page=qa.home.new_home(browser,base,errors=errors)
        later=page.locator("dialog.companion-book[open] button",has_text="暂时")
        if later.count():later.first.click()
        page.wait_for_function("!__slime.inputLock")
        page.evaluate(qa.SETUP)
        tree=page.evaluate("""()=>{
          const q=magicQA, s=q.s, m=s.magic,T=s.T;
          m.channel(2,'start',0);m.channel(2,'cancel',0);
          const env=m.environment, wood=env.objects.filter(o=>o.kind==='tree' && o.parts.some(p=>p.leaf)&&o.point.x<-35&&o.point.z>40 && o.crown?.top>2 && o.crown.top<9 && !env.protected(o.point.x,o.point.z));
          const options=[];
          for(const o of wood){
            for(let a=0;a<6.28;a+=.55){
              const h=o.crown.top, p=o.point, dir=new T.Vector3(Math.cos(a),0,Math.sin(a));
              const eye=p.clone().addScaledVector(dir,h*1.45+.8);eye.y=p.y+h*.50;
              const target=p.clone().add(new T.Vector3(0,h*.47,0));
              const distance=eye.distanceTo(target);
              const ray=new T.Ray(eye,target.clone().sub(eye).normalize());
              if((s.world.cast(eye.toArray(),target.toArray(),.03)?.t??1)<.78)continue;
              let openness=8;
              for(const other of wood){if(o===other)continue;
                const c=other.point.clone().add(new T.Vector3(0,(other.crown?.top??3)*.6,0));
                const along=c.clone().sub(eye).dot(ray.direction);
                if(along>0&&along<distance-.5)openness=Math.min(openness,ray.distanceToPoint(c)-(other.crown?.radius??1.5));
              }
              const score=openness-Math.hypot(p.x+85,p.z-104)*.07-Math.abs(h-4)*.35;
              options.push({o,eye,target,dir,score});
            }
          }
          options.sort((a,b)=>b.score-a.score);if(!options.length)throw Error('No exposed native tree');
          const {o,eye,target,dir}=options[0],p=o.point;
          const stand=p.clone().addScaledVector(dir,2.2);stand.y=(s.world.terrain(stand.x,stand.z)??p.y)+.04;
          s.teleport(stand.toArray());s.position=stand.toArray();s.forward=dir.clone().negate().toArray();
          q.showView=()=>q.look(eye,target);
          const aim=()=>q.look(stand.clone().addScaledVector(dir,1.6).add(new T.Vector3(0,1.8,0)),p.clone().add(new T.Vector3(0,.1,0)));
          const channel=(el,phase,steps)=>{
            s.setElement(el,true);q.pin=false;aim();
            if(phase==='start')m.channel(el,'start',0);
            for(let i=0;i<steps;i++){m.channel(el,'hold',1/30);m.update(1/30);}
            if(phase==='end')m.channel(el,'release',0);
          };
          const state=()=>{const leaf=o.parts.find(p=>p.leaf),c=new T.Color(),mat=new T.Matrix4();
            leaf.mesh.getColorAt(leaf.i,c);leaf.mesh.getMatrixAt(leaf.i,mat);
            return {burn:o.burn,heat:o.heat,broken:o.broken,leafRGB:c.toArray(),leafMatrix:mat.elements.slice(),shards:env.inspect(p.x,p.z).shards,flameCards:env.flames.count,recordedSeconds:env.history.length*.1};};
          window.treeQA={o,state,channel};
          return {root:p.toArray(),crown:o.crown,eye:eye.toArray(),target:target.toArray(),mesh:o.parts[0].mesh.name,instance:o.parts[0].i};
        }""")
        images=[];stages={}
        def capture(label):
            state=page.evaluate("treeQA.state()")
            stages[label]=state
            raw=base64.b64decode(page.evaluate("magicQA.frame()"))
            images.append((label,Image.open(io.BytesIO(raw)).convert("RGB")))
        capture("原生树冠")
        page.evaluate("treeQA.channel(2,'start',13)");capture("树脚引燃")
        page.evaluate("treeQA.channel(2,'end',92)");capture("火势上冠")
        page.evaluate("treeQA.channel(5,'start',28);treeQA.channel(5,'end',1);magicQA.step(.28)");capture("焦木断裂")
        page.evaluate("""()=>{const s=__slime;s.setElement(0,true);s.skills.reset();s.pressUltimate();s.releaseUltimate();s.pressUltimate();magicQA.step(6.8);s.releaseUltimate();s.pressUltimate();s.releaseUltimate();}""")
        page.evaluate("magicQA.step(1.)")
        capture("回拨复原")
        page.evaluate("treeQA.channel(2,'start',22);treeQA.channel(2,'end',1);magicQA.step(6.8)")
        capture("余火熄灭后的焦冠")
        failed=page.evaluate("(__app.renderer.info.programs??[]).filter(p=>p.diagnostics?.runnable===false).map(p=>p.name)")
        modules=page.evaluate("Array.from(document.querySelectorAll('script[type=module][src]'),s=>new URL(s.src).pathname)")
        report={"preview":base,"modules":modules,"tree":tree,"stages":stages,"errors":errors,"failedShaders":failed}
        output=ROOT/"qa/evidence"
        (output/"small-magic-tree.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
        w,h=480,300
        sheet=Image.new("RGB",(3*w,2*(h+32)),"#192622")
        draw=ImageDraw.Draw(sheet);font=ImageFont.truetype("msyh.ttc",18)
        for i,(label,img) in enumerate(images):
            x=i%3*w;y=i//3*(h+32)
            sheet.paste(img.resize((w,h),Image.Resampling.LANCZOS),(x,y))
            draw.text((x+11,y+h+4),label,font=font,fill="#e7ede8")
        sheet.save(output/"small-magic-tree.jpg",quality=91)
        browser.close()
        assert not errors and not failed,report
        first,base,burnt,broken,restored,ash=stages.values()
        assert ash["burn"]>.92 and ash["heat"]<.18
        assert 0<base["burn"]<burnt["burn"] and burnt["burn"]>.52
        assert burnt["flameCards"]>base["flameCards"] and sum(burnt["leafRGB"])<sum(first["leafRGB"])*.8
        assert broken["broken"] and broken["shards"]>=2
        assert not restored["broken"] and restored["burn"]<.01 and restored["leafMatrix"]==first["leafMatrix"] and restored["leafRGB"]==first["leafRGB"]
        print(json.dumps(tree,ensure_ascii=False))

if __name__=="__main__":
    main()
