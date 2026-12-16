"""Paired frame survey. The baseline keeps geometry allocated but hides the actors and bypasses the director."""
from pathlib import Path
import json,statistics

def measure(p,out):
    result=p.evaluate("""async()=>{
      const r=a.renderer,gl=r.getContext(),info=r.info,old=w.frame,auto=info.autoReset;
      const data={userAgent:navigator.userAgent,viewport:[innerWidth,innerHeight],center:w.arena.center,source:document.querySelector('script[type=module]')?.src};
      const ext=gl.getExtension('WEBGL_debug_renderer_info');
      if(ext)data.renderer=gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
      const sample=async key=>{
        const frame=[],calls=[],triangles=[];
        let prev;
        for(let i=0;i<42;i++){
          const t=await new Promise(requestAnimationFrame);
          if(i>=10){frame.push(t-prev);calls.push(info.render.calls);triangles.push(info.render.triangles)}
          prev=t;info.reset()
        }
        data[key]={frame,calls,triangles,memory:{...info.memory}};
      };
      info.autoReset=false;
      w.root.visible=false;w.frame=()=>{};
      await sample('baseline');
      w.root.visible=true;w.frame=old;
      await sample('patrol');
      w.act();
      await sample('scouts');
      if(w.phase!=='scouts')throw Error('battle did not start');
      const defeat=()=>w.pack.units.filter(u=>(!u.major||w.phase==='boss')&&w.arena.slime.combat.targets.includes(u.t)).forEach(u=>w.arena.slime.combat.applyHitToTarget(u.t,10000,1,w.arena.slime.elapsed,()=>{}));
      const until=async f=>{for(let i=0;i<360;i++){if(f())return;await new Promise(requestAnimationFrame)}throw Error('timed out')};
      defeat();await until(()=>w.phase==='boss');
      await sample('boss');
      defeat();await until(()=>w.phase==='tame');
      w.act();
      await until(()=>w.arena.boss==='whitehart'&&w.canAct&&w.pack.units.every(u=>u.actor.id===u.id&&u.actor.model));
      w.book.chosen='mantis';w.toggle();
      await until(()=>w.pet?.actor.model);
      w.act();await until(()=>w.phase==='scouts');
      defeat();await until(()=>w.phase==='boss');
      await sample('visitorPet');
      w.clearFight();w.recall();
      const counts=[];
      for(let i=0;i<6;i++){
        w.switchBoss();await until(()=>w.canAct&&w.pack.units.every(u=>u.actor.id===u.id&&u.actor.model));
        await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
        counts.push({...info.memory});
      }
      data.swapMemory=counts;
      info.autoReset=auto;
      return data;
    }""")
    for key in ['baseline','patrol','scouts','boss','visitorPet']:
        x=result[key]
        x['medianMs']=statistics.median(x['frame'])
        x['fps']=round(1000/x['medianMs'],2)
        x['medianCalls']=statistics.median(x['calls'])
        x['medianTriangles']=statistics.median(x['triangles'])
        print('survey',key,x['fps'],x['medianCalls'],x['medianTriangles'],x['memory'],flush=True)
    (out/'world-frame.json').write_text(json.dumps(result,indent=2),'utf8')

