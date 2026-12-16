"""Stress the wings and tails on a fixed production island with the live combat director."""
import sys,json
from pathlib import Path
sys.path.insert(0,'scripts/resonance')
if len(sys.argv)<2:sys.argv.append('all')
from play import launch,sync_playwright

base=Path('qa/evidence/encounter')
out=base/'contact'
out.mkdir(exist_ok=True)
probe=Path('scripts/invasion/contact.js').read_text('utf8')
broods=json.loads(Path('src/invasion/catalogue.ts').read_text('utf8').split('broods=')[1].split(' as const')[0])
priority=['mantis','jinan','crystal-palace','cliff-house','beijing','whale','coral','mexico','thailand','brazil','china','salt','io','jupiter','new-york','new-zealand','peru','aegean','tidalhydra','eboncrest','snowwolf']
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle'])
    p=launch(b)
    e=p.evaluate
    p.wait_for_function("w.place==='home'&&w.arena?.center.some(x=>x!==0)")
    e("""()=>{const [x,y,z]=w.arena.center;
      s.teleport([x,s.world.support(x,z+3,y+1,true)??y,z+3]);w.check=0;
      s.yaw=0;s.pitch=.34;s.arm=8}""")
    p.wait_for_function('w.pack&&w.canAct&&w.pack.units.every(u=>u.actor.model)')
    e("()=>{a.renderer.setAnimationLoop(null);window.Pack=w.pack.constructor}")
    if sys.argv[1]=='--reel':
        import subprocess
        p.set_viewport_size({'width':1280,'height':720})
        e("()=>{a.renderer.setPixelRatio(1);a.director.setTime(980);g.ui.dismissKeysHint()}")
        stream=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-framerate','25','-vcodec','mjpeg','-i','pipe:0','-vcodec','libx264','-pix_fmt','yuv420p','-crf','17','-movflags','+faststart',str(base/'close-combat.mp4')],stdin=subprocess.PIPE)
        try:
            for name in ['mantis','crystal-palace','jinan']:
                e("""async name=>{
                  w.clearFight();w.pack.dispose();w.arena.boss=name;w.pack=new Pack(w.arena);
                  await Promise.all(w.pack.units.map(u=>u.actor.ready));
                  const [x,y,z]=w.arena.center;
                  s.teleport([x,s.world.support(x,z+2.75,y+1,true)??y,z+2.75]);
                  s.yaw=0;s.arm=name==='jinan'?9:7.6;s.pitch=.37;
                  w.act();
                  for(const [i,u] of w.pack.units.entries()){
                    u.yaw=u.face=Math.atan2(x-u.p[0],z+2.75-u.p[2]);
                    u.cd=[.24,.61,1.05][i];
                  }
                }""",name)
                for i in range(125):
                    if i==66:e("()=>{const m=w.pack.units[0];if(!m.spell)m.cast(2,[...s.position])}")
                    e("i=>{s.yaw=.29*Math.sin(i*.037);a.step(.04);a.renderer.getContext().finish()}",i)
                    frame=p.screenshot(type='jpeg',quality=91)
                    if i==48:(base/('reel-'+name+'.jpg')).write_bytes(frame)
                    stream.stdin.write(frame)
                print('reel',name,e("[w.phase,w.seconds,w.arena.boss,w.pack.units.map(u=>u.id)]"),flush=True)
                assert e("w.fighting&&w.arena.boss==='"+name+"'")
        finally:
            stream.stdin.close()
            assert stream.wait()==0
        b.close()
        sys.exit(0)
    for id in (priority if sys.argv[1]=='all' else sys.argv[1:]):
        if id not in broods:raise ValueError(id)
        names=[id,*broods[id]]
        hulls={name:json.loads((base/'hulls'/(name+'.json')).read_text()) for name in names}
        e("""async id=>{w.clearFight();w.pack.dispose();w.arena.boss=id;
          w.pack=new Pack(w.arena);await Promise.all(w.pack.units.map(u=>u.actor.ready))}""",id)
        for hz in ([24,60,120] if id in priority[:4] else [30]):
            e("()=>w.clearFight()")
            info=e(probe,dict(hulls=hulls,press=True,hz=hz,until=hz*10))
            (out/(id+'-'+str(hz)+'.json')).write_text(json.dumps(info))
            print(id,hz,round(info['min'],4),'at',info['nearest'],'unsafe',info['unsafe'],'oscillation',sum(d['flips']+d['rapid'] for d in info['stats']),flush=True)
    b.close()
