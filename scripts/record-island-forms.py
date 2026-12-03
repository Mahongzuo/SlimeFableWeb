"""Capture complete island encounters with the normal renderer, AI, damage and game camera."""
import argparse
import base64
import hashlib
import json
from math import dist
from pathlib import Path
import subprocess
import tempfile
import wave
from urllib.request import urlopen
from urllib.parse import urljoin
import re

from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parents[1] / 'qa/evidence'
FPS = 30
DUELS = [('phoebe', 'guardian'), ('guardian', 'florolo'), ('florolo', 'phoebe')]
WINTER = '2026-12-02T07:50:00+08:00'
SOUND = """async seconds=>{
  const hz=44100, audio=new OfflineAudioContext(1,Math.ceil(seconds*hz),hz);
  let cursor=0;
  Object.defineProperty(audio,'currentTime',{get:()=>cursor});
  audio.resume=()=>Promise.resolve();
  const bufferSource=audio.createBufferSource.bind(audio);
  audio.createBufferSource=()=>{const source=bufferSource(), start=source.start.bind(source);
    source.start=(when=cursor,...args)=>start(when,...args);return source;};
  const old=window.AudioContext;
  // Replay the actual island sound events through the production effects bus against the frame clock.
  const visuals=new f.visual.constructor(a.scene,a.camera,a.renderer);
  try{window.AudioContext=function(){return audio;};visuals.sound.unlock();}
  finally{window.AudioContext=old;}
  for(const [t,e,lily] of filmSounds){cursor=t;visuals.play(e,lily);}
  const samples=(await audio.startRendering()).getChannelData(0);
  const pcm=new Int16Array(samples.length);
  for(let i=0;i<pcm.length;i++)pcm[i]=Math.max(-1,Math.min(1,samples[i]))*32767;
  const bytes=new Uint8Array(pcm.buffer);let text='';
  for(let i=0;i<bytes.length;i+=16384)text+=String.fromCharCode(...bytes.subarray(i,i+16384));
  return btoa(text);
}"""
TICK = """([frame,fps,id])=>{
  const t=frame/fps, c=f.combat;
  window.filmTime=t;
  if(frame===fps){document.querySelector('.form-dialog[open] footer button').click();}
  if(c.active){
    const foe=c.foe.position,dx=foe[0]-s.position[0],dz=foe[2]-s.position[2],distance=Math.hypot(dx,dz);
    const angle=Math.atan2(-dx,-dz),gap=Math.atan2(Math.sin(angle-s.yaw),Math.cos(angle-s.yaw));
    const inShot=!!c.playerUltimate||c.foe.pose.name==='ultimate';
    if(!inShot)s.yaw+=gap*.11;
    const range=id==='phoebe'?1.45:id==='guardian'?5:5.4;
    const [cx,,cz]=f.match.center;
    const homeX=cx-s.position[0],homeZ=cz-s.position[2];
    const side=homeX*Math.cos(s.yaw)-homeZ*Math.sin(s.yaw)>0?'KeyD':'KeyA';
    s.keys.clear();
    if(!inShot){
      if(distance>range+.3)s.keys.add('KeyW');
      if(id!=='phoebe'&&distance<range-.5&&Math.hypot(homeX,homeZ)<7)s.keys.add('KeyS');
      if(id!=='phoebe'||c.foe.pose.phase==='windup')s.keys.add(side);
    }
    if(frame===fps+5)s.jump();
    if(c.playerPose.name==='ultimate')window.filmCast=true;
    if(!inShot&&(filmCast||t>2.05&&t<2.6)&&frame%5===0){
      const cd=c.cooldowns;
      if(filmCast&&t>12&&!cd.ultimate)c.command('ultimate');
      else if(id==='florolo'&&c.hp<680&&!cd.technique)c.command('technique');
      else if(!cd.skill)c.command('skill');
      else if(!cd.technique)c.command('technique');
      else if(id==='phoebe'&&c.foeGuard>0||id==='florolo'&&c.notes>=2||id==='guardian'&&!cd.heavy)c.command('heavy');
      else c.command('light');
    }
  }else{s.keys.clear();}
  a.step(1/fps);
  const pose=c.playerPose,foe=c.foe;
  if(pose.name==='ultimate')window.filmCast=true;
  if(!s.grounded&&s.velocity[1]>.5)window.filmJump=true;
  if(filmCast&&!c.playerUltimate)window.filmRecovered=true;
  if(!window.filmEnd&&f.controls.panel?.kind==='result')window.filmEnd=frame;
  return {end:window.filmEnd||0,cast:filmCast,jump:filmJump,recovered:filmRecovered,won:f.controls.panel?.won,
    hp:c.hp,foe:c.foeHp,move:pose.name,elapsed:pose.t,enemy:foe?.pose.name,ascending:!s.grounded&&s.velocity[1]>0,
    locomotion:f.bodies.get(id).actor.locomotionState,cam:a.camera.position.toArray(),fov:a.camera.fov,
    locked:c.playerUltimate?.elapsed??null,foeFeet:foe?.position,
    root:filmOpponent.root.position.toArray(),bone:filmOpponent.clock,
    head:filmOpponent.displayedHead?.matrixWorld.elements.slice(12,15),
    slimeSpell:!!s.magic?.fx?.root.visible};
}"""


