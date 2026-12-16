# Same practice area, camera and attack schedule with independent saves.
from play import *
import statistics,subprocess
base=Path('.cache/resonance/base-'+subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()[:10])
assert (base/'index.html').is_file()
def check(b,old):
 p=launch(b,baseline=base if old else None)
 p.evaluate('''()=>{const t=s.combat.targets[0], [x,y,z]=t.position;
    t.health=t.maxHealth=1e7;s.teleport([x,s.world.support(x,z+1.1,y+1,true)??y,z+1.1]);
    s.setElement(1,true);s.arm=4.6;s.yaw=0;s.pitch=.2;
    s.forward=[0,0,-1];s.battleAim={target:t,hard:true,denied:()=>{}};
    window.measure=async(mode,ms)=>{
      const times=[],calls=[],memory=[];
      let next=0,start=performance.now(),last=start;
      if(mode==='burst'){s.setElement(3,true);s.skills.addEnergy(100);s.pressUltimate()}
      do{
        const now=performance.now(),age=now-start;
        if(mode!=='idle'&&age>=next){s.attack();next+=180}
        if(age>700){times.push(now-last);calls.push(a.renderer.info.render.calls);memory.push([a.renderer.info.memory.geometries,a.renderer.info.memory.textures]);}
        last=now;await new Promise(requestAnimationFrame)
      }while(last-start<ms);
      if(mode==='burst')s.releaseUltimate();
      return {times,calls,memory,hits:t.hits,vertices:s.latest.count};
    }
 }''')
 p.wait_for_timeout(2500)
 rows={}
 for name in ['idle','combo','burst']:
    data=p.evaluate("name=>measure(name,5500)",name)
    data['fps']=round(1000/statistics.median(data['times']),2)
    rows[name]=data
    print('before' if old else 'after',name,data['fps'],data['hits'],data['vertices'],flush=True)
 p.context.close()
 return rows
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle'])
 result={}
 for key in ['before','after']:
    result[key]=check(b,key=='before')
    (out/'perf.json').write_text(json.dumps(result))
 b.close()
