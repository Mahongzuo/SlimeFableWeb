"""Production save migration, reimbursement and fixed-camera whole-frame measurements."""
import argparse
import os
import shutil
import tempfile
import functools
import http.server
import json
import statistics
import threading
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'qa/evidence'
KEY='slimefable.web.save.v1'
NOW=int(time.time()*1000)
SHELLS=137
CROP={'crop':'seed-radish','planted':NOW-25000,'watered':NOW+100000,'grown':1250,'fertility':.6}
MACHINE={'machineKind':'keg','recipeId':'keg-grape','outputId':'art-grape-wine','outputCount':1,
         'startedAt':NOW-30000,'durationMs':480000,'boostedMs':5000,'boostCount':1,'goldStar':True}
TREE={'id':'kept-pear','species':'pear','tileId':'exp-n-w','x':-75,'z':155,'plantedAt':NOW-1300000,'harvestedAt':NOW-24000}
VOXEL={'x':-81,'y':2,'z':165,'blockId':'vx-plaster','rot':2,'tint':0xF4DAB0}
VIEWS={'near':([-83,9,188],[-85,1,162]),'far':([-39,20,218],[-85,1,162])}

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

def prop(key,item,x,z,**other):
    return dict(id=key,itemId=item,x=x,z=z,y=1,yaw=.26,scale=1,**other)

def legacy():
    homes=[prop('kept-bed','farm-bed-wood',-92,151),prop('kept-keg','poi-keg',-84,151),
           prop('paid-thatch','build-thatch',-91,160,paidShells=7),prop('before-prices','nature-fern',-84,161)]
    homes[0]['scale']=1.2
    home={'xp':450,'level':6,'sandboxFreeExpand':True,'placed':homes,'expansions':[{'id':'exp-n-w','theme':'meadow','unlockedAt':NOW-172800000}],
          'machines':{'kept-keg':MACHINE},'trees':[TREE],'voxels':[VOXEL]}
    return {'v':1,'homeClockMinute':810,'homeWeather':'clear','quality':'low','life':{
        'records':{'home-starter-grant':1},'coins':SHELLS,'plots':{'home-plot-kept-bed':CROP},'home':home}}

def new_page(browser,base,save):
    ctx=browser.new_context(viewport={'width':900,'height':600},device_scale_factor=1)
    page=ctx.new_page()
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    script="Element.prototype.requestPointerLock=()=>Promise.resolve();if(!localStorage.getItem(%s))localStorage.setItem(%s,%s)"%(json.dumps(KEY),json.dumps(KEY),json.dumps(json.dumps(save)))
    page.add_init_script(script)
    page.goto(base+'/?perf=1&dynres=0',wait_until='domcontentloaded',timeout=150000)
    ready(page)
    return ctx,page,errors

def ready(page):
    page.wait_for_function("window.__game?.builder && window.__slime?.ready",timeout=150000)
    page.evaluate("if(__game.state==='title')__game.start()")
    page.wait_for_function("__game.state==='play'&&__slime.latest?.particleCount>0",timeout=150000)
    if page.locator('dialog.companion-book[open]').count():page.keyboard.press('Escape')

