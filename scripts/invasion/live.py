"""Play through using native primary and E/R actions only. No health or reward overrides."""
import time,subprocess,os
react=os.getenv("INVASION_DODGE")=="1"
def fight(p,out):
    e=p.evaluate
    p.keyboard.press('f')
    p.wait_for_function("w.phase==='scouts'")
    start=time.monotonic()
    last=-10
    # Use the current character's attack path, as in a primary tap, plus key events.
    e("""()=>{window.taps=setInterval(()=>{if(w.fighting&&s.magicInputAvailable)s.attack()},210)}""")
    if react:
        e("""()=>{window.evade=setInterval(()=>{
           if(!w.fighting)return;
           const cast=w.pack.units.some(u=>u.spell&&u.spell.beats.some(t=>{
             const when=t*u.spell.length-u.spell.time;
             return when>.025&&when<.145
           }));
           const [x,,z]=s.position,[a,,b]=w.arena.center;
           if(cast){
             const keys=[x>a?'KeyA':'KeyD'];
             if(Math.abs(z-b)>2)keys.push(z>b?'KeyW':'KeyS');
             for(const key of keys)s.keys.add(key);
             s.startHomeDash();
             for(const key of keys)s.keys.delete(key);
           }
        },32)}""")
    i=0
    while time.monotonic()-start<300:
        phase,sec,targets,hp=e("[w.phase,w.seconds,w.pack.units.map(u=>u.t.health),w.arena.forms.combat.healthByElement]")
        if sec>last+6:
            print('LIVE',phase,round(sec,1),targets,hp,flush=True)
            last=sec
        if phase in ['tame','lost','watch']:break
        if i%4==0:p.keyboard.press('e')
        if i%6==1:p.keyboard.press('r')
        if react:
            if i%9==3:p.keyboard.press(['3','4','1','2','5','6'][i//9%6])
            if i%12==10:p.keyboard.press('q')
        elif i%18==12:p.keyboard.press('2' if i%36==12 else '1')
        i+=1
        p.wait_for_timeout(610)
    e("clearInterval(taps);clearInterval(window.evade)")
    print('END',phase,sec,targets,hp,flush=True)
    if phase=='tame':
        p.wait_for_timeout(1800)
        p.keyboard.press('f')
        p.wait_for_function("w.phase==='watch'")
        p.keyboard.press('b')
        p.locator('[data-dextab=wild]').first.click(timeout=5000)
        p.wait_for_timeout(1050)
        p.locator('.wild-journal [data-choose]').click()
        p.keyboard.press('Escape')
        p.wait_for_timeout(470)
        p.keyboard.press('y')
        p.wait_for_function('w.pet?.actor.model',timeout=12000)
        p.wait_for_timeout(2000)
        p.keyboard.press('f')
        p.wait_for_timeout(5750)
        p.keyboard.press('y')
    path=p.video.path()
    p.context.close()
    target=out/(('marsh-dodge.mp4' if react else 'marsh-battle.mp4') if phase=='tame' else ('attempt2.mp4' if react else 'attempt.mp4'))
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',str(path),'-c:v','libx264','-crf','19','-preset','fast','-pix_fmt','yuv420p','-movflags','+faststart',str(target)],check=True)
    print(target,flush=True)

