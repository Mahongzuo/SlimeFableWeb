"""Cross-check each final run against the calendar. Keep logs and screenshots local."""
from pathlib import Path
import json,re
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence/january-overhaul'
def read(name):
 return (out/(name+'.log')).read_text(encoding='utf8')
rows=json.loads((root/'docs/level-catalog.json').read_text(encoding='utf8'))['days']
all_ids={m['id'] for day,r in rows.items() if day.startswith('01') for m in r['chapters']+r['dailyModes']}
proof={}
for name in ['markers','dials','first','polish-play']:
 for id in re.findall(r'^(01\d\d-[a-z0-9]+) WON',read(name),re.M):
  proof[id]=name+'.log'
for name in ['modes','late-defense','late-match','early-modes']:
 data=read(name)
 assert 'FAIL' not in data
 for line in data.splitlines():
  if '-daily-wins' in line and "'got': [" in line and "'got': []" not in line:
   proof[line.split()[0]]=name+'.log'
for i in range(102,111):
 day=f'{i:04}'
 assert 'daily passed' in read(day+'-cast')
 proof[day+'-skirmish']=day+'-cast.log'
for name,id in [('seal','0101-1864'),('book','0101-1823'),('skirmish','0101-skirmish'),('rpg','0101-rpg')]:
 assert name+' 0' in read('first-retry')
 proof[id]='first-retry.log'
assert len(all_ids)==190 and set(proof)==all_ids,(len(proof),all_ids-set(proof),set(proof)-all_ids)
assert set(re.findall(r'^([^ ]+) ok$',read('release'),re.M))==all_ids
assert len(read('field-scenes').splitlines())==113 and 'FAIL' not in read('field-scenes')
for id in all_ids:
 assert json.loads((out/(id+'.json')).read_text(encoding='utf8'))['particles']>0
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True)
 p=b.new_page()
 p.goto((out/'index.html').as_uri())
 assert p.locator('article').count()==190
 for link in p.locator('a').evaluate_all("links=>links.map(a=>a.getAttribute('href'))"):
  if link.endswith('.jpg'):assert (out/link).exists(),link
 p.evaluate("async()=>Promise.all(Array.from(document.images,i=>{i.loading='eager';return i.decode()}))")
 p.locator('#old').check()
 assert p.locator('article:visible').count()==11
 p.locator('button').click()
 p.locator('#day').select_option('0116')
 p.locator('#gate').select_option('2')
 assert '0116-1605' in p.locator('article:visible').inner_text()
 for url in ['?date=0116','level.html?id=0130-rpg']:
  assert p.request.get('http://127.0.0.1:5180/'+url).ok
 b.close()
(out/'verified.json').write_text(json.dumps(proof,sort_keys=True,indent=2),encoding='utf8')
print('Verified 190 unique completions, 190 browser entry checks, gallery and local preview.')
