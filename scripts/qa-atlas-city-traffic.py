"""Compare capsule motion with and without a sampled street actor in its actual district."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

cities = ['beijing','shanghai','guangzhou','nanjing','jinan','hangzhou','chongqing','shenzhen']
out = Path('qa/evidence/china-city-play/traffic.json')
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True, args=['--ignore-gpu-blocklist'])
    page = browser.new_page()
    page.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
    page.goto('http://127.0.0.1:5180/?city=beijing', wait_until='domcontentloaded')
    rows = []
    for i, slug in enumerate(cities):
        if i: page.evaluate("slug=>__game.atlas.visitCity(slug)", slug)
        page.wait_for_function("""slug=>window.__game?.atlas?.local?.traffic &&
            !__game.atlas.loading && __game.atlas.region.id.endsWith('/'+slug)""", arg=slug, timeout=240000)
        row = page.evaluate("""()=>{const a=__game.atlas,s=a.s,t=a.local.traffic, result={};
          const check=(box,key)=>{if(result[key])return;
            const p=box.max.map((v,i)=>(v+box.min[i])/2), yaw=box.yaw||0;
            const dir=[Math.cos(yaw),0,-Math.sin(yaw)], lane=(box.max[0]-box.min[0])/2+.9;
            const from=[p[0]-lane*dir[0],box.min[1]+.20,p[2]-lane*dir[2]], delta=dir.map(d=>d*2*lane);
            a.stream(from);s.setDynamicBoxes([]);
            const free=s.world.moveCapsule(from,delta).position;
            s.setDynamicBoxes([box]);
            const contact=s.world.moveCapsule(from,delta);
            const centre=[p[0],from[1],p[2]],rest=s.world.moveCapsule(centre,[0,0,0]).position;
            const side=s.world.moveCapsule(contact.position,[-dir[2]*1.2,0,dir[0]*1.2]).position;
            const blocked=(free[0]-contact.position[0])*dir[0]+(free[2]-contact.position[2])*dir[2];
            const slide=(side[2]-contact.position[2])*dir[0]-(side[0]-contact.position[0])*dir[2];
            if(contact.squeezed && blocked>.5 && Math.hypot(rest[0]-p[0],rest[2]-p[2])>.15 && slide>.4)
              result[key]={name:box.name,position:p,yaw,blocked,slide};
          };
          for(const cell of t.parked.values()){if(result.standing)break;
            for(const box of cell){if(box.name.startsWith('p:'))check(box,'standing');if(result.standing)break;}}
          for(const {mover:m,body} of t.movers){
            if(m.type===2)continue;
            const key=body.name.startsWith('p:')?'walking':body.name==='v:bike'?'cycling':body.name==='v:metro'?'rail':'vehicle';
            const sample=(time)=>{const o={};m.path.at(m.s0+m.speed*time,o,m.lane);return o};
            const test=(time,key)=>{const p=sample(time),boxes=t.near(time,[p.x,p.y,p.z]);
              const box=boxes.find(b=>b.name===body.name && Math.abs((b.max[0]+b.min[0])/2-p.x)<2 && Math.abs((b.max[2]+b.min[2])/2-p.z)<2);
              if(box)check(box,key)};
            if(!result[key])test(a.time,key);
            if(key==='vehicle'&&!result.turning){for(let k=1;k<60;k++){
              const p=sample(a.time+k),q=sample(a.time+k+.35);
              if(Math.abs(Math.sin(q.yaw-p.yaw))>.04){test(a.time+k,'turning');break;}
            }}
          }
          a.stream(s.position);a.local.contacts();return {city:a.region.en,actors:result};}""")
        assert row['actors'].get('standing'), row
        assert len(row['actors'])>=2, row
        print(slug,list(row['actors']),flush=True)
        rows.append(row)
        out.write_text(json.dumps(rows,indent=2),encoding='utf8')
    browser.close()
