"""Isolated Chrome only. Verify real camera, the original stairs and room activities."""
import argparse
import json
from pathlib import Path
import runpy
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "qa/evidence/hanlu-visits"
GAME = runpy.run_path(str(ROOT / "scripts/qa-home-companions.py"))
OUT.mkdir(exist_ok=True, parents=True)


def shot(p, name):
    # The fluid mesh arrives asynchronously, including after every teleport.
    p.evaluate("""async()=>{
        for(let i=0;i<3;i++){
          while(s.busy)await new Promise(r=>setTimeout(r,5));
          a.step(.008);
        }
    }""")
    assert p.evaluate("s.latest.generation===s.generation && s.latest.count>0")
    p.screenshot(path=OUT/(name+".jpg"), type="jpeg", quality=92)
    print(name, flush=True)


def start(browser, base, phone=False):
    context, p = GAME["start"](browser, base, phone, {"v":1,"quality":"medium","life":{"home":{"ranch":{"animals":[],"starter":"later"}}}})
    errors = []
    p.on("pageerror", lambda error: errors.append(str(error)))
    p.on("console", lambda m: errors.append(m.text) if m.type=="error" and "Shader Error" in m.text else None)
    if p.get_by_text('暂时不养',exact=True).is_visible():
        p.get_by_text('暂时不养',exact=True).click()
    if p.locator('dialog[open] [data-action="close"]').count():
        GAME["tap"](p, "close")
    print("home ready",p.evaluate("[g.state,s.inputLock,document.documentElement.lang]"),flush=True)
    p.wait_for_function("g.cottage.parts.length>=32",timeout=90000)
    p.evaluate("""()=>{const el=document.querySelector('[data-locale]');if(el){el.value='zh-CN';el.dispatchEvent(new Event('change',{bubbles:true}))}}""")
    p.add_style_tag(content=".toast,#toast{display:none!important}")
    p.evaluate("""()=>{
      window.place=(x,y,z,yaw=0,pitch=.23,arm=2.6)=>{
        s.arm=arm;s.yaw=yaw;s.pitch=pitch;
        s.teleport([-21+x*.72,.14+y*.72,16+z*.72]);step(16);g.interact()
      };
      a.director.setTime(800);a.director.mode='clear';a.director.update(a.director.weather.time+80);step(12);
    }""")
    return context, p, errors


def tour(p):
    p.keyboard.press("F3")
    p.evaluate("""()=>{
      const parts=g.cottage.parts,T=a.ctx.THREE;
      window.shell=parts.filter(m=>/Walls|Shell|Roof|Gallery|Floor|Awning/.test(m.name)).map(m=>[m,m.material]);
      const awning=parts.find(m=>m.name==='SM_Gallery_Awning');
      awning.geometry.computeBoundingBox();
      if(awning.geometry.boundingBox.max.y>=3.38)throw Error('Tiles above the upper floor');
      const bedroom=new T.Box3(new T.Vector3(-28.2,2.58,9.5),new T.Vector3(-25.32,4.7,13.4));
      const trees=[];
      a.ctx.scene.traverse(n=>{
        if(n.name==='garden-nature-wisteria'){
          const b=new T.Box3().setFromObject(n);
          if(b.intersectsBox(bedroom))throw Error('Wisteria intersects upper bedroom');
          if(!b.isEmpty())trees.push(b.min.toArray());
        }
      });
      if(!trees.some(v=>v[0]<-32&&v[2]>9&&v[2]<15))throw Error('Missing relocated arbor');
    }""")
    p.evaluate("place(-.895,.1,-.9)")
    p.keyboard.down("w")
    try:
        for name, z in [("entry",-2.5),("stairs",-5.8),("steps",-7),("landing",-8.4)]:
            result=p.evaluate("""async z=>{
              let drift=0,angle=0,frames=0;
              while(s.position[2]>16+z*.72 && frames++<70){
                while(s.busy)await new Promise(r=>setTimeout(r,5));
                a.step(.016);
                drift=Math.max(drift,a.camera.position.distanceTo(s.camPos));
                angle=Math.max(angle,Math.abs(a.camera.getWorldDirection(a.camera.position.clone()).x));
              }
              return {drift,angle,frames,pos:s.position}
            }""", z)
            print(result, flush=True)
            assert result["drift"]<1e-5 and result["angle"]<.001 and result["frames"]<70
            shot(p,name)
    finally:
        p.keyboard.up("w")
    assert p.evaluate("s.position[1]>2.5")
    for name, args in [
        ("stairs-side",[-.895,1.81,-5.88,.48,.6]),
        ("stairs-low",[-.895,2.49,-6.8,-.22,.05]),
        ("stairs-high",[-.895,2.49,-6.8,.27,1.04,3.2]),
        ("bedroom",[-7.95,3.38,-5.14]),
        ("bedroom-side",[-7.25,3.38,-5.3,.56,.67,3.25]),
        ("pet-door",[-8,.1,5.22]),
        ("pet-room",[-8,.1,3.95,.18,.34]),
        ("tea-room",[8,.1,3.96]),
        ("kitchen",[-7.95,.1,-5.1]),
        ("salon",[4.05,.1,-5.05]),
        ("court",[0,.04,6.4,.3,.56,11]),
    ]:
        p.evaluate("v=>place(...v)",args)
        assert p.evaluate("shell.every(([m,mat])=>m.material===mat&&mat.opacity===1&&m.visible)")
        shot(p,name)
    p.keyboard.press("F3")


