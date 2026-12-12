"""Use the release harness with a separate browser, locked clock and fixed waypoints."""
import sys
from pathlib import Path
source=(Path(__file__).resolve().parents[1]/'qa-glass-isles.py').read_text('utf8')
source=source.split('    page=inspection_page(server)')[0].replace("else 'glass-isles')","else 'living-world')").replace('g.ui.setImmersive(true,false)','g.ui.setImmersive(false,false)')
source=source.replace('root=Path(__file__).resolve().parents[1]','root=Path(__file__).resolve().parents[2]')
source+="""
    import subprocess
    phase=sys.argv[1]
    page=inspection_page(server)
    video='--video' in sys.argv
    if video:
        pipe=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-r','20','-i','-','-pix_fmt','yuv420p','-vcodec','libx264','-preset','fast','-crf','17','-movflags','+faststart',str(out/'route.mp4')],stdin=subprocess.PIPE)
    records=[]
    for key,view in [('crystal-palace',[4,3.2,92,0,2.1,77]),('cliff-house',[6,3,91,3,2.2,75])]:
        print(page.evaluate('id=>enter(id)',key),flush=True)
        page.wait_for_function("site.build && (m.id!=='crystal-palace'||site.build.root.userData.palaceReady)&&site.build.root.userData.gardenReady!==false&&site.build.root.userData.headlandReady!==false")
        page.wait_for_timeout(1600)
        page.evaluate("()=>{a.director.mode='clear';a.director.weather.cover=0;a.director.weather.snow=0}")
        (out/(phase+'-'+key+'.jpg')).write_bytes(base64.b64decode(page.evaluate('v=>shot(v)',view)))
        if video:
            for v in [view,([-83.33,3.04,26.15,-82.72,2.58,25.18] if key=='crystal-palace' else [-112.12,1.2,4.86,-114,.62,4])]:
                page.evaluate('v=>{s.teleport(move(v[3]+1.7,v[4],v[5]+3.6));shot(v)}',v)
                for j in range(62):
                    data=page.evaluate('''([v,j])=>{const q=j/61;eye=move(v[0]+q*(v[3]-v[0])*.45,v[1]+q*.17,v[2]+q*(v[5]-v[2])*.45);a.step(.05);return a.renderer.domElement.toDataURL("image/jpeg",.94).split(",")[1]}''',[v,j])
                    pipe.stdin.write(base64.b64decode(data))
        else:
            for level in ['low','medium','high','ultra']:
                row=page.evaluate('''async level=>{
                  g.graphics.set(level)
                  const waits=[],calls=[]
                  for(let i=0;i<104;i++){
                    await new Promise(done=>requestAnimationFrame(done))
                    const t=performance.now()
                    frame()
                    if(i>=32){calls.push(a.renderer.info.render.calls);waits.push(performance.now()-t)}
                  }
                  waits.sort((a,b)=>a-b)
                  return {level,p95:waits[68],median:waits[36],calls:Math.max(...calls),width:a.renderer.domElement.width,samples:waits}
                }''',level)
                row['area']=key;records.append(row)
                print(key,level,row['p95'],flush=True)
                (out/(phase+'-times.json')).write_text(json.dumps(records),'utf8')
        page.evaluate('()=>{eye=null;o.enterGate(false);frame()}')
    if video:
        pipe.stdin.close();assert pipe.wait()==0
    assert not errors,errors[:2]
    browser.close()
"""
exec(compile(source,'living-world-route','exec'))

