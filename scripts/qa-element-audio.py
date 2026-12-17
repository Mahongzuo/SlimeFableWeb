"""Verify the regions actually started by game actions in headless Chrome (no pointer lock)."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
REGIONS=json.loads((ROOT/'src/audio/element-clips.json').read_text())
ELEMENTS=['water','wind','fire','volt','dark','stone']
PROBE="""Element.prototype.requestPointerLock=()=>Promise.resolve();
localStorage.setItem('slimefable.web.save.v1', JSON.stringify({v:1,quality:'low',homeWeather:'clear'}));
const urls=new WeakMap(),clips=new WeakMap();
window.decoded=new Set();window.notes=[];
const read=Response.prototype.arrayBuffer,decode=BaseAudioContext.prototype.decodeAudioData,start=AudioBufferSourceNode.prototype.start;
Response.prototype.arrayBuffer=async function(){const b=await read.call(this);urls.set(b,this.url);return b;};
BaseAudioContext.prototype.decodeAudioData=async function(bytes){
  const b=await decode.call(this,bytes),url=urls.get(bytes);
  if(url?.includes('/audio/')){const file=url.split('/').pop();clips.set(b,file);decoded.add(file);}return b;
};
AudioBufferSourceNode.prototype.start=function(...args){
  if(clips.has(this.buffer))notes.push([clips.get(this.buffer),args[1]??0,args[2]??0]);
  return start.apply(this,args);
};"""


def audition(page, elements):
    results={}
    for index in elements:
        element=ELEMENTS[index]
        page.evaluate("""index=>{const s=window.actor;s.magic?.endExploration();s.cancelMagicInput();s.skills.reset();
            s.combat.reset();s.setElement(index,true);s.inputLock=false;}""",index)
        keys=[f'basic{i}' for i in range(1,5)]+list('ERQ')
        for key in keys:
            actual=page.evaluate("""async key=>{
              const s=window.actor;
              while(s.combat.active)s.combat.update(.04,s.position,s.elapsed,s.meleeHit);
              s.renderCombat(()=>{});await Promise.resolve();notes.length=0;
              if(key.startsWith('basic'))s.attack();
              else{if(!s.castSkill(key))throw Error('cast rejected '+key);}
              s.renderCombat(()=>{});
              await new Promise(r=>setTimeout(r,20));
              return notes.slice();
            }""",key)
            if index==5 and key.startswith('basic'):
                # Existing raw clips have a short repetition gate in the home mixer.
                assert sum(n[0]=='attack.ogg' for n in actual)==1,(element,key,actual)
                assert not any(n[0]=='stone.ogg' for n in actual),(element,key,actual)
                page.wait_for_timeout(90)
            else:
                offset,duration=REGIONS[element][key]
                assert any(n[0]==element+'.ogg' and abs(n[1]-offset)<.00001 and abs(n[2]-duration)<.00001 for n in actual),(element,key,actual)
                assert not any(n[0] in ['attack.ogg','magic.mp3'] for n in actual),(element,key,actual)
        results[element]=keys
    return results


def stages(page):
    def verify(bank, keys, actual):
        for key in keys:
            offset,duration=REGIONS[bank][key]
            assert any(f==bank+'.ogg' and abs(o-offset)<.00001 and abs(d-duration)<.00001
                       for f,o,d in actual),(bank,key,actual)

    records={}
    for i,bank in enumerate(ELEMENTS):
        actual=page.evaluate("""async i=>{
            const m=actor.magic;m.cancel();notes.length=0;
            m.channel(i,'start',0);m.channel(i,'hold',.03);m.channel(i,'release',0);
            await Promise.resolve();return notes.slice()
        }""",i)
        keys=['channel']+({4:['throw'],5:['smash']}.get(i,[]))
        verify(bank,keys,actual)
        records[bank]=keys
    for i in [2,4,5]:
        bank=ELEMENTS[i]
        actual=page.evaluate("""async i=>{
            const s=actor,m=s.magic;m.cancel();s.setElement(i,true);s.skills.reset();notes.length=0;
            if(!s.castSkill('Q'))throw Error('Q rejected');
            s.renderCombat(()=>{});
            if(i===5){m.cut('start',-.4,.2);m.cut('end',.4,-.2)}
            else for(let j=0;j<110;j++)m.update(.04);
            await Promise.resolve();return notes.slice();
        }""",i)
        keys=['fall','release'] if i==2 else ['release']
        verify(bank,keys,actual)
        records[bank]+=keys
    for form,event,name,key in [('phoebe','move','slash2','slash2'),('guardian','bellRelease','skill','icicle'),
                                 ('florolo','scoreBeat','slash1','note')]:
        actual=page.evaluate("""async ([id,type,name])=>{
            const f=__game.forms,a=await f.load(id,f.bodies);notes.length=0;
            a.event({type,name,x:0,y:0,z:0,yaw:0,index:0});
            await Promise.resolve();return notes.slice()
        }""",[form,event,name])
        verify('forms',[key],actual)
        records[form]=key
    records['comboPeak']=page.evaluate("""async ()=>{
        const emit=actor.options.onCombatCue;
        for(let step=0;step<4;step++){
            emit({element:2,weight:'cast',source:{kind:'basic',step,batch:step+100}});
            emit({element:2,weight:step===3?'heavy':'contact',source:{kind:'basic',step,batch:step+100}});
            await samplePeak(235);
        }
        return peakValue
    }""")
    assert .01<records['comboPeak']<1,records
    page.evaluate("()=>__game.pauseGame()")
    page.locator('[data-sound-mute]').first.evaluate("b=>b.click()")
    assert page.evaluate("JSON.parse(localStorage.getItem('slimefable.sound.v1')).muted")
    muted=page.evaluate("""async ()=>{
        notes.length=0;actor.magic.channel(1,'start',0);actor.magic.channel(1,'cancel',0);
        await Promise.resolve();return notes.slice()
    }""")
    assert not any(n[0]=='wind.ogg' for n in muted),muted
    page.wait_for_timeout(340)
    records['mutePeak']=page.evaluate("async()=>{peakValue=0;await samplePeak(200);return peakValue}")
    assert records['mutePeak']<.001,records
    page.locator('[data-sound-mute]').first.evaluate("b=>b.click()")
    page.evaluate("()=>__game.resume(false)")
    records['muted']=True
    print('stage and form cues verified',flush=True)
    return records


def scene(browser,base,home):
    page=browser.new_page(viewport={'width':800,'height':640})
    page.add_init_script(PROBE)
    if home:
        page.add_init_script("""localStorage.setItem('slimefable.sound.v1',JSON.stringify({music:0,ambient:0,effects:.7}));
          const meters=[],connect=AudioNode.prototype.connect;
          AudioNode.prototype.connect=function(to,...args){
            if(to===this.context.destination){
              const tap=this.context.createAnalyser();tap.fftSize=4096;
              connect.call(this,tap);meters.push(tap);
            }
            return connect.call(this,to,...args);
          };
          window.peakValue=0;
          window.samplePeak=async duration=>{
            const data=new Float32Array(4096),end=performance.now()+duration;
            while(performance.now()<end){
              for(const tap of meters){
                tap.getFloatTimeDomainData(data);
                for(const a of data)peakValue=Math.max(peakValue,Math.abs(a));
              }
              await new Promise(r=>setTimeout(r,25));
            }
          }""")
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(base+('' if home else 'level.html?id=1021-rpg'),wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.ready && "+("__game.state==='play'" if home else "__level.phase==='play'"),timeout=150000)
    if home:
        later=page.get_by_text('暂时不养',exact=True)
        if later.is_visible():later.click()
    page.keyboard.press('Shift')
    page.evaluate("()=>{window.actor=__slime;actor.ctx.renderer.setAnimationLoop(null)}")
    page.wait_for_function("['water','wind','fire','volt','dark','stone','forms','attack'].every(n=>decoded.has(n+'.ogg'))")
    result=audition(page,range(6))
    assert not errors,errors
    print('home' if home else 'rpg','42 actions verified',flush=True)
    if home:
        result['stages']=stages(page)
        page.evaluate("()=>{actor.magic.endExploration();__game.duel.open('al-khwarizmi',1)}")
        if page.evaluate('!__game.duel.active'):raise ValueError('duel visitor unavailable')
        page.wait_for_function('()=>{__game.duel.update(.032);return __game.duel.actor.ready}',polling=32,timeout=90000)
        page.evaluate("()=>{__game.duel.start();window.actor=__game.duel.actor}")
        result['duel']=audition(page,[0,3])
        print('duel 14 actions verified',flush=True)
    assert not errors,errors
    page.close();return result


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--base',default='http://127.0.0.1:5190/')
    args=parser.parse_args()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist','--enable-unsafe-webgpu'])
        result={name:scene(browser,args.base.rstrip('/')+'/',name=='home') for name in ['home','rpg']}
        browser.close()
    (ROOT/'qa/evidence/element-action-audio-browser.json').write_text(json.dumps(result,indent=2),encoding='utf8')
