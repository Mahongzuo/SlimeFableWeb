"""Run the island interaction checks with production assets and real browser input."""
import argparse
import base64
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'qa/evidence'
OFFSET = json.loads((ROOT / 'src/home/islands/cangque/placement.json').read_text())['z']
SETUP = """offset=>{
  const a=__app,g=__game,s=__slime,o=__ocean,i=o.islands.cangque,T=s.T;
  a.renderer.setAnimationLoop(null);
  a.renderer.setPixelRatio(1);
  const w=window.islandQA={a,g,s,o,i,T,offset,time:a.ctx.U.uTime.value};
  const sleep=()=>new Promise(r=>setTimeout(r,12));
  w.stream=async (x,z)=>{
    for(let n=0;n<650;n++){
      o.syncSea(x,z);
      if(n>25&&i.manifest&&!i.pending.size&&!i.queue.length&&!i.dirty&&i.bed(x,z)!==undefined)return;
      await sleep();
    }
    throw Error('岛屿分区未完成加载');
  };
  w.tick=n=>{
    for(let k=0;k<n;k++)g.update(w.time+=1/60,1/60);
  };
  w.hold=seconds=>{
    const now=performance.now()+300;
    for(let k=0;k<Math.ceil(seconds*60);k++){
      s.press.step(now+k*1000/60,1/60);
      s.magic.update(1/60);
      s.skills.step(1/60);
    }
  };
  w.advance=seconds=>{for(let k=0;k<Math.ceil(seconds*60);k++){s.magic.update(1/60);s.skills.step(1/60);}};
  w.at=(x,z)=>new T.Vector3(x,s.world.terrain(x,z),z);
  w.place=(x,z,y)=>{s.teleport([x,y??s.world.terrain(x,z),z]);s.swimming=false;};
  w.aim=()=>{
    const {x,y,z,dx,dz}=w.plant;
    const p=w.at(x+dx*2.8,z+dz*2.8);
    s.teleport(p.toArray());s.grounded=true;
    s.forward=[-dx,0,-dz];s.yaw=Math.atan2(dx,dz);
    a.camera.position.copy(p).add(new T.Vector3(dx*2.1,1.8,dz*2.1));
    a.camera.lookAt(x,y+.05,z);a.camera.updateMatrixWorld(true);
  };
  a.ctx.onUpdate(()=>{if(w.eye){a.camera.position.fromArray(w.eye);a.camera.lookAt(...w.look);a.camera.updateMatrixWorld(true);}});
  w.shot=async (eye,look)=>{
    for(let n=0;n<55;n++){
      if(s.frameAnchor&&Math.hypot(...s.frameAnchor.map((v,k)=>v-s.position[k]))<.09)break;
      w.tick(1);await sleep();
    }
    if(!s.frameAnchor||Math.hypot(...s.frameAnchor.map((v,k)=>v-s.position[k]))>=.09)
      throw Error('流体表面尚未追上角色位置');
    w.eye=eye;w.look=look;
    a.step(1/60);a.renderer.getContext().finish();w.eye=null;
    return a.renderer.domElement.toDataURL('image/jpeg',.9).split(',')[1];
  };
}"""


def shot(page, name, eye, look, prefix='cangque-interactions'):
    encoded = page.evaluate('([eye,look])=>islandQA.shot(eye,look)', [eye, look])
    (OUT / f'{prefix}-{name}.jpg').write_bytes(base64.b64decode(encoded))


def help_round_trip(page):
    button = page.locator('[data-act=guide]')
    panel = page.locator('.guide-modal')
    start = page.evaluate('__slime.position.slice()')
    page.keyboard.press('F1')
    panel.wait_for(state='visible')
    page.keyboard.press('F1')
    panel.wait_for(state='hidden')
    page.set_viewport_size({'width': 436, 'height': 820})
    if not button.is_visible():
        page.keyboard.press('F2')
    button.click()
    panel.wait_for(state='visible')
    page.locator('.guide-modal .g-scroll').evaluate('el=>el.scrollTop=el.scrollHeight')
    page.locator('.guide-modal .g-close').click()
    panel.wait_for(state='hidden')
    assert page.evaluate('__game.state') == 'play'
    assert page.evaluate('__slime.position.slice()') == start
    page.set_viewport_size({'width': 1080, 'height': 660})