def check_legacy(browser,base):
    ctx,page,errors=new_page(browser,base,legacy())
    scan="""() => {
      const g=__game,b=g.builder,life=g.save.data.life,h=life.home;
      return {coins:life.coins,creative:!!h.creative,freeLand:h.sandboxFreeExpand,originalTile:h.expansions.find(t=>t.id==='exp-n-w'),
        renderedTile:b.frontier.rendered.has('exp-n-w'),bed:h.placed.find(p=>p.id==='kept-bed'),
        liveBed:g.farmRegistry.plots.has('home-plot-kept-bed'),crop:life.plots['home-plot-kept-bed'],
        machine:h.machines['kept-keg'],liveKeg:b.props.has('kept-keg'),pear:h.trees.find(t=>t.id==='kept-pear'),
        livePear:g.orchard.trees.has('kept-pear'),voxel:h.voxels[0],voxelLookup:b.voxels.lookup.size,
        instanceCount:b.props.size,tiles:h.expansions.map(t=>t.id)};
    }"""
    def inspect(expected_shells):
        data=page.evaluate(scan)
        assert data['coins']==expected_shells and data['freeLand'] and not data['creative'],data
        assert data['liveKeg'] and data['machine']==MACHINE and data['crop']==CROP and data['liveBed'],data
        assert data['livePear'] and TREE==data['pear'] and data['voxelLookup']==1 and data['voxel']==VOXEL,data
        assert data['renderedTile'] and data['originalTile']['theme']=='meadow' and not data['originalTile'].get('blank'),data
        assert data['bed']['scale']==1.2 and not data['bed'].get('width') and not data['bed'].get('depth'),data
        return data
    before=inspect(SHELLS)
    page.keyboard.press('v')
    page.wait_for_function('__game.builder.active',timeout=30000)
    ledger=page.evaluate("""()=>{
      const b=__game.builder,coins=()=>__game.save.data.life.coins,rows=[];
      function remove(key,label){
        b.selectedProp=key;
        const old=coins();
        b.studioAction('delete');
        if(b.props.has(key))throw Error('not removed '+label);
        rows.push({action:label,before:old,after:coins(),delta:coins()-old});
      }
      function undo(key){
        b.restore(false);
        if(!b.props.has(key))throw Error('not restored '+key);
        rows.push({action:'undo '+key,after:coins()});
      }
      remove('paid-thatch','paid discount');undo('paid-thatch');
      remove('before-prices','historical unrecorded price');undo('before-prices');
      remove('kept-keg','machine');if(__game.save.data.life.home.machines['kept-keg'])throw Error('stale machine');
      undo('kept-keg');remove('kept-bed','bed');if(__game.save.data.life.plots['home-plot-kept-bed'])throw Error('stale crop');
      undo('kept-bed');
      const old=coins(),earned=__game.save.data.life.earnedShells;
      if(!b.confirmExpand('tile_-2_3'))throw Error('legacy free land blocked');
      rows.push({action:'legacy free expansion',before:old,after:coins(),delta:coins()-old,earned:__game.save.data.life.earnedShells-earned,creative:!!__game.save.data.life.home.creative});
      b.studioAction('creative',true);b.selectItem('cedar');b.ghostPos=[-88,1,198];b.pointerHit=true;
      if(b.propPlan().reason)throw Error('creative placement '+b.propPlan().reason);
      b.clickGround();
      const fresh=__game.save.data.life.home.placed.at(-1);
      if(fresh.itemId!=='cedar'||fresh.paidShells!==0)throw Error('free record');
      b.studioAction('creative',false);
      remove(fresh.id,'creative paid zero after returning to progression');
      return rows;
    }""")
    rows={r['action']:r for r in ledger}
    assert rows['paid discount']['delta']==7 and rows['historical unrecorded price']['delta']==4
    assert rows['creative paid zero after returning to progression']['delta']==0,ledger
    assert not rows['legacy free expansion']['creative'] and rows['legacy free expansion']['delta']==rows['legacy free expansion']['earned'],ledger
    page.reload(wait_until='domcontentloaded',timeout=120000);ready(page)
    after=inspect(SHELLS+rows['legacy free expansion']['earned'])
    assert 'tile_-2_3' in after['tiles'] and before['instanceCount']==after['instanceCount']==4
    assert not errors,errors
    ctx.close()
    return {'before':before,'refundLedger':ledger,'afterReload':after,'errors':errors}

