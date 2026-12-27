"""Isolated production regression. Use 'before' for the pre-change comparison."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys
folder=Path('qa/evidence/ninglu-shore-walk')
folder.mkdir(parents=True,exist_ok=True)
prefix=sys.argv[1]
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--ignore-gpu-blocklist'])
    page=browser.new_page(viewport={'width':1300,'height':764},locale='zh-CN')
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
        localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:2,quality:'high',life:{home:{ranch:{starter:'later'}}}}))""")
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text) if 'Shader Error' in m.text else None)
    page.goto('http://127.0.0.1:5180/?date=0925',wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.ready && window.__game?.state==='play'",timeout=150000)
    ev=page.evaluate
    print(ev("""async()=>{window.g=__game;window.s=g.slime;window.a=g.app;window.T=a.ctx.THREE;window.n=g.neighbors;
    await g.sportsPark.ready; a.renderer.setAnimationLoop(null);a.director.setTime(790);a.director.mode='clear';__homeCalib.setInstantExposure(true);
    window.step=(k=1)=>{for(let i=0;i<k;i++)a.step(.035)};
    window.go=(x,z)=>{s.teleport([x,s.world.terrain(x,z)+.04,z]);step(4)};
    a.ctx.onUpdate(()=>{if(window.shot){a.camera.position.fromArray(shot[0]);a.camera.lookAt(...shot[1]);a.camera.updateMatrixWorld()}});
    window.view=(eye,target)=>{window.shot=[eye,target];step(3)};
    a.director.update(a.director.weather.time+80);go(-105,-4);
    return document.querySelector('script[type=module]').src}"""),flush=True)
    page.keyboard.press('F3')
    page.add_style_tag(content=".immersive-peek,.toast{display:none!important}")
    page.wait_for_function("()=>{step();return !!a.ctx.scene.getObjectByName('garden-watermill')?.getObjectByName('Wheel')}",timeout=95000)
    for label,actor,eye,target in [
        ('mill',[-105,-4],[-120,15,-19],[-106,4,0]),
        ('near',[-106,1],[-106.8,5.77,-3],[-107,4.12,6]),
        ('far',[-106,12],[-142,27,-3],[-104,3,16]),
        ('east',[29,48],[47,10,37],[30,0,50]),
        ('north',[-40,140],[-52,12,161],[-40,0,142]),
        ('south',[-76,-30],[-90,11,-46],[-74,2,-30]),
        ('park',[12,38],[10,2.35,35],[12,1.49,40])]:
        ev('v=>go(...v)',actor)
        ev('([e,t])=>{for(let i=-4;i<=0;i++)view([e[0]+.08*i,e[1],e[2]],t)}',[eye,target])
        page.wait_for_timeout(150)
        ev('step(2)')
        page.screenshot(path=folder/(prefix+'-'+label+'.jpg'),quality=94)
        print(label,ev('a.renderer.info.render.calls'),flush=True)
    track=ev("""()=>{
       const report=[];
       for(const [x,z] of [[12,38],[-2,46],[-34,54],[3,93],[-65,3]]){
         go(x,z);
         let yaw=0,jump=0,jerks=0,stops=0,walk=0;
         for(let i=0;i<950;i++){
           const prev=n.residents.map(o=>({at:[...o.at],angle:o.angle,visible:!!o.model}));
           n.update(1/30,true,true);
           for(const o of n.residents){
             if(!o.model)continue;
             if(o.at[0]>-31&&o.at[2]<34)throw Error('gate');
             const p=prev[o.index];if(!p.visible||i<20)continue;
             const turn=Math.abs(p.angle-o.angle),d=Math.hypot(p.at[0]-o.at[0],p.at[2]-o.at[2]);
             yaw=Math.max(yaw,turn);jump=Math.max(jump,d);
             if(turn>.23)jerks++;
             if(d>.06)stops++;
             walk+=d;
           }
         }
         report.push({x,z,yaw,jump,jerks,stops,walk});
       }
       return report
    }""")
    print('track',track,flush=True)
    if prefix!='before':
        assert all(r['jerks']==r['stops']==0 and r['walk']>1 for r in track)
        ev('go(29,-8);view([51,10,-13],[31,0,-8]);step(5)')
        page.screenshot(path=folder/(prefix+'-east-bay.jpg'),quality=94)
        # Let the postman and umbrella maker change stops on their live schedule.
        import subprocess
        page.set_viewport_size({'width':960,'height':600})
        print('walk',ev("""()=>{
          go(13,31.7);view([14.8,1.67,31.12],[15.2,1,35.55]);
          for(let k=0;k<35;k++)n.update(.033,true,true);
          const post=n.residents[2],maker=n.residents[3];
          for(let k=0;k<800;k++){
            const stride=post.stride+maker.stride;
            n.update(.033,true,true);
            if(post.stride+maker.stride>stride+.001)break;
          }
          return [post.at,maker.at,post.stride,maker.stride]
        }"""),flush=True)
        movie=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-framerate','24','-i','-','-c:v','libx264','-pix_fmt','yuv420p','-crf','17','-movflags','+faststart',str(folder/'walking.mp4')],stdin=subprocess.PIPE)
        for frame in range(144):
            ev('a.step(1/24)')
            shot=page.screenshot(type='jpeg',quality=92)
            if frame in (1,48,96,143):(folder/f'walking-{frame}.jpg').write_bytes(shot)
            movie.stdin.write(shot)
        movie.stdin.close()
        assert movie.wait()==0
        print('end',ev('n.residents.slice(2,4).map(o=>[o.at,o.stride])'),flush=True)
    print('errors',errors)
    assert not errors
    browser.close()