def magic(page):
    plant = page.evaluate("""async ()=>{
      const w=islandQA,{i,s,offset}=w,e=s.magic.environment;
      const candidates=i.plantsNear(68,offset+121,145)
        .filter(p=>p.height>2 && p.height<12 && p.radius>1.4)
        .sort((a,b)=>Math.hypot(a.x-48,a.z-offset-137)-Math.hypot(b.x-48,b.z-offset-137));
      for(const p of candidates){
        const gx=Math.round(p.x),gz=Math.round(p.z);
        if(i.sample(gx,gz,true)<.65 || Math.abs(i.bed(p.x,p.z)-p.y)>.22)continue;
        await w.stream(p.x,p.z);
        if(e.inspect(gx,gz).cover<.55)continue;
        for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
          const x=p.x+dx*2.8,z=p.z+dz*2.8,h=s.world.terrain(x,z),solid=s.world.support(x,z,Infinity,true);
          if(h===null||Math.abs(h-p.y)>.38||solid>h+.15)continue;
          if(s.world.cast([x,h+.6,z],[p.x,p.y+.1,p.z],.02))continue;
          w.plant={id:p.id,x:p.x,y:p.y,z:p.z,dx,dz,gx,gz,height:p.height};return w.plant;
        }
      }
      throw Error('无可从草地瞄准的树，共检索 '+candidates.length+' 株');
    }""")
    x, y, z, dx, dz = (plant[k] for k in ('x', 'y', 'z', 'dx', 'dz'))
    eye, look = [x+dx*6+dz*2, y+2.4, z+dz*6-dx*2], [x, y+1.5, z]

    def read():
        return page.evaluate("""()=>{
          const w=islandQA,e=w.s.magic.environment,p=w.plant;
          const target=e.objects.find(t=>t.islandId===p.id);
          const binding=w.i.districts.get(p.id.split(':')[0]).plants.get(p.id);
          const field=e.islandField,origin=field.uMagicOrigin.value;
          const index=((p.gz-origin.y)*512+p.gx-origin.x)*4;
          return {burn:target?.burn??0,frost:target?.frost??0,heat:target?.heat??0,
            grass:e.inspect(p.gx,p.gz),pixel:[...field.uWildMagic.value.image.data.slice(index,index+4)],
            instance:[Math.floor(binding.mesh.instanceColor.getY(binding.index)),Math.floor(binding.mesh.instanceColor.getZ(binding.index))]};
        }""")

    def cast(key, seconds):
        page.evaluate('islandQA.aim()')
        page.keyboard.press(key)
        assert page.evaluate('__slime.element') == {'1': 1, '2': 2, '3': 0}[key]
        page.mouse.move(540, 330)
        page.mouse.down()
        page.evaluate('seconds=>islandQA.hold(seconds)', seconds)
        page.mouse.up()

    page.evaluate('()=>{islandQA.aim();islandQA.advance(.2)}')
    shot(page, 'grass-before', eye, look)
    cast('2', 2.65)
    page.evaluate('islandQA.advance(1.15)')
    burned = read()
    assert burned['burn'] > .25 and burned['grass']['ash'] > .25, burned
    assert burned['instance'][0] > 64 and burned['pixel'][0] > 64, burned
    shot(page, 'grass-fire', eye, look)
    cast('3', 1.15)
    frozen = read()
    assert frozen['frost'] > .35 and frozen['grass']['frost'] > .35, frozen
    assert frozen['instance'][1] > 89 and frozen['pixel'][1] > 89, frozen
    shot(page, 'grass-frost', eye, look)
    cast('1', 2.15)
    grown = read()
    assert grown['burn'] < .08 and grown['frost'] < .08 and grown['grass']['ash'] < .08, grown
    shot(page, 'grass-regrown', eye, look)
    page.keyboard.press('3')
    page.keyboard.press('q')
    page.keyboard.down('q')
    page.evaluate('islandQA.advance(2.2)')
    page.keyboard.up('q')
    rewound = read()
    assert rewound['frost'] > grown['frost']+.15 and rewound['pixel'][1] > grown['pixel'][1]+30, rewound
    page.keyboard.press('q')

    streamed = page.evaluate("""async ()=>{
      const w=islandQA,p=w.plant,id=p.id.split(':')[0],i=w.i;
      const before=i.districts.get(id).plants.get(p.id).mesh;
      await w.stream(p.x+680,p.z+350);
      if(i.districts.get(id)?.plants.has(p.id))throw Error('树所在分区没有卸载');
      await w.stream(p.x,p.z);
      const after=i.districts.get(id).plants.get(p.id).mesh;
      return before!==after;
    }""")
    assert streamed and read()['instance'] == rewound['instance'], (rewound, read())
    return {'plant': plant, 'burned': burned, 'frozen': frozen, 'grown': grown, 'rewound': rewound, 'reloaded': streamed}


