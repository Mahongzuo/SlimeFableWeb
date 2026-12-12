"""Production interaction checks via the isolated glass scene harness."""
import base64,json
rows=[]
for n,key in enumerate(['crystal-palace','cliff-house']):
    print(page.evaluate('id=>enter(id)',key),flush=True)
    page.wait_for_function("site.build && (m.id!=='crystal-palace'||site.build.root.userData.palaceReady)&&site.build.root.userData.gardenReady!==false&&site.build.root.userData.headlandReady!==false")
    row=page.evaluate("""()=>{
     g.ui.setImmersive(false,false);o.travelTo(g.anchors.byId(m.id+'/quay'));o.finishLanding();for(let i=0;i<6;i++)frame()
     window.h=g.holiday.here
     window.walk=v=>{s.teleport(move(...v));frame();frame()}
     window.closeup=(v,r)=>shot([v[0]+r*.37,v[1]+r*.55,v[2]+r,v[0],v[1]+.18,v[2]])
     const before=h.s.crowd.map(x=>x.slice())
     for(let i=0;i<17;i++)frame()
     const movers=h.s.crowd.filter(([x,y,z],i)=>Math.hypot(x-before[i][0],z-before[i][2])>.04).length
     const markers=g.holiday.markers().filter(v=>v.island===m.id).map(v=>({label:v.label,xyz:v.position,support:s.world.support(v.position[0],v.position[2])}))
     walk(h.s.residents[0])
     return {id:m.id,pop:before.length,movers,markers,prompt:g.focus?.spot?.prompt(),wild:h.wild.list.map(u=>[u.n,u.root.children.length]),clock:h.t}
    }""")
    rows.append(row)
    print(row,flush=True)
    page.keyboard.press('f')
    result=page.evaluate("()=>{frame();frame();return [h.active,h.hint,h.p,s.renderer.mesh.geometry.drawRange.count]}")
    print(result,flush=True)
    assert result[0]==3*n
    page.evaluate('()=>h.stop()')
    activity=page.evaluate("""async n=>{
      const pause=async k=>{for(let i=0;i<k;i++){frame();await new Promise(done=>requestAnimationFrame(done))}}
      const report={};eye=null
      const shape=()=>{
       const geom=s.renderer.mesh.geometry,a=geom.attributes.position.array,N=geom.drawRange.count
       let min=1e4,max=-1e4
       for(let i=1;i<Math.min(a.length,3*N);i+=3){min=Math.min(min,a[i]);max=Math.max(max,a[i])}
       return [N,max-min,s.spread]
      }
      await pause(10)
      report.stand=shape();s.keys.add('KeyC');await pause(18);report.flat=shape();s.keys.delete('KeyC')
      await pause(10)
      const accept=()=>{const id=g.focus?.spot?.id;if(!id?.startsWith('holiday-'))throw Error('focus '+id+' at '+h.p);g.useFocusedSpot();frame()}
      if(n===0){
        walk(h.s.residents[0]);accept()
        for(let k=0;k<4;k++){walk(h.target);accept()}
        report.flower=h.life.records['glass-life/paid/0']
        walk([-3.6,2.57,61]);accept()
        for(let k=0;k<6;k++){walk(h.target);accept()}
        report.express=h.life.records['glass-life/paid/6']
      }else{
        walk(h.s.residents[0]);accept()
        for(let k=0;k<5;k++){walk(h.target);accept()}
        report.hat=h.life.records['glass-life/paid/3']
        walk(h.s.residents[2]);accept()
        for(let k=0;k<3;k++){walk(h.target);accept()}
        walk([69,10.4,10.5]);await pause(6);accept()
        for(let k=0;k<95&&!h.clone([60,10.4,10]);k++)await pause(1)
        report.clone=h.clone([60,10.4,10]);report.shots=s.latest?.shots
        if(report.clone)accept()
        report.light=h.life.records['glass-life/paid/5'];h.stop()
        walk([3,3.9,20]);accept()
        for(let k=0;k<6;k++){
          const [x,y,z]=h.target;walk([x,3.63,z]);await pause(6)
        }
        walk([-57,11.5,-15]);walk([-44,11.4,-13.6])
        for(let k=0;k<175&&h.active===9;k++)frame()
        report.relay=[h.games.index,s.swimming,h.p,h.life.records['glass-life/paid/9']];h.stop()
      }
      return report
    }""",n)
    print(activity,flush=True)
    row['activity']=activity
    assert activity['flat'][0]>0 and activity['flat'][1]<activity['stand'][1]
    assert (activity['flower']==activity['express']==1 if not n else activity['hat']==activity['light']==activity['relay'][3]==1)
    for i in range(8):
        data=page.evaluate("""async i=>{
           const w=h.wild.list[i],p=w.origin
           walk([p[0]+2,p[1]+.3,p[2]+2])
           await new Promise(r=>setTimeout(r,160))
           for(let k=0;k<22;k++)frame()
           if(i<4||i===7)for(let k=0;k<490&&!w.rare;k++)h.update(.04,a.director.sky,true)
           for(let k=0;k<22;k++)frame()
           const [x,y,z]=w.p
           if(w.n===9||w.n===12)return shot([x+1.2,-1.4,z+2.7,x,y,z])
           if(w.n===8)return shot([x-2.71,y+1.4,z+2.4,x,y,z])
           if(w.n===0||w.n===1||w.n===3)return shot([x+.2,y+.66,z+1.08,x,y+.12,z])
           return closeup(w.p.slice(),w.n>=8&&w.n!==14||w.n===7?2.9:1.42)
        }""",i)
        (out/f'animal-{n}-{i}.jpg').write_bytes(base64.b64decode(data))
    page.evaluate('()=>{eye=null;o.enterGate(false);frame();if(site.hasTerrain)throw Error("release")}')
(out/'routes.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2),'utf8')

