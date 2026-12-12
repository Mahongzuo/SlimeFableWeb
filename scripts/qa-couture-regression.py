"""Run existing headless suites without replacing their previous evidence."""
from pathlib import Path
import sys
suite=sys.argv.pop(1)
entry=Path('scripts')/('qa-'+suite+'.py')
dest='qa/evidence/atlas-couture/'+suite
Path(dest).mkdir(parents=True,exist_ok=True)
text=entry.read_text('utf8')
old={'atlas-city-traffic':'china-city-play','atlas-us':'us-city-play',
     'atlas-people':'atlas-people','living-workshops':'living-workshops',
     'atlas-pedestrians':'world-atlas/pedestrians'}[suite]
assert 'requestPointerLock=()=>Promise.resolve()' in text and 'headless=True' in text
assert ('qa/evidence/'+old) in text
import os
text=text.replace('qa/evidence/'+old,dest).replace('http://127.0.0.1:5180/',os.environ.get('ATLAS_BASE','http://127.0.0.1:5180/'))
exec(compile(text,str(entry),'exec'),{'__file__':str(entry),'__name__':'__main__'})