def architecture(page):
    post = page.evaluate("""()=>{
      const w=islandQA,{s,offset}=w;
      const x=13.08, center=offset+133.4;
      const pillar=w.i.boxes.find(b=>Math.abs((b.min[0]+b.max[0])/2-x)<.02
        && Math.abs((b.min[2]+b.max[2])/2-center)<.5 && Math.abs(b.max[1]-b.min[1]-1.12)<.002);
      if(!pillar)throw Error('潮仪台南梯缺少栏柱');
      const z=(pillar.min[2]+pillar.max[2])/2, y=s.world.support(x-1,z,15,true);
      const hit=(a,b)=>s.world.cast(a,b)?.point;
      const flank=hit([x-1,y+.55,z],[x+1,y+.55,z]);
      const top=hit([x,pillar.max[1]+.8,z],[x,pillar.max[1]-.15,z]);
      const sweep=s.world.moveCapsule([x-1,y,z],[2,0,0],.22,.52);
      const lane=s.world.moveCapsule([0,y,z],[2,0,0],.22,.52);
      w.place(x-1,z,y+.015);
      s.yaw=-Math.PI/2;s.pitch=.22;
      return {x,y,z,flank,top,sweep,lane};
    }""")
    assert post['flank'] and post['top'] and post['sweep']['squeezed'], post
    assert not post['lane']['squeezed'] and abs(post['lane']['position'][0]-2) < .02, post
    page.keyboard.down('w')
    page.evaluate('islandQA.tick(17)')
    page.keyboard.up('w')
    post['player'] = page.evaluate('__slime.position.slice()')
    assert post['player'][0] < post['x']-.15, post
    x, y, z = (post[k] for k in ('x', 'y', 'z'))
    shot(page, 'pillar', [x-3.2, y+1.75, z+3.2], [x-.15, y+.58, z-.15])
    shot(page, 'pillar-low', [x-1.8, y+.52, z+2.6], [x+.1, y+.75, z-.5])
    shot(page, 'stairs', [x+11, y+11, z+12], [0, y+1, z-9])
    return post


