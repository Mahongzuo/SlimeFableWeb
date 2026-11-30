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
                assert any(n[0]=='attack.ogg' for n in actual),(element,key,actual)
                page.wait_for_timeout(90)
            else:
                offset,duration=REGIONS[element][key]
                assert any(n[0]==element+'.ogg' and abs(n[1]-offset)<.00001 and abs(n[2]-duration)<.00001 for n in actual),(element,key,actual)
                assert not any(n[0] in ['attack.ogg','magic.mp3'] for n in actual),(element,key,actual)
        results[element]=keys
    return results


def scene(browser,base,home):
    page=browser.new_page(viewport={'width':800,'height':640})
    page.add_init_script(PROBE)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(base+('' if home else 'level.html?id=1021-rpg'),wait_until='domcontentloaded')
    page.wait_for_function("window.__slime?.ready && "+("__game.state==='play'" if home else "__level.phase==='play'"),timeout=150000)
    if home:
        later=page.get_by_text('暂时不养',exact=True)
        if later.is_visible():later.click()
    page.keyboard.press('Shift')
    page.evaluate("()=>{window.actor=__slime;actor.ctx.renderer.setAnimationLoop(null)}")
    page.wait_for_function("['water','wind','fire','volt','dark','stone'].every(n=>decoded.has(n+'.ogg'))")
    result=audition(page,range(6))
    assert not errors,errors
    print('home' if home else 'rpg','42 actions verified',flush=True)
    if home:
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
