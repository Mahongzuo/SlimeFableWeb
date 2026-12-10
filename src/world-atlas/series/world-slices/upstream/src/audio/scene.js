// What can be heard, and from where. Voices are continuous sounds (a loop plus a gain, pan
// and low-pass that follow the listener); their places come from the active map pack.
import { CORE_POS } from '../config.js';
import { sat, smooth, clamp, lerp } from '../lib/math.js';
import { toWorld } from './listener.js';
import { buildMapVoices } from '@map/audio.js';

const tmp = [0, 0, 0];
const h = { g: 0, pan: 0, cut: 0, d: 0 };

export class SoundScene {
  constructor(world) {
    this.world = world;
    this.terrain = world.terrain;
    this.voices = [];
    this.build();
  }

  ground(w, x, z, dy = 1.5) {
    return [x, this.terrain.height(w, x, z) + dy, z];
  }

  voice(def) {
    const v = { level: 1, send: 0.08, rate: 1, offset: (this.voices.length * 2.713) % 5, ...def };
    this.voices.push(v);
    return v;
  }

  // a slice-wide bed: follows the country weights, thins with height, dulls down in the gaps
  bed(w, loop, level, extra = {}) {
    return this.voice({
      id: `bed:${w}:${loop}`, w, loop, level, bus: 'bed', send: 0.05, ...extra,
      mix: (L, t, o) => {
        o.g = L.weights[w] * L.alt * (1 - 0.55 * L.below) * (1 - 0.72 * L.core);
        o.pan = 0;
        o.cut = lerp(clamp(2500 + 17000 * L.alt * 1.6, 2500, 19000), 800, L.below);
      },
    });
  }

  // sound from fixed places in a wedge: list of [x, y, z]
  points(w, loop, list, ref, level, extra = {}) {
    const { far = ref * 20, id = `pt:${w}:${loop}:${this.voices.length}`, through = false } = extra;
    return this.voice({
      id, w, loop, level, bus: 'src', ...extra,
      mix: (L, t, o) => {
        let best = 0, sum = 0, pan = 0, cut = 700;
        for (const p of list) {
          if (w >= 0) toWorld(w, p[0], p[1], p[2], L.off, tmp);
          else { tmp[0] = p[0]; tmp[1] = p[1]; tmp[2] = p[2]; }
          L.hear(tmp[0], tmp[1], tmp[2], ref, h, far);
          if (h.g <= 0) continue;
          const k = h.g * h.g * h.g;
          sum += k;
          pan += k * h.pan;
          if (h.g > best) { best = h.g; cut = h.cut; }
        }
        o.g = best * (through ? 1 : (1 - 0.45 * L.below) * (1 - 0.6 * L.core));
        o.pan = sum > 0 ? pan / sum : 0;
        o.cut = cut;
      },
    });
  }

  // sound from things that move: at(t) gives a list of [x, y, z, strength] in wedge-local metres
  moving(w, loop, at, ref, level, extra = {}) {
    const { far = ref * 20 } = extra;
    return this.voice({
      id: `mv:${w}:${loop}:${this.voices.length}`, w, loop, level, bus: 'src', ...extra,
      mix: (L, t, o) => {
        let power = 0, pan = 0, cut = 0, sum = 0;
        for (const p of at(t, L)) {
          toWorld(w, p[0], p[1], p[2], L.off, tmp);
          L.hear(tmp[0], tmp[1], tmp[2], ref, h, far);
          if (h.g <= 0) continue;
          const g = h.g * (p[3] ?? 1);
          power += g * g;
          sum += g * g;
          pan += g * g * h.pan;
          cut += g * g * h.cut;
        }
        o.g = Math.min(1.25, Math.sqrt(power)) * (1 - 0.45 * L.below) * (1 - 0.6 * L.core);
        o.pan = sum > 0 ? pan / sum : 0;
        o.cut = sum > 0 ? cut / sum : 700;
      },
    });
  }

  movers(w, test) {
    const list = this.world.life.movers.filter((m) => m.ctx.i === w && test(m.name));
    const o = {};
    return {
      count: list.length,
      at: (t, L) => {
        const out = [];
        for (const m of list) {
          if (m.type === 2) {
            o.phase = null; o.act = null; o.hidden = false;
            m.pose(t, o);
            if (o.hidden) continue;
          } else m.path.at(m.s0 + m.speed * t, o, m.lane);
          out.push([o.x, o.y + 1.2, o.z, 1]);
        }
        return out;
      },
    };
  }

