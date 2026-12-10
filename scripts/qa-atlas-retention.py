"""Print shortest strong retaining paths in a disposable profile. Never persist heap data."""
from playwright.sync_api import sync_playwright
from collections import deque
from array import array
import json,sys
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
 p=b.new_page(viewport=dict(width=960,height=600))
 p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,homeClockMinute:870,quality:'medium'}))")
 p.goto(sys.argv[1],wait_until='domcontentloaded')
 p.wait_for_function("window.__slime?.ready&&__game.state==='play'",timeout=220000)
 later=p.get_by_text('暂时不养',exact=True)
 if later.is_visible():later.click()
 e=p.evaluate
 e("""async()=>{const a=window.a=__game.atlas;a.book.open();a.book.v=3;a.book.paint();a.book.dialog.querySelector('.wa-card').click();const r=a.book.r;a.book.close();await a.go(r,r.points[0])}""")
 p.wait_for_timeout(1500)
 e("a.stage.atlasHeapMarker=true;a.stage.world.terrain.atlasTerrainMarker=true;a.frame.atlasFrameMarker=true;a.home()")
 p.wait_for_timeout(2600)
 session=p.context.new_cdp_session(p)
 chunks=[]
 session.on('HeapProfiler.addHeapSnapshotChunk',lambda event:chunks.append(event['chunk']))
 session.send('HeapProfiler.collectGarbage')
 session.send('HeapProfiler.takeHeapSnapshot',{'reportProgress':False})
 b.close()
 print('snapshot ready',flush=True)
 h=json.loads(''.join(chunks));chunks.clear()
 meta=h['snapshot']['meta'];n=h['nodes'];edges=h['edges'];strings=h['strings']
 size=len(meta['node_fields']);step=len(meta['edge_fields']);count=len(n)//size
 names=meta['edge_types'][0];starts=array('I',[0])
 for i in range(4,len(n),size):starts.append(starts[-1]+n[i]*step)
 seen=array('i',[-1])*count;via=array('i',[-1])*count;seen[0]=0;q=deque([0])
 while q:
  i=q.popleft()
  for j in range(starts[i],starts[i+1],step):
   kind=names[edges[j]];k=edges[j+2]//size
   if kind=='weak':continue
   if kind=='property' and strings[edges[j+1]] in ('atlasHeapMarker','atlasTerrainMarker','atlasFrameMarker'):
    path=[strings[edges[j+1]]];u=i
    while u:
     z=via[u];t=names[edges[z]]
     label=str(edges[z+1]) if t in ('element','hidden') else strings[edges[z+1]]
     path.append(label[:90]+' ('+strings[n[u*size+1]][:45]+')')
     u=seen[u]
    print(' <- '.join(path),flush=True)
   if seen[k]<0:seen[k]=i;via[k]=j;q.append(k)
