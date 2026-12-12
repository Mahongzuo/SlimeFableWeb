# Keep the original route and touch driver intact. Only redirect the build and its evidence.
from pathlib import Path
import os
src=Path('scripts/qa-atlas-city-route.py').read_text(encoding='utf8')
exec(compile(src.replace('http://127.0.0.1:5180/',os.getenv('SHADOWS_BASE','http://127.0.0.1:5180/')).replace('qa/evidence/china-city-play','qa/evidence/china-shadows'),'<legacy route>','exec'))
