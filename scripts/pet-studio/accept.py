"""Production UI and in-world checks in a fresh, headless session."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,os,sys

out=Path(__file__).resolve().parents[2]/'qa/evidence/pet-studio'
out.mkdir(exist_ok=True,parents=True)
en='en' in sys.argv
tag='-en' if en else ''
errors=[]
def shot(name):
    p.wait_for_timeout(320)
    p.screenshot(path=out/(name+tag+'.jpg'),quality=94)
    print(name,flush=True)
def action(name):
    p.locator('.companion-book[open] button[data-action="'+name+'"]').first.click()
def ready():
    wait("document.querySelector('.pet-preview[data-ready]')",timeout=35000)

def run():
    p.goto(os.getenv('PET_URL','http://127.0.0.1:5180/'),wait_until='domcontentloaded')
    wait("window.__slime?.ready&&__game.state==='play'",timeout=110000)
    print('ready',flush=True)
    wait("__game.companions.visible",timeout=14000)
    e("()=>{window.g=__game;window.panel=g.companions;window.s=__slime;window.ranch=g.builder.ranch}")
    print(e("document.querySelector('script[src*=home-]').src"),flush=True)
    ready()
    shot('adoption')
    ids=e("Array.from(document.querySelectorAll('.species-list button'),b=>b.value)")
    assert len(ids)==10
    for id in ids:
        p.locator('.species-list button[value="'+id+'"]').click()
        ready()
        assert e("panel.model.group.getObjectByName('Buddy')!=null||!!panel.model.group.getObjectByName('Bone_021')")
        p.locator('.pet-preview').click()
        assert e("document.querySelector('.pet-tricks button[aria-pressed=true]')?.value")== 'happy'
        if id=='ranch-golden-retriever':shot('golden')
    p.locator('.species-list button[value=ranch-orange-tabby]').click()
    ready()
    for w,h in [(390,844),(844,390)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.wait_for_timeout(450)
        e("panel.root.scrollTop=0")
        shot('adoption-'+str(w))
        assert e("panel.root.scrollWidth<=panel.root.clientWidth+2")
        if w>h:p.keyboard.press('F1')
        else:action('help')
        wait("g.state==='guide'")
        p.wait_for_timeout(240)
        shot('guide-'+str(w))
        p.locator('.g-scroll').evaluate("v=>v.scrollTop=v.scrollHeight")
        p.keyboard.press('F1')
        wait("g.state==='play'&&panel.visible")
        ready()
        assert e("panel.selected==='ranch-orange-tabby'")
    p.set_viewport_size(dict(width=1280,height=800))
    action('claim')
    wait("ranch.pets.size===1")
    e("window.pet=[...ranch.pets.values()][0];window.saved=g.save.data.life.home.ranch.animals[0];")
    wait("pet.model.group.getObjectByName('Crown')!==undefined")
    assert e("saved.speciesId==='ranch-orange-tabby'&&saved.following")
    p.wait_for_timeout(1800)
    shot('arrival')
    if p.locator('[data-ad=close]:visible').count():p.locator('[data-ad=close]:visible').first.click()
    e("panel.open('pets')")
    action('bond')
    ready()
    before=e("[saved.affection,saved.care.reserve,saved.lastPetDay,g.save.data.life.coins]")
    shot('closeup')
    for pose in ['eat','sleep','happy','walk','run','notice','stretch','sniff','sit','swim','float','idle']:
        p.locator('.pet-tricks button[value='+pose+']').click()
        p.wait_for_timeout(150)
        if pose=='sleep':
            wait("panel.model.group.getObjectByName('Lids').visible")
            shot('sleep')
    assert before==e("[saved.affection,saved.care.reserve,saved.lastPetDay,g.save.data.life.coins]")
    action('pets')
    shot('care')
    action('pet')
    assert e("!!g.save.data.life.home.ranch.animals[0].lastPetDay")
    e("panel.close()")
    e("""()=>{window.poses=[];const orig=pet.model.setPose;pet.model.setPose=(pose,speed)=>{if(poses.at(-1)!==pose)poses.push(pose);orig(pose,speed)};
      const [x,y,z]=s.position;s.teleport([x+3,y+.12,z]);}""")
    wait("poses.includes('run')||poses.includes('walk')",timeout=15000)
    p.wait_for_timeout(1800)
    print(e("poses"),flush=True)
    e("""()=>{const a=__app; a.ctx.onUpdate(()=>{
       const group=pet.model.group,[x,y,z]=group.position.toArray(),angle=group.rotation.y+.4;
       const size=group.scale.x*1.2;
       a.camera.position.set(x+Math.sin(angle)*size,y+size*.42,z+Math.cos(angle)*size);
       a.camera.lookAt(x,y+size*.21,z);a.camera.updateMatrixWorld()})}""")
    p.wait_for_timeout(600)
    shot('home')
    # Exercise growth and replacement on a disposable in-memory pet only.
    if not en:
        for species,expected in [('chick','hen'),('duckling','pekin-duck'),('capybara','capybara')]:
            e('''v=>{const a=g.save.data.life.home.ranch.animals[0];
              a.speciesId='ranch-'+v;a.care.born=Date.now()-8*86400000;
              ranch.sync();window.pet=[...ranch.pets.values()][0]}''',species)
            wait("pet.model.group.getObjectByName('Crown')!==undefined||!!pet.model.group.getObjectByName('Bone_021')")
            assert e("pet.asset")=='ranch-'+expected
            e("ranch.respond(pet.animal.id,'feed')")
            p.wait_for_timeout(700)
            shot('home-'+expected)
    assert not errors,errors

with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    p=b.new_page(viewport=dict(width=1280,height=800),locale='en-US' if en else 'zh-CN')
    p.set_default_timeout(12000)
    p.on('pageerror',lambda x:(errors.append(str(x)),print(str(x)[:120],flush=True)))
    p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.locale.v1','"+('en' if en else 'zh-CN')+"')")
    e=p.evaluate;wait=p.wait_for_function
    try:run()
    except Exception:
        shot('failure')
        print(errors,e("document.body.innerText.slice(-360)"))
        raise
    finally:b.close()
