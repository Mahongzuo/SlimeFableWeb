"""Label unretouched game captures at a common scale for visual review."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

out=Path(__file__).resolve().parents[1]/'qa/evidence'
font=ImageFont.truetype('msyh.ttc',23)

def grid(name,panels,width,height):
    bar=48
    sheet=Image.new('RGB',(width*2,(height+bar)*2),'#202824')
    draw=ImageDraw.Draw(sheet)
    for i,(file,label) in enumerate(panels):
        x=(i%2)*width
        y=(i//2)*(height+bar)
        with Image.open(out/file) as source:
            assert source.width*height==source.height*width,file
            sheet.paste(source.convert('RGB').resize((width,height),Image.Resampling.LANCZOS),(x,y+bar))
        draw.text((x+16,y+8),label,font=font,fill='#faf9ed',stroke_width=0)
    sheet.save(out/name,quality=94,subsampling=0)

grid('cangque-gate-four-views.jpg',[
    ('cangque-gate-original.png','原作  ·  固定西南日光'),
    ('cangque-gate-before.png','初次移植  ·  13:00'),
    ('cangque-gate-afternoon.png','本次还原  ·  16:00'),
    ('cangque-gate-port.png','本次还原  ·  13:00'),
],800,450)

grid('cangque-home-four-views.jpg',[
    ('cangque-home-noon-before.png','凝露港  ·  正午  ·  调整前'),
    ('cangque-home-noon-after.png','凝露港  ·  正午  ·  调整后'),
    ('cangque-home-midnight-before.png','凝露港  ·  午夜  ·  调整前'),
    ('cangque-home-midnight-after.png','凝露港  ·  午夜  ·  调整后'),
],700,420)

