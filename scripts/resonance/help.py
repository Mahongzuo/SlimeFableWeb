from play import *
def gate(browser,en):
 p=browser.new_page(viewport={'width':960,'height':580},has_touch=True)
 p.add_init_script(qa.NO_LOCK)
 if en:p.add_init_script("localStorage.setItem('slimefable.locale.v1','en')")
 p.goto('http://127.0.0.1:5180/level.html?id=1021-rpg',wait_until='domcontentloaded')
 p.wait_for_function("window.__slime?.ready",timeout=125000)
 p.locator('[data-primary]').click()
 p.wait_for_function("__level.phase==='play'")
 for portrait in (False,True):
    if portrait:
        p.set_viewport_size({'width':390,'height':844})
        p.locator('.gate-help-launch').tap()
    else:p.keyboard.press('F1')
    panel=p.locator('#gate-help[open]');panel.wait_for(timeout=5000)
    panel.locator('summary').tap()
    assert panel.evaluate('p=>p.scrollWidth<=p.clientWidth+1')
    text=panel.inner_text()
    print('gate',en,portrait,'0.8' in text,len(text),flush=True)
    assert '0.8' in text
    panel.locator('ol li').last.scroll_into_view_if_needed()
    p.screenshot(path=out/('gate-'+('en' if en else 'zh')+('-tall' if portrait else '-wide')+'.jpg'),quality=90)
    p.keyboard.press('Escape')
    assert not panel.count() and p.evaluate("__level.phase==='play'")
 p.context.close()
def duel(browser):
 p=launch(browser)
 p.evaluate("()=>{s.magic.endExploration();g.duel.open('al-khwarizmi',1);window.duel=g.duel}")
 p.wait_for_function('duel.actor?.ready')
 p.locator('[data-duel-start]').click()
 p.keyboard.press('F1')
 assert p.evaluate('duel.help')
 p.screenshot(path=out/'duel-help.jpg',quality=92)
 p.keyboard.press('Escape')
 assert p.evaluate("duel.phase==='fight'&&!duel.help")
 p.evaluate('''()=>{const hero=duel.actor,r=hero.resonance,b=r.onBeat;window.log=[];
    r.onBeat=x=>{b(x);log.push([x.kind,hero.grounded])}}
 ''')
 p.set_default_timeout(5000)
 for w,h in [(390,844),(844,390),(960,540)]:
    p.set_viewport_size({'width':w,'height':h})
    p.wait_for_timeout(100)
    assert p.locator('.duel-moves button').evaluate_all("""buttons=>buttons.every(b=>{
        const r=b.getBoundingClientRect();return b===document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
    })""")
    p.screenshot(path=out/('duel-'+str(w)+'.jpg'),quality=90)
 p.evaluate("""()=>{const [x,y,z]=duel.foe.target.position;duel.actor.teleport([x,0,z+1.5]);}""")
 p.locator('.duel-moves button').nth(1).tap();p.wait_for_timeout(100)
 for i in range(3):
    p.locator('.duel-moves button').first.tap()
    p.wait_for_timeout(100)

 p.wait_for_timeout(600)
 print('duel',p.evaluate('[log,duel.actor.combat.totalHits,duel.foe.target.health]'),flush=True)
 p.screenshot(path=out/'duel.jpg',quality=92)
 p.context.close()
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle'])
 if build!='spar':
    for lang in (False,True):gate(b,lang)
 duel(b)
 b.close()
