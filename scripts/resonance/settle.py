# Recheck the six holds after the preceding combo has fully recovered.
from play import *
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle'])
 p=launch(b)
 e=p.evaluate
 e('''()=>{const t=s.combat.targets[0], [x,y,z]=t.position;
   t.maxHealth=t.health=1e7;window.t=t;
   s.teleport([x,s.world.support(x,z+2.2,y+1,true)??y,z+2.2]);s.yaw=0;s.pitch=.22;s.arm=2.65;s.forward=[0,0,-1];
   s.battleAim={target:t,hard:true,denied:()=>{}};
   window.observeFor=async(seconds)=>{
    let start=s.elapsed,samples=[];
    while(s.elapsed-start<seconds&&samples.length<300){
      await new Promise(requestAnimationFrame);
      const mesh=s.renderer.geometry,n=mesh.drawRange.count,array=mesh.attributes.position.array;
      let lo=1e4,hi=-1e4;
      for(let j=1;j<n*3;j+=3){lo=Math.min(lo,array[j]);hi=Math.max(hi,array[j]);}
      samples.push([s.elapsed,hi-lo,n,s.received,s.renderer.material.uniforms.uCombatLight.value,s.magic.channelDuration,t.hits])
    }
    return samples;
   };
 }''')
 rows=[]
 for el in [5,1,0,2,3,4]:
    row=e('''async el=>{s.setElement(el,true);s.cancelMagicInput();
       const idle=await observeFor(.86);
       s.beginPrimary(777);
       const hold=await observeFor(1.64);
       s.endPrimary(777);
       const recovery=await observeFor(.88);
       return {el,idle,hold,recovery}
    }''',el)
    print('hold',el,*[(round(min(x[1] for x in row[k]),3),round(max(x[1] for x in row[k]),3),row[k][-1][3]-row[k][0][3]) for k in ['idle','hold','recovery']],flush=True)
    rows.append(row)
 (out/'holds.json').write_text(json.dumps(rows))
 b.close()
