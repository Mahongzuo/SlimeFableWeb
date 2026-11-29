"""Record travel hitches and steady scene costs on the route to the marsh."""
from __future__ import annotations

import argparse
import json
from pathlib import Path
import runpy

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PROBE = runpy.run_path(str(ROOT / 'scripts/qa-harbor-meadow-perf.py'))
OUT = ROOT / 'qa/evidence'


def run(browser, base, preset):
    errors = []
    page = PROBE['open_case'](browser, base, 'current', preset, [1920, 1080], errors)
    setup = """()=>{
      const T=a.ctx.THREE;
      window.stats={};
      window.mark=(object, name, label)=>{
        const fn=object[name].bind(object);
        object[name]=(...args)=>{
          const start=performance.now();
          try{return fn(...args);}finally{stats[label]=(stats[label]??0)+performance.now()-start;}
        };
      };
      mark(g.preserves,'update','preserves');
      mark(g.preserves,'load','load');
      mark(g.preserves,'unload','unload');
      mark(a.ctx.grassField,'update','grassCPU');
      mark(a.renderer,'compile','compileCPU');
      mark(a.pipeline,'warmupTick','warmupCPU');
      mark(a.pipeline,'renderMirror','mirrorCPU');
      mark(a.pipeline,'render','pipelineCPU');
      window.r=g.preserves.rects.find(r=>r.biome==='marsh');
      window.x=r.maxX-6.2;
      window.startZ=r.minZ-82;
      window.endZ=r.minZ+17;
      window.steer=z=>{
        const y=s.world.support(x,z,Infinity,true)??0;
        s.teleport([x,y,z]);window.view=[[x+1.7,y+2.3,z-2.6],[x-3,y+.65,z+10]];
      };
      a.director.setTime(780);a.director.mode='clear';a.director.update(a.director.weather.time+80);
      steer(startZ);step(85);gl.finish();
    }"""
    page.evaluate(setup)
    trace = """async returnTrip=>{
      const out=[], begin=performance.now();
      let previous;
      for(let i=0;i<=248;i++){
        const tick=await new Promise(resolve=>requestAnimationFrame(resolve));
        const z=returnTrip?endZ+(startZ-endZ)*i/248:startZ+(endZ-startZ)*i/248;
        steer(z);
        stats={};
        const t=performance.now();
        step();gl.finish();
        out.push({z,fromStart:t-begin,interval:previous===undefined?null:tick-previous,
          work:performance.now()-t,...stats,tufts:a.ctx.grassField.stats.activeTufts,
          programs:a.renderer.info.programs.length,chunks:[...g.preserves.chunks.keys()]});
        previous=tick;
      }
      return {frames:out,downloads:performance.getEntriesByType('resource')
        .filter(e=>e.responseEnd>=begin&&e.name.includes('/models/'))
        .map(e=>({file:new URL(e.name).pathname,bytes:e.transferSize,end:e.responseEnd-begin}))};
    }"""
    phases = {}
    for label, reverse in [('first', False), ('outbound', True), ('revisit', False)]:
        phases[label] = page.evaluate(trace, reverse)
        data = phases[label]['frames']
        print(label, 'max-ms', round(max(v['work'] for v in data), 2),
              'over-33ms', sum(v['work'] > 33.3 for v in data),
              'model-responses', len(phases[label]['downloads']), flush=True)
        if not reverse:
            page.screenshot(path=OUT / f'north-perf-{preset}-{label}-marsh.jpg', quality=91)

    steady = page.evaluate("""()=>{
      const y=s.world.support(x,endZ,Infinity,true)??0;
      view=[[x,y+2.6,endZ],[x-14,y+.55,endZ+4]];
      step(55);gl.finish();
      const field=a.ctx.grassField, groups=[...field.native,...field.frontier.values()].map(f=>f.group);
      const detail=[...g.preserves.chunks.values()];
      const pick=a.pipeline.pickMirrorLevel,update=field.update;
      const record={default:[],grass:[],mirror:[],groves:[]};
      for(let turn=0;turn<5;turn++){
        const order=Object.keys(record);
        if(turn%2)order.reverse();
        for(const mode of order){
          const saved=groups.map(g=>g.visible), grove=detail.map(g=>g.visible);
          if(mode==='grass'){field.update=()=>{};groups.forEach(g=>g.visible=false);}
          if(mode==='mirror')a.pipeline.pickMirrorLevel=()=>null;
          if(mode==='groves')detail.forEach(g=>g.visible=false);
          step(4);gl.finish();
          const t=performance.now();step(25);gl.finish();
          record[mode].push((performance.now()-t)/25);
          field.update=update;a.pipeline.pickMirrorLevel=pick;
          groups.forEach((g,i)=>g.visible=saved[i]);detail.forEach((g,i)=>g.visible=grove[i]);
        }
      }
      return record;
    }""")
    print('settled ablation', steady, flush=True)
    assert not errors, errors
    return {'preset': preset, 'route': phases, 'settled': steady}


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--dir', type=Path, required=True)
    parser.add_argument('--preset', choices=['medium', 'high'], default='high')
    args = parser.parse_args()
    server = PROBE['serve'](args.dir.resolve())
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel='chrome', headless=True,
                args=['--enable-webgl', '--use-gl=angle', '--ignore-gpu-blocklist'])
            data = run(browser, f'http://127.0.0.1:{server.server_port}/?dynres=0', args.preset)
            browser.close()
        (OUT / f'north-perf-{args.preset}.json').write_text(json.dumps(data, indent=2), encoding='utf-8')
    finally:
        server.shutdown()