def play(p, phone=False):
    p.set_default_timeout(12000)
    suffix='-phone' if phone else ''
    def tap(key):
        b=p.locator(f'.hanlu[open] [data-visit="{key}"]').last
        if phone:
            b.tap()
        else:
            b.click()

    def enter(x,h=.1):
        p.evaluate("([x,h])=>{place(x,h,-4.98,0,.28);step(2)}",[x,h])
        print("room",p.evaluate("[g.focus?.spot?.id,s.position]"),flush=True)
        if phone:
            p.locator('.prompt[data-act="interact"]').tap()
        else:
            p.keyboard.press('f')
        assert p.locator('.hanlu[open]').count()
        p.evaluate("step(2)")

    def help_roundtrip():
        before=p.locator('.hanlu').inner_text()
        for keyboard in [False,True]:
            if keyboard:
                p.keyboard.press('F1')
            else:
                tap('help')
            assert p.evaluate("""()=>{let el=document.querySelector('.hanlu');
              el.scrollTop=el.scrollHeight;
              return el.scrollWidth<=el.clientWidth+1&&el.querySelectorAll('p').length>=4
                &&el.scrollTop+el.clientHeight>=el.scrollHeight-2}""")
            if keyboard:
                p.keyboard.press('Escape')
            else:
                tap('back')
            assert p.locator('.hanlu').inner_text()==before

    enter(4.05)
    shot(p,"invite"+suffix)
    index=0 if phone else 3
    tap('invite:'+str(index))
    if phone:
        p.wait_for_function("g.visits.animal.group.children.some(c=>c.isGroup)")
    else:
        assert p.evaluate("g.visits.human.group.parent===a.ctx.scene")
    p.evaluate("step(5)")
    shot(p,"table"+suffix)
    tap('card:2')
    help_roundtrip()
    tap("back")
    p.evaluate("step(2)")
    assert p.evaluate("!s.inputLock&&g.state==='play'")
    shot(p,"visitor"+suffix)
    enter(4.05)
    assert p.evaluate('g.visits.cards.turn===1')
    for card in [4,5,1,3]:
        tap('card:'+str(card))
    assert p.evaluate('g.visits.cards.done')
    help_roundtrip()
    tap("deal")
    assert p.evaluate("g.visits.cards.turn===0")
    tap('back')
    if not phone:
        enter(-7.95)
        tap('cook:0')
        assert p.evaluate('g.visits.wrong')
        for n in [3,2,1]:
            tap('cook:'+str(n))
        tap('back')
        enter(-4.05)
        tap('serve')
        assert p.evaluate('g.visits.served')
        tap('back')
        enter(-7.95,3.38)
        tap('lamp:2')
        tap('back')
        p.evaluate("step(3)")
        shot(p,"jade")
        enter(-4.05,3.38)
        tap('rest')
        shot(p,'rest')
        tap('back')
        enter(4.05,3.38)
        tiles=p.evaluate("g.visits.pairs.tiles")
        for i in sorted(range(8),key=lambda k: tiles[k]):
            tap('flip:'+str(i))
        assert p.evaluate('g.visits.pairs.done')
        tap('back')
    enter(7.95,3.38)
    tap('demo')
    p.wait_for_function('g.visits.highlight===-1')
    song=p.evaluate("g.visits.guest.song")
    tap('note:'+str((song[0]+1)%5))
    for i,n in enumerate(song):
        tap('note:'+str(n))
        if i==1:
            shot(p,'song'+suffix)
            help_roundtrip()
    assert p.evaluate('g.visits.played===5')
    tap('back')
    enter(7.95)
    shot(p,'book'+suffix)
    print('records',p.evaluate("""Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem('slimefable.web.save.v1')).life.records).filter(([k])=>k.startsWith('hanlu')))"""),flush=True)
    tap('choose')
    tap('invite:'+('1' if phone else '2'))
    p.evaluate("step(2)")
    tap('bye')
    assert p.evaluate('!s.inputLock&&!g.visits.guest&&!g.visits.human&&!g.visits.animal')
    p.evaluate("""()=>{const el=document.querySelector('[data-locale]');el.value='en';el.dispatchEvent(new Event('change',{bubbles:true}));step(2)}""")
    enter(4.05)
    tap('invite:1')
    p.wait_for_function("g.visits.animal.group.children.some(c=>c.isGroup)")
    assert 'Tide Cards' in p.locator('.hanlu').inner_text()
    help_roundtrip()
    shot(p,'english'+suffix)
    tap('bye')
    p.keyboard.press('F1')
    p.locator('.g-card h4',has_text="Guests at Hanlu House").scroll_into_view_if_needed()
    p.locator('.guide-modal [data-act=close]').last.click()
    assert p.evaluate("g.state==='play'")


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--base",default="http://127.0.0.1:5180/")
    parser.add_argument("--phone",action="store_true")
    parser.add_argument("--tour",action="store_true")
    opt=parser.parse_args()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel="chrome", headless=True,
            args=["--enable-webgl","--use-gl=angle","--ignore-gpu-blocklist","--lang=zh-CN"])
        if not opt.phone:
            ctx,p,errors=start(browser,opt.base)
            if opt.tour:
                tour(p)
            else:
                play(p)
            assert not errors, errors
            ctx.close()
        if not opt.tour:
            ctx,p,errors=start(browser,opt.base,True)
            play(p,True)
            assert not errors,errors
            ctx.close()
        browser.close()