def mux_game_audio(page,duration,silent,audio,movie):
    sound=base64.b64decode(page.evaluate(SOUND,duration))
    with wave.open(str(audio),'wb') as wav:
        wav.setparams((1,2,44100,0,'NONE',''));wav.writeframes(sound)
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(silent),'-i',str(audio),'-c:v','copy','-c:a','aac','-b:a','160k','-movflags','+faststart',str(movie)],check=True)


def guard_break_probe(page,info,cdp,directory):
    page.locator('.form-dialog[open]').get_by_text('开始挑战',exact=True).click()
    page.keyboard.down('w')
    page.keyboard.down('Shift')
    phase=page.evaluate("""()=>{
      const c=f.combat;
      for(let i=0;i<180;i++){
        const p=c.foe.position;
        s.yaw=Math.atan2(s.position[0]-p[0],s.position[2]-p[2]);
        a.step(1/60);
        if(c.foe.pose.name==='dodge')return {time:c.foe.pose.t,position:[...c.foe.position]};
      }
      throw Error('Guardian did not dodge');
    }""")
    page.keyboard.up('w')
    page.keyboard.up('Shift')
    page.evaluate("""()=>{window.filmTime=0;filmSounds.length=0;
      const c=f.combat, actor=filmOpponent, hip=actor.rig.model.getObjectByName('mixamorigHips');
      window.guardActions=[];const original=c.host.event.bind(c.host);
      c.host.event=(side,id,e)=>{
        if(side==='foe'&&['bellCharge','bellRelease','bellDash'].includes(e.type))guardActions.push([filmTime,e.type,e.name]);
        original(side,id,e);
      };
      const v=a.camera.position.clone(), anchor=actor.root.position.clone(), pelvis=hip.getWorldPosition(v).clone();
      window.sampleGuard=()=>({held:!!c.playerUltimate,broken:c.foe.pose.broken,action:c.foe.pose.name,
        displacement:actor.root.position.distanceTo(anchor),vertical:Math.abs(actor.root.position.y-anchor.y),
        pelvis:hip.getWorldPosition(v).distanceTo(pelvis),hp:c.foeHp});
      // Draw a second, stationary view into the evidence video. Leave the live game camera and HUD intact.
      const r=a.renderer,cam=a.camera.clone(),aim=anchor.clone();aim.y+=.84;
      for(const yaw of [1.2,-1.2,2.5,-2.5,0]){
        cam.position.copy(aim);cam.position.x+=5.4*Math.sin(yaw);cam.position.z+=5.4*Math.cos(yaw);cam.position.y+=1.55;
        if(!s.world.cast(aim.toArray(),cam.position.toArray(),.15,true))break;
      }
      cam.fov=36;cam.aspect=16/9;cam.lookAt(aim);cam.updateProjectionMatrix();cam.updateMatrixWorld();
      const label=document.createElement('div');label.textContent='定点侧视 · 妮儿';
      label.style.cssText='position:fixed;z-index:9999;top:1.5vh;left:1vw;background:#192633dd;color:white;padding:4px 9px;font:16px sans-serif;pointer-events:none';
      document.body.append(label);
      const source=r.domElement,frame=document.createElement('canvas'),ink=frame.getContext('2d');
      frame.width=source.width;frame.height=source.height;
      frame.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none';
      source.before(frame);source.style.opacity='0';
      window.drawGuardView=()=>{
        ink.drawImage(source,0,0);
        const copy={copy:v=>v.clone()},viewport=r.getViewport(copy),scissor=r.getScissor(copy),test=r.getScissorTest();
        const size=r.getSize({set:(x,y)=>({x,y})}),width=Math.round(size.x*.32),height=Math.round(width/cam.aspect);
        const x=Math.round(size.x*.01),y=size.y-Math.round(size.y*.015)-height;
        try{
          r.setViewport(x,y,width,height);r.setScissor(x,y,width,height);r.setScissorTest(true);
          r.clear();r.render(a.scene,cam);
          const ratio=source.width/size.x,sx=x*ratio,sy=(size.y-y-height)*ratio,w=width*ratio,h=height*ratio;
          ink.drawImage(source,sx,sy,w,h,sx,sy,w,h);
        }finally{r.setViewport(viewport);r.setScissor(scissor);r.setScissorTest(test);}
      };
    }""")
    initial=page.evaluate('sampleGuard()')
    page.keyboard.press('q')
    assert page.evaluate("f.combat.playerUltimate?.form")== 'phoebe'
    silent=directory/'guard-break-silent.mp4'
    enc=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-c:v','mjpeg','-framerate',str(FPS),'-i','-',
                          '-an','-c:v','libx264','-preset','fast','-crf','20','-pix_fmt','yuv420p',str(silent)],stdin=subprocess.PIPE)
    report=dict(held=0,heldPelvis=0,firstQuarter=0,peak=0,vertical=0)
    release=None
    steps=12*60
    try:
        for i in range(1,steps+1):
            state=page.evaluate('i=>{window.filmTime=i/60;a.step(1/60);if(i%2===0)drawGuardView();return sampleGuard()}',i)
            if i%2==0:
                raw=base64.b64decode(cdp.send('Page.captureScreenshot',{'format':'jpeg','quality':88,'fromSurface':True})['data'])
                enc.stdin.write(raw)
            if state['held']:
                report['held']=max(report['held'],state['displacement'])
                report['heldPelvis']=max(report['heldPelvis'],state['pelvis'])
            elif release is None:
                release=i
                report['release']={'action':state['action'],'broken':state['broken'],'damage':initial['hp']-state['hp'],'seconds':i/60}
            if release is not None and state['broken']>0:
                report['peak']=max(report['peak'],state['displacement'])
                report['vertical']=max(report['vertical'],state['vertical'])
                if i-release<=15:report['firstQuarter']=report['peak']
                if i==release+120:page.screenshot(path=OUT/'island-forms-guardian-break.jpg',type='jpeg',quality=88)
    finally:
        enc.stdin.close()
        if enc.wait():raise RuntimeError('FFmpeg guard break capture failed')
    report['resumedDisplacement']=state['displacement']
    report['resumedActions']=page.evaluate('guardActions')
    mux_game_audio(page,steps/60,silent,directory/'guard-break.wav',OUT/'island-forms-guardian-break.mp4')
    report.update(clock=info,dodge=phase)
    print(json.dumps(report,ensure_ascii=False),flush=True)
    (OUT/'island-forms-guardian-break.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
    assert report['release']['broken']>2 and report['release']['damage']>0,report
    assert max(report['held'],report['peak'],report['heldPelvis'])<1e-5,report
    assert not state['broken'] and (report['resumedDisplacement']>.05 or report['resumedActions']),report
    return report


def encounter(browser, base, pair, directory, index, rehearsal=False, guard_break=False):
    player, opponent = pair
    ctx=browser.new_context(viewport={'width':1920,'height':1080},device_scale_factor=1,timezone_id='Asia/Shanghai')
    save={'v':1,'quality':'medium','homeClockMinute':470,'homeWeather':'snow','meta':{'createdAt':1777777777700},
          'life':{'forms':{'selected':player,'wins':dict.fromkeys(['phoebe','guardian','florolo'],1)},
                  'home':{'ranch':{'starter':'capybara','animals':[]}}}}
    ctx.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.web.save.v1',"+json.dumps(json.dumps(save))+");")
    page=ctx.new_page()
    page.clock.set_fixed_time(WINTER)
    page.set_default_timeout(120000)
    cdp=ctx.new_cdp_session(page)
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.on('console',lambda msg:errors.append(msg.text) if 'Shader Error' in msg.text else None)
    page.goto(base+'/?style=classic',wait_until='domcontentloaded')
    page.wait_for_function("window.__game?.state==='play'&&__slime.ready&&__game.forms.locations.size===3")
    page.evaluate("""id=>{window.g=__game;window.f=g.forms;window.s=__slime;window.a=g.app;
      const closer=document.querySelector('dialog[open] [data-action=close]');closer?.click();
      a.director.mode='snow';a.director.setTime(470);
      const p=f.locations.get(id);s.teleport([p[0],p[1],p[2]+2.8]);s.yaw=0;s.pitch=.18;s.arm=4.1;
    }""",opponent)
    page.wait_for_function("ids=>f.combat.form===ids[0]&&!f.changing&&f.npcs.get(ids[1])?.actor?.root.visible",arg=pair)
    page.evaluate("""async ids=>{const bodies=[f.bodies.get(ids[0]).actor,f.npcs.get(ids[1]).actor];await Promise.all(bodies.map(x=>x.warm()));
      a.director.weather.cover=.84;a.director.weather.snow=1;
      a.renderer.setAnimationLoop(null);
      for(let i=0;i<5;i++)a.step(1/30);
      g.interact();}""",pair)
    page.keyboard.press('f')
    page.locator('.form-dialog[open]').get_by_text('开始挑战',exact=True).wait_for()
    page.evaluate("""id=>{window.filmOpponent=f.npcs.get(id).actor;window.filmCast=false;window.filmJump=false;window.filmRecovered=false;window.filmSounds=[];
      window.filmCues=[];
      window.filmEnd=0;window.filmTime=0;
      const event=f.combat.host.event.bind(f.combat.host);
      f.combat.host.event=(side,id,e)=>{
        if(side==='player'&&e.name==='ultimate')filmCues.push({t:filmTime,kind:e.type,sound:e.sound,beat:e.index});
        event(side,id,e);
      };
      const play=f.visual.play.bind(f.visual);f.visual.play=(e,lily)=>{filmSounds.push([filmTime,{...e},lily]);play(e,lily);};
    }""",opponent)
    info=page.evaluate("({season:a.director.sky.season,date:a.director.sky.date,minute:a.director.minute,snow:a.director.weather.snow,bundle:Array.from(document.scripts,s=>s.src).find(x=>x.includes('/home-'))})")
    assert info['season']==3 and info['minute']==470,info
    if guard_break:
        try:return guard_break_probe(page,info,cdp,directory)
        finally:ctx.close()
    silent=directory/f'{index}-silent.mp4'
    movie=directory/f'{index}.mp4'
    enc=None
    if not rehearsal:
        enc=subprocess.Popen(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','image2pipe','-c:v','mjpeg','-framerate',str(FPS),'-i','-','-an','-c:v','libx264','-preset','fast','-crf','19','-maxrate','18M','-bufsize','36M','-pix_fmt','yuv420p',str(silent)],stdin=subprocess.PIPE)
    def write_frame():
        raw=base64.b64decode(cdp.send('Page.captureScreenshot',{'format':'jpeg','quality':91,'fromSurface':True})['data'])
        enc.stdin.write(raw)
        return raw
    shots=[]
    motion_states=set()
    hold=None
    held_frames=0
    drift={key:0 for key in ('foeFeet','root','head')}
    releases=[]
    result_jump=None
    previous=None
    jump_frame=ultimate_frame=None
    try:
        for frame in range(FPS*85):
            if previous and not previous['cast'] and frame/FPS>3.15 and frame%3==0:
                page.evaluate('t=>window.filmTime=t',frame/FPS)
                page.keyboard.press('q')
            state=page.evaluate(TICK,[frame,FPS,player])
            assert not state['slimeSpell'],'The slime cast alongside the selected human form'
            motion_states.add(state['locomotion'])
            if state['locked'] is not None:
                if hold is None:hold=state
                held_frames+=1
                for key in drift:drift[key]=max(drift[key],dist(state[key],hold[key]))
                assert state['bone']==hold['bone'],'Opponent pose clock advanced during the ultimate'
            elif hold is not None:
                releases.append({'frame':frame,'targetMeters':dist(state['root'],hold['root']),
                                 'cameraMeters':dist(state['cam'],previous['cam'])})
                hold=None
            if previous and state['end']==frame and frame>0:
                result_jump=dist(state['root'],previous['root'])
            previous=state
            if enc:
                raw=write_frame()
                if jump_frame is None and state['locomotion'] in ('rise','apex') and frame>=FPS+9:
                    jump_frame=frame
                moment={'phoebe':4.58,'guardian':1.12,'florolo':1.62}[player]
                if ultimate_frame is None and state['move']=='ultimate' and state['elapsed']>=moment:
                    (OUT/f'island-forms-ultimate-stop-{player}.jpg').write_bytes(raw)
                    ultimate_frame=frame
            if frame%15==0:shots.append([frame,state['move'],state['enemy'],state['hp'],state['foe'],state['cam'],state['fov']])
            if frame%(FPS*5)==0:print(player,frame,state['move'],state['hp'],state['foe'],flush=True)
            if errors:raise RuntimeError(errors)
            if state['end'] and frame>=state['end']+FPS:break
        else:raise RuntimeError(('battle did not settle',state,shots[-3:]))
        page.locator('.form-dialog[open]').get_by_text('回到岛上',exact=True).click()
        start=last=state['root']
        home=page.evaluate('id=>f.locations.get(id)',opponent)
        max_step=0
        for return_frame in range(1,12*FPS+1):
            moved=page.evaluate("""([time,fps,id])=>{
              window.filmTime=time;a.step(1/fps);
              return {position:filmOpponent.root.position.toArray(),returning:f.npcs.get(id).returning};
            }""",[(frame+return_frame)/FPS,FPS,opponent])
            pos=moved['position']
            max_step=max(max_step,dist(pos[::2],last[::2]))
            last=pos
            if enc:write_frame()
            if not moved['returning']:break
        walkback={'start':start,'home':home,'firstFrame':frame+1,'frames':return_frame,
                  'maxStep':max_step,'remainingMeters':dist(last[::2],home[::2])}
        assert max_step<.10 and walkback['remainingMeters']<.04,walkback
    finally:
        if enc:
            enc.stdin.close()
            if enc.wait()!=0:raise RuntimeError('FFmpeg frame encode failed')
    total_frames=frame+1+return_frame
    duration=total_frames/FPS
    print(player,'settlement',duration,state,flush=True)
    assert state['cast'] and state['jump'] and state['recovered'],state
    assert held_frames>FPS and max(drift.values())<1e-5,(held_frames,drift)
    assert releases and max(cut['targetMeters'] for cut in releases)<.35,releases
    assert result_jump is not None and result_jump<.35,result_jump
    events=page.evaluate("filmSounds.length")
    assert events>5
    cues=page.evaluate("filmCues")
    if player=='phoebe':
        assert [e.get('sound') for e in cues if e['kind']=='ultimateCue'].count('cut')>=4,cues
        assert any(e.get('sound')=='wave' for e in cues),cues
    elif player=='guardian':
        assert sum(e['kind']=='bellLand' for e in cues)>=3,cues
    else:
        assert {e['beat'] for e in cues if e['kind']=='scoreBeat'}>={0,1,2,3,4},cues
    if not rehearsal:
        mux_game_audio(page,duration,silent,directory/f'{index}.wav',movie)
    ctx.close()
    return {'player':player,'opponent':opponent,'frames':total_frames,'won':state['won'],'jump':state['jump'],'ultimate':state['cast'],
            'jumpFrame':jump_frame,'ultimateFrame':ultimate_frame,'states':sorted(motion_states),'clock':info,'sfx':events,
            'heldFrames':held_frames,'driftMeters':drift,'releases':releases,'settlementDisplacement':result_jump,
            'walkback':walkback,'cues':cues,'samples':shots}


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--base',default='http://127.0.0.1:5278')
    parser.add_argument('--rehearsal',action='store_true')
    parser.add_argument('--guard-break',action='store_true',help='Cast Q on the first frame of the guardian AI dodge')
    args=parser.parse_args()
    with sync_playwright() as pw:
        html=urlopen(args.base,timeout=10).read().decode()
        entry=re.search(r'src="([^"]*/home-[^"]+\.js)"',html).group(1)
        digest=hashlib.sha256(Path(__file__).read_bytes()+urlopen(urljoin(args.base,entry),timeout=20).read())
        for name in ('Phoebe','Qgirl','Florolo'):
            digest.update(urlopen(args.base+'/forms/'+name+'.glb',timeout=20).read())
        directory=Path(tempfile.gettempdir())/('slimefable-winter-'+digest.hexdigest()[:16])
        directory.mkdir(exist_ok=True)
        browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--use-gl=angle','--use-angle=d3d11','--ignore-gpu-blocklist','--disable-gpu-vsync','--autoplay-policy=no-user-gesture-required'])
        if args.guard_break:
            try:encounter(browser,args.base,DUELS[0],directory,0,guard_break=True)
            finally:browser.close()
            return
        audit=[]
        for i,pair in enumerate(DUELS):
            manifest=directory/f'{i}.json'
            if not args.rehearsal and manifest.exists() and (directory/f'{i}.mp4').exists():
                audit.append(json.loads(manifest.read_text(encoding='utf8')))
                continue
            record=encounter(browser,args.base,pair,directory,i,args.rehearsal)
            audit.append(record)
            if not args.rehearsal:manifest.write_text(json.dumps(record),encoding='utf8')
        browser.close()
        if args.rehearsal:return
        playlist=directory/'order.txt'
        playlist.write_text("".join(f"file '{i}.mp4'\n" for i in range(len(audit))),encoding='utf8')
        film=OUT/'island-forms-ultimate-stop.mp4'
        subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',str(playlist),'-c','copy','-movflags','+faststart',str(film)],check=True)
        subprocess.run(['ffmpeg','-v','error','-xerror','-i',str(film),'-f','null','-'],check=True)
        film.with_suffix('.json').write_text(json.dumps(audit,ensure_ascii=False,indent=2),encoding='utf8')


if __name__=='__main__':
    main()
