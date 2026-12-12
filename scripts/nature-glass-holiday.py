"""Advance production wildlife between rendered frames; move to checkpoints, never edit the save."""
import json,base64
rows=[]
for n,key in enumerate(['crystal-palace','cliff-house']):
    print(page.evaluate('id=>enter(id)',key),flush=True)
    page.wait_for_function("site.build && (m.id!=='crystal-palace'||site.build.root.userData.palaceReady)&&site.build.root.userData.gardenReady!==false&&site.build.root.userData.headlandReady!==false")
    data=page.evaluate("""async n=>{
      window.h=g.holiday.here
      const step=()=>h.update(.04,a.director.sky,true)
      const walk=p=>{eye=null;s.teleport(move(...p));s.velocity=[0,0,0];for(let i=0;i<3;i++)frame()}
      const act=()=>{g.interact();const f=g.focus?.spot;if(!f?.id.startsWith('holiday-'))throw Error('No prompt: '+h.active+' at '+h.p+' '+h.hint+' '+f?.id);g.useFocusedSpot();step()}
      const rec=k=>h.life.records['glass-life/'+k]
      const watch=i=>{
        const w=h.wild.list[i]
        walk([w.origin[0]+2.4,w.origin[1],w.origin[2]+.8])
        for(let j=0;j<890;j++){
          const [x,y,z]=w.p
          a.camera.position.fromArray(move(x+.4,y+1,z+2.63));a.camera.lookAt(...move(x,y+.17,z));a.camera.updateMatrixWorld()
          step()
          if(j>26&&w.rare&&w.score&&rec('memory/'+(n*12+i)))return
        }
        throw Error('Observation timeout '+w.n+' '+w.p+' '+h.p)
      }
      for(let i=0;i<8;i++)watch(i)
      walk(h.s.residents[1]);act()
      if(!n){
        walk([-83.4,2.4,24]);s.jump();for(let j=0;j<5;j++)frame()
        walk([-87,2.4,18.75]);s.keys.add('KeyC');for(let j=0;j<18;j++)frame();s.keys.delete('KeyC')
      }else{
        for(let j=0;j<4&&h.active===4;j++){
          const pt=[[-114,0,3],[-115,0,0],[-116,0,-4],[-114,0,-8]][j]
          walk(pt);for(let k=0;k<90;k++)step()
        }
      }
      walk(h.s.residents[1]);act()
      if(!n){walk(h.s.residents[2]);act();act()}
      walk(n?[-84,2.4,6]:[38,2.4,50]);act()
      for(let j=0;j<3;j++){
        watch(n?h.games.fish[j]-8:4);act()
      }
      const result={island:m.id,topics:Object.keys(h.life.records).filter(x=>x.startsWith('glass-life/')),wild:h.wild.list.slice(0,8).map(u=>[u.n,u.root.children.length]),coins:h.life.coins}
      result.memory=Array.from({length:8},(_,i)=>rec('memory/'+(n*12+i)))
      result.awards=(n?[4,11]:[1,2,8]).map(i=>rec('paid/'+i))
      return result
    }""",n)
    rows.append(data)
    print(data['memory'],data['awards'],flush=True)
    (out/'wildlife.json').write_text(json.dumps(rows,indent=2),'utf8')
    assert all(data['memory']) and all(data['awards'])
    if not n:
        for name,v in [('family',[-81.5,3.66,27,-84,2.72,24]),('painting',[49.8,4.66,47,49,4.42,44.17])]:
            page.evaluate("v=>{s.teleport(move(...v));frame()}",v[:3])
            (out/(name+'.jpg')).write_bytes(base64.b64decode(page.evaluate("v=>shot(v)",v)))
    if not n:
        for i in (1,5):
            image=page.evaluate("""i=>{
             const w=h.wild.list[i];s.teleport(move(w.origin[0],w.origin[1],w.origin[2]+2));frame()
             for(let j=0;j<950;j++){h.update(.04,a.director.sky,true);if(j>35&&w.rare&&(i===1?w.p[2]>19:w.p[1]<3.53))break}
             const [x,y,z]=w.p
             return i===1?shot([x+.21,y+.23,z+.86,x,y+.1,z]):shot([x+.11,y+.62,z+.36,x,y,z])
            }""",i)
            (out/f'animal-0-{i}.jpg').write_bytes(base64.b64decode(image))
    finish=page.evaluate("""async n=>{
      eye=null
      const step=()=>h.update(.04,a.director.sky,true)
      const walk=p=>{s.teleport(move(...p));s.velocity=[0,0,0];frame();frame()}
      const act=()=>{g.interact();if(!g.focus?.spot?.id.startsWith('holiday-'))throw Error('focus '+h.hint+' '+h.p);g.useFocusedSpot();step()}
      if(!n){
        walk([-78,2.4,19]);act()
        for(const dx of [-.04,.04,-.07,.07]){
         if(h.active<0)break
         s.teleport(move(-78+dx,2.4,17));step()
         s.teleport(move(-78,2.4,19));for(let k=0;k<180&&h.active===7;k++)step()
        }
      }else{
        walk([-22,3.9,18]);act()
        for(let k=0;k<4000&&h.active===10;k++){
          const v=h.art.balls[0].position
          s.position=move(v.x,3.55,Math.max(9.4,v.z));step()
          if(h.spots.length)act()
        }
      }
      const award=h.life.records['glass-life/paid/'+(n?10:7)]
      if(!award)throw Error('field game '+h.hint)
      walk(h.s.residents[0]);act()
      for(let k=0;k<(n?5:4);k++){walk(h.target);act()}
      if(n){
       walk(h.s.residents[2]);act()
       for(let k=0;k<3;k++){walk(h.target);act()}
       walk([69,10.4,10.5]);act()
       for(let k=0;k<105&&!h.clone([60,10.4,10]);k++){frame();await new Promise(done=>requestAnimationFrame(done))}
       act()
      }
      walk(n?[65,10.4,10]:[0,7.4,4]);act()
      return {award,festival:h.s.fest,badge:h.life.records['glass-life/badge'],unlocks:h.life.home.unlocks.filter(s=>s.startsWith('holiday-'))}
    }""",n)
    print('finish',finish,flush=True)
    row=rows[-1];row.update(finish)
    (out/'wildlife.json').write_text(json.dumps(rows,indent=2),'utf8')
    assert finish['festival']>0 and len(finish['unlocks'])==1+n
    if n:assert finish['badge']==1
    for title,view in ([('terrace',[61,13,17,65,11.4,8]),('light',[80,17,34,64,14,7])] if n else [('open-day',[3,10,1,0,9,-17])]):
        (out/f'{title}.jpg').write_bytes(base64.b64decode(page.evaluate('v=>shot(v)',view)))
    page.evaluate('()=>{eye=null;o.enterGate(false);frame()}')