def water(page):
    dry = page.evaluate("""async ()=>{
      const w=islandQA,x=-35,z=w.offset+211;
      await w.stream(x,z);
      w.place(x,z,9.45);w.s.yaw=-Math.PI/2;w.s.pitch=.12;
      return {level:w.s.world.fluid(x,z),rendered:w.a.pipeline.inlandWaterLevel(x,z),
        islandWave:w.s.oceanWaveSampler(x,z,w.time)!==null,bed:w.s.world.terrain(x,z),
        road:w.s.world.support(0,z,Infinity,true)};
    }""")
    assert abs(dry['level']-6.12) < .02 and dry['level'] == dry['rendered'], dry
    assert not dry['islandWave'] and dry['bed'] < dry['level']-3 and dry['road'] > dry['level']+2, dry
    page.keyboard.press('3')
    page.evaluate('islandQA.tick(54)')
    floated = page.evaluate("""()=>{
      const w=islandQA,{s,a,g}=w;
      return {p:s.position.slice(),swimming:s.swimming,magic:s.magic.environment.sample(s.position[0],s.position[2]),
        crown:g.fx.crowns.filter(c=>c.mesh.visible).map(c=>c.mesh.position.y),
        events:a.ctx.waterWaves.events.filter(e=>e.w>.2&&e.y<w.offset+220&&e.y>w.offset+200).map(e=>e.toArray())};
    }""")
    assert floated['swimming'] and abs(floated['p'][1]-(dry['level']-.14)) < .02, floated
    assert floated['events'] and floated['magic']['water'], floated
    assert floated['crown'] and abs(floated['crown'][0]-(dry['level']+.012)) < .02, floated
    x, y, z = floated['p']
    shot(page, 'moat', [x-3.6, y+2.6, z+4.8], [x, y-.05, z-.3])
    page.keyboard.down('w')
    page.evaluate('islandQA.tick(45)')
    page.keyboard.up('w')
    swimming = page.evaluate("""()=>{
      const w=islandQA,{s,a}=w;
      return {p:s.position.slice(),swimming:s.swimming,
        wakes:a.ctx.waterWaves.events.filter(e=>Math.abs(e.w-.16)<.001&&e.y<w.offset+220&&e.y>w.offset+200).map(e=>e.toArray())};
    }""")
    assert swimming['swimming'] and swimming['p'][0] > x+.6 and swimming['wakes'], swimming
    bridge = page.evaluate("""()=>{
      const w=islandQA,z=w.offset+211,y=w.s.world.support(0,z,Infinity,true);
      w.place(0,z,y+.06);w.tick(15);return {p:w.s.position.slice(),swimming:w.s.swimming,deck:y};
    }""")
    assert not bridge['swimming'] and abs(bridge['p'][1]-bridge['deck']) < .02, bridge
    bank = page.evaluate("""()=>{
      const w=islandQA,x=-35,z=w.offset+231;
      w.place(x,z);w.s.yaw=0;w.tick(12);
      return {p:w.s.position.slice(),swimming:w.s.swimming};
    }""")
    assert not bank['swimming'] and bank['p'][1] > dry['level']+2, bank
    page.keyboard.down('w')
    page.evaluate('islandQA.tick(155)')
    page.keyboard.up('w')
    walked_in = page.evaluate('()=>({p:__slime.position.slice(),swimming:__slime.swimming})')
    assert walked_in['swimming'] and walked_in['p'][2] < bank['p'][2]-5.5, (bank, walked_in)
    return {'levels': dry, 'landing': floated, 'swimming': swimming, 'bridge': bridge, 'bank': bank, 'walkedIn': walked_in}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--base', default='http://127.0.0.1:5180/')
    args = parser.parse_args()
    report, errors = {}, []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True, args=['--ignore-gpu-blocklist'])
        page = browser.new_page(viewport={'width': 1080, 'height': 660}, device_scale_factor=1)
        page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
          localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium',homeWeather:'clear',homeClockMinute:840}));""")
        page.route('**/favicon.ico', lambda route: route.fulfill(status=204, body=''))
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text[:2000]) if m.type == 'error' else None)
        page.goto(args.base, wait_until='domcontentloaded')
        page.wait_for_function("window.__slime?.ready && __game.state==='play'", timeout=150000)
        decline = page.get_by_text('暂时不养', exact=True)
        if decline.is_visible():
            decline.click()
        page.evaluate(SETUP, OFFSET)
        page.evaluate('islandQA.stream(40,islandQA.offset+137)')
        page.evaluate('islandQA.place(24,islandQA.offset+136)')
        page.evaluate("__slime.magic.channel(1,'start',0)")
        help_round_trip(page)
        report['help'] = 'landscape F1 and portrait button passed'
        for name, check in [('architecture', architecture), ('magic', magic), ('water', water)]:
            report[name] = check(page)
            print(name, json.dumps(report[name], ensure_ascii=False), flush=True)
        browser.close()
    assert not errors, errors
    (OUT / 'cangque-interactions-check.json').write_text(json.dumps(report, indent=2), encoding='utf-8')


if __name__ == '__main__':
    main()
