import { roofCat } from '../../art/living/courtyard';
import { Keepsakes } from './keepsakes';
import { toy, playToy, Parade } from './curios';
import type { Vec } from '../../slime/types';
import { tr } from '../core/catalog';
import { distance, offset } from './layout';
import type { ShadowCity } from './city';
import { say } from './stories';
export class Life {
  private parade: Parade;
  private keepsakes: Keepsakes;
  night = 0;
  get rainOverride(){return this.rainEnd>0?this.eventRain:undefined}
  private eventRain=0;
  get weather(){return (this.rainOverride??this.c.h.a.game.app.director.weather.rain)>.15}
  private effects: any[] = [];
  private guests: any[] = [];
  private animals: any[] = [];
  private special: any;
  private trail: any;
  private lift = 0;
  private bank: any;
  private chain: any[] = [];
  private liftCar: any;
  private run = 0;
  private lap = 0;
  private samples: number[][] = [];
  private trace: any;
  private race: Vec[] = [];
  private timer = 0;
  private eventId = 0;
  private guide: any;
  private rainEnd = 0;
  constructor(public c: ShadowCity) {
    const { art, h, rooms, i } = c,
      { T } = art;
    this.guide = art.model([0, 0, 0], (q) => {
      q.part('wheel', 0, 0, 0, 0.63, 0.63, 0.63, '#ffda61', 0, 0, 0, q.lamps);
      q.part('box', 0, 0, 0, 0.24, 0.24, 0.05, '#fff2a4', 0, 0, 0.78, q.lamps);
    });
    rooms.forEach((r, j) => {
      this.guests.push(art.person(r, ['#8b4542', '#348579', '#3b5e78'][j]));
      this.animals.push(
        art.model(r, (q) => {
          const col = i === 0 && j === 1 ? '#de842c' : i === 4 || i === 5 ? '#fd923b' : '#dedacf';
          roofCat(q.root, T, Number.parseInt(col.slice(1),16));
        }),
      );
    });
    this.parade = new Parade(c);
    this.keepsakes = new Keepsakes(c);
    c.events.forEach((p, n) => this.effects.push(toy(c, n, p)));
    this.special = art.model([0, 0, 0], (q) => {
      if (i === 6) {
        q.part('box', 0, 0, 0, 2.3, 1.85, 1.7, '#bc4129');
        q.part('box', 0, 0.32, 0, 2.34, 0.77, 1.74, '#274954');
        q.part('box', 0, 1, 0, 0.12, 1, 0.11, '#35302a');
        q.part('box', 0, -1.37, 0, 0.28, 1.3, 0.23, '#da2919');
      }
      if (i === 3)
        for (let j = 0; j < 7; j++)
          q.part('round', 0, Math.sin(j) * 0.56, Math.cos(j) * 0.56, 0.04, 0.84, 0.49, '#e54833', j);
      if (i === 2) q.part('round', 0, 1, 0, 1.16, 0.88, 0.96, '#db3927');
      if (i === 2)
        for (let j of [-1, 1]) {
          q.part('round', j * 0.32, 1.18, 0.47, 0.35, 0.35, 0.21, '#fff0c1');
          q.part('round', j * 0.32, 1.19, 0.58, 0.19, 0.19, 0.11, '#342d29');
        }
      if (i === 4) {
        // Folded paper boat on the spring canal
        q.part('box', 0, 0.08, 0, 0.88, 0.14, 0.42, '#f7ebd1');
        for (let f of [-1, 1]) {
          q.part('box', 0, 0.17, f * 0.19, 0.76, 0.14, 0.05, '#efe0be', f * 0.32, 0, 0);
          q.part('cone', f * 0.44, 0.14, 0, 0.28, 0.3, 0.28, '#f7ebd1', 0, 0, -f * 1.15);
        }
        q.part('cone', 0, 0.38, 0, 0.34, 0.46, 0.22, '#fff7e6');
        q.part('box', 0, 0.24, 0, 0.48, 0.06, 0.18, '#d49a4c');
      }
      if (i === 7) {
        // Sleek folded paper glider with central keel, swept wings and tail fin
        q.part('box', 0, 0, 0, 0.92, 0.14, 0.06, '#e8dbc2');
        q.part('cone', 0.54, 0, 0, 0.14, 0.32, 0.14, '#f5e8cc', 0, 0, -Math.PI / 2);
        for (let f of [-1, 1]) {
          q.part('box', -0.04, 0.04, f * 0.26, 0.72, 0.035, 0.48, '#fff7e4', f * 0.14, -f * 0.28, 0);
          q.part('box', -0.34, 0.06, f * 0.16, 0.24, 0.03, 0.26, '#f4b547', f * 0.12, -f * 0.18, 0);
        }
        q.part('box', -0.34, 0.15, 0, 0.22, 0.2, 0.035, '#d54c32');
      }
      if (i === 5 || i === 1) {
        q.part('cone', 0, 1.57, 0, 1.77, 0.62, 1.77, '#c64236');
        q.part('pot', 0, 0.88, 0, 0.067, 1.6, 0.067, '#593523');
      }
      if (i === 0) {
        // White pigeon with body, head, beak, tail and arched wings
        q.part('round', 0, 0, 0, 0.26, 0.22, 0.46, '#fbf8ee');
        q.part('round', 0, 0.12, 0.24, 0.15, 0.15, 0.16, '#ffffff');
        q.part('cone', 0, 0.11, 0.35, 0.06, 0.1, 0.06, '#e09a38', Math.PI / 2, 0, 0);
        q.part('box', 0, -0.02, -0.28, 0.18, 0.035, 0.24, '#e5dfd1', -0.22, 0, 0);
        for (let f of [-1, 1]) {
          q.part('round', 0.24 * f, 0.08, 0.02, 0.46, 0.055, 0.22, '#fffceb', 0, -f * 0.18, f * 0.36);
          q.part('round', 0.48 * f, 0.16, -0.04, 0.34, 0.04, 0.16, '#ede7d8', 0, -f * 0.28, f * 0.18);
        }
      }
    });
    if (i === 6) {
      const q = art.model([1525, 0, -19], (s) => {
        for (let side of [-1, 1])
          for (let x of [2, 7, 12, 18, 21]) {
            const y = x > 14 ? 35.3 : 32,
              g = h.t.height(1525 + x, -19 + side * 1.4);
            if (y > g) s.part('box', x, (g + y) / 2, side * 1.4, 0.27, y - g, 0.27, '#653d2a');
          }
      });
      q.name = 'gallery braces';
      this.bank = art.model([1536, 32.43, -19], (s) => {
        s.part('box', 0, 0.05, 0, 2.11, 0.1, 1.96, '#b17843');
        for (const side of [-1, 1]) {
          s.part('box', 0, 1.17, side * 0.92, 2.08, 0.13, 0.12, '#df9b4a');
          for (const u of [-0.94, 0.94]) s.part('box', u, 0.61, side * 0.92, 0.097, 1.11, 0.11, '#563327');
        }
      });
      for (let n = 0; n < 7; n++) {
        const x = 1526 + n * 2.9,
          y = n > 4 ? 37.32 : 34.22;
        this.chain.push(
          art.model([x, y, -17.36], (s) => {
            s.part('round', 0, 0, 0, 0.49, 0.72, 0.49, '#ff7438', 0, 0, 0, s.lamps);
            s.part('pot', 0, -0.54, 0, 0.09, 0.38, 0.09, '#ce2814');
          }),
        );
      }
      const [x, y, z] = rooms[1];
      this.liftCar = art.model([x, y, z], (s) => {
        s.part('box', 0, -0.16, 0, 2.25, 0.32, 2.3, '#844027');
        for (const f of [-1, 1]) s.part('box', f * 1.07, 1.25, 0, 0.1, 2.51, 2.2, '#c69445');
        s.part('box', 0, 2.57, 0, 2.25, 0.13, 2.3, '#6c3830');
      });
      this.liftCar.visible = false;
      for (const [j, z0] of [
        [1, -50],
        [2, 18],
      ]) {
        const r = rooms[j],
          y = h.t.top(1522, z0, h.t.height(1522, z0), 56) + 0.04;
        art.model([1525, y, z0], (s) => {
          for (let n = 0; n < 14; n++)
            s.solid(
              (n + 0.5) * 0.36,
              ((r[1] - y) * (n + 1)) / 14 - 0.14,
              n * 0.337,
              0.36,
              0.28,
              1.9,
              '#88533b',
              'side steps',
            );
        });
      }
    }
    if (i === 5) {
      art.model([1780, 0, -151], (q) => {
        for (let n = 0; n < 76; n++) {
          const x = 11 + n * 1.49,
            z = -x * 0.39 + (n % 2 ? -1 : 1) * (4.6 + 0.69 * Math.sin(n));
          q.part('pot', x, 0.025, z, 1.43, 0.06, 1.01, '#43835d', 0, n);
          if (n % 3 === 0)
            for (let m = 0; m < 5; m++)
              q.part(
                'round',
                x + 0.18 * Math.cos(m * 1.26),
                0.27,
                z + 0.18 * Math.sin(m * 1.26),
                0.23,
                0.48,
                0.21,
                '#ffb9c2',
                0.61 * Math.sin(m * 1.26),
                0,
                -0.61 * Math.cos(m * 1.26),
              );
        }
      });
      for (const j of [1, 2]) {
        const q = rooms[j],
          f = j === 1 ? -1 : 1;
        art.model(q, (r) => {
          for (let n = 0; n < 11; n++)
            r.solid(0, -0.17, f * (5.89 + n * 0.78), 2.6, 0.34, 0.78, '#926845', 'lake bridge');
          for (let n = 0; n < 14; n++)
            r.solid(2.1, -0.23 * n - 0.13, f * (5.8 + n * 0.49), 1.48, 0.26, 0.49, '#946f50', 'swim steps');
        });
      }
      this.trail = art.model([1792, 0, -100], (r) => {
        for (let n = 0; n < 5; n++)
          r.part(
            'wheel',
            0,
            0,
            0,
            23 + n * 0.53,
            23 + n * 0.53,
            23 + n * 0.53,
            ['#e87350', '#edb145', '#f2dc64', '#62bd85', '#6ba4eb'][n],
            0,
            0,
            0,
            r.lamps,
          );
      });
    }
    if (i === 4 || i === 5)
      art.model(i === 4 ? [1180, 0, 0] : [1780, 0, -115], (q) => {
        for (let n = 0; n < 72; n++) {
          const x = Math.sin(n * 8.5) * 12,
            z = Math.cos(n) * 12;
          q.part('round', x, -1.56, z, 0.092, 2.48, 0.11, n % 2 ? '#317e61' : '#68a772', Math.sin(n) * 0.23);
          q.part('round', x, -0.86, z, 0.53, 0.21, 0.17, n % 2 ? '#e58337' : '#b9d5bc');
        }
      });
    if (i === 7) {
      this.race = [
        offset(rooms[2], 0, 0, 4.55),
        offset(rooms[2], 6.28, 4.04, -3.26),
        offset(rooms[2], -3.8, 4.04, 1.4),
        offset(rooms[2], -3.7, 0, 4.84),
      ];
      this.trace = art.model([0, 0, 0], (r) => r.part('round', 0, 0.48, 0, 1, 0.86, 1, '#76eac9', 0, 0, 0, r.lamps));
      this.trace.visible = false;
    }
  }
  event(n: number) {
    this.timer = 6;
    this.eventId = n;
    const { i, h, rooms, book } = this.c;
    this.c.chime([293, 440, 523, 659][n], 1.1);
    this.c.toast(say(book.fun[n]) + ' · ' + say(book.rooms[n < 2 ? 0 : n - 1]));
    if (i === 6 && n === 2) {
      this.lift = 0.01;
      this.liftCar.visible = true;
    }
    if (i === 6 && !n) {
      h.a.s.yaw = Math.PI;
      h.a.s.pitch = 0.1;
    }
    if (i === 5 && !n) {this.eventRain=this.weather?0:1;this.rainEnd=38;}
    if (i === 7 && n === 3) {
      this.lap = 0;
      this.run = 0.01;
      this.samples = [];
      this.c.focus = -1;
    }
    if (i === 2 && !n) {
      this.c.page.choice = (this.c.page.choice + 1) % 3;
      this.effects[0].rotation.y = this.c.page.choice * 0.79;
    }
  }
  respond(n: number, k: number) {
    this.eventId = n;
    this.timer = 4;
  }
  get racing() {
    return this.run > 0;
  }
  raceHint() {
    return tr('屋顶赛', 'Roof race') + ' · ' + (this.lap + 1) + '/4 · ' + this.run.toFixed(1) + ' s';
  }
  tick(dt: number) {
    const { h, art, rooms, i, page } = this.c,
      { s, time, stage } = h.a,
      p = s.position;
    this.night = stage.G.uNight.value;
    this.timer = Math.max(0, this.timer - dt);
    this.rainEnd = Math.max(0, this.rainEnd - dt);
    if (this.trail) this.trail.visible = this.rainEnd > 0 || h.a.game.app.director.weather.rainbow>.1;
    this.parade.tick();
    this.keepsakes.tick();
    this.effects.forEach((o, j) => playToy(this.c, j, o, time, this.eventId === j ? this.timer : 0));
    this.guests.forEach((o, j) => {
      const [x, y, z] = rooms[j],
        v = time * (0.47 + j * 0.07) + j * 3;
      o.position.set(x + (j === 1 ? -1 : 1) * 1.67, y + 0.032 * Math.sin(time * 6), z + Math.sin(v) * 2.21);
      o.rotation.y = Math.cos(v) > 0 ? 0 : Math.PI;
      const cat = this.animals[j],
        flee = Math.hypot(p[0] - x, p[2] - z) < 5;
      cat.position.set(x + Math.sin(v) * 3, y, z + (flee ? -4.62 : 4.56));
      cat.userData.stride(v*9);
      cat.rotation.y = Math.cos(v) > 0 ? 1.57 : -1.57;
      if (i === 0 && j === 1 && page.side[0]) {
        const to = page.side[0] === 3 ? this.c.routes[0][2] : this.c.sidePoint(0);
        cat.position.set(...to);
      }
    });
    const goal = this.c.target;
    this.guide.visible = !this.racing && distance(p, goal) < 86;
    this.guide.position.set(goal[0], goal[1] + 1.28 + 0.18 * Math.sin(time * 3), goal[2]);
    this.guide.rotation.y = s.yaw;
    const activeSide = this.c.focus === 0 || this.c.focus === 1 ? this.c.focus : 0;
    const point = this.c.sidePoint(activeSide);
    this.special.visible = page.side[activeSide] < 3;
    this.special.position.set(...point);
    if (i === 6) {
      this.special.position.set(point[0] + Math.sin(time * 0.6) * 6, point[1] + 3, point[2]);
    }
    if (i === 7 || i === 0) {
      this.special.position.y += 1.1 + 0.45 * Math.sin(time * 2);
      this.special.position.x += Math.sin(time) * 1.7;
    }
    if (i === 4 && p[0] > 1220 && p[0] < 1380 && s.swimming && s.keys.has('Space')) {
      s.velocity[0] = 7;
      s.velocity[2] = (12 * Math.sin((p[0] - 1200) / 58) - p[2]) * 0.8;
    }
    if (i === 6 && h.city && 'onLift' in h.city) {
      if (h.city.onLift) this.bank.position.set(...p);
      else this.bank.position.set(1536, 32.43, -19);
      if (h.city.onLift) this.bank.position.y -= 0.1;
      this.chain.forEach((lamp, j) => {
        lamp.visible = !!this.c.main.state.completions && this.c.show < 6.4 + 0.23 * j;
        lamp.rotation.z = 0.17 * Math.sin(time * 2 + j);
      });
    }
    if (this.lift) {
      this.lift += dt;
      const u = Math.min(1, this.lift / 3),
        v = u * u * (3 - 2 * u),
        r = rooms[1];
      const q: Vec = [r[0] - 1.3, r[1] + v * 4.08, r[2] + 0.08];
      s.attachDeck(q, [0, 1, 0]);
      this.liftCar.position.set(...q);
      if (u === 1) {
        this.lift = 0;
        this.liftCar.visible = false;
        s.releaseDeck();
        h.a.move(q);
      }
    }
    if (this.racing) {
      this.run += dt;
      if (this.samples.length < this.run * 10 && this.samples.length < 1800)
        this.samples.push(p.map((n) => Math.round(n * 100) / 100));
      const ghost = page.ghost?.points[Math.floor(this.run * 10)];
      this.trace.visible = !!ghost;
      if (ghost) this.trace.position.set(...ghost);
      this.guide.visible = true;
      this.guide.position.set(...offset(this.race[this.lap], 0, 1.1, 0));
      if (distance(p, this.race[this.lap]) < 1.88) {
        this.lap++;
        this.c.chime(560);
      }
      if (this.lap === this.race.length) {
        if (!page.ghost || page.ghost.time > this.run) page.ghost = { time: this.run, points: this.samples };
        this.c.toast(tr('屋顶赛 · ', 'Roof race · ') + this.run.toFixed(2) + ' s');
        this.c.save();
        this.stop();
      } else if (this.run >= 180 || distance(p, rooms[2]) > 35) this.stop();
    }
  }
  stop() {
    if (this.lift) {
      this.c.h.a.s.releaseDeck();
      this.liftCar.visible = false;
      this.lift = 0;
    }
    this.run = 0;
    if (this.trace) this.trace.visible = false;
  }
  dispose() {
    this.rainEnd=0;
  }
}