def perf_save(busy):
    tile={'id':'tile_-2_2','theme':'farmland','gx':-2,'gz':2,'blank':True,'unlockedAt':1}
    pond={'id':'water','type':'lake-area','w':1,'p':[[-102,146],[-95,146],[-95,160],[-102,160]],'level':.7,'bed':1}
    home={'creative':True,'placed':[],'expansions':[tile],'strokes':[pond]}
    if busy:
        models=json.loads((OUT/'home-studio-catalog-save.json').read_text(encoding='utf-8'))['actualTransactions']
        animals=[o['id'] for o in models[118:155]]
        assert len(animals)==37 and 'goose' in animals and 'fauna-tortoise' in animals
        water={'goose','mallard','swan','koi','trout'}
        wet_index=0
        for i,name in enumerate(animals+animals):
            if name in water:
                x,z=-101+(wet_index%2)*2.7,148+(wet_index//2)*2.4
                wet_index+=1
            else:
                x,z=-93+(i%10)*2.3,147+(i//10)*2.15
            home['placed'].append(prop('herd-'+str(i),name,x,z,paidShells=0))
        for i in range(40):
            plant=['nature-fern','sakura','pine','bamboo','nature-wisteria','lantern','bench','flower-box'][i%8]
            if not any(o['id']==plant for o in models):plant='nature-fern'
            home['placed'].append(prop('scenery-'+str(i),plant,-101+i%12*2.8,168+i//12*2.6,paidShells=0))
    return {'v':1,'quality':'low','homeWeather':'clear','homeClockMinute':810,'life':{'home':home}}

def performance(browser,base):
    report={'quality':'low','viewport':[900,600],'camera':VIEWS,'captures':{}}
    for name,busy in [('empty',False),('populated',True)]:
        ctx,page,errors=new_page(browser,base,perf_save(busy))
        page.evaluate("""()=>{
          __graphics.set('low'); __game.slime.teleport([-86,1.2,163]);
          const pin=()=>{if(!window.qaView)return;const c=__app.camera,[pos,tgt]=qaView;c.position.fromArray(pos);c.lookAt(...tgt);c.updateMatrixWorld()};
          const builder=__game.builder,update=builder.update.bind(builder);
          builder.update=(...args)=>{pin();update(...args)};
          __app.ctx.onUpdate(()=>{
            pin();
            // Compare original geometry and the batched silhouettes in this same build and frame loop.
            if(!window.qaCompare||!builder.props.size)return;
            let parent;
            for(const {model} of builder.props.values()){
              const root=model.group;
              if(!root.userData.studioFar)continue;
              root.children[0].visible=qaCompare==='full';
              parent=root.parent;
            }
            const batch=parent?.children.find(n=>n.name==='studio-distant-herd');
            if(batch)batch.visible=qaCompare!=='full';
          });
        }""")
        if busy:
            page.wait_for_function("__game.builder.props.size===114",timeout=30000)
            page.evaluate("async()=>{await Promise.all(Array.from(__game.builder.props.values()).map(v=>v.model.group.userData.ready))}")
        captures={}
        views=list(VIEWS.items())
        if busy:views.extend([('farFullGeometry',VIEWS['far']),('farBatchedRepeat',VIEWS['far'])])
        for label,camera in views:
            page.evaluate("([view,setting])=>{window.qaView=view;window.qaCompare=setting}",[camera,{'farFullGeometry':'full','farBatchedRepeat':'batched'}.get(label)])
            page.wait_for_timeout(2300)
            sample="""async()=>{
              __perf.reset();
              const intervals=[];let previous=await new Promise(requestAnimationFrame);
              for(let i=0;i<92;i++){const stamp=await new Promise(requestAnimationFrame);intervals.push(stamp-previous);previous=stamp;}
              intervals.sort((a,b)=>a-b);
              const T=__app.ctx.THREE,cam=__app.camera,frustum=new T.Frustum().setFromProjectionMatrix(
                new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
              let visibleObjects=0,visibleAnimals=0,batchedAnimals=0;
              for(const live of __game.builder.props.values()){
                if(live.model.group.userData.studioFar)batchedAnimals++;
                const p=live.model.group.position;if(frustum.containsPoint(p)){
                  visibleObjects++;if(live.data.id.startsWith('herd-'))visibleAnimals++;
                }
              }
              return {...__perf.stats(),allRafP95:intervals[87],allRafMax:intervals.at(-1),visibleObjects,visibleAnimals,batchedAnimals,sceneScale:__pipeline.sceneScale,
                buffer:__app.renderer.getDrawingBufferSize(new T.Vector2()).toArray(),
                objects:__game.builder.props.size,committedAnimals:__game.save.data.life.home.placed.filter(p=>p.id.startsWith('herd-')).length};
            }"""
            rounds=[page.evaluate(sample) for _ in range(3)]
            stats=rounds[1].copy()
            stats.update({k:statistics.median(r[k] for r in rounds) for k in ["p50","p95","p99","allRafP95"]})
            stats["rounds"]=rounds
            captures[label]=stats
            assert stats['frames']>=60 and (not busy or stats['visibleAnimals']>0),stats
            if busy and label.startswith('far'):assert stats['batchedAnimals']==74,stats['batchedAnimals']
            if busy and label=='near':page.screenshot(path=str(OUT/'home-studio-legacy-dense.jpg'),type='jpeg',quality=84)
            if busy and label=='far':page.screenshot(path=str(OUT/'home-studio-legacy-dense-far.jpg'),type='jpeg',quality=84)
        assert not errors,errors
        report['captures'][name]=captures
        print(name,[(k,v['p50'],v['p95'],v['visibleAnimals']) for k,v in captures.items()],flush=True)
        ctx.close()
    return report

def main():
    args=argparse.ArgumentParser();args.add_argument('--tag',default='');args.add_argument('--suite',choices=['all','legacy','performance'],default='all');opts=args.parse_args()
    OUT.mkdir(exist_ok=True,parents=True)
    with tempfile.TemporaryDirectory() as folder:
        snapshot=Path(folder)/'dist'
        shutil.copytree(ROOT/'dist',snapshot,copy_function=os.link)
        run_suites(opts,snapshot)


def run_suites(opts,snapshot):
    with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(snapshot))) as server,sync_playwright() as pw:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        base=f'http://127.0.0.1:{server.server_port}'
        browser=pw.chromium.launch(channel='chrome',headless=True,args=['--use-gl=angle','--ignore-gpu-blocklist','--enable-webgl','--enable-unsafe-swiftshader'])
        for name,fn in [('legacy',check_legacy),('performance',performance)]:
            if opts.suite not in ('all',name):continue
            data=fn(browser,base)
            data['build']=next(p.name for p in (snapshot/'assets').glob('home-*.js'))
            (OUT/f'home-studio-legacy-{name}{opts.tag}.json').write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf-8')
            print(name,'passed',flush=True)
        browser.close();server.shutdown()
if __name__=='__main__':main()
