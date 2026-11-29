"""Capture the production player's home collision state for the offline navigation bake."""
import functools,http.server,tempfile,threading
from pathlib import Path
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
dst=Path(tempfile.gettempdir())/'slime-history-home-physics.json.gz'
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
    def do_POST(self):
        if self.path!='/snapshot':
            self.send_error(404)
            return
        with dst.open('wb') as f:f.write(self.rfile.read(int(self.headers['Content-Length'])))
        self.send_response(204);self.end_headers()
    def handle(self):
        try:super().handle()
        except (ConnectionResetError,ConnectionAbortedError,BrokenPipeError):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(root/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-webgpu','--ignore-gpu-blocklist'])
    p=b.new_page()
    p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'low'}));")
    p.goto('http://127.0.0.1:'+str(server.server_port),wait_until='domcontentloaded')
    p.wait_for_function("window.__game?.state==='play' && __slime.ready",timeout=180000)
    p.evaluate("""async()=>{const a=__app,g=__game,s=__slime;a.renderer.setAnimationLoop(null);await g.sportsPark.ready;
    g.syncHomeBoxes();g.historyMap.refreshSpots();
    const snapshot=JSON.stringify({world:s.world.definition,markers:g.historyMap.spots.filter(x=>x.island==='home')},(k,v)=>ArrayBuffer.isView(v)?Array.from(v):v);
    const gz=await new Response(new Blob([snapshot]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
    if(!(await fetch('/snapshot',{method:'POST',body:gz})).ok)throw Error('write failed');
    }""")
    b.close()
server.shutdown();print(dst,dst.stat().st_size)
