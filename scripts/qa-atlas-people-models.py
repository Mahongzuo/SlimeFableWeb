"""Compare the real shared near meshes at two angles with their in-game portraits."""
import argparse
import base64
import io
import json
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
out=root/"qa/evidence/atlas-people/models"
out.mkdir(parents=True,exist_ok=True)
parser=argparse.ArgumentParser()
parser.add_argument("--base",default="http://127.0.0.1:5294/")
parser.add_argument("--region")
args=parser.parse_args()
roster=json.loads((root/"content/people/atlas/profiles.json").read_text(encoding="utf-8"))
font=ImageFont.truetype("C:/Windows/Fonts/msyh.ttc",16)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="chrome",headless=True,args=["--ignore-gpu-blocklist"])
    page=browser.new_page()
    page.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
    page.route("**/__atlas_people_meshes",lambda route:route.fulfill(content_type="text/html",body="<meta charset=utf-8>"))
    page.goto(args.base+"__atlas_people_meshes")
    page.evaluate("""async()=>{const T=await import('/node_modules/.vite/deps/three.js');
      const {atlasById,atlasActor,facialSurface}=await import('/content/people/atlas/index.ts');
      const {createPersonModel}=await import('/src/home/people/model.ts');
      const scene=new T.Scene(),light=new T.DirectionalLight(0xfff1df,1.7);
      scene.background=new T.Color(0xe5decd);light.position.set(-2,3,4);
      scene.add(light,new T.HemisphereLight(0xfff6e9,0xaaa098,1.55));
      const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
      renderer.setSize(220,230);const cam=new T.OrthographicCamera(-.5,.5,.5,-.5,.01,15);
      window.renderGuest=async(id)=>{const p=atlasById.get(id),face=await facialSurface(id);
        if(!face || face.color.length!==468)throw Error('missing fitted face '+id);
        const actor=atlasActor(p),model=createPersonModel(actor);scene.add(model.group);
        const time=performance.now();
        while(!model.group.getObjectByName('portrait-head-'+id)){
          if(performance.now()-time>60000)throw Error('Fitted head failed to load: '+id);
          await new Promise(r=>requestAnimationFrame(r));
        }
        model.pose('idle',1.85);
        const images=[];
        for(const [size,y,angle] of [[actor.look.height*1.15,actor.look.height*.51,0],[.46,actor.look.height*.913,0],[.46,actor.look.height*.913,.76]]){
          model.group.rotation.y=angle;cam.left=-size*.5*220/230;cam.right=-cam.left;cam.top=size/2;cam.bottom=-cam.top;
          cam.position.set(0,y+.01,3.2);cam.lookAt(0,y,0);cam.updateProjectionMatrix();renderer.render(scene,cam);
          images.push(renderer.domElement.toDataURL('image/png').split(',')[1]);
        }model.dispose();return images;};
    }""")
    for region in dict.fromkeys(p["region"] for p in roster):
        if args.region and region!=args.region:continue
        group=[p for p in roster if p["region"]==region]
        sheet=Image.new("RGB",(220*len(group),230*4+29),"#f1ecde");draw=ImageDraw.Draw(sheet)
        for i,p in enumerate(group):
            images=page.evaluate("id=>renderGuest(id)",p["id"])
            portrait=Image.open(root/"content/people/atlas/portraits"/(p["id"]+".webp")).convert("RGB")
            sheet.paste(portrait.resize((220,220),Image.Resampling.LANCZOS),(i*220,5))
            for j,image in enumerate(images):sheet.paste(Image.open(io.BytesIO(base64.b64decode(image))),(i*220,(j+1)*230))
            draw.text((i*220+7,924),p["zh"],fill="#262321",font=font)
        sheet.save(out/(region+".jpg"),quality=90)
        print(region,len(group),flush=True)
    browser.close()
