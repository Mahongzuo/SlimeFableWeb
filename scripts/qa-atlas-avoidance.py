"""Headless verification of pedestrian and vehicle automatic avoidance across World Atlas volumes."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT = Path('qa/evidence/atlas-avoidance')
OUT.mkdir(parents=True, exist_ok=True)
BASE = os.getenv('ATLAS_BASE', 'http://127.0.0.1:5319/')

MEASURE_JS = """({ frames = 160, dt = 0.05 }) => {
  const a = __game.atlas;
  const world = a.stage.world;
  const life = world.life;
  const peds = life.pedestrians;
  const vehs = life.vehicles;
  const wedge = a.region.i;

  const obbOverlap = (u, v, pad = 0) => {
    if (Math.abs(u.y - v.y) > 2.2) return false;
    const dx = v.x - u.x, dz = v.z - u.z;
    const dMax = u.halfL + u.halfW + v.halfL + v.halfW + 1;
    if (Math.abs(dx) > dMax || Math.abs(dz) > dMax) return false;
    // SAT on u's axes and v's axes
    const axes = [
      [u.hx, u.hz],
      [-u.hz, u.hx],
      [v.hx, v.hz],
      [-v.hz, v.hx],
    ];
    for (const [ax, az] of axes) {
      const dist = Math.abs(dx * ax + dz * az);
      const rU = Math.abs(u.hx * ax + u.hz * az) * u.halfL + Math.abs(-u.hz * ax + u.hx * az) * u.halfW;
      const rV = Math.abs(v.hx * ax + v.hz * az) * v.halfL + Math.abs(-v.hz * ax + v.hx * az) * v.halfW;
      if (dist >= rU + rV - pad) return false;
    }
    return true;
  };

  let pedSamples = 0, pedOverlaps = 0, pedSevere = 0;
  let vehSamples = 0, vehOverlaps = 0;
  let pedVehOverlaps = 0;
  let minPedDist = 999, maxActivePeds = 0, maxActiveVehs = 0;
  let totalStepMs = 0;

  // Measure static standing crowd overlap once near camera
  const ctx = world.ctx[wedge];
  const staticPts = [];
  for (const [name, set] of world.sets) {
    if (!name.startsWith('p:')) continue;
    const data = set.levels?.[0]?.run?.sorted;
    if (!data) continue;
    for (let k = 0; k < data.length; k += 12) {
      if (Math.floor(data[k + 7]) !== wedge) continue;
      const act = Math.floor(data[k + 11] / 16);
      if (act !== 0 && act !== 5 && act !== 6) continue;
      const lx = ctx.c * data[k] - ctx.s * data[k + 2];
      const lz = ctx.s * data[k] + ctx.c * data[k + 2];
      if (Math.hypot(lx - a.s.position[0], lz - a.s.position[2]) < 80) {
        staticPts.push([lx, data[k + 1], lz]);
      }
    }
  }
  let staticOverlaps = 0;
  for (let i = 0; i < staticPts.length; i++) {
    for (let j = i + 1; j < staticPts.length; j++) {
      if (Math.abs(staticPts[i][1] - staticPts[j][1]) > 1.2) continue;
      if (Math.hypot(staticPts[i][0] - staticPts[j][0], staticPts[i][2] - staticPts[j][2]) < 0.50) {
        staticOverlaps++;
      }
    }
  }

  for (let f = 0; f < frames; f++) {
    a.time += dt;
    a.local.contacts();
    const t0 = performance.now();
    a.stage.drawFrame(a.time);
    const t1 = performance.now();
    totalStepMs += (t1 - t0);

    // Inspect active walkers
    const walkers = [];
    for (const m of life.movers) {
      if (m.type !== 0 || m.ctx.i !== wedge || !m.name.startsWith('p:')) continue;
      const p = {};
      life.samplePedestrian(m, a.time, p);
      if (p.hidden) continue;
      if (Math.hypot(p.x - a.s.position[0], p.z - a.s.position[2]) < 75) walkers.push(p);
    }
    maxActivePeds = Math.max(maxActivePeds, walkers.length);
    if (f >= 20) { // after 1s settle
      for (let i = 0; i < walkers.length; i++) {
        for (let j = i + 1; j < walkers.length; j++) {
          if (Math.abs(walkers[i].y - walkers[j].y) > 1.2) continue;
          const d = Math.hypot(walkers[i].x - walkers[j].x, walkers[i].z - walkers[j].z);
          if (d < 4) pedSamples++;
          if (d < minPedDist) minPedDist = d;
          if (d < 0.50) pedOverlaps++;
          if (d < 0.35) pedSevere++;
        }
      }
    }

    const activeVehs = vehs.activeInWedge(wedge);
    maxActiveVehs = Math.max(maxActiveVehs, activeVehs.length);
    if (f >= 20) {
      for (let i = 0; i < activeVehs.length; i++) {
        for (let j = i + 1; j < activeVehs.length; j++) {
          const u = activeVehs[i], v = activeVehs[j];
          if (Math.hypot(u.x - v.x, u.z - v.z) < 18) vehSamples++;
          if (obbOverlap(u, v, 0.25)) vehOverlaps++;
        }
        for (let k = 0; k < walkers.length; k++) {
          const w = walkers[k], v = activeVehs[i];
          if (Math.abs(w.y - v.y) > 1.8) continue;
          const dx = w.x - v.x, dz = w.z - v.z;
          const along = dx * v.hx + dz * v.hz;
          const across = -dx * v.hz + dz * v.hx;
          if (Math.abs(along) < v.halfL - 0.1 && Math.abs(across) < v.halfW - 0.05) {
            pedVehOverlaps++;
          }
        }
      }
    }
  }

  return {
    region: a.region.id,
    staticChecked: staticPts.length,
    staticOverlaps,
    maxActivePeds,
    maxActiveVehs,
    pedSamples,
    pedOverlaps,
    pedSevere,
    minPedDist: Number(minPedDist.toFixed(3)),
    vehSamples,
    vehOverlaps,
    pedVehOverlaps,
    avgFrameMs: Number((totalStepMs / frames).toFixed(2)),
  };
}"""

errors = []
results = {}

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True, args=['--ignore-gpu-blocklist'])
    page = browser.new_page(viewport={'width': 1280, 'height': 720})
    page.add_init_script(
        """Element.prototype.requestPointerLock = () => Promise.resolve();
        localStorage.setItem('slimefable.locale.v1', 'zh');
        localStorage.setItem('slimefable.web.save.v1', JSON.stringify({v:1,quality:'medium',homeClockMinute:860}));"""
    )
    page.on('pageerror', lambda m: (print('PAGEERROR:', m, flush=True), errors.append(str(m))))
    page.on('console', lambda m: (print('CONSOLE_ERR:', m.text[:400], flush=True), errors.append(m.text[:400])) if m.type == 'error' and '404 (Not Found)' not in m.text else None)

    def load_city(slug: str):
        page.goto(f'{BASE}?city={slug}', wait_until='domcontentloaded')
        page.wait_for_function(
            "window.__game?.atlas?.local?.traffic && !__game.atlas.loading && __game.state==='play'",
            timeout=240000,
        )
        page.evaluate("""() => {
          const a = __game.atlas;
          window.__origTick = a.tick.bind(a);
          a.tick = dt => { if (!window.__manualTick) window.__origTick(dt); };
          window.__manualTick = true;
        }""")

    def place_and_frame(pos, yaw=0.0, pitch=0.35, arm=12.0):
        page.evaluate(
            """([pos, yaw, pitch, arm]) => {
              const a = __game.atlas;
              a.move(pos);
              a.s.yaw = yaw; a.s.pitch = pitch; a.s.arm = arm; a.s.currentArm = arm;
              window.__origTick(0.016);
              window.__origTick(0.016);
            }""",
            [pos, yaw, pitch, arm],
        )

    # 1. Beijing Forbidden City plaza (matches user's screenshot!)
    print('Testing Beijing...', flush=True)
    load_city('beijing')
    place_and_frame([1156, 3.1, 48], yaw=1.4, pitch=0.42, arm=13.0)
    results['beijing'] = page.evaluate(MEASURE_JS, {'frames': 160, 'dt': 0.05})
    print('Beijing:', results['beijing'], flush=True)
    page.screenshot(path=OUT / 'beijing-plaza.jpg', quality=90)
    place_and_frame([1260, 3.1, 58], yaw=1.57, pitch=0.36, arm=9.5)
    for _ in range(10):
        page.evaluate("() => { __game.atlas.time += 0.05; __game.atlas.local.contacts(); __game.atlas.stage.drawFrame(__game.atlas.time); }")
    page.screenshot(path=OUT / 'beijing-walkway.jpg', quality=90)

    # 2. Shanghai Bund (145 walkers + 8 bikes on same path + 9/10/11 m/s cars on same lane)
    print('Testing Shanghai...', flush=True)
    load_city('shanghai')
    # Place near Bund avenue and promenade
    sh_pos = page.evaluate("""() => {
      const a = __game.atlas, life = a.stage.world.life, w = a.region.i;
      const car = life.movers.find(m => m.type === 1 && m.ctx.i === w && m.name.startsWith('v:') && m.name !== 'v:bike');
      const o = {};
      if (car) { car.path.at(car.s0, o, car.lane); return [o.x, o.y + 0.1, o.z]; }
      return a.s.position;
    }""")
    place_and_frame([sh_pos[0] + 10, sh_pos[1], sh_pos[2]], yaw=-1.2, pitch=0.45, arm=18.0)
    results['shanghai'] = page.evaluate(MEASURE_JS, {'frames': 180, 'dt': 0.05})
    print('Shanghai:', results['shanghai'], flush=True)
    page.screenshot(path=OUT / 'shanghai-street.jpg', quality=90)

    # Player-yield test on Shanghai avenue: put slime 14m ahead of a moving car, verify it brakes!
    yield_res = page.evaluate("""() => {
      const a = __game.atlas, life = a.stage.world.life, vehs = life.vehicles, w = a.region.i;
      const active = vehs.activeInWedge(w).filter(v => v.moving && !v.bike && v.speed > 4);
      if (!active.length) return { tested: false };
      const target = active[0];
      const px = target.x + target.hx * (target.halfL + 11.5);
      const pz = target.z + target.hz * (target.halfL + 11.5);
      a.move([px, target.y + 0.1, pz]);
      a.s.yaw = Math.atan2(-target.hz, target.hx) + 0.6;
      a.s.pitch = 0.28; a.s.arm = 11; a.s.currentArm = 11;
      let minSpeed = 999, minDist = 999;
      for (let i = 0; i < 65; i++) {
        window.__origTick(0.05);
        const cur = vehs.activeInWedge(w).find(v => v.id === target.id);
        if (cur) {
          minSpeed = Math.min(minSpeed, cur.speed);
          const gap = Math.hypot(cur.x - px, cur.z - pz) - cur.halfL;
          minDist = Math.min(minDist, gap);
        }
      }
      return { tested: true, initialSpeed: Number(target.speed.toFixed(2)), minSpeed: Number(minSpeed.toFixed(2)), minGap: Number(minDist.toFixed(2)) };
    }""")
    results['shanghai_player_yield'] = yield_res
    print('Shanghai player yield:', yield_res, flush=True)
    page.screenshot(path=OUT / 'shanghai-yield.jpg', quality=90)

    # 3. New York (vol5 roadMeshes intersections)
    print('Testing New York...', flush=True)
    load_city('new-york')
    ny_pos = page.evaluate("""() => {
      const a = __game.atlas;
      const road = a.local.traffic.roadMeshes.find(r => r.source.name === 'v:road' && r.mesh.visible);
      if (road) return [road.mesh.position.x, road.mesh.position.y + 0.1, road.mesh.position.z];
      return a.s.position;
    }""")
    place_and_frame([ny_pos[0] + 6, ny_pos[1], ny_pos[2] + 6], yaw=0.7, pitch=0.45, arm=20.0)
    results['new_york'] = page.evaluate(MEASURE_JS, {'frames': 160, 'dt': 0.05})
    print('New York:', results['new_york'], flush=True)
    page.screenshot(path=OUT / 'newyork-intersection.jpg', quality=90)

    # 4. Japan (vol1 stairs + streets regression)
    print('Testing Japan...', flush=True)
    load_city('japan')
    results['japan'] = page.evaluate(MEASURE_JS, {'frames': 120, 'dt': 0.05})
    print('Japan:', results['japan'], flush=True)
    page.screenshot(path=OUT / 'japan-street.jpg', quality=90)

    browser.close()

results['errors'] = errors
(OUT / 'results.json').write_text(json.dumps(results, indent=2, ensure_ascii=False), encoding='utf-8')
print('Saved results to', OUT / 'results.json', flush=True)
assert not errors, f'Errors encountered: {errors}'
