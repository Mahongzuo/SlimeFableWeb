from pathlib import Path
source=Path('scripts/qa-atlas-sign-joints.py').read_text('utf8')
exec(compile(source.replace('qa/evidence/atlas-sign-joints','qa/evidence/steam/waymarks/cities'),'qa-atlas-sign-joints.py','exec'))
