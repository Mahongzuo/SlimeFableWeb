"""Run the original walk regression with its own evidence folder."""
from pathlib import Path
import os,sys
os.environ.setdefault("HOUSE_URL","http://127.0.0.1:5180/")
source=Path(__file__).with_name('qa-living-homes.py')
program=source.read_text(encoding="utf-8").replace("qa/evidence/living-homes","qa/evidence/build-upgrade/legacy")
sys.argv.append('--walk')
exec(compile(program,str(source),'exec'))
