"""Pair original and production renders without modifying their colour or exposure."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
out=Path(__file__).resolve().parents[1]/'qa/evidence'
font=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',21)
for site,name in [('atlantis','亚特兰蒂斯'),('four-harbors','四津岛')]:
    w,h=720,405
    sheet=Image.new('RGB',(2*w,4*(h+38)),(33,37,39));labels=ImageDraw.Draw(sheet)
    for j,(view,title) in enumerate([('overview','远景'),('landmark','地标'),('detail','材质近景'),('shore','上岸视角')]):
        for i,(version,suffix,label) in enumerate([('original','png','原作'),('medium','jpg','凝露港 · 中画质')]):
            image=Image.open(out/f'outer-islands-{site}-{version}-{view}.{suffix}')
            assert max(a-b for b,a in image.getextrema())>60, image.filename
            sheet.paste(image.resize((w,h),Image.Resampling.LANCZOS),(i*w,j*(h+38)+38))
            labels.text((i*w+12,j*(h+38)+4),f'{name} · {title}   {label}',font=font,fill='white')
    sheet.save(out/f'outer-islands-{site}-comparison.jpg',quality=94,subsampling=0)
    if site=='four-harbors':
        sheet.crop((0,h+38,2*w,3*(h+38))).save(out/'outer-islands-four-harbors-materials.jpg',quality=94,subsampling=0)

