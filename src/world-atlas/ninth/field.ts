import { tr as l } from '../core/catalog';
import type { Vec } from '../../slime/types';
import type { DistrictHome } from '../gameplay/home';
import type { USActivity } from '../gameplay/us-activity';
import { Street, add, dist, gold, mint, cream, ink } from './street';
import { streetFurniture } from './corners';
import { Route } from './routes';
import { Recorder } from './deck';
import { SoundWalk } from './walk';
import { count, readTape } from './progress';
import { sample } from './music';
import type { Pair, Game } from './stories';

const rules: Record<Game, Pair> = {
  chase: ['追到它身旁按 F，连续截住三次。', 'Catch up and tap F three times.'],
  echo: ['听前四拍，在后四拍重复亮灯的节奏。', 'Watch four beats, then copy the flashes over the next four.'],
  serve: ['球落到金圈时按 F 回击三次。', 'Press F as the ball meets gold three times.'],
  slide: ['按住 C 在滑道加速，金圈内松开刹停。', 'Hold C to slide. Release inside gold to brake.'],
  light: ['光点越过中央时按 F，连续点亮三盏灯。', 'Tap F at centre to light three lamps.'],
  latte: [
    '照着图案按住或松开摊开，再按 F 压印。',
    'Match the stencil with Flatten or release, then tap F to stamp.',
  ],
  film: ['拍完主故事后，按 F 重映这一镜。', 'Finish the main story and press F to replay the take.'],
};
const icon = ['♪', '♫', '◈', '◈', '◈', '✦', '✦', '⇧'];
const locations: Pair[] = [
  ['故事', 'Story'],
  ['唱片亭', 'Booth'],
  ['街头', 'Street'],
  ['街头', 'Street'],
  ['街头', 'Street'],
  ['线索', 'Clue'],
  ['线索', 'Clue'],
  ['交通', 'Transit'],
];
export class Ninth {
  walk: SoundWalk;
  art: Street;
  route?: Route;
  legacy?: USActivity;
  rec: Recorder;
  places: Vec[];
  objects: any[] = [];
  hoops: any[] = [];
  spring: any;
  side = -1;
  score = 0;
  clock = 0;
  time = 0;
  hit = false;
  lastBeat = -1;
  lastCount = 0;
  private rest = 0;
  private leap?: { from: Vec; to: Vec; up: boolean; time: number };
  private drift = 0;
  private parade: any[] = [];
  private backdrop: any;
  get a() {
    return this.home.a;
  }
  get s() {
    return this.a.s;
  }
  get i() {
    return this.art.i;
  }
  get q() {
    return this.art.q;
  }
  get tape() {
    return this.a.data.ninth!;
  }
  get main() {
    return this.legacy ?? this.route!;
  }
  get target() {
    return this.route?.target ?? this.main.path[this.main.playing ? this.main.state.step : 0];
  }
  get mode() {
    return this.q.events[this.side]?.[0];
  }
  get pin() {
    return this.places[this.side + 2];
  }
  get ready() {
    return this.mode === 'serve'
      ? Math.cos(this.clock * 3.2) > 0.68
      : Math.abs(Math.sin(this.clock * 2.4)) < 0.45;
  }
  get pattern() {
    return [
      [0, 2],
      [1, 3],
      [0, 1, 3],
    ][this.i % 3];
  }
  constructor(public home: DistrictHome) {
    const a = this.a,
      d = (this.art = new Street(home));
    a.data.ninth ??= readTape();
    this.walk = new SoundWalk(home.t.r, d.shop, this.tape);
    this.legacy = home.city as USActivity | undefined;
    if (!this.legacy) this.route = new Route(d);
    this.lastCount = this.main.state.completions;
    this.rec = new Recorder(
      a.data,
      a.save.data.life,
      () => a.save.write(),
      () => a.book.open(true),
    );
    const base = this.main.path[0],
      lane = d.lane,
      p = d.shop;
    const left = this.i === 5 ? d.offset(p, -13, 5.8) : d.offset(p, -0.5, 5.3),
      right = d.offset(p, 5.9, -0.8),
      hidden = d.offset(lane, 0, -5);
    this.places = [
      base,
      p,
      left,
      this.i === 0 ? add(p, 0, 3.52, 1) : right,
      hidden,
      d.offset(p, 0, -5),
      lane,
      d.offset(p, 4.4, 2.8),
    ];
    // Keep the two ends of the shortcut separate from the passage and the vendor.
    const spring = this.places[7];
    this.spring = d.ring(add(spring, 0, 0.18), 0.83, mint);
    d.boxes.push({
      name: 'spring plate',
      min: add(spring, -0.69, -0.07, -0.69),
      max: add(spring, 0.69, 0.17, 0.69),
      camera: false,
    });
    d.part(add(spring, 0, 0.065), 1.72, 0.13, 1.72, ink, 'round');
    d.part(add(spring, 0, 0.161), 0.34, 0.032, 0.34, gold, 'round');
    for (let j = 0; j < 5; j++) {
      const angle = (j * 2 * Math.PI) / 5;
      d.part(
        add(spring, 0.42 * Math.sin(angle), 0.151, 0.42 * Math.cos(angle)),
        0.11,
        0.023,
        0.45,
        gold,
        'cube',
        0,
        angle,
      );
    }
    for (let j = 0; j < 5; j++) {
      const v = this.places[j + 2],
        kind = this.q.events[j]?.[0];
      const obj = d.group(add(v, 0, 1));
      this.objects.push(obj);
      if (j < 3) {
        this.hoops.push(d.ring(add(v, 0, 0.11), 1.2, j === 2 ? '#cf8cff' : gold));
        if (kind === 'chase') {
          if (this.i === 0) {
            d.mesh([0, 0, 0], 0.65, 0.36, 0.35, '#eea052', 'oval', obj);
            d.mesh([0.28, 0.19, 0], 0.4, 0.39, 0.37, '#d48740', 'oval', obj);
            for (const u of [-1, 1]) {
              d.mesh([0.24, 0.39, u * 0.11], 0.16, 0.19, 0.14, '#a65431', 'peak', obj);
              d.mesh([0.45, 0.23, u * 0.08], 0.05, 0.075, 0.052, ink, 'oval', obj);
            }
            d.mesh([-0.35, 0.18, 0], 0.095, 0.51, 0.1, '#d48740', 'round', obj).rotation.z = 0.43;
            d.mesh([0.51, 0.07, 0], 0.28, 0.11, 0.38, cream, 'cube', obj);
          } else
            for (let u of [-1, 1])
              d.mesh([u * 0.24, 0, 0], 0.48, 0.04, 0.44, cream, 'cube', obj).rotation.z = u * 0.32;
        } else if (kind === 'serve') {
          d.mesh([0, 0, 0], 0.51, 0.51, 0.51, this.i === 0 ? '#ed6125' : gold, 'oval', obj);
          if (this.i === 2) for (let u of [-1, 1]) d.part(add(v, u * 2, 1, -2), 0.11, 2.56, 0.11, ink);
          if (this.i === 2)
            for (let k = 0; k < 6; k++) d.part(add(v, 0, 1 + k * 0.205, -2), 4, 0.028, 0.028, cream);
        } else if (kind === 'film') {
          d.part(add(v, 0, 2, -2.7), 5.6, 3.44, 0.22, ink);
          this.backdrop = d.mesh(add(v, 0, 2, -2.57), 5.31, 3.16, 0.036, cream);
          this.route!.projector(this.backdrop);
          for (const u of [-1, 1]) d.part(add(v, u * 2.51, 1, -2.7), 0.13, 3.09, 0.16, ink);
        } else if (kind === 'latte') {
          d.mesh([0, 0, 0], 1, 0.27, 1, cream, 'round', obj);
          d.mesh([0, 0.15, 0], 0.93, 0.04, 0.93, '#955836', 'round', obj);
          d.mesh([0, 0.185, 0], 0.65, 0.048, 0.32, cream, 'oval', obj);
        } else {
          for (const u of [-1, 0, 1])
            d.mesh(
              [u * 0.45, 0, 0],
              0.33,
              1 - Math.abs(u) * 0.39,
              0.33,
              u ? this.q.trim : mint,
              'round',
              obj,
            );
        }
      } else {
        d.mesh([0, 0, 0], 0.68, 0.68, 0.12, ink, 'round', obj).rotation.x = Math.PI / 2;
        d.mesh([0, 0, 0], 0.29, 0.29, 0.14, gold, 'round', obj).rotation.x = Math.PI / 2;
      }
    }
    if (this.i === 0) {
      for (const [x, z] of [
        [4, 4],
        [9, 4],
        [5, 6.9],
      ]) {
        const v = d.offset(d.gate, x + 17, z);
        d.part(add(v, 0, 0.31), 0.47, 0.66, 0.47, '#ff6a25', 'peak');
        d.part(add(v, 0, 0.28), 0.29, 0.1, 0.29, cream, 'round');
        d.boxes.push({
          name: 'slalom',
          min: add(v, -0.2, 0, -0.2),
          max: add(v, 0.2, 0.62, 0.2),
          climbable: false,
          walkable: false,
        });
      }
      for (let j = 0; j < 2; j++) {
        const kid = d.character(d.offset(d.gate, 30, 1 + 3 * j), j ? mint : gold);
        kid.scale.setScalar(0.72);
      }
    }
    if (this.i === 3)
      for (let j = 0; j < 3; j++) {
        const m = d.character(this.main.path[j + 1], [mint, gold, '#be4633'][j]);
        m.visible = false;
        this.parade.push(m);
      }
    streetFurniture(d, this.main.path);
    d.bake();
  }
  key(j: number) {
    return this.i + '-' + j;
  }
  markers() {
    const q = this.q;
    const labels: Pair[] = [
      q.title,
      q.shop,
      ...q.events.map(([, x, y]) => [x, y] as Pair),
      ...q.secrets,
      ['弹垫近路', 'Spring shortcut'],
    ];
    const entries = this.places.map((v, j) => {
      if (j === 0) v = this.target;
      const known =
        j === 0
          ? !!this.main.state.completions
          : j === 1
            ? this.tape.heard
            : !!this.tape.visits[this.key(j - 2)];
      const name: Pair =
        j >= 5 && j <= 6 && !known
          ? j === 5
            ? ['店后的小路', 'Behind the shop']
            : ['远处的卷帘门', 'Far shutter']
          : labels[j];
      const prefix =
        j === 0 && [2, 5, 6].includes(this.i) ? ['故事 / 交通', 'Story / Transit'] : locations[j];
      const zh = prefix[0] + ' · ' + name[0],
        en = prefix[1] + ' · ' + name[1];
      const key = 'local-nine-' + j,
        x = v[0],
        z = v[2];
      return {
        key,
        x,
        z,
        p: { key, x, z, zh, en, kind: 'poi' as const },
        label: l(zh, en),
        known,
        symbol: icon[j],
      };
    });
    return this.a.tracked === this.walk.key ? [...entries, this.walk.marker] : entries;
  }
  travel(j: number) {
    this.suspend();
    this.legacy?.suspend();
    this.a.flight(false);
    const p = this.places[j];
    const landing = j === 1 || j === 6 ? this.art.offset(p, 0, j === 6 ? -2.65 : 2.05) : p;
    this.a.move(add(landing, 0, 0.17));
    this.s.arm = 6;
    this.s.pitch = 0.19;
    this.s.yaw =
      j === 6 ? Math.PI : j === 0 ? [Math.PI, -1.15, 1.57, 1.2, 1.4, Math.PI, 1.57, -1.4][this.i] : 0;
    this.a.tracked = this.art.home.t.r.id + '/local-nine-' + j;
  }
  private toast(msg: Pair) {
    this.a.game.ui.toast(l(...msg), 3900);
  }
  private won(j: number) {
    const key = this.key(j),
      n = (this.tape.visits[key] = (this.tape.visits[key] ?? 0) + 1);
    const title = j < 3 ? (this.q.events[j].slice(1) as Pair) : this.q.secrets[j - 3];
    this.toast([title[0] + ' · 已记入手账 ×' + n, title[1] + ' · Journal ×' + n]);
    this.a.save.write();
    sample(this.i);
    this.side = -1;
    this.score = 0;
    this.clock = 0;
    this.rest = 1.3;
  }
  private mini(j: number) {
    if (this.side < 0) {
      this.side = j;
      this.score = this.clock = 0;
      this.lastBeat = -1;
      this.hit = false;
      this.drift = 0;
      this.toast(rules[this.mode]);
      return;
    }
    switch (this.mode) {
      case 'echo': {
        if (Math.abs(this.clock / 0.62 - (4 + this.pattern[this.score])) > 0.48) {
          this.score = 0;
          this.clock = 0;
          return;
        }
        break;
      }
      case 'light':
      case 'serve':
        if (!this.ready) {
          this.toast(rules[this.mode]);
          return;
        }
        break;
      case 'latte':
        if (this.s.keys.has('KeyC') !== (this.score !== 1)) {
          this.toast(rules.latte);
          return;
        }
        break;
      case 'film':
        if (!this.main.state.completions) {
          this.toast(rules.film);
          this.side = -1;
          return;
        }
        this.route!.show = 9;
        this.won(j);
        return;
      case 'slide':
        return;
    }
    this.score++;
    sample(this.i);
    if (this.mode !== 'echo') this.clock = 0;
    if (this.score >= (this.mode === 'echo' ? this.pattern.length : 3)) this.won(j);
  }
  private stepSide(dt: number) {
    const j = this.side,
      kind = this.mode,
      s = this.s;
    if (dist(s.position, this.pin) > 13) {
      this.side = -1;
      return;
    }
    this.clock += dt;
    if (kind === 'echo') {
      const beat = this.clock / 0.62;
      if (beat > 8) {
        this.lastBeat = -1;
        this.score = 0;
        this.clock = 0;
      } else if (Math.floor(beat) !== this.lastBeat) {
        this.lastBeat = Math.floor(beat);
        if (this.pattern.includes(this.lastBeat)) sample(this.i);
      }
    }
    if (kind === 'slide') {
      const held = s.keys.has('KeyC');
      if (held) {
        this.hit = true;
        this.drift = Math.min(1.25, this.drift + dt * 0.43);
      }
      const p = add(this.pin, 4 * this.drift, 0.18, 0);
      this.hoops[j].position.set(...add(this.pin, 4, 0.14, 0));
      s.velocity[0] = (p[0] - s.position[0]) * 6;
      if (!held && this.hit) {
        this.hit = false;
        if (dist(s.position, this.hoops[j].position.toArray()) < 1.26) this.won(j);
        else {
          this.toast(rules.slide);
          this.drift = 0;
        }
      }
    }
  }
  private get sideCue() {
    if (this.mode === 'echo') {
      const beat = this.clock / 0.62;
      return (beat < 4 ? l('听', 'Call') : l('答', 'Reply')) + ' ' + (1 + (Math.floor(beat) % 4));
    }
    if (this.mode === 'latte') return this.score === 1 ? l('松开', 'Release') : l('摊开', 'Flatten');
    if (this.mode === 'light' || this.mode === 'serve') return this.ready ? '◆ F ◆' : '◇ · ◇';
    return l(...rules[this.mode]);
  }
  private bounce(to: Vec, up: boolean) {
    this.s.setMood('Jump', 0.45);
    this.s.grounded = false;
    this.leap = { from: [...this.s.position], to, up, time: 0 };
  }
  interactable() {
    if (this.leap) return;
    const a = this.a,
      p = this.s.position,
      r = this.route;
    if (a.flying || a.stage.spectate || a.game.forms.busy) return;
    const spot = (v: Vec, title: string, sub: string, act: () => void) => ({
      id: 'ninth',
      position: v,
      radius: 3.4,
      prompt: () => ({ title, sub }),
      act,
    });
    if (this.rec.open) return spot(p, l('录入一拍', 'Tap a beat'), '09', () => this.rec.pad(2));
    if (this.side >= 0) {
      const j = this.side,
        v = this.objects[j].position.toArray();
      if (this.mode === 'chase' && dist(p, v) > 2.27) return;
      return spot(this.mode === 'chase' ? v : p, l(...(this.q.events[j].slice(1) as Pair)), this.sideCue, () => this.mini(j));
    }
    if (
      r &&
      (dist(p, r.target) < 2.35 || r.ride) &&
      !(r.playing && r.step < 4 && (this.i === 2 || this.i === 7))
    ) {
      return spot(
        r.ride ? p : r.target,
        l(...r.prompt()),
        r.playing && r.step < 4 ? (r.ready ? '◆ F ◆' : l(...r.current)) : l(...this.q.title),
        () => {
          if (!r.playing) {
            this.toast(this.q.intro);
            a.tracked = this.home.t.r.id + '/local-nine-0';
          }
          r.action();
        },
      );
    }
    if (this.main.playing || this.rest > 0) return;
    const roof = add(this.art.shop, 0, 3.47, 0.85);
    if (this.i !== 0 && dist(p, roof) < 2.24 && this.s.grounded)
      return spot(roof, l('跳到店后', 'Vault to the back'), l('屋顶近路', 'Roof shortcut'), () => {
        this.bounce(this.places[5], false);
      });
    for (const j of [1, 2, 3, 4, 5, 6, 7]) {
      const v = this.places[j];
      if (dist(p, v) > (j === 1 ? 2.3 : j === 7 ? 1.36 : 1.9)) continue;
      if (j === 1)
        return spot(v, l('打开随身听', 'Open player'), count(a.data) + '/8', () => {
          this.tape.heard = true;
          a.save.write();
          this.rec.show();
        });
      if (j === 7)
        return spot(v, l('弹上屋顶', 'Spring to roof'), '↑', () => {
          this.bounce(roof, true);
        });
      if (j >= 5) return spot(v, l('听隐藏录音', 'Listen to a hidden cut'), '♫', () => this.won(j - 2));
      const title = l(...(this.q.events[j - 2].slice(1) as Pair));
      return spot(
        v,
        title,
        j === 4 && !a.night ? l('切到夜场', 'Switch to night') : l('街头挑战', 'Street challenge'),
        () => this.mini(j - 2),
      );
    }
  }
  hint() {
    if (this.rec.open) return l('在随身听里编排第九轨', 'Arrange track nine');
    if (this.side >= 0) return this.sideCue + ' · ' + this.score;
    const d = Math.round(dist(this.s.position, this.target));
    if (this.main.playing) {
      if (this.legacy) return this.legacy.hint();
      const r = this.route!;
      return r.step + '/4 · ' + l(...r.current) + ' · ' + d + ' m';
    }
    if (this.a.tracked === this.walk.key) return this.walk.hint;
    return '♪ ' + l(...this.q.title) + ' · ' + d + ' m · ' + l('M 前往', 'M travel');
  }
  help(): Pair[] {
    const step = this.route?.playing ? this.route.current : this.q.intro;
    return [
      this.q.title,
      step,
      [
        'M 地图点「前往现场」或追踪 ♪ 后步行。站在金圈按 F 或点交互加入。摇杆或 WASD 移动，空格跳跃，C 摊开。',
        'Use M → Go to story or follow ♪. Press F or tap inside gold. Stick/WASD moves, Space jumps, C flattens.',
      ],
      ...this.q.steps,
      ...(this.legacy?.help() ?? []),
      [
        '失误重试当前段。离开、飞行或建造会暂停，回入口按 F 从已完成段继续。每城首通得录音与 15 贝壳。',
        'Retry the current segment. Flying, building or leaving saves checkpoints. Press F at the start to resume. First clear earns a recording and 15 shells.',
      ],
      [
        '可选探索 · 唱片亭后和远处卷帘门各有一段秘密录音。按 C 从门底钻入或绕后。绿色弹垫按 F 上屋顶，纽约加赛，其他城市再按 F 翻到店后。第三项街头挑战会切换夜景。',
        'Optional cuts hide behind the booth and under the far shutter. Flatten or walk around. F on mint springs up to overtime in NYC. Elsewhere, F again vaults to the back. Street game three switches to night.',
      ],
      [
        '可选采音环线 · M 开启，依次到六处地标 76 米内，最后回亭边 5 米内。每段先走满 35 米，再在地面按住摊开一秒。重新开启可续走。',
        'Optional sound walk · Start on M. Walk 35 m per leg. Hold Flatten for one second on the ground within 76 m of each of six stops, then within 5 m of the booth. Resume on M.',
      ],
      ...this.q.events.map(([id, x, y]) => [x + ' · ' + rules[id][0], y + ' · ' + rules[id][1]] as Pair),
      [
        '八城完成后到任一唱片亭按 F。点城市移到首位，选旋律与速度。按空格、C、F 或点节拍键录八拍，按播放并保存。B → 第九轨可重听、陈列。',
        'After all eight, press F in any booth. Tap cities to move first. Choose theme and tempo, record eight beats with Space, C, F or the pads. Play & save. B → Track nine for playback and display.',
      ],
    ];
  }
  tick(dt: number, axis: number) {
    this.time += dt;
    this.rest -= dt;
    const s = this.s;
    document.body.classList.toggle('ninth-busy', this.main.playing || this.side >= 0 || this.rec.open);
    if (this.a.tracked === this.walk.key) {
      const note = this.walk.update(
        s.position,
        dt,
        !this.main.playing && !this.a.flying && s.grounded && !this.rec.open && this.side < 0,
        s.keys.has('KeyC'),
      );
      if (note) {
        this.a.save.write();
        this.a.game.ui.toast(note, 2700);
        if (this.walk.index === 7) this.a.tracked = '';
      }
    }
    this.rec.tick(dt, s.keys);
    if (this.rec.open && dist(s.position, this.art.shop) > 5) this.rec.close();
    this.route?.tick(dt, axis);
    if (this.side >= 0) this.stepSide(dt);
    if (this.leap) {
      // Guide the arc over the canopy, then let the solver handle landing.
      const leap = this.leap,
        { from, to, up } = leap;
      const duration = up ? 1.38 : 1.26;
      leap.time += dt;
      const u = Math.min(0.958, leap.time / duration);
      const f = up ? u * u * (2 - u) : u;
      const y = from[1] + (to[1] - from[1]) * u + 9.2 * duration * duration * u * (1 - u);
      s.attachDeck([from[0] + (to[0] - from[0]) * f, y, from[2] + (to[2] - from[2]) * f], [0, 1, 0]);
      s.grounded = false;
      if (u >= 0.958) {
        s.releaseDeck();
        s.velocity[0] = s.velocity[2] = 0;
        s.velocity[1] = -3;
        this.leap = undefined;
      }
    }
    const beat = this.rec.onAir ? Math.max(0, Math.cos((this.rec.onAir * this.tape.bpm * Math.PI) / 30)) : 0;
    this.art.tick(this.time, beat);
    if (this.lastCount !== this.main.state.completions) {
      this.lastCount = this.main.state.completions;
      this.toast(this.q.ending);
      sample(this.i);
      this.a.tracked = this.home.t.r.id + '/local-nine-1';
    }
    this.parade.forEach((m, j) => {
      m.visible = this.main.playing && this.main.state.step > j + 1;
      if (m.visible) {
        const p = add(s.position, Math.sin(s.yaw) * (2 + j), 0, Math.cos(s.yaw) * (2 + j));
        m.position.lerp({ x: p[0], y: p[1], z: p[2] }, dt * 5);
      }
    });

    this.objects.forEach((g, j) => {
      const v = this.places[j + 2],
        active = this.side === j,
        t = active ? this.clock : this.time,
        k = this.q.events[j]?.[0];
      g.visible = j !== 2 || this.a.night || active;
      g.position.set(...add(v, 0, 0.94 + Math.sin(t * 2) * 0.12));
      g.rotation.y = t * 0.76;
      if (j >= 3) return;
      const m = this.hoops[j];
      m.material.color.set(active ? mint : gold);
      if (!active) m.position.set(...add(v, 0, 0.11));
      if (k === 'serve') {
        const u = (t * 3.2) % (2 * Math.PI),
          height = 1 - Math.cos(u);
        g.position.y = v[1] + 0.35 + 1.5 * height;
        if (this.i === 0) g.position.z = v[2] - 1.12 * height;
        if (this.i === 2) g.position.z = v[2] - 1.7 * height;
      }
      if (k === 'chase') {
        g.position.y = v[1] + (this.i === 0 ? 0.25 : 0.94);
        g.position.x += Math.sin(t * 1.8) * (active ? 3.6 : 0.6);
        g.position.z += Math.cos(t) * 1.45;
      }
      if (k === 'light') g.position.x += Math.sin(t * 2.4) * 1.7;
      if (k === 'latte' && active) g.scale.x = this.score === 1 ? 0.55 : 1.5;
      if (k === 'echo' && active) g.scale.setScalar(this.pattern.includes(Math.floor(t / 0.62)) ? 1.63 : 1);
    });
  }
  suspend() {
    this.route?.suspend();
    this.rec.close();
    this.side = -1;
    if (this.leap) this.s.releaseDeck();
    this.leap = undefined;
  }
  dispose() {
    if (this.leap) this.s.releaseDeck();
    document.body.classList.remove('ninth-busy');
    this.route?.dispose();
    this.rec.dispose();
    this.art.dispose();
  }
}
