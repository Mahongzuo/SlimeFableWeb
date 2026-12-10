import { Travel, route, floor, blocked, onBridge } from './travel.js';
import { global, bridge, local } from './roads.js';
import { walkBlocks, node, grade, roads, sites, entrances, nearest, inside } from './plan.js';
import { infill } from './regions.js';
import { extras } from './quarters.js';
import { footprints } from './vegas.js';
import { lots, types } from './districts.js';
import { rotY } from '../../config.js';
import { cavityFrame } from '../../world/countries/common.js';
import { decks } from './landscape.js';
import * as T from 'three';
export function audit(d) {
  const w = d.world,
    p = d.travel,
    cam = d.camera.clone(),
    out = { cities: [], crossings: [], flight: [], laps: [] };
  for (let i = 0; i < 8; i++) {
    let km =
      roads[i]
        .slice(1)
        .reduce(
          (sum, r) => sum + r.p.slice(1).reduce((s, b, j) => s + Math.hypot(b[0] - r.p[j][0], b[1] - r.p[j][1]), 0),
          0,
        ) / 1000;
    let covered = [];
    let buriedRoad = 0,
      maxCover = 0,
      samples = 0;
    for (let r of roads[i])
      for (let k = 1; k < r.p.length; k++) {
        let [x, z] = r.p[k - 1],
          [X, Z] = r.p[k],
          n = Math.ceil(Math.hypot(X - x, Z - z) / 2);
        for (let j = 0; j <= n; j++) {
          let a = Math.atan2(X - x, Z - z);
          for (let offset of [-10, 0, 10]) {
            let u = x + ((X - x) * j) / n + offset * Math.cos(a),
              v = z + ((Z - z) * j) / n - offset * Math.sin(a),
              h = w.ctx[i].h(u, v) - grade(i, u, v);
            samples++;
            if (h > 0.04) {
              buriedRoad++;
              if (covered.length < 20) covered.push({ u, v, h });
            }
            maxCover = Math.max(maxCover, h);
          }
        }
      }
    let walks = [];
    for (let [j, k] of walkBlocks(i)) {
      let pts = [
        [j, k],
        [j + 1, k],
        [j + 1, k + 1],
        [j, k + 1],
        [j, k],
      ].map((q) => node(i, ...q));
      p.spawn(i, 20);
      p.p.copy(global(i, pts[0][0], grade(i, ...pts[0]), pts[0][1], 20));
      let steps = 0,
        err = 0;
      for (let b of pts.slice(1)) {
        let dest = global(i, b[0], grade(i, ...b), b[1], 20);
        while (p.p.distanceTo(dest) > 0.34 && steps++ < 3500) {
          p.yaw = Math.atan2(dest.x - p.p.x, dest.z - p.p.z);
          p.tick(0.05, 20, new Set(['KeyW', 'ShiftLeft']));
        }
        err = Math.max(err, p.p.distanceTo(dest));
      }
      walks.push({ steps, err });
    }
    let e = entrances[i];
    p.spawn(i, 20);
    let target = global(i, e.x, e.y, e.z, 20);
    // Walk along the sidewalk, then turn toward the elevator.
    for (let goal of [global(i, 2689, grade(i, 2689, -40), -40, 20), target]) {
      for (let j = 0; j < 240 && Math.hypot(goal.x - p.p.x, goal.z - p.p.z) > 0.24; j++) {
        p.yaw = Math.atan2(goal.x - p.p.x, goal.z - p.p.z);
        p.tick(0.05, 20, new Set(['KeyW']));
      }
    }
    let entranceDistance = p.p.distanceTo(target);
    p.interact(20, i);
    let under = p.under === i && floor(w, p.p, 20, false, i) !== null;
    p.interact(20, i);
    under = under && p.under === -1;
    let start = decks[i][0];
    p.p.copy(global(i, start.x, start.y, start.z, 20));
    p.yaw = rotY(i) + Math.PI;
    for (let j = 0; j < 145; j++) p.tick(0.05, 20, new Set(['KeyW']));
    let rise = p.p.y - start.y;
    out.cities.push({
      i,
      km,
      buriedRoad,
      covered,
      maxCover,
      samples,
      walks,
      rise,
      under,
      entranceDistance,
      sites: sites[i].length,
      lots: lots[i].length,
      secondary: extras[i].length,
      skyline: [50, 100, 150, 200].map((min) => [
        min,
        [...lots[i], ...infill[i], ...(i === 4 ? footprints : [])].filter((b) => (b.height ?? b.h) >= min).length,
      ]),
      infill: infill[i].length,
      types: types[i].map((t) => [t, new Set(lots[i].filter((b) => b.t === t).map((b) => b.form)).size]),
    });
    for (let t of [3, 15, 28]) {
      let b = bridge(i, t),
        bad = 0,
        buried = 0;
      for (let j = -40; j <= b.length + 40; j += 0.5) {
        let q = b.a.clone().addScaledVector(b.v, j);
        if (floor(w, q, t, true) === null) bad++;
        if (j < 0 || j > b.length) {
          let k = j < 0 ? i : (i + 1) % 8,
            [x, z] = local(k, q, t);
          if (w.ctx[k].h(x, z) > 10.1) buried++;
        }
      }
      // Exercise the side path with the same moving-deck transport as the player.
      p.spawn(i, t);
      p.p.copy(b.a).addScaledVector(b.v, -3).addScaledVector(b.n, 9);
      p.p.y = 10.14;
      p.yaw = Math.atan2(b.v.x, b.v.z);
      let time = t,
        walked = false;
      for (let j = 0; j < 900; j++) {
        if (t === 15) time += 0.05;
        p.tick(0.05, time, new Set(['KeyW', 'ShiftLeft']));
        let span = bridge(i, time);
        if (p.p.clone().sub(span.b).dot(span.v) > 2) {
          walked = true;
          break;
        }
      }
      out.crossings.push({ i, t, length: b.length, bad, buried, walked });
    }
  }
  // Move through the same steering, throttle, collision and moving-surface code used by the keyboard.
  for (let start of [28, 3, null]) {
    let dynamic = start === null,
      t = start ?? 28,
      r = route(t),
      u = 0,
      stuck = 0,
      maxError = 0,
      visited = new Set(),
      keys = new Set();
    p.spawn(0, t);
    p.car = p.cars[0];
    p.p.copy(r.at(0));
    p.yaw = rotY(0) + 0.35;
    for (let k = 0; k < 34000 && u < 1; k++) {
      if (dynamic) t += 0.05;
      r = route(t);
      let idx = Math.floor(u * (r.p.length - 1)) % (r.p.length - 1),
        a = r.p[idx],
        b = r.p[idx + 1],
        v = b.clone().sub(a),
        f = p.p.clone().sub(a).dot(v) / v.lengthSq();
      if (f > 0.996) {
        u = (idx + 1) / (r.p.length - 1) + 1e-10;
        if (u >= 1) break;
        continue;
      }
      let q = a.clone().addScaledVector(v, f),
        goal = r.at((r.lens[idx] + v.length() * f + 9) / r.length),
        angle = Math.atan2(goal.x - p.p.x, goal.z - p.p.z) - p.yaw;
      angle = Math.atan2(Math.sin(angle), Math.cos(angle));
      keys.clear();
      if (p.speed < 19) keys.add('KeyW');
      if (Math.abs(angle) > 0.036) keys.add(angle > 0 ? 'KeyA' : 'KeyD');
      maxError = Math.max(maxError, Math.hypot(q.x - p.p.x, q.z - p.p.z));
      let old = p.p.clone();
      p.tick(0.05, t, keys);
      visited.add(w.locate(p.p).w);
      if (p.p.distanceTo(old) < 0.03) stuck++;
      else stuck = 0;
      if (stuck > 80) break;
    }
    out.laps.push({
      start,
      dynamic,
      progress: u,
      length: r.length,
      maxError,
      visited: [...visited],
      end: p.p.toArray(),
    });
  }
  for (let j = 0; j <= 3600; j++) {
    let t = j / 30;
    d.flight.pose(t, cam);
    let i = (Math.round((Math.atan2(cam.position.x, -cam.position.z) * 4) / Math.PI) + 8) % 8,
      [x, z] = local(i, cam.position, t),
      y = cam.position.y;
    if (inside(x, z, 0) && (y < w.ctx[i].h(x, z) + 1 || blocked(w, i, x, z, y, 0.55)))
      out.flight.push([+t.toFixed(3), i, ...cam.position.toArray().map(Math.round)]);
  }
  out.trim = d.world.trimStats;
  out.trace = traceFlight(d);
  p.spawn(0, 0);
  return out;
}

