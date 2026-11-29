"""Creek interactions in an isolated home session, with real pointer/key events and a fixed step."""
import argparse
import base64
import importlib.util
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from io import BytesIO
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'qa/evidence'
spec = importlib.util.spec_from_file_location('home_qa', ROOT / 'scripts/qa-home-orchard.py')
home = importlib.util.module_from_spec(spec)
spec.loader.exec_module(home)

SETUP = """() => {
  const s=__slime,a=__app,m=s.magic,T=s.T;
  a.renderer.setAnimationLoop(null);a.renderer.setPixelRatio(.8);
  document.head.insertAdjacentHTML('beforeend','<style>body>div:not(:has(canvas)),body>aside,body>section,body>nav{visibility:hidden!important}</style>');
  const w=window.wildTest={s,a,m};s.magic.channel(1,'start',0);
  const e=w.e=m.environment, ground=(x,z)=>s.world.terrain(x,z)??0;
  const rocks=w.rocks=e.objects.filter(o=>o.kind==='rock');if(rocks.length<2)throw Error('缺少溪边双岩');
  w.at=(x,z,h=0)=>new T.Vector3(x,ground(x,z)+h,z);
  w.place=(el,where,target)=>{
    s.setElement(el,true);s.skills.reset();s.teleport(where.toArray());s.grounded=true;
    const dir=target.clone().sub(where);dir.y=0;dir.normalize();s.yaw=Math.atan2(-dir.x,-dir.z);s.forward=dir.toArray();
    const cam=a.camera;cam.position.copy(where).addScaledVector(dir,-2.2);cam.position.y+=1.85;
    cam.lookAt(target);cam.updateMatrixWorld(true);
  };
  w.near=(el,x,z)=>w.place(el,w.at(x,z+2),w.at(x,z,.04));
  w.advance=(seconds)=>{for(let i=0;i<Math.ceil(seconds*60);i++)m.update(1/60);};
  w.hold=(seconds)=>{const now=performance.now()+300;for(let i=0;i<Math.ceil(seconds*60);i++){
    s.press.step(now+i*1000/60,1/60);m.update(1/60);
  }};
  w.visible=()=>[...e.pieces.values()].filter(s=>s.mesh.visible);
  w.line=(angle)=>{
    const obj=rocks[0],p=obj.point.clone(),d=angle*Math.PI/180;
    w.place(5,w.at(p.x,p.z+2.7),p);
    p.project(a.camera);
    const c=a.renderer.domElement.getBoundingClientRect(),cx=c.x+(p.x+1)*c.width/2,cy=c.y+(1-p.y)*c.height/2;
    return [[cx-85*Math.cos(d),cy-85*Math.sin(d)],[cx+85*Math.cos(d),cy+85*Math.sin(d)]];
  };
  const cut=e.cut.bind(e);e.cut=(plane,...args)=>{w.normal=plane.normal.toArray();return cut(plane,...args);};
  a.ctx.onUpdate(()=>{if(!w.pin)return;
    const center=rocks[0].point;a.camera.position.copy(center).add(new T.Vector3(.6,1.25,2.7));
    a.camera.lookAt(center);a.camera.updateMatrixWorld(true);
  });
  w.shot=()=>{w.pin=true;a.step(1/60);w.pin=false;return a.renderer.domElement.toDataURL('image/jpeg',.9).split(',')[1];};
  return rocks.map(o=>o.point.toArray());
}"""

def aim(page, js):
    page.evaluate(js)
    page.mouse.move(480,300)

def hold(page, seconds):
    page.mouse.down()
    page.evaluate('n=>wildTest.hold(n)',seconds)
    page.mouse.up()

def cut(page, angle, frames):
    start,end=page.evaluate('angle=>wildTest.line(angle)',angle)
    page.keyboard.press('q')
    assert page.evaluate('__slime.magic.cutting')
    page.mouse.move(*start)
    page.mouse.down()
    page.mouse.move(*end,steps=4)
    page.mouse.up()
    row=page.evaluate('''()=>{const w=wildTest;w.advance(.16);
      return {angleNormal:w.normal,broken:w.rocks[0].broken,
      halves:w.visible().map(s=>({center:s.mesh.position.toArray(),vertices:s.mesh.geometry.attributes.position.count}))};}''')
    assert row['broken'] and len(row['halves'])==2,row
    frames.append(Image.open(BytesIO(base64.b64decode(page.evaluate('wildTest.shot()')))).convert('RGB'))
    page.evaluate('wildTest.advance(.85)')
    frames.append(Image.open(BytesIO(base64.b64decode(page.evaluate('wildTest.shot()')))).convert('RGB'))
    return row

