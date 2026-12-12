"""Crop numbered nine-person sheets and fit portrait heads using the shared atlas baker."""
import argparse, importlib.util, json, sys
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
assets = root / "content/workshops"
people = json.loads((assets / "people.json").read_text("utf-8"))
parser = argparse.ArgumentParser()
parser.add_argument("--sheets", nargs="*", type=int, default=list(range(16)))
args = parser.parse_args()
ids = []
for i in args.sheets:
    sheet = assets / "portraits" / ("sheet-%02d.webp" % i)
    if not sheet.exists():
        continue
    im = Image.open(sheet)
    w, h = im.size
    for j, person in enumerate(people[i*9:i*9+9]):
        x, y = j % 3, j // 3
        key = person["id"]
        im.crop((round(x*w/3),round(y*h/3),round((x+1)*w/3),round((y+1)*h/3))).save(sheet.parent / (key+".webp"), quality=94)
        ids.append(key)
if ids:
    source = root / "scripts/bake-atlas-people-heads.py"
    spec = importlib.util.spec_from_file_location("atlas_head_baker", source)
    baker = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(baker)
    baker.ROOT = assets
    sys.argv = [str(source), "--remaining", *ids]
    baker.main()
