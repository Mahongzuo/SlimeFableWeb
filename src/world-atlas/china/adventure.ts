import type { Vec, Box } from '../../slime/types';
import { changeShells } from '../../life/shell-wallet';
import { tr } from '../core/catalog';
import { newCityProgress, type CityProgress } from '../persistence/state';
import { distance, offset, river, jet, dock, ferryX } from './layout';
import { books, say } from './stories';
import type { ShadowCity } from './city';

const walk = (x: number, z: number, y = 3.26): Vec => [x, y, z];
export function route(i: number, r: Vec[]) {
  const p = (x, y, z) => offset(r[i === 0 ? 0 : 1], x, y, z);
  switch (i) {
    case 0:
      return [p(0, 0, 4.6), p(-3.6, 4.04, 1), p(-3.65, 4.04, -1.4), p(3.6, 4.04, 0.88), p(3.6, 4.04, 0.88)];
    case 1:
      return [
        offset(dock, -1, 0, 0),
        offset(dock, 6, 0, -2),
        offset(dock, 6, 0, -2),
        offset(dock, 6, 0, 2),
        offset(dock, 6, 0, 2),
      ];
    case 2:
      return [p(-1, 0, 2.4), p(1.8, 0, -1), p(0, 0, 4.6), p(-5.7, 0, 4.6), p(-5.7, 0, 4.6)];
    case 3:
      return [1664, 1687, 1711, 1734, 1734].map((x) => walk(x, river(x), 0.78));
    case 4:
      return [walk(1180, 10, 0), jet(0), jet(1), jet(2), jet(1)];
    case 7:
      return [p(0, 0, 4.8), walk(1245, 12, 3), walk(1242, -13, 3), walk(1251, 9, 3), p(0, 0, 4.8)];
    default:
      return [];
  }
}
export class Adventure {
  path: Vec[];
  state: CityProgress;
  active = false;
  private dipped = false;
  private pressed = false;
  boat: any;
  mast: any;
  tray: any;
  flag: any;
  kites: any[] = [];
  party: any[] = [];
  rings: any[] = [];
  flower: any[] = [];
  private sailing = 0;
  private spill = 0;
  private vx = 0;
  private vz = 0;
  private streak = 0;
  private savedAt = 0;
  private procession = -18;
  private homeDeck: Vec = [0, 0, 0];
  private board = false;
  constructor(public c: ShadowCity) {
    const { i, h, rooms, art } = c;
    this.state = (h.a.data.cities ??= {})[h.t.r.id] ??= newCityProgress();
    this.path = route(i, rooms);
    if (!this.path.length) return;
    const start = this.path[0];
    if (i === 0) {
      this.flag = art.model(this.path[2], (q) => {
        q.part('box', 0, 1.45, 0, 0.065, 2.9, 0.065, '#805034');
        q.part('box', 0.59, 2.64, 0, 1.18, 0.3, 0.05, '#e6361e');
      });
      for (let n = 0; n < 7; n++)
        this.kites.push(
          art.model(start, (q) => {
            for (const f of [-1, 1]) {
              q.part('box', f * 0.34, 0.15, 0, 0.7, 0.36, 0.065, n % 2 ? '#e28d3a' : '#b63830', 0, 0, f * 0.4);
              q.part('box', f * 0.195, -0.44, 0, 0.13, 0.63, 0.053, '#354359', 0, 0, f * 0.46);
            }
            q.part('round', 0, 0, 0.045, 0.32, 0.7, 0.18, '#f7da8d');
          }),
        );
    }
    if (i === 1 || i === 3) {
      const ferry = i === 1;
      if (ferry) {
        const pier = art.model(dock, (q) => {
          q.solid(-1.5, -0.26, 0, 9, 0.52, 7, '#815030', 'pier');
          for (let v of [-2.9, 2.9]) for (let u of [-2, 2.5]) q.part('pot', u, -3.2, v, 0.47, 6, 0.47, '#504236');
          for (let n = 0; n < 10; n++)
            q.part('box', 3.02, -0.17, n * 0.67 - 3.02, 0.06, 0.3, 0.63, n % 2 ? '#f0bb42' : '#2d3944');
        });
        pier.name = 'waiting pier';
        this.homeDeck = offset(dock, 6, 0, 0);
      } else this.homeDeck = [...start];
      this.boat = art.model(this.homeDeck, (q) => {
        q.part(
          'box',
          0,
          ferry ? -1.67 : -0.54,
          0,
          ferry ? 4 : 5.2,
          ferry ? 3.32 : 1.04,
          ferry ? 10 : 2.5,
          ferry ? '#264e65' : '#6f3924',
        );
        q.part('box', 0, -0.06, 0, ferry ? 4.08 : 5.26, 0.12, ferry ? 10.1 : 2.57, '#c38a50');
        for (let f of [-1, 1])
          if (ferry) {
            q.part('box', 0, 0.45, 4.65 * f, 3.88, 0.91, 0.23, '#ecdabb');
            q.part('pot', 0, 0.08, 2 * f, 1.33, 0.16, 1.33, '#fdda73');
            q.part('round', -1.7, 1.12, 2 * f, 0.31, 0.31, 0.31, '#f94122', 0, 0, 0, q.lamps);
          } else q.part('pot', 2 * f, 0.14, 0, 0.78, 0.29, 0.78, '#bc4424');
      });
      if (!ferry) {
        this.mast = art.model([0, 0, 0], (q) => {
          q.part('box', 0, 2.6, 0, 0.13, 5.2, 0.13, '#6b4426');
          q.part('round', 0, 5.4, 0, 0.95, 1.1, 0.95, '#ff973d', 0, 0, 0, q.lamps);
        });
        this.boat.add(this.mast);
        this.mast.position.x = 1.24;
        for (let n = 0; n < 12; n++) {
          const petal = art.model([0, 0, 0], (q) =>
            q.part('round', 0, 0.33, 1.26, 0.68, 0.43, 2.54, n % 2 ? '#ffb741' : '#fe5b82', -0.32, 0, 0, q.lamps),
          );
          petal.rotation.y = (n * Math.PI) / 6;
          this.boat.add(petal);
          this.flower.push(petal);
        }
      } else {
        for (let n = 0; n < 3; n++)
          this.party.push(art.person(offset(dock, -2, 0, n * 1.6 - 1.6), ['#338879', '#bd5733', '#384b79'][n]));
        this.mast = art.model(offset(dock, 3.5, 0, 0), (q) => q.part('box', 0, -0.11, 0, 1.08, 0.22, 2.4, '#b1804b'));
      }
    }
    if (i === 2) {
      this.tray = art.model(start, (q) => {
        q.part('box', 0, 0, 0, 1.56, 0.09, 0.91, '#5e281a');
        for (let f of [-1, 1])
          for (let n = 0; n < 4; n++)
            q.part('pot', f * 0.37, 0.11 + 0.119 * n, 0, 0.69, 0.11, 0.69, n % 2 ? '#e9b867' : '#ba7736');
      });
      art.model(this.path[3], (q) => {
        q.solid(0, 0.47, -0.91, 1.9, 0.94, 0.92, '#875130', 'tea table');
        q.part('pot', 0, 1.05, -0.91, 0.29, 0.22, 0.29, '#eeccaa');
      });
      this.party.push(art.person(start, '#813625'));
    }
    if (i === 4)
      for (let j = 0; j < 3; j++)
        this.rings.push(
          art.model(jet(j), (q) => {
            q.part('wheel', 0, 0.13, 0, 1.75, 1.75, 1.75, '#f4b83a', Math.PI / 2, 0, 0, q.lamps);
            for (let n = 0; n < 10; n++)
              q.part(
                'round',
                Math.sin(n * 4) * 0.45,
                -n * 0.26,
                Math.cos(n * 4) * 0.45,
                0.16,
                0.19,
                0.16,
                '#a7fcfc',
                0,
                0,
                0,
                q.lamps,
              );
          }),
        );
    if (i === 7)
      for (let j = 0; j < 3; j++)
        this.party.push(art.person(offset(start, j * 1.5 - 1.5, 0, 0), ['#319aa1', '#d88a27', '#953627'][j]));
    for (let n of i === 4 || i === 3 ? [] : [1, 2, 3])
      art.model(this.path[n], (q) =>
        q.part('wheel', 0, 0.09, 0, 1.65, 1.65, 1.65, n === 2 ? '#ff9632' : '#57e0c7', Math.PI / 2, 0, 0, q.lamps),
      );
  }
  get wind() {
    return Math.sin(this.c.h.a.time * 1.45);
  }
  get p() {
    return this.c.h.a.s.position;
  }
  get target() {
    return this.path[this.state.step];
  }
  get aligned() {
    return Math.abs(this.wind) < 0.56;
  }
  get cruise() {
    return this.sailing > 0;
  }
  resume() {
    const { h, i } = this.c,
      step = this.state.step;
    if (this.active || h.a.flying) return;
    this.active = true;
    this.sailing = 0;
    this.spill = 0;
    this.dipped = false;
    if (!step) {
      this.state.elapsed = 0;
      this.state.step = 1;
      this.c.toast(say(books[i].intro));
    } else {
      if ([1, 2, 7].includes(i) && step >= 2) this.state.step = i === 2 ? 1 : 2;
      const q = this.path[this.state.step - 1];
      h.a.move(offset(q, 0, 0.14, 0));
    }
    if (i === 3) {
      this.homeDeck = [...this.path[this.state.step - 1]];
      h.a.s.yaw = -Math.PI / 2;
    }
    if (i === 2 && this.state.step === 1) this.spill = 0;
    this.savedAt = this.state.elapsed;
    this.c.save();
  }
  suspend() {
    if (this.board) this.c.h.a.s.releaseDeck();
    this.board = false;
    this.sailing = 0;
    this.streak = 0;
    if (!this.active) return;
    this.active = false;
    this.c.save();
  }
  advance() {
    this.state.step++;
    this.c.save();
    this.c.chime(350 + this.state.step * 82);
  }
  finish() {
    const { h, i, page } = this.c,
      s = this.state;
    if (!this.active || s.step !== 4) return;
    if (!s.completions) changeShells(h.a.save.data.life, 15, 'earn', 'voyage');
    s.best = s.best ? Math.min(s.elapsed, s.best) : s.elapsed;
    s.completions++;
    s.step = 0;
    s.elapsed = 0;
    this.active = false;
    if (i === 0) {
      h.a.s.arm = 8;
      h.a.s.pitch = -0.18;
    }
    if (i === 2) page.service = Math.max(page.service, ++this.streak);
    if (this.board) h.a.s.releaseDeck();
    this.board = false;
    if (i === 3) {
      h.a.s.arm = 10;
      h.a.s.pitch = 0.46;
      h.a.s.yaw = -0.64;
      this.procession = h.a.time;
    }
    this.c.completed();
  }
  tick(dt: number) {
    const { i, h, page } = this.c,
      { a } = h,
      { s, time } = a,
      p = s.position,
      step = this.state.step,
      at = (n: number, r = 2) => distance(p, this.path[n]) < r;
    if (!this.path.length) return;
    if (this.active) {
      this.state.elapsed += dt;
      if (this.state.elapsed - this.savedAt > 10) {
        this.savedAt = this.state.elapsed;
        this.c.save();
      }
      if (distance(p, this.target) > 115) {
        this.suspend();
        return;
      }
    }
    if (i === 0) {
      this.flag.rotation.z = -this.wind * 0.38;
      this.kites.forEach((o, j) => {
        const flying = this.state.completions && !this.active;
        o.visible = !j || !!flying;
        const anchor = flying ? this.path[4] : this.active ? p : this.path[0],
          rise = flying ? 7 + j * 1.42 : this.active ? (step === 3 ? 1.8 : 3.4) : 1.4;
        o.position.set(
          anchor[0] + (flying ? Math.sin(j * 4 + time * 0.4) * 8 : 0.4),
          anchor[1] + rise + this.wind * 0.4,
          anchor[2] - 1 - j * 1.5,
        );
        o.rotation.z = 0.33 * Math.sin(j + time);
        o.rotation.y = page.kite & 1 ? 0.68 : 0;
        if (o.userData.dye !== (page.kite & 2)) {
          o.userData.dye = page.kite & 2;
          const mesh = o.children.find((v) => v.isInstancedMesh);
          if (mesh) {
            for (let k = 0; k < 2; k++)
              mesh.setColorAt(
                k * 2,
                new this.c.art.T.Color(page.kite & 2 ? '#2d9db2' : j % 2 ? '#e28d3a' : '#b63830'),
              );
            mesh.instanceColor.needsUpdate = true;
          }
        }
        o.scale.set(page.kite & 1 ? 1.35 : 1, page.kite & 4 ? 1.58 : 1, 1);
      });
      if (this.active && step === 1 && at(1, 1.9) && s.grounded) this.advance();
    }
    if (i === 1) {
      const q = this.homeDeck,
        leg = Math.sin(Math.min(1, this.sailing / 26) * Math.PI) ** 2,
        z = dock[2] + leg * 85;
      const oldX = q[0],
        oldZ = q[2];
      q[0] = ferryX(z) + 6 + leg * 12;
      q[2] = z;
      q[1] = dock[1] + 0.37 * this.wind;
      this.boat.position.set(...q);
      this.mast.rotation.z = this.state.completions && !this.active && !this.cruise ? 0 : 1.18;
      this.party.forEach((o, j) => {
        const x = this.state.completions && !this.active ? q[0] + 1 : dock[0] - 2;
        o.position.x += (x - o.position.x) * Math.min(1, dt * 2);
        o.position.y = this.state.completions && !this.active ? q[1] : dock[1];
        o.position.z = z + (j - 1) * 1.54;
      });
      if (this.cruise) {
        if (Math.abs(p[0] - oldX) < 2.6 && Math.abs(p[2] - oldZ) < 5.6 && Math.abs(p[1] - q[1]) < 1.1) {
          p[0] += q[0] - oldX;
          p[2] += q[2] - oldZ;
        }
        this.sailing += dt;
        if (this.sailing >= 26) this.sailing = 0;
      }
      if (this.active && step === 1 && at(1, 1.7) && s.grounded) this.advance();
      if (this.active && step === 3 && at(3, 2.38) && this.aligned) this.advance();
    }
    if (i === 2) {
      this.tray.visible = this.active && step >= 2;
      const guest = this.party[0];
      guest.position.set(this.path[2][0] - 2.73 + 0.52 * Math.sin(time * 2), this.path[2][1], this.path[2][2] - 0.5);
      if (this.tray.visible) {
        const dv = Math.hypot(s.velocity[0] - this.vx, s.velocity[2] - this.vz);
        this.spill = Math.max(0, this.spill - dt * 0.54) + Math.max(0, dv - 0.5) * 0.059;
        this.vx = s.velocity[0];
        this.vz = s.velocity[2];
        this.tray.position.set(p[0], p[1] + 1.03, p[2]);
        this.tray.rotation.z = Math.sin(time * 6) * this.spill * 0.58;
        if (this.spill > 1 || p[1] < 2.4) {
          this.spill = 0;
          this.state.step = 1;
          this.streak = 0;
          this.c.toast(tr('茶盘滑了，回蒸笼补盘', 'Tray slipped. Return to the steamer.'));
          this.c.save();
        } else if (
          (step === 2 && at(2, 1.62)) ||
          (step === 3 && at(3, 1.48) && Math.hypot(s.velocity[0], s.velocity[2]) < 2.4)
        )
          this.advance();
      }
    }
    if (i === 3) {
      const q = this.homeDeck,
        down = s.keys.has('KeyC');
      if (this.active || this.cruise) {
        if (this.cruise) {
          this.sailing += dt;
          q[0] = 1664 + 72 * Math.sin(this.sailing * 0.075) ** 2;
          q[2] = river(q[0]);
          if (this.sailing > 41.8) {
            this.sailing = 0;
            s.releaseDeck();
            this.board = false;
          }
        } else if (step < 4) {
          const [u, v] = a.streetMotion(),
            x = Math.max(1663, Math.min(1735, q[0] + u * dt * 7));
          if (down || x < 1694 || x > 1706 || x < q[0]) q[0] = Math.min(x, this.target[0] + 1.5);
          q[2] = Math.min(
            river(q[0]) + 10,
            Math.max(river(q[0]) - 10, q[2] + v * dt * 7 + (river(q[0]) - q[2]) * Math.min(1, dt * 0.82)),
          );
          if (
            Math.abs(q[0] - this.target[0]) < 2.5 &&
            Math.abs(q[2] - this.target[2]) < 4 &&
            (step !== 2 || down) &&
            (step !== 3 || !down)
          )
            this.advance();
        }
        if (this.active || this.cruise) {
          this.board = true;
          s.attachDeck([...q], [0, 1, 0]);
        }
      } else if (this.state.completions) {
        q[0] = 1664 + 68 * Math.cos(Math.max(0, time - this.procession - 10) * 0.066) ** 2;
        q[2] = river(q[0]);
      }
      this.boat.position.set(...q);
      this.mast.scale.y = down || Math.abs(q[0] - 1700) < 7 ? 0.26 : 1;
      for (const petal of this.flower) {
        petal.visible = !!this.state.completions && !this.active;
        petal.scale.setScalar(Math.min(1, 0.04 + Math.max(0, time - this.procession) * 0.66));
      }
    }
    if (i === 4) {
      this.rings.forEach(
        (o, j) =>
          (o.position.y =
            (step > j + 1 || (this.state.completions && !this.active) ? 0.55 : 0) + 0.16 * Math.sin(time * 2 + j)),
      );
      if (this.active && step < 4 && Math.hypot(p[0] - this.target[0], p[2] - this.target[2]) < 1.68) {
        if (p[1] < -0.61) this.dipped = true;
        if (this.dipped && !s.keys.has('KeyC')) {
          s.velocity[1] = 5;
          if (p[1] > -0.33) {
            this.dipped = false;
            this.advance();
          }
        }
      }
    }
    if (i === 7) {
      this.party.forEach((o, j) => {
        const dest = this.active ? this.path[(step === 2 || step === 3) && j === 2 ? 3 : step] : this.path[0];
        const dx = dest[0] + (j - 1) * 1.44 - o.position.x,
          dz = dest[2] - o.position.z,
          delta = Math.min(1, (dt * (4.9 - j * 0.8)) / Math.max(0.1, Math.hypot(dx, dz)));
        o.position.x += dx * delta;
        o.position.z += dz * delta;
        o.position.y = h.t.height(o.position.x, o.position.z) + 0.07 + 0.08 * Math.abs(Math.sin(time * 6 + j));
        o.rotation.y = Math.atan2(dx, dz);
      });
      if (
        this.active &&
        ((step === 1 && at(1, 2.6)) ||
          (step === 3 && at(3, 2.7) && this.party[2].position.distanceTo({ x: p[0], y: p[1], z: p[2] }) < 4.4))
      )
        this.advance();
    }
    const held = s.keys.has('KeyG');
    if (this.active && (((i === 1 || i === 7) && step === 2) || (i === 2 && step === 1)) && at(step, 2.3)) {
      if (held && !this.pressed) s.launch(i === 1 ? offset(this.target, 0, 0.28, 0.35) : [...this.target]);
      if (
        s.latest?.shots.some(
          (v) =>
            v.phase === 'active' &&
            (distance(v.center, this.target) < 2.4 ||
              (i === 1 && Math.hypot(v.center[0] - this.target[0], v.center[2] - this.target[2]) < 2.1)),
        )
      )
        this.advance();
    }
    this.pressed = held;
  }
  contacts(boxes: Box[]) {
    if (this.c.i === 1) {
      const [x, y, z] = this.homeDeck;
      boxes.push({ name: 'ferry deck', min: [x - 2, y - 3, z - 5], max: [x + 2, y, z + 5], camera: true });
      if (this.state.completions && !this.active && !this.cruise)
        boxes.push({
          name: 'boarding ramp',
          min: [dock[0] + 3, 2.99, dock[2] - 1.2],
          max: [dock[0] + 4.18, 3.42, dock[2] + 1.2],
        });
    }
    if (this.c.i === 2) {
      const { x, y, z } = this.party[0].position;
      boxes.push({ name: 'tea guest', min: [x - 0.29, y, z - 0.29], max: [x + 0.29, y + 1.7, z + 0.29] });
    }
  }
  action() {
    const { i, h } = this.c,
      s = h.a.s,
      step = this.state.step,
      near = (q: Vec, r = 2.45) => distance(q, s.position) < r;
    if (!this.path.length) return;
    const act = (fn: () => void) => ({ point: this.target, text: say(books[i].steps[step]), fn });
    if (!this.active) {
      if (this.cruise) return;
      if (this.state.completions && (i === 1 || i === 3) && near(this.homeDeck, i === 3 ? 3.8 : 2.8))
        return {
          point: this.homeDeck,
          text: tr('搭乘巡游', 'Ride along'),
          fn: () => {
            this.sailing = 0.01;
          },
        };
      if (near(this.path[0], 2.14) || (step && near(h.t.sites[0].land, 4)))
        return {
          ...act(() => this.resume()),
          point: this.path[0],
          text: step ? tr('继续冒险', 'Resume') : say(books[i].main),
        };
      if (i === 2 && this.streak && near(this.path[4]))
        return { ...act(() => this.resume()), text: tr('再接一桌', 'Next table') };
      return;
    }
    if (i === 1 && s.swimming && s.position[1] < 1 && near(this.path[0], 14))
      return { ...act(() => h.a.move(offset(this.homeDeck, 0, 0.3, -2))), text: tr('爬浮梯', 'Climb ladder') };
    if (!near(this.target, i === 3 ? 5 : 2.38)) return;
    if (i === 0 && (step === 2 || step === 3))
      return act(() => {
        if (step === 2 ? this.wind < 0 : this.wind > 0) this.advance();
        else this.c.toast(tr('再等半阵风', 'Wait for the next gust'));
      });
    if (this.state.step === 4)
      return {
        ...act(() => {
          if ((i === 1 || i === 4) && !this.aligned) {
            this.c.toast(tr('等金色圆环重合', 'Wait for the gold rings to meet'));
            return;
          }
          if (
            i === 7 &&
            this.party.some((o) => Math.hypot(o.position.x - this.target[0], o.position.z - this.target[2]) > 3.5)
          ) {
            this.c.toast(tr('等等最后的队友', 'Wait for your team'));
            return;
          }
          this.finish();
        }),
        text: say(books[i].steps[4]),
      };
  }
}