def rock_interactions(page, report):
    page.evaluate('wildTest.advance(.4)')
    frames=[]
    report['cuts']=[cut(page,90,frames)]
    page.evaluate('wildTest.s.setElement(0,true);wildTest.s.skills.reset()')
    page.keyboard.press('q')
    page.keyboard.down('q')
    page.evaluate('wildTest.advance(2.2)')
    page.keyboard.up('q')
    assert page.evaluate('!wildTest.rocks[0].broken && !wildTest.visible().length')
    page.keyboard.press('q')
    report['cuts'].append(cut(page,19,frames))
    n1,n2=[v['angleNormal'] for v in report['cuts']]
    assert abs(sum(a*b for a,b in zip(n1,n2)))<.65
    sheet=Image.new('RGB',(960,668),'#16282e')
    draw=ImageDraw.Draw(sheet);font=ImageFont.truetype('msyh.ttc',15)
    labels=['竖划 · 冲击帧','竖划 · 碎块落地','同岩回拨后斜划 · 冲击帧','斜划 · 碎块落地']
    for i,(im,label) in enumerate(zip(frames,labels)):
        x,y=i%2*480,i//2*334
        sheet.paste(im.resize((480,300)),(x,y));draw.text((x+8,y+306),label,font=font,fill='white')
    sheet.save(OUT/'small-magic-cut.jpg',quality=90)
    aim(page,'''()=>{const w=wildTest,[a,b]=w.rocks;
      const dir=b.point.clone().sub(a.point);dir.y=0;dir.normalize();
      const p=b.point.clone().addScaledVector(dir,-3.4);w.place(4,w.at(p.x,p.z,.03),b.point);
    }''')
    page.mouse.down();page.evaluate('wildTest.hold(.95)')
    held=page.evaluate('wildTest.visible().filter(p=>p.held).length')
    before=page.evaluate('wildTest.rocks[1].broken')
    page.mouse.up()
    flight=page.evaluate('wildTest.visible().filter(p=>p.flying).length')
    page.evaluate('wildTest.advance(.8)')
    report['throw']={'held':held,'inFlight':flight,'receiverBefore':before,
        'receiverAfter':page.evaluate('wildTest.rocks[1].broken'),'visiblePieces':page.evaluate('wildTest.visible().length')}
    assert held==flight==2 and not before and report['throw']['receiverAfter'],report['throw']

def tornado(page, report):
    point=page.evaluate('''()=>{const w=wildTest,spots=[];
      for(let x=-96;x<-75;x++)for(let z=94;z<112;z++){
        if(w.e.inspect(x,z).cover>.55&&!w.e.sample(x,z).water)spots.push([x,z]);
      }
      return spots.sort((a,b)=>Math.hypot(a[0]+86,a[1]-102)-Math.hypot(b[0]+86,b[1]-102))[0];
    }''')
    assert point
    page.evaluate('p=>wildTest.near(2,...p)',point)
    page.mouse.move(480,300);hold(page,.65)
    page.evaluate('p=>wildTest.near(1,...p)',point)
    page.keyboard.down('q')
    stage=page.evaluate('''()=>{const w=wildTest,t=w.m.fx.twister,values=[];
      for(let i=0;i<24;i++){w.advance(.1);values.push({phase:t.phase,heat:t.fire,base:t.base.toArray()});}
      return values;
    }''')
    page.keyboard.up('q');page.evaluate('wildTest.advance(3)')
    report['fireTornado']={'patch':point,'peak':max(v['heat'] for v in stage),'stages':list(dict.fromkeys(v['phase'] for v in stage))}
    assert report['fireTornado']['peak']>.3,report['fireTornado']

