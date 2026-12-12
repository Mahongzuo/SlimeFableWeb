from pathlib import Path
import sys,json,base64,threading,http.server,functools,subprocess
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[2]
out=root/'qa/evidence/living-world'
side=sys.argv[1]
assert side in ['before','after']
folder=out/side
folder.mkdir(exist_ok=True,parents=True)
code=(root/'src/themes/defense.ts').read_text('utf8')
# Isolate the actual instance renderer from the game bootstrap and DOM.
(out/'stamps.ts').write_text("import * as T from 'three'\n"+code[code.index('const CW='):code.index('export function defenseCellWorld')]+code[code.index('type Shape='):code.index('function towerBody')]+code[code.index('function interference'):code.index('function signalEffects')]+'\nexport {Stamps,interference}', 'utf8')
# Rebuild the original geometry in isolation. Never replace the archived bundles.
baseline=side=='before'
source=root/'scripts/living-world/survey.ts'
if baseline:
 import re
 code=source.read_text('utf8').replace("'./more'","'../../../scripts/living-world/more'").replace("'./courtyard'","'../../../scripts/living-world/courtyard'").replace("'../../src/","'../../../src/").replace("'../../content/","'../../../content/")
 for name in ['home/ecology/models','star/specimen','home/people/model','themes/battle-rig']:
  file=Path('src')/(name+'.ts')
  previous=subprocess.check_output(['git','show','773f2daa:'+file.as_posix()],cwd=root).decode('utf8')
  previous=previous.replace("from './","from '../../../"+file.parent.as_posix()+"/").replace("from '../animal-navigation'","from '../../../src/home/animal-navigation'")
  (out/(file.stem+'.ts')).write_text(previous,'utf8')
  code=code.replace("'../../../src/"+name+"'","'./"+file.stem+"'")
 source=out/'reference.ts'
 source.write_text(code,'utf8')
if '--reuse' not in sys.argv:
 subprocess.run(['node','node_modules/esbuild/bin/esbuild',str(source),'--bundle','--platform=browser','--format=iife','--loader:.webp=dataurl','--loader:.gz=dataurl','--outfile='+str(folder/'survey.js')],check=True)
class Files(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path=='/favicon.ico':self.send_response(204);self.end_headers();return
  if self.path=='/':
   self.send_response(200);self.send_header('Content-Type','text/html;charset=utf-8');self.end_headers();self.wfile.write(b'<meta charset="UTF-8"><script src="/survey.js"></script>');return
  super().do_GET()
 def translate_path(self,path):
  if path=='/survey.js':return str(folder/'survey.js')
  return super().translate_path(path)
sv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Files,directory=str(root/'public')))
threading.Thread(target=sv.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
 p=b.new_page()
 p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
 p.on('pageerror',lambda e:print('ERROR',e,flush=True))
 p.on('console',lambda m:print(m.text[:500],flush=True) if m.type=='error' else None)
 p.goto('http://127.0.0.1:'+str(sv.server_port))
 if baseline:
  p.evaluate('window.baseline=true')
  p.evaluate('window.newRenderer=window.render;window.refRows=window.rows')
  p.add_script_tag(content=(out/'round1-before/survey.js').read_text('utf8'))
  p.evaluate('window.refRows.splice(317,125,...window.rows.slice(317,442));window.render=window.newRenderer;window.rows=window.refRows')
 rows=json.loads((folder/'stats.json').read_text('utf8'))
 ids=range(len(rows)) if len(sys.argv)<3 or not sys.argv[2][0].isdigit() else [int(x) for x in sys.argv[2].split(',')]
 for i in ids:
  if baseline and 300<=i<310:continue # Only original stills exist for these ten.
  if '--motion' not in sys.argv:
   obj=p.evaluate('i=>render(i)',i)
   info=obj['info']
   assert info['id']==rows[i]['id']
   if baseline and not 200<=i<290 and info['faces']!=rows[i]['faces']:
    print('geometry mismatch',i,info['faces'],rows[i]['faces'],flush=True)
    continue
   for j,data in enumerate(obj['shots']):(folder/f'{i}-{j}.webp').write_bytes(base64.b64decode(data))
   rows[i]=info
  if not baseline and '--stills' not in sys.argv:
   data=p.evaluate('i=>motion(i)',i)
   (folder/f'{i}-motion.webp').write_bytes(base64.b64decode(data))
  if i%25==0:print('Captured',i,flush=True)
 (folder/'stats.json').write_text(json.dumps(rows,ensure_ascii=False,indent=1),'utf8')
 b.close()
 sv.shutdown()
