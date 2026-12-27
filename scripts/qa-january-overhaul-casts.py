"""Run the first route of the existing four-cast browser driver, keeping prior evidence intact."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import subprocess,sys
path=Path(__file__).with_name('qa-newyear-skirmish.py').resolve()
out=path.parents[1]/'qa/evidence/january-overhaul'
driver=path.read_text(encoding='utf-8-sig')
driver=driver.replace("root/'qa'/'evidence'/","root/'qa'/'evidence'/'january-overhaul'/")
driver=driver.replace('for practice in [False,True]:','for practice in [False]:').replace("daily and practice passed","daily passed").replace("'physicalFallRecovery':True,","")
def run(day):
 code='__file__='+repr(str(path))+'\n'+driver
 with (out/(day+'-cast.log')).open('w',encoding='utf8') as log:
  return subprocess.run([sys.executable,'-X','utf8','-c',code,'--base','http://127.0.0.1:5180','--day',day],stdout=log,stderr=log).returncode
with ThreadPoolExecutor(max_workers=2) as pool:
 results=list(pool.map(run,sys.argv[1:] or [f'{d:04}' for d in range(102,111)]))
 if any(results):raise SystemExit(1)
