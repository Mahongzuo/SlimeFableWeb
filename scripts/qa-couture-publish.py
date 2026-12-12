"""Install a portable copy of the evidence browser alongside the isolated local preview."""
from pathlib import Path
from shutil import copyfile
import os
source=Path("qa/evidence/atlas-couture")
site=Path(os.environ["TEMP"])/"sf-couture-before-0946"/"final"/"lookbook"
assert (site.parent/'atlas/vol5.js').is_file()
for pattern in ('index.html','studio-*.jpg','before-*.jpg','final-*.jpg','atlas-people/*-scene.jpg','living-workshops/*.jpg','atlas-us/*-view-0.jpg','chicago-*.jpg'):
 for src in source.glob(pattern):
  target=site/src.relative_to(source)
  target.parent.mkdir(parents=True,exist_ok=True)
  copyfile(src,target)
print('Local gallery',site,len(list(site.rglob('*.jpg'))))

