"""Blender processes never touch pilot models. Each job owns one set of GLBs."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import sys,subprocess,time,os
root=Path(__file__).resolve().parents[2]
os.chdir(root)
ids=[r.split()[0] for r in Path('scripts/invasion/designs.txt').read_text('utf8').splitlines() if r and not r.startswith('#')]
ids.extend(r.split()[0] for r in Path('scripts/invasion/visitors.txt').read_text('utf8').splitlines() if r and not r.startswith('#'))
folder=Path('.cache/invasion-batch')
folder.mkdir(parents=True,exist_ok=True)
def generate(k):
    assert k in ids
    log=folder/(k+'.log')
    if not sys.argv[1:] and log.exists() and log.read_text('utf8',errors='replace').count('DONE '+k+' ')==(3 if not 76<=ids.index(k)<94 else 2):return True
    begin=time.monotonic()
    with log.open('w') as sink:
        proc=subprocess.run([r'D:\Program Files\Blender Foundation\Blender 5.2\blender.exe','--background','--factory-startup','--threads','2','--python-exit-code','1','--python','scripts/invasion/forge.py','--',k],stdout=sink,stderr=subprocess.STDOUT)
    print(k,proc.returncode,round(time.monotonic()-begin,2),flush=True)
    return proc.returncode==0
with ThreadPoolExecutor(7) as pool:
    results=list(pool.map(generate,sys.argv[1:] or ids))
if not all(results):sys.exit(1)