// Local orthographic plans. Walkability samples the same surface query as the controller.
export function planImages(d, i) {
  const c = document.createElement('canvas');
  c.width = 900;
  c.height = 700;
  const g = c.getContext('2d'),
    w = d.world;
  g.scale(0.25, 0.25);
  g.translate(40, 1400);
  g.fillStyle = '#0e1723';
  g.fillRect(-40, -1400, 3600, 2800);
  for (let x = 0; x < 3500; x += 8)
    for (let z = -1350; z < 1350; z += 8) {
      if (!inside(x, z, 0)) continue;
      let h = w.ctx[i].h(x, z);
      g.fillStyle = h < 0 ? '#245575' : h > 300 ? '#b6c6c7' : h > 65 ? '#716550' : i === 4 ? '#966546' : '#405847';
      g.fillRect(x, z, 8, 8);
    }
  for (let b of lots[i].concat(i === 4 ? footprints : [], infill[i], extras[i])) {
    g.save();
    g.translate(b.x, b.z);
    g.rotate(-b.yaw || 0);
    g.fillStyle = b.home ? '#8ec695' : b.highrise ? '#be97d5' : '#e6bf79';
    g.fillRect(-b.w / 2, -b.d / 2, b.w, b.d);
    g.restore();
  }
  for (let a of sites[i]) {
    g.fillStyle = '#fc6e68';
    g.fillRect(a.x - 36, a.z - 36, 72, 72);
  }
  const img = () => c.toDataURL().split(',')[1],
    land = img();
  g.fillStyle = '#061226aa';
  g.fillRect(-40, -1400, 3600, 2800);
  function line(p, color, width) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    for (let q of p) g.lineTo(...q);
    g.stroke();
  }
  roads[i]
    .slice()
    .reverse()
    .forEach((r) => line(r.p, r.main ? '#ffc45b' : '#e9eff5', r.main ? 18 : 9));
  let streets = img();
  g.fillStyle = '#061226cc';
  g.fillRect(-40, -1400, 3600, 2800);
  for (let x = 0; x < 3500; x += 12)
    for (let z = -1350; z < 1350; z += 12) {
      if (!inside(x, z, 0)) continue;
      let p = global(i, x, grade(i, x, z), z, 20);
      if (floor(w, p, 20) !== null) {
        g.fillStyle = '#448f82';
        g.fillRect(x, z, 12, 12);
      }
    }
  for (let [j, k] of walkBlocks(i))
    line(
      [
        [j, k],
        [j + 1, k],
        [j + 1, k + 1],
        [j, k + 1],
        [j, k],
      ].map((q) => node(i, ...q)),
      '#fff095',
      14,
    );
  let e = entrances[i];
  g.fillStyle = '#ff86bc';
  g.fillRect(e.x - 20, e.z - 20, 40, 40);
  return [land, streets, img()];
}

