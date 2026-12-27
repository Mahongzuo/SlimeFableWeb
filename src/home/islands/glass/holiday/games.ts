import type { Vec } from '../../../../slime/types';
import { beijingDay } from '../../../../life/clock';
import { animals, label, l, read, note, stations } from './diary';
import { colors, poolPath } from './scenes';
import { sin } from './craft';
import {islandActive} from './wild';
import type { Visit } from './visit';
export function daily(day = beijingDay()) {
  let n = 42;
  for (const c of day) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return [0, 1, 2].map((j) => [8, 9, 10, 11, 12, 14, 15][(n + j * 3) % 7]);
}
const modes = [
  ['普通', 'Standard'],
  ['弯道', 'Bends'],
  ['多球', 'Multiball'],
] as const;
export class Games {
  time = 0;
  index = 0;
  mode = 0;
  last = 0;
  chain = 0;
  total = 0;
  fish = daily();
  points = 0;
  cpu = 0;
  cooldown = 0;
  volley = 0;
  bounce = 0;
  trace: Vec[] = [];
  pins = new Set<number>();
  velocity: Vec[] = [];
  constructor(private h: Visit) {}
  reset(mode = 0) {
    this.bounce =
      this.time =
      this.index =
      this.last =
      this.total =
      this.points =
      this.cpu =
      this.cooldown =
      this.volley =
      this.chain =
        0;
    this.mode = mode;
    this.fish = daily();
    this.trace = [];
    this.pins.clear();
    const { art, active } = this.h;
    this.velocity = art.balls.map((m, i) => {
      m.visible = active === 10 || (active === 7 && (i === 0 || mode === 2));
      m.rotation.set(0, 0, 0);
      if (active === 7) m.position.set(-78 + (i === 1 ? -1.4 : i === 2 ? 1.4 : 0), 3, 16);
      if (active === 10) m.position.set(-23, 5.22, 12.65);
      return [0, 0, 0];
    });
    if (active === 7) {
      art.pins.forEach((m, i) => {
        m.visible = true;
        m.position.set(-78 + ((i % 3) - 1) * 1.13, 2.4, 6.5 - Math.floor(i / 3) * 1.45);
        m.rotation.x = 0;
      });
      art.obstacles.forEach((m, i) => {
        m.visible = true;
        m.position.x = -78 + (i ? 1 : -1) * (mode === 1 ? 0.65 : 2.33);
      });
    }
  }
  update(dt: number) {
    const h = this.h,
      { actor, p, active, art, life } = h;
    this.time += dt;
    const i = this.index,
      remaining = Math.ceil((active === 9 ? 240 : active === 8 || active === 11 ? 180 : 120) - this.time);
    if (remaining <= 0 && active !== 10) {
      h.fail();
      return;
    }
    if (active === 6) {
      const next = h.s.residents[[1, 2, 0][i % 3]];
      const name = [
        l('粉花给园丁', 'Pink · gardener'),
        l('蓝花给画师', 'Blue · painter'),
        l('金花送回花匠', 'Gold · florist'),
      ][i % 3];
      h.aim(next, name + ' ×' + this.chain + ' · ' + remaining + 's');
      art.parcel.visible = true;
      art.parcel.position.set(next[0], next[1] + 2, next[2]);
      art.parcel.material.color.setHex(colors[i % 3]);
      h.action(next, name, () => {
        this.chain = this.time - this.last < 25 ? this.chain + 1 : 1;
        this.total += 11 + this.chain * 3;
        this.last = this.time;
        this.index++;
        h.bell(i);
        if (this.index === 6) h.win(this.total);
      });
    } else if (active === 7) {
      h.aim(
        [-78, 2.4, 6],
        l(modes[this.mode][0], modes[this.mode][1]) +
          ' · ' +
          l('撞松果，击倒四根木桩', 'Bump the cone, topple four pins') +
          ' ' +
          this.pins.size +
          '/4 · ' +
          remaining +
          's',
      );
      h.action(
        stations[7],
        l('换布局并重开', 'Next layout and reset'),
        () => this.reset((this.mode + 1) % 3),
        2,
      );
      for (let j = 0; j < art.balls.length; j++) {
        const m = art.balls[j],
          v = this.velocity[j],
          a = m.position;
        if (!m.visible) continue;
        const dx = a.x - p[0],
          dz = a.z - p[2],
          d = Math.hypot(dx, dz);
        if (d < 1.44 && Math.abs(p[1] - a.y) < 1.81) {
          const force = Math.max(7.1, Math.min(10, h.speed + 4));
          v[0] = (dx / (d || 1)) * force;
          v[2] = (d ? dz / d : -1) * force;
        }
        a.x += v[0] * dt;
        a.z += v[2] * dt;
        m.rotation.x += (v[2] * dt) / 0.58;
        m.rotation.z -= (v[0] * dt) / 0.58;
        v[0] *= Math.exp(-0.49 * dt);
        v[2] *= Math.exp(-0.49 * dt);
        for (const o of art.obstacles) {
          const x = a.x - o.position.x,
            z = a.z - o.position.z,
            r = Math.hypot(x, z) || 0.001;
          if (r < 1.24) {
            const impulse = 1.7 * Math.min(0, (v[0] * x + v[2] * z) / r);
            v[0] -= (impulse * x) / r;
            v[2] -= (impulse * z) / r;
            a.x += (x * (1.25 - r)) / r;
            a.z += (z * (1.25 - r)) / r;
          }
        }
        if (Math.abs(a.x + 78) > 4.42) {
          v[0] *= -0.72;
          a.x = -78 + Math.sign(a.x + 78) * 4.41;
        }
        if (a.z < 3 || a.z > 19 || (Math.hypot(v[0], v[2]) < 0.4 && a.z < 9)) {
          a.set(-78 + (j === 1 ? -1.4 : j === 2 ? 1.4 : 0), 3, 16);
          v[0] = v[2] = 0;
        }
        for (let u = 0; u < 6; u++) {
          if (this.pins.has(u)) continue;
          const pin = art.pins[u];
          if (Math.hypot(pin.position.x - a.x, pin.position.z - a.z) < 0.98) {
            pin.rotation.x = -1.42;
            pin.position.y = 2.58;
            this.pins.add(u);
            h.bell(u % 4);
          }
        }
      }
      if (this.pins.size >= 4) h.win(remaining * 0.79 + this.pins.size * 3);
    } else if (active === 8 || active === 11) {
      const camera = active === 8;
      if(!camera&&!islandActive(this.fish[i]))
        this.fish[i]=[8,9,10,14,15].find(n=>!this.fish.includes(n))!;
      const a = camera
        ? h.wild.list.filter((a) => a.score > 0).sort((a, b) => b.score - a.score)[0]
        : h.wild.list[this.fish[i] - 8];
      const title = a ? label(animals[a.n]) : l('寻找动物', 'Find wildlife');
      const target = camera ? undefined : a?.p;
      h.aim(
        target,
        title +
          ' · ' +
          (a?.score ? String(a.score) + ' ★' : l('靠近，让它入镜', 'Move closer and frame it')) +
          ' · ' +
          i +
          '/3 · ' +
          remaining +
          's',
      );
      h.action(p, camera ? l('拍照', 'Shutter') : l('观察动作', 'Observe behaviour'), () => {
        if (!a || !islandActive(a.n) || !a.score || (!camera && !a.rare))
          return h.tell(
            camera
              ? l('让动物出现在画面中央。', 'Centre an animal in view.')
              : l('等气泡升起，再观察它的特殊动作。', 'Watch for bubbles and its special behaviour.'),
          );
        if (this.time - this.last < 1) return;
        this.last = this.time;
        if (camera) note(life, 'photo/' + a.n, a.score);
        h.keep('snap/' + a.n);
        this.total += a.score;
        this.index++;
        h.bell(i);
        if (this.index === 3) h.win(this.total / 3);
      });
      if (!camera && a) {
        art.spray.visible = a.rare;
        art.spray.position.fromArray(a.p);
        art.spray.scale.setScalar(0.48);
      }
    } else if (active === 9) {
      const v = poolPath[i],
        best = life.glassRelay?.[this.mode];
      const hard = this.mode === 1;
      h.aim(
        v,
        (hard ? l('高手', 'Expert') : l('入门', 'Easy')) +
          ' · ' +
          (i < 6
            ? hard && i % 2
              ? l('下潜穿环', 'Dive through')
              : l('入水穿环', 'Swim through')
            : i === 6
              ? l('从西侧上坡', 'Climb the west ramp')
              : i === 7
                ? l('滑下', 'Slide down')
                : l('落水', 'Splash down')) +
          ' ' +
          i +
          '/9 · ' +
          this.time.toFixed(1) +
          's',
      );
      if (i === 0)
        h.action(stations[9], l('切换难度', 'Switch difficulty'), () => this.reset(1 - this.mode), 2);
      art.rings.visible = true;
      art.rings.position.fromArray(v);
      art.rings.position.y += i >= 6 ? 0.68 : 0.13;
      if (this.time >= this.trace.length * 0.16) this.trace.push([...p]);
      if (best) {
        const pt = best.path[Math.floor(this.time / 0.16)];
        art.ghost.visible = !!pt;
        if (pt) art.ghost.position.fromArray(pt);
      }
      const reach = i === 7 ? 3.7 : i === 6 ? 3 : hard ? 1.88 : 3.4;
      if (
        h.near(v, reach, i === 7 ? 2.6 : 1.88) &&
        (i === 6 || i === 7 || actor.swimming || actor.submerged) &&
        (!hard || i >= 6 || !(i % 2) || p[1] < 3.38)
      ) {
        this.index++;
        h.bell(i % 4);
        if (this.index === poolPath.length) {
          const ms = Math.round(this.time * 1000);
          if (!best || best.ms > ms) (life.glassRelay ??= {})[this.mode] = { ms, path: this.trace };
          h.win(133 - this.time * 0.65 + (hard ? 14 : 0));
        }
      }
    } else if (active === 10) {
      const m = art.balls[0],
        a = m.position,
        v = this.velocity[0];
      if (this.bounce > 0) {
        this.bounce -= dt;
        a.y = 3.94 + Math.max(0, sin(this.bounce * 6.28)) * 0.62;
        if (this.bounce <= 0) {
          a.set(-23, 4.32, 12.65);
          v.fill(0);
        }
        return;
      }
      const serve = this.volley === 0;
      this.cooldown = Math.max(0, this.cooldown - dt);
      h.aim(
        [a.x, a.y, a.z],
        l('南半池 · 先得五分', 'South half · First to five') + ' ' + this.points + ' : ' + this.cpu,
      );
      const hit = () => {
        if (this.cooldown > 0 || a.z < 8.95 || (this.volley && v[2] < 0)) return;
        this.cooldown = 0.44;
        this.volley++;
        v[0] = Math.min(4, Math.max(-4, (-23 + 4 * sin(this.volley * 2.37) - a.x) * 0.78));
        v[1] = 5.77;
        v[2] = -5.7;
        h.bell(this.volley % 4);
      };
      const clone = h.clone([a.x, 3.45, a.z], 2.5);
      const close = Math.hypot(p[0] - a.x, p[2] - a.z);
      if (close < 4.8 && a.z > 9) h.action(p, serve ? l('发球', 'Serve') : l('辅助回球', 'Assist return'), hit);
      if (a.z > 9 && ((close < 1.56 && Math.abs(p[1] + 0.61 - a.y) < 1.61) || (clone && a.y < 5.83))) hit();
      if (!this.volley) {
        a.y = 4.32 + 0.21 * sin(this.time * 3.1);
        return;
      }
      v[1] -= 9.36 * dt;
      a.x += v[0] * dt;
      a.z += v[2] * dt;
      a.y += v[1] * dt;
      m.rotation.z += dt * 4;
      if (a.z < 6 && a.y < 6.32 && v[2] < 0 && this.volley % 4 !== 0 && Math.abs(a.x + 23) < 6.4) {
        v[0] = (-23 + 2 * sin(this.volley) - a.x) * 0.78;
        v[2] = 5.84;
        v[1] = 5.4;
      }
      if (a.y <= 4.02 || Math.abs(a.z - 9) > 6.91 || Math.abs(a.x + 23) > 8.84) {
        if (a.z < 9) this.points++;
        else this.cpu++;
        if (this.points === 5) {
          h.win(100 - this.cpu * 9);
          return;
        }
        if (this.cpu === 5) {
          h.fail();
          return;
        }
        this.volley = 0;
        this.bounce = 0.5;
        v.fill(0);
      }
    }
  }
}
