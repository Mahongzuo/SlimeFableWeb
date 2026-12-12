"""Render inventory thumbnails from the same PBR models and camera as the journal."""
import argparse,base64,io,json
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
options=argparse.ArgumentParser()
options.add_argument('--souvenirs',action='store_true')
souvenirs=options.parse_args().souvenirs
items=json.loads((root/'content/atlas-goods'/('keepsakes.json' if souvenirs else 'items.json')).read_text(encoding='utf-8'))
out=root/'qa/evidence/atlas-goods'
out.mkdir(parents=True,exist_ok=True)
target=root/'public/atlas-goods'
target.mkdir(parents=True,exist_ok=True)
sheet=Image.new('RGB',(1000,2000))
font=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',16)
pages={};stats=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    page=browser.new_page(viewport={'width':400,'height':400})
    page.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
    page.route('**/__goods_gallery',lambda r:r.fulfill(content_type='text/html',body='<canvas style="width:240px;height:200px"></canvas>'))
    page.goto('http://127.0.0.1:5294/__goods_gallery')
    page.evaluate("""async()=>{const {createSpecialtyViewer}=await import('/src/world-atlas/goods/viewer.ts');window.cv=document.querySelector('canvas');window.view=createSpecialtyViewer(cv,true)}""")
    for i,item in enumerate(items):
        triangles,data=page.evaluate("item=>[view.set(item),cv.toDataURL('image/png').split(',')[1]]",item)
        pic=Image.open(io.BytesIO(base64.b64decode(data))).convert('RGB')
        sheet.paste(pic.crop((20,0,220,200)).resize((100,100),Image.Resampling.LANCZOS),((i%10)*100,(i//10)*100))
        volume=i//40;pagepic=pages.setdefault(volume,Image.new('RGB',(1000,8*183),'#f4efe3'))
        x,y=i%5*200,(i%40//5)*183
        pagepic.paste(pic.resize((200,154),Image.Resampling.LANCZOS),(x,y))
        ImageDraw.Draw(pagepic).text((x+5,y+157),item['zh'],fill='#342b24',font=font)
        stats.append({'id':item['id'],'triangles':triangles})
    page.evaluate("view.dispose()");browser.close()
sheet.save(target/('keepsakes.webp' if souvenirs else 'servings.webp'),quality=88,method=6)
for k,pic in pages.items():pic.save(out/(('keepsakes-' if souvenirs else 'models-')+str(k+1)+'.jpg'),quality=89)
(out/('keepsake-geometry.json' if souvenirs else 'geometry.json')).write_text(json.dumps(stats,indent=2),encoding='utf-8')
print('Rendered',len(stats),'models')