// Trace the continuous segments between 30 Hz camera samples in each moving wedge's local frame.
// Clone only geometry headers: live LOD indices must not change during the diagnostic.
function traceFlight(d) {
  const material = new T.MeshBasicMaterial({ side: T.DoubleSide }),
    ray = new T.Raycaster(),
    cam = d.camera.clone(),
    hits = [];
  const cells = d.world.ctx.map((c) =>
    c.group.children
      .filter((m) => m.isMesh && /^\d\|(geo|detail|micro)\|/.test(m.name))
      .map((m) => {
        let g = m.geometry,
          b = new T.BufferGeometry();
        b.setAttribute('position', g.attributes.position);
        b.setIndex(g.userData.fullIndex || g.index);
        if (!g.boundingBox) g.computeBoundingBox();
        b.boundingBox = g.boundingBox;
        b.boundingSphere = g.boundingSphere;
        let q = new T.Mesh(b, material);
        q.name = m.name;
        return q;
      }),
  );
  let last;
  for (let j = 0; j <= 3600; j++) {
    let t = j / 30;
    d.flight.pose(t, cam);
    let now = cells.map((_, i) => {
      let [x, z] = local(i, cam.position, t);
      return new T.Vector3(x, cam.position.y, z);
    });
    if (last)
      for (let i = 0; i < 8; i++) {
        let a = last[i],
          b = now[i];
        ray.far = a.distanceTo(b);
        if (ray.far < 1e-6) continue;
        ray.set(a, b.clone().sub(a).normalize());
        let bounds = new T.Box3().setFromPoints([a, b]);
        for (let m of cells[i])
          if (bounds.intersectsBox(m.geometry.boundingBox)) {
            let h = ray.intersectObject(m, false)[0];
            if (h) hits.push({ t, mesh: m.name, point: h.point.toArray() });
          }
      }
    last = now;
  }
  return { cells: cells.map((a) => a.length), hits };
}
