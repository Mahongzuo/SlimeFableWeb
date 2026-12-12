"""Prepare the featured-cast contact print for the local acceptance report."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json
root=Path(__file__).resolve().parents[1];assets=root/"content/workshops"
rows=json.loads((assets/"people.json").read_text("utf-8"))
order=["garden","aquarium","lamps","roof","bridge","doll","photo","fossil"]
canvas=Image.new("RGB",(1000,548),"#e9e2d3");draw=ImageDraw.Draw(canvas)
font=ImageFont.truetype("C:/Windows/Fonts/msyh.ttc",17)
for i,key in enumerate(order):
    p=next(row for row in rows if row["work"]==key)
    im=Image.open(assets/"portraits"/(p["id"]+".webp")).convert("RGB")
    im.thumbnail((226,226));x=(i%4)*250+12;y=(i//4)*274+8
    canvas.paste(im,(x,y));draw.text((x,y+231),p["zh"],font=font,fill="#443c31")
canvas.save(root/"qa/evidence/living-workshops/featured-portraits.jpg",quality=89)
