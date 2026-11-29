"""Use the source projects' still camera and the same poses as the in-game QA."""
import argparse,base64,json,re
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
out=root/'qa/evidence'
parser=argparse.ArgumentParser();parser.add_argument('--detail-only',action='store_true');parser.add_argument('--podium',action='store_true')
args=parser.parse_args();detail=args.detail_only
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-webgpu','--ignore-gpu-blocklist'])
    for id,folder in [('atlantis','atlantis'),('four-harbors','four-harbors-island')]:
        if args.podium and id!='atlantis':continue
        src=root.parent/'Gamedemo'/folder/'source'
        template=(src/'template.html').read_text(encoding='utf8')
        build=(src/'build.mjs').read_text(encoding='utf8')
        files=re.findall(r"'([\w-]+\.js)'",re.search(r'const FILES = \[(.*?)\];',build).group(1))+['dev.js']
        js='\n'.join((src/'src'/f).read_text(encoding='utf8') for f in files)
        html=template.replace('/*SCRIPT*/','(async()=>{'+js+'\n})().catch(e=>window.__err=String(e))')
        page=browser.new_page(viewport={'width':960,'height':540})
        page.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()')
        page.route('http://localhost:5187/reference*',lambda r:r.fulfill(status=200,content_type='text/html;charset=utf-8',body=html))
        page.goto('http://localhost:5187/reference?auto=1&lv=0&w=960&h=540',wait_until='domcontentloaded')
        page.wait_for_function('window.__ready||window.__err',timeout=150000)
        assert not page.evaluate('window.__err'),page.evaluate('window.__err')
        m=json.loads((root/'src/home/islands'/id/'placement.json').read_text())
        detail_view=[12,43,47,0,46,8] if id=='atlantis' else [54,56,63,0,54,0]
        views=[('detail',detail_view)] if detail else [('detail',detail_view),('overview',m['views'][0 if id=='atlantis' else 5]),('landmark',m['views'][3 if id=='atlantis' else 4]),('shore',([24,3,484,20,9,449] if id=='atlantis' else [477,2.9,-4.3,435,10,-4.3]))]
        if args.podium:views=[('podium-face',[27,28,96,15,28,56]),('podium-grazing',[23,21.35,72,36,22,59])]
        for label,v in views:
            img=page.evaluate("async v=>(await __shot({cam:v,time:18,frames:16}))[0]",v)
            (out/('outer-islands-'+id+'-original-'+label+'.png')).write_bytes(base64.b64decode(img.split(',')[1]))
        page.close()
    browser.close()

