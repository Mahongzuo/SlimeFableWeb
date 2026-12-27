"""Photograph the forty released atlas environments using their actual Three.js camera presets."""
from record import *
import math
data=[]
for f in Path('src/world-atlas/series/world-slices').glob('vol0*-*/regions/*/region.ts'):
 data.append(json.JSONDecoder().raw_decode('{'+f.read_text(encoding='utf8').split('...{',1)[1])[0])
data.sort(key=lambda x:(x['n'],x['i']))
assert len(data)==40
(OUT/'regions.json').write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf8')
def go():
 server=DistServer()
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(channel='chrome',headless=True,args=CHROME_ARGS)
   for n in map(int,sys.argv[1:] or range(1,6)):
    p=b.new_page(viewport=dict(width=1920,height=1080))
    p.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()')
    p.on('pageerror',lambda e:print('ERR',str(e)[:180],flush=True))
    p.route('**/reel.html',lambda r:r.fulfill(body='<style>*{margin:0}</style><iframe style="border:0;width:1920px;height:1080px"></iframe>',content_type='text/html'))
    p.goto(server.base+'/reel.html')
    p.evaluate("""async n=>{const m=await import('/atlas/vol'+n+'.js');window.st=await m.mount(document.querySelector('iframe'),false)}""",n)
    frame=p.frames[1]
    frame.evaluate("""()=>{window.jpg=document.createElement('canvas');jpg.width=1920;jpg.height=1080;window.g=jpg.getContext('2d',{alpha:false});window.recordView=(d,t)=>{
     const [x,y,z]=d.eye,[u,v,w]=d.target;
     const alpha=(t-.46)*(d.i%2?-.24:.24),scale=1.03-.22*t,c=Math.cos(alpha),s=Math.sin(alpha);
     const pos=[u+scale*(c*(x-u)-s*(z-w)),y+(v-y)*t*.18,w+scale*(s*(x-u)+c*(z-w))];
     window.debugView({w:d.i,p:pos,l:d.target,t:20+t*2.6,fov:51-t*3});
     g.drawImage(document.querySelector('#c'),0,0,1920,1080);
     return jpg.toDataURL('image/jpeg',.94).split(',')[1]}}""")
    for d in data[(n-1)*8:n*8]:
     dest=OUT/('atlas-'+str(n)+str(d['i'])+'.mp4')
     if dest.exists():continue
     temp=dest.with_suffix('.part.mp4')
     proc=subprocess.Popen(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','-','-pix_fmt','yuv420p','-an','-c:v','h264_nvenc','-preset','p4','-rc','constqp','-qp','13','-g','30',str(temp)],stdin=subprocess.PIPE)
     start=time.time()
     frame.evaluate("d=>{recordView(d,0)}",d)
     for i in range(78):
      raw=base64.b64decode(frame.evaluate("([d,t])=>recordView(d,t)",[d,i/77]))
      if i in [0,39,77]: (OUT/(dest.stem+'-'+str(round(i/38.5))+'.jpg')).write_bytes(raw)
      assert len(raw)>40000,len(raw)
      proc.stdin.write(raw)
     proc.stdin.close()
     assert proc.wait()==0
     temp.replace(dest)
     print(n,d['i'],d['zh'],round(time.time()-start,1),flush=True)
    p.close()
   b.close()
 finally:server.close()
go()