  fromMovers(w, loop, test, ref, level, extra = {}) {
    const m = this.movers(w, test);
    if (m.count) this.moving(w, loop, m.at, ref, level, { ...extra, count: m.count });
  }

  effects(w, type) {
    const out = [];
    this.world.wedges[w].group.traverse((o) => {
      if (o.name !== 'fx-' + type) return;
      const a = o.geometry.getAttribute('aOrigin');
      const seen = new Set();
      for (let i = 0; i < a.count; i++) {
        const p = [a.getX(i), a.getY(i), a.getZ(i)];
        const key = p.map((v) => Math.round(v / 3)).join();
        if (!seen.has(key)) { seen.add(key); out.push(p); }
      }
    });
    return out;
  }

  line(w, line, every, dy = 0.5, x0 = -1e9, x1 = 1e9) {
    const out = [];
    for (let i = 0; i < line.pts.length; i++) {
      if (i && Math.floor(line.s[i] / every) === Math.floor(line.s[i - 1] / every)) continue;
      const p = line.pts[i];
      if (p[0] < x0 || p[0] > x1) continue;
      out.push([p[0], (p.length > 2 ? p[2] : this.terrain.height(w, p[0], p[1])) + dy, p[1]]);
    }
    return out;
  }

  boats(w, ref, level, extra = {}) {
    const list = this.world.water.boats.filter((b) => b.w === w);
    if (!list.length) return;
    this.moving(w, extra.loop || 'boat', (t) => list.map((b) => {
      const p = b.pose(t);
      return [p.x, p.y + 1, p.z, sat(0.25 + (p.speed || 0) / 6) * sat(b.halfLen / 5 + 0.3)];
    }), ref, level, extra);
  }

  build() {
    const road = (n) => /^v:(car|hatch|suv|taxi|bus|camper|rv|farmtractor|tractor|trailer|rickshaw|safari|truck|jeep|van|ute|pickup|lorry)/.test(n);
    const G = (w, x, z, dy) => this.ground(w, x, z, dy);

    // ---- falls over the rim and the sky above everything ----
    for (const { w, run } of this.world.water.rimRuns || []) {
      const pts = [];
      for (let i = 4; i < run.length; i += 22) pts.push([run[i].x + run[i].nx * 10, run[i].level - 60, run[i].z + run[i].nz * 10]);
      if (pts.length) this.points(w, 'fall', pts, 110, 0.55, { send: 0.18, far: 6500, rate: 0.82 });
    }
    this.voice({
      id: 'sky', loop: 'windSky', level: 0.75, bus: 'bed', send: 0.1,
      mix: (L, t, o) => { o.g = 0.14 + 0.86 * L.sky * (1 - 0.5 * L.core); o.pan = 0; o.cut = 1600 + 4000 * L.sky; },
    });
    this.voice({
      id: 'rush', loop: 'air', level: 1.15, bus: 'motion', send: 0.04,
      mix: (L, t, o) => {
        const near = sat(L.speed / (Math.max(0, L.height) + 55) / 4.5);
        const k = Math.max(smooth(110, 850, L.speed), 0.75 * near * smooth(40, 160, L.speed));
        o.g = Math.pow(k, 1.35);
        o.pan = 0;
        o.cut = 260 + Math.min(L.speed, 900) * 2.4;
      },
    });

    // ---- the core ----
    const core = (loop, level, near, far, cut0, cut1, extra = {}) => this.voice({
      id: 'core:' + loop, loop, level, bus: 'src', send: 0.22, ...extra,
      mix: (L, t, o) => {
        const g = smooth(far, near, L.coreDist);
        this.corePan(L, o);
        o.g = g * g;
        o.cut = lerp(cut0, cut1, g);
      },
    });
    core('rumble', 1.3, 240, 3200, 300, 2400);
    core('lava', 1.0, 250, 1100, 800, 9000);
    core('fire', 0.55, 220, 800, 2000, 12000, { rate: 0.8 });

    buildMapVoices(this, road, G);
  }

  corePan(L, o) {
    L.hear(CORE_POS[0], CORE_POS[1], CORE_POS[2], 400, h, 1e5);
    o.pan = h.pan * 0.6;
  }
}
