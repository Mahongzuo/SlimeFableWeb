# Exercise the real character, renderer and skill runtime in an isolated training save.
from play import *
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle'])
 p=launch(b)
 e=p.evaluate
 e('''()=>{
    const [t,...rest]=s.combat.targets;window.t=t;t.health=t.maxHealth=1e7;
    for(const o of rest){o.health=0;o.respawnAt=Infinity}
    const [x,y,z]=t.position;
    window.reposition=()=>{
     s.teleport([x,s.world.support(x,z+1.45,y+1,true)??y,z+1.45]);s.forward=[0,0,-1];s.yaw=0;s.pitch=.18;s.arm=2.9;
     s.battleAim={target:t,hard:true,denied:()=>{}};t.aura=null;
    }
    window.sample=()=>{
     const g=s.renderer.geometry,v=g.attributes.position.array,count=Math.min(v.length/3,g.drawRange.count);
     let lo=1e5,hi=-1e5,volume=0;
     for(let i=0;i<count*3-8;i+=9){
      lo=Math.min(lo,v[i+1],v[i+4],v[i+7]);hi=Math.max(hi,v[i+1],v[i+4],v[i+7]);
      const ax=v[i]-x,ay=v[i+1]-y,az=v[i+2]-z,bx=v[i+3]-x,by=v[i+4]-y,bz=v[i+5]-z,cx=v[i+6]-x,cy=v[i+7]-y,cz=v[i+8]-z;
      volume+=ax*(by*cz-bz*cy)+ay*(bz*cx-bx*cz)+az*(bx*cy-by*cx);
     }
     return [s.elapsed,count,hi-lo,Math.abs(volume/6),s.renderer.material.uniforms.uCombatLight.value,t.hits,s.magic.channelDuration,s.combat.index]
    }
    window.framesFor=async(secs)=>{
      const start=s.elapsed,series=[];
      while(s.elapsed-start<secs&&series.length<280){await new Promise(requestAnimationFrame);series.push(sample())}
      return series;
    };
    reposition()
 }''')
 p.wait_for_timeout(500)
 p.mouse.click(470,250);p.wait_for_timeout(670)
 start(p)
 series=[]
 for el in [1,0,5,2,3,4]:
    e('el=>{s.cancelMagicInput();s.setElement(el,true);reposition();s.skills.restore({energy:100,switchCd:0,cooldowns:[]});s.combat.index=-1}',el)
    e('framesFor(.26)')
    for move in ['one','two','three','four','hold','E','R','Q']:
        row=e('''async move=>{
          const hp=t.health,initial=s.combat.index;
          let accepted=true;
          if(move==='hold')s.beginPrimary(87);
          else if(move==='Q'){s.skills.addEnergy(100);s.pressUltimate();accepted=!!s.castMotion||s.magic.cutting}
          else if(move==='R'||move==='E')accepted=!!s.castSkill(move);
          else s.attack();
          const frames=await framesFor(move==='hold'?.82:move.length===1?.7:.19);
          if(move==='hold')s.endPrimary(87);
          if(move==='Q'){
             if(s.magic.cutting){s.magic.cut('start',-.35,0);s.magic.cut('end',.35,0)}
             s.releaseUltimate()
          }
          if(s.combat.active){
            for(let k=0;k<70&&s.combat.active;k++){await new Promise(requestAnimationFrame);frames.push(sample())}
          }
          return {move,el:s.element,initial,accepted,frames,damage:hp-t.health}
        }''',move)
        series.append(row)
        if move in ['hold','E','R','Q']:
            e("s.cancelMagicInput();reposition()")
            e('framesFor(.18)')
    print(el,[(r['move'],r['accepted'],round(max(f[4] for f in r['frames']),2),r['damage']) for r in series[-8:]],flush=True)
    (out/'moves.json').write_text(json.dumps(series))
 stop(p,'actions')
 b.close()
