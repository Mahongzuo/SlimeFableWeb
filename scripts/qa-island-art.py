"""Island asset production smoke test. Independent save and no pointer lock."""
from pathlib import Path
import sys,json
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(Path('qa/promo/scripts').resolve()))
from engine import DistServer

sys.stdout.reconfigure(encoding='utf8')
out=Path('qa/evidence/island-art')
out.mkdir(exist_ok=True,parents=True)
en='en' in sys.argv
server=DistServer(Path('.cache/island-art/web' if 'isolated' in sys.argv else 'dist'))
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
    page=b.new_page(viewport={'width':960,'height':600},has_touch=True,locale='en-US' if en else 'zh-CN')
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
        localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'high',life:{home:{ranch:{starter:'later'}}}}))""")
    page.clock.set_fixed_time('2026-12-26T12:00:00+08:00')
    errors=[]
    page.on('pageerror',lambda e:(errors.append(str(e)),print('error',e.stack,flush=True)))
    page.goto(server.base+'/?date=0925',wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.ready && window.__game?.state==='play'",timeout=150000)
    ev=page.evaluate
    print(ev(r"""async()=>{
      window.g=__game;window.s=g.slime;window.a=g.app;
      await g.sportsPark.ready;a.renderer.setAnimationLoop(null);
      a.director.setTime(790);a.director.mode='clear';__homeCalib.setInstantExposure(true);
      window.obj=n=>a.scene.getObjectByName(n);
      window.step=(n=1)=>{for(let i=0;i<n;i++)a.step(.035)};
      window.go=(x,z,y=s.world.support(x,z,1))=>{s.yaw=Math.PI;s.pitch=.32;s.teleport([x,y+.04,z]);step(10)};
      a.ctx.onUpdate(()=>{if(window.shot){a.camera.position.fromArray(shot[0]);a.camera.lookAt(...shot[1]);a.camera.updateMatrixWorld()}});
      window.focusID=()=>g.focus?.spot?.id;
      window.life=g.save.data.life;
      window.data=()=>[s.position,s.swimming,s.element,focusID(),s.latest?.count,life.bag['forage-lotus-dew']];
      a.director.update(a.director.weather.time+80);
      return [document.documentElement.lang,document.querySelector('script[type=module]').src];
    }"""),flush=True)
    prefix='old-' if 'old' in sys.argv else 'new-'
    page.keyboard.press('F3')
    page.add_style_tag(content=".toast,.immersive-hint,.immersive-peek{display:none!important}")
    stats=ev("""()=>{
      window.T=a.ctx.THREE
      window.coords=(m,i=0)=>{
        let mat=new T.Matrix4()
        if(m.isInstancedMesh)m.getMatrixAt(i,mat)
        mat.premultiply(m.matrixWorld)
        return new T.Vector3().setFromMatrixPosition(mat).toArray().map(x=>+x.toFixed(3))
      }
      const meshes={}
      a.scene.updateMatrixWorld()
      a.scene.traverse(m=>{
        if(!m.isMesh||!m.geometry?.attributes.position)return
        let geo=m.geometry, n=m.name||m.parent?.name||'unnamed', shape=geo.type
        const tri=(geo.index??geo.attributes.position).count/3
        const id=n+'|'+shape+'|'+tri
        const item=meshes[id]??={count:0,first:coords(m),label:n,tri,shape}
        item.count+=m.isInstancedMesh?m.count:1
      })
      return {meshes:Object.values(meshes),plots:[...g.farmRegistry.plots.values()].slice(0,10).map(p=>[p.spec.id,p.spec.x,p.spec.y,p.spec.z]),sites:g.preserves.rects.map(r=>[r.biome,(r.minX+r.maxX)/2,(r.minZ+r.maxZ)/2]),shard:g.shards.list.map(p=>p.group.position.toArray())}
    }""")
    (out/(prefix+'inventory.json')).write_text(json.dumps(stats,ensure_ascii=False,indent=1),encoding='utf8')
    print({k:v for k,v in stats.items() if k!='meshes'},flush=True)
    if prefix=='new-':
        ev('''()=>{
          for(const [stem,head] of [['park-flower-stems-fx','park-flowers'],['shore-grass-reeds','shore-grass-seedheads']]){
            const b=obj(stem),f=obj(head)
            if(!b||b.count!==f.count)throw Error('Stem count mismatch: '+stem)
            for(let i=0;i<b.count;i++)if(coords(b,i).some((x,k)=>x!==coords(f,i)[k]))throw Error('Detached flower '+i)
          }
        }''')
    def view(name,xyz,delta=(1.5,1.3,3.6),rise=.98):
        if ('extra' in sys.argv or 'details' in sys.argv) and name not in extra and not name.startswith('facilities-'):return
        x,y,z=xyz
        ev('v=>{window.shot=null;go(...v)}',[x+4,z+2])
        if y==None:y=ev('v=>s.world.support(...v,1)',[x,z])
        target=[x,y+rise,z]
        eye=[u+v for u,v in zip(target,delta)]
        ev('v=>{window.shot=v;step(3)}',[eye,target])
        page.wait_for_timeout(220)
        ev('step(2)')
        page.screenshot(path=out/(prefix+name+'.jpg'),quality=92)
        print(name,flush=True)
    extra=['cabin-front-low','cabin-far','shrub','wheat','sunflower','lotus','mint','pumpkin','grape','radish','mushroom','strawberry','farm-vane','terrace-keeper','harbor-light','pier','spire-low','arch-low','arch-far','vanes-far','shrub','spire-top','pines','stump','lake-wide','arch-play','park-lamp']
    if 'details' in sys.argv:
        extra=['harbor-volt','shrub','cabin','rock','mill','reeds','stalls','lotus','pumpkin','park-garden','radish','mint','strawberry','wheat','sunflower','grape','mushroom','redwoods','gardening']
    for id in ['harbor-arch','harbor-volt','farm-scarecrow','park-vanes','park-spire','farm-steam','forest-stars']:
        pos=ev("id=>obj('secret-secret-'+id).position.toArray()",id)
        if id=='harbor-volt':view(id,pos,(-.81,.76,-3.65),1.04)
        elif id=='park-spire':view(id,pos,(3,1.8,6),1.95)
        else:view(id,pos,(1.35,1.15,3.75),.64 if id.endswith('arch') else 1.05)
    view('park-garden',[-3,None,38],(2,1.9,3.4),.27)
    view('cabin',[-89,None,77],(-4,1.8,-7.6),1.62)
    view('cabin-low',[-89,None,77],(4,-.94,6),1.27)
    view('mill',[-95.8,4.3,-7.2],(7,4,7),1.2)
    view('farm',[-57,None,14],(8,7,10),1)
    view('shard',stats['shard'][0],(.71,.36,1.3),0)
    for name,mesh,delta,rise in [('reeds','shore-grass-reeds',(-1.68,1.09,-1.48),.45),('rock','shore-boulders',(1,.78,2.4),.1),('glade','glade-stone-lanterns',(1,.7,2.8),.49)]:
        view(name,ev('n=>coords(obj(n))',mesh),delta,rise)
    view('cabin-front-low',[-89,None,77],(2,-.72,-6),1.52)
    view('cabin-far',[-89,None,77],(-7,5,-12),1.52)
    view('spire-low',[-15.5,None,59.5],(-4,-.82,3.2),1.6)
    view('spire-top',[-15.5,None,59.5],(1,2.7,2.6),3.4)
    view('arch-low',[-16.5,None,-4.5],(-1.2,-.23,2.38),.505)
    view('arch-far',[-16.5,None,-4.5],(-4,3,7),.5)
    view('vanes-far',[15.5,None,58],(-4,3,7),1.2)
    view('shrub',ev("coords(obj('meadow-shrub-foliage'))"),(1.3,1.3,2.1),0)
    view('stump',ev("coords(obj('forest-stumps'))"),(1.3,1.3,2.1),0)
    view('pines',[-70,None,95],(-8,4,-13),4)
    view('pier',[2.4,.1,107.7],(.93,.26,2.1),1.6)
    view('lake-wide',[0,0,114],(15,8,19),0)
    view('harbor-light',ev("coords(obj('harbor-sail-bollard'))"),(.95,1,2.4),1.17)
    view('park-lamp',[7,None,35],(1.6,.7,4.6),1.75)
    view('farm-vane',[-79,None,10],(1.25,.6,2.8),4.17)
    view('stalls',[-35, .02,-8],(.38,.04,-2.09),1.19)
    view('terrace-keeper',[-45.5,None,23],(1.4,1.32,-3.6),1.2)
    crops=['wheat','sunflower','lotus','mint','pumpkin','grape','radish','mushroom','strawberry']
    ev('''rows=>{let t=Date.now();for(const [id,crop] of rows)life.plots[id]={crop:'seed-'+crop,planted:t,watered:t,grown:1e9,ripeSince:t};step(16)}''',[[row[0],crop] for row,crop in zip(stats['plots'],crops)])
    for (plot_id,x,y,z),crop in zip(stats['plots'],crops):
        view(crop,[x+.615,y,z+.74],(1.22,1.2,2.13),.28)
        placed=ev('''id=>{let v=g.farmRegistry.plots.get(id);if(v.bodyMesh.material.vertexColors&&[v.bodyMesh,v.accentMesh].some(m=>!m.geometry.attributes.color))throw Error('Missing crop colour '+id);return [v.bodyMesh.count,v.accentMesh.count,v.group.visible,v.currentStyle]}''',plot_id)
        print(crop,placed,flush=True)
        if prefix=='new-':assert placed[:3]==[15,15,True],placed
    for site,x,z in stats['sites']:
        if site=='trail' and (x,z)!=(23,202):site+='-'+str(x)+'-'+str(z)
        view(site,[x,None,z],(-5,3,5) if site=='redwoods' else (8,7,10),1.25)
    for site,x,z in ev('g.preserves.plots().filter(p=>p.i===0).map(p=>[p.r.biome,p.x,p.z])'):
        view('gardening-'+site,[x+4.65,None,z],(2.46,1.56,2.69),.21)
    if prefix=='new-':
        print(ev('''()=>{
          let node=g.secrets.nodes.find(n=>n.def.kind==='wind_vanes');
          const wheels=node.group.children.filter(c=>c.name==='copper-rotor-fx')
          if(wheels.length!==3)throw Error('Missing rotors')
          const check=[]
          for(let i=0;i<3;i++){
            const prev=wheels.map(c=>c.rotation.z)
            g.secrets.handleElementHit(node.pos,.35,1);step(4)
            check.push(wheels.map((c,j)=>+(c.rotation.z-prev[j]).toFixed(3)))
            if(check[i][i]<.25)throw Error('Wind response missing: '+JSON.stringify(check))
          }
          return check
        }'''),flush=True)
        view('vanes-solved',[15.5,None,58],(1.35,1.15,3.75),1.05)
        ev("window.shot=null;go(-16.5,-1.33);s.yaw=0;step(18)")
        page.screenshot(path=out/'new-arch-play.jpg',quality=93)
        # Place two models at a time on a real 7 x 4 metre bed in this throwaway scene.
        for row,(left,right,offsetA,offsetB,distance,height) in enumerate([
            ('beehive','keg',-.89,.89,2.96,.75),('loom','kiln',-1.36,1.25,4.23,.93),
            ('coop','museum',-1.57,1.64,5.27,1.17),('preserver','barn',-2.64,.84,5.74,1.52),
            ('glider-tower','observatory',-1.61,1.58,5.8,1.73),('waystone','flowerbed',-1.36,.94,4.14,1.08),
            ('fishpond','pedestal',-1.12,1.82,4.85,.67),('fountain','hotspring',-2.18,1.16,5.03,.78)
        ]):
            ev('''pairs=>{
              for(const plot of g.farmRegistry.plots.values())plot.group.visible=false;
              window.facilities?.forEach(x=>x.dispose());
              window.facilities=pairs.map(([name,dx])=>{
                const m=g.builder.createVisual({id:'qa-'+name,asset:'procedural-'+name})
                a.scene.add(m.group);m.group.position.set(-45.5+dx,1.0402,14)
                return m
              })
              step(4)
            }''',[[left,offsetA],[right,offsetB]])
            view('facilities-'+str(row),[-45.5,1.04,14],(.51,distance*.343,distance),height)
    assert not errors,errors
    b.close()