def walk_ice(page, report):
    cells=page.evaluate('''()=>{const w=wildTest,strip=[];
      for(let z=98;z<110;z++)for(let x=-92;x<-79;x++){
        const q=w.e.water(x,z), y=w.s.world.terrain(x,z);if(q===undefined||y===null||q-y>1.25||q-y<-.11)continue;
        for(const [dx,dz] of [[1,0],[0,1]])if(w.e.water(x+dx,z+dz)!==undefined)strip.push([[x,z],[x+dx,z+dz]]);
      }const diff=pair=>Math.abs(w.e.water(...pair[1])-w.e.water(...pair[0]));
      return strip.sort((a,b)=>diff(a)-diff(b));
    }''')
    assert cells
    for a,b in cells:
        page.evaluate('p=>wildTest.near(0,...p)',a)
        page.mouse.move(480,300);hold(page,.45)
        page.evaluate('p=>wildTest.near(0,...p)',b);hold(page,.45)
        if page.evaluate('ps=>ps.every(p=>wildTest.e.inspect(...p).ice>.1)',[a,b]):break
    else: raise AssertionError('未铺成相邻两片冰')
    page.evaluate('''([a,b])=>{const s=wildTest.s;
      s.yaw=Math.atan2(a[0]-b[0],a[1]-b[1]);s.teleport([a[0],s.world.support(a[0],a[1],Infinity,true)+.008,a[1]]);s.grounded=true;
    }''',[a,b])
    page.keyboard.down('w')
    steps=page.evaluate('''()=>{const w=wildTest,s=w.s,out=[];for(let i=0;i<17;i++){
      s.movement(1/60,s.elapsed+i/60);w.m.update(1/60);
      const [x,y,z]=s.position;out.push({x,y,z,support:s.world.support(x,z,Infinity,true),ice:w.e.inspect(x,z).ice,grounded:s.grounded});
    }return out;}''')
    page.keyboard.up('w')
    ice=[p for p in steps if p['ice'] and p['grounded'] and abs(p['support']-p['y'])<.1]
    dist=((ice[-1]['x']-a[0])**2+(ice[-1]['z']-a[1])**2)**.5 if ice else 0
    report['iceWalk']={'cells':[a,b],'groundedSteps':len(ice),'displacement':dist,'start':steps[0],'end':steps[-1]}
    assert dist>.55 and len(ice)>8,report['iceWalk']
    def aim_at_tile(element):
        page.evaluate('''([el,p])=>{const w=wildTest;w.near(el,...p);
          w.s.teleport([p[0],w.s.world.support(p[0],p[1],Infinity,true)+.01,p[1]+.1]);
          const spot=w.at(...p);w.a.camera.position.copy(spot);w.a.camera.position.y+=2;
          w.a.camera.position.z+=.08;w.a.camera.lookAt(spot);w.a.camera.updateMatrixWorld(true);
        }''',[element,b])
    aim_at_tile(1)
    page.keyboard.down('q')
    spout=page.evaluate('''()=>{const w=wildTest;w.advance(2.35);const t=w.m.fx.twister;
      const center=w.m.center;return {frost:t.frost,water:t.spout,phase:t.phase,
        center:center.toArray(),surface:w.e.sample(center.x,center.z)};}''')
    page.keyboard.up('q');page.evaluate('wildTest.advance(2)')
    report['frozenCreekTornado']=spout
    assert spout['frost']>.3 and spout['water']>.5,spout
    page.evaluate('''()=>{const w=wildTest,u=w.e.arcs,bolt=u.bolt.bind(u);w.hops=[];
      u.bolt=(from,to,...rest)=>{w.hops.push([from.toArray(),to.toArray()]);return bolt(from,to,...rest);};
    }''')
    aim_at_tile(3);hold(page,.5)
    hops=page.evaluate('wildTest.hops')
    assert any(abs(u[0]-v[0])+abs(u[2]-v[2])>.8 for u,v in hops),hops
    report['wetLightning']={'hops':len(hops),'first':hops[0]}

def burn_tree(page, report):
    point=page.evaluate('''()=>{const w=wildTest,candidates=w.e.objects.filter(o=>o.kind==='tree'&&!o.broken&&!w.e.protected(o.point.x,o.point.z)
        &&!w.e.sample(o.point.x,o.point.z).water);
      const d=o=>Math.hypot(o.point.x+86,o.point.z-102);
      w.tree=candidates.sort((a,b)=>d(a)-d(b))[0];return w.tree.point.toArray();
    }''')
    x,_,z=point
    def state():
        return page.evaluate('''()=>{const w=wildTest,o=w.tree,p=o.point;
          return {broken:o.broken,burn:o.burn,heat:o.heat,frost:o.frost,grass:w.e.inspect(p.x,p.z),
                  debris:w.visible().length};}''')
    page.evaluate('p=>wildTest.near(2,...p)',[x,z])
    page.mouse.move(480,300);hold(page,3.3)
    before=state()
    page.evaluate('p=>wildTest.near(0,...p)',[x,z]);hold(page,.85)
    chilled=state()
    page.evaluate('p=>wildTest.near(5,...p)',[x,z]);hold(page,1.15)
    fractured=state()
    page.evaluate('wildTest.s.setElement(0,true);wildTest.s.skills.reset()')
    page.keyboard.press('q');page.keyboard.down('q');page.evaluate('wildTest.advance(2)')
    page.keyboard.up('q');restored=state();page.keyboard.press('q')
    report['forestTree']={'point':point,'burnt':before,'chilled':chilled,'fractured':fractured,'rewound':restored}
    assert before['burn']>.52 and before['heat']>.2 and chilled['frost']>.2,report['forestTree']
    assert fractured['broken'] and fractured['debris']>=before['debris']+2,report['forestTree']
    assert not restored['broken'] and restored['debris']==before['debris'],report['forestTree']

def main():
    args=argparse.ArgumentParser();args.add_argument('--base',default='http://127.0.0.1:5180')
    args.add_argument('--only',choices=['rocks','wind','ice','tree']);opts=args.parse_args();report={};errors=[]
    with home.sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        def quiet_page(**options):
            page=browser.new_page(**options)
            page.route_web_socket('**/*',lambda socket:None)
            return page
        page=home.new_home(SimpleNamespace(new_page=quiet_page),opts.base,errors=errors)
        later=page.locator('dialog.companion-book[open] button',has_text='暂时')
        if later.count():later.first.click()
        page.wait_for_function('!__slime.inputLock');report['rocks']=page.evaluate(SETUP)
        for name,check in [('rocks',rock_interactions),('wind',tornado),('ice',walk_ice),('tree',burn_tree)]:
            if opts.only in (None,name):
                check(page,report);print(name,'passed',flush=True)
        browser.close()
    assert not [e for e in errors if 'WebSocket' not in e],errors
    report['errors']=errors
    if not opts.only:(OUT/'small-magic-interactions.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    print(report,flush=True)

if __name__=='__main__':
    main()
