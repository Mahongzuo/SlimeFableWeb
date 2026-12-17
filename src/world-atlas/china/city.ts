import {output} from '../../audio/mix';
import type { DistrictHome } from '../gameplay/home';
import type { Vec, Box } from '../../slime/types';
import { tr } from '../core/catalog';
import { ending } from './keepsakes';
import { books, words, say, type Words } from './stories';
import { blocks, distance, offset } from './layout';
import { cityKeys, readShadows } from './progress';
import { Street } from './street';
import { Adventure } from './adventure';
import { shadowLamp } from './theatre';
import { Life } from './life';
import { StreetMap } from './map';

type Action = { point: Vec; text: string; fn: () => void };
const tips = [
  '从西外墙朝墙持续前进，或走右侧台阶。旗子左倾收线、右倾放线，错过等下一阵风。|Push into the west wall or use the right stair. Reel when the pole leans left, release when it leans right. Wait for another gust if missed.',
  '空格跳上前甲板，在铜盘上按住 G 留分身，走到另一端。船身与码头等高时按 F。落水靠岸按 F 爬梯。|Jump onto the forward deck. Hold G on the plate and cross to the stern. Use F when level with the pier. Swim back and press F for the ladder.',
  '蒸笼边按住 G。托盘出前门后绕开食客，靠近茶桌停稳，按 F 揭盖。托盘倾翻就回蒸笼。|Hold G at the steamer. Exit the front, avoid the guest, stop by the table and use F. Return to the steamer after a spill.',
  '登船后按 W 向桥心，左右调整。临桥按住 C 到出桥，松开再前进。转错方向可倒船。末端按 F 开灯。|On board, steer with WASD. Hold C under the arch and release on exit. Reverse to correct course. Press F to bloom.',
  '每个金环按 C 潜入一米，松开上浮。三个环升起后回中间，等合奏提示按 F，错过可重试。|Dive a metre under each gold ring with C and release. Return to the middle when all rise and press F on the cue. Retry the next beat.',
  '横流会随载重改变推舟手感。沿荷叶直穿，或绕外侧慢慢转向。|Cargo and crosswind affect steering. Cut through the lotus or take the wide turn.',
  '送灯走木梯，右侧升降梯可去天台。挂灯后沿屋檐看窗灯。|Carry the lamp up the timber steps. Ride the lift to the roof. Watch the windows after hanging it.',
  '沿绿道跑到外圈，在折返环按住 G。折回与末位会合，再到终点等齐队员按 F。|Run outside, hold G at the turn, then double back for the last runner. Press F when everyone reaches the line.',
];
export class ShadowCity {
  i: number;
  rooms: Vec[];
  art: Street;
  main: Adventure;
  life: Life;
  map: StreetMap;
  data;
  page;
  book;
  lamp = shadowLamp();
  granny: Vec;
  secrets: Vec[];
  events: Vec[];
  routes: Vec[][];
  focus = -1;
  show = 0;
  private audio?: AudioContext;
  private prior = 0;
  private nextSound = 0;
  private mask = 0;
  constructor(public h: DistrictHome) {
    this.i = h.t.r.i;
    const i = this.i;
    this.rooms = blocks[i];
    this.book = books[i];
    this.data = h.a.data.shadows ??= readShadows();
    this.page = this.data.pages[i];
    this.art = new Street(h, this.rooms);
    this.main = new Adventure(this);
    this.prior = this.main.state.completions;
    const [a, b, c] = this.rooms,
      back = (p: Vec) => offset(p, 0, 0, -4.78),
      roof = (p: Vec) => offset(p, 2.24, 4.04, 1);
    this.granny = offset(a, -2.9, 0, 4.68);
    this.art.person(this.granny, '#693e62', true);
    const lamp = this.lamp.group;
    this.art.root.add(lamp);
    lamp.position.set(...offset(this.granny, 1.24, 1.45, 0));
    this.secrets = [
      back(a),
      offset(b, -4, 4.04, -1.4),
      offset(b, -3.8, 0, -4.78),
      offset(c, -3.6, 0, -4.72),
      offset(c, 4, 4.04, -1.4),
    ];
    this.events = [
      offset(a, 1.3, 0, 0.35),
      offset(a, 2.4, 4.04, 1.5),
      offset(b, -1.3, 0, 0.08),
      offset(c, -1.3, 0, 0.08),
    ];
    if (i === 0)
      this.events = [offset(a, 1.52, 0, 1.22), offset(a, 1.52, 0, -1.66), offset(a, -1.52, 0, -0.32), roof(c)];
    this.routes = [b, c].map((q) => [offset(q, 0, 0, 4.52), roof(q), back(q)]);
    if (i === 2) {
      this.routes.reverse();
      this.routes[1] = [offset(a, -5.8, 0, 2.53), offset(a, 3.94, 4.04, -2.51), offset(a, -6.28, 0, 3.98)];
    }
    if (i === 3) {
      this.routes.reverse();
      this.routes[0][0] = offset(c, 0, 0, 3.32);
      this.routes[0][1] = offset(c, 0, 0, 1.04);
    }
    if (i === 4)
      this.routes = [
        [
          [1224, 0, 4.82],
          [1260, 0, 10.31],
          [1322, 0, 10.3],
        ],
        [
          [1189, 0, 10],
          [1191, -1.4, 7],
          [1196, 0, 2],
        ],
      ];
    if (i === 6) {
      this.routes.reverse();
      this.events[3] = offset(c, 1.44, 0, 1.46);
    }
    if (i === 7) this.routes[0] = [offset(b, 3.78, 0, 4.81), roof(b), back(b)];
    this.life = new Life(this);
    this.map = new StreetMap(this);
    this.secrets.forEach((p) =>
      this.art.model(p, (q) => {
        q.part('box', 0, 0.32, 0, 0.21, 0.41, 0.08, '#bd4028');
        q.part('wheel', 0, 0.62, 0, 0.32, 0.32, 0.32, '#ffc764', 0, 0, 0, q.lamps);
      }),
    );
    this.events.forEach((p, j) =>
      this.art.model(p, (q) =>
        q.part('wheel', 0, 0.08, 0, 0.84, 0.84, 0.84, j % 2 ? '#94ebe2' : '#f9b956', Math.PI / 2, 0, 0, q.lamps),
      ),
    );
    this.updateMask();
  }
  get playing() {
    return !!this.h.city?.playing || this.main.active;
  }
  get path(): Vec[] {
    return this.h.city?.path ?? this.main.path;
  }
  get start() {
    return this.path[0];
  }
  get ready() {
    return this.mask === 255 && this.data.last === this.i;
  }
  get target(): Vec {
    if (this.focus === 2) return this.ready ? this.finalPoint : this.granny;
    if (this.focus === 0 || this.focus === 1) return this.sidePoint(this.focus);
    if (this.focus >= 3) return offset(this.rooms[this.focus - 3], 0, 0, 4.65);
    return this.path[this.playing ? this.main.state.step : 0];
  }
  get finalPoint() {
    return offset(this.granny, [1.24, 3.75, 5.9, 1.24][this.data.final], 0, 0);
  }
  sidePoint(n: number) {
    let step = this.page.side[n];
    if (step === 3) step = 0;
    if (this.i === 5 && !n && this.page.choice === 1 && step === 2) step = 1;
    return this.routes[n][step];
  }
  save() {
    this.h.a.save.write();
  }
  toast(text: string) {
    this.h.a.game.ui.toast(text, 4600);
  }
  chime(freq: number, d = 0.39) {
    try {
      const a = (this.audio ??= new AudioContext());
      if (a.state === 'suspended') void a.resume().catch(() => {});
      const o = a.createOscillator(),
        v = a.createGain();
      o.type = this.i === 1 ? 'triangle' : 'sine';
      o.frequency.value = freq;
      v.gain.setValueAtTime(0.0001, a.currentTime);
      v.gain.exponentialRampToValueAtTime(0.044, a.currentTime + 0.024);
      v.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + d);
      o.connect(v);
      v.connect(output(a,'effects'));
      o.start();
      o.stop(a.currentTime + d + 0.02);
    } catch {}
  }
  updateMask() {
    this.mask = cityKeys.reduce((m, k, j) => m | ((this.h.a.data.cities?.[k]?.completions ?? 0) > 0 ? 1 << j : 0), 0);
  }
  completed() {
    if (!this.prior && this.mask !== 255) this.data.last = this.i;
    this.prior = this.main.state.completions;
    this.updateMask();
    this.focus = this.ready && this.data.final < 3 ? 2 : -1;
    this.h.a.game.life.refresh(this.h.a.save.data.life);
    if (this.i === 6) this.show = 8;
    this.chime(784, 1.25);
    this.toast(
      say(this.book.gift) +
        tr(' · 剪影已入灯', ' · Shadow restored') +
        (this.prior === 1 ? tr(' · 15 贝壳', ' · 15 shells') : '') +
        (this.ready ? tr(' · 去找婆婆', ' · Find the artist') : ''),
    );
    this.save();
  }
  private beginShow() {
    this.show = 32;
    this.focus = -2;
    const s = this.h.a.s;
    s.arm = 16;
    s.pitch = 0.08;
    s.yaw = -0.14;
  }
  private finale() {
    const d = this.data;
    if (!d.met) {
      d.met = true;
      this.toast(
        tr(
          '你这么软，影子一定很有意思吧？借我一个，好不好？',
          'So soft! What a curious shadow you must have. May I borrow it?',
        ),
      );
    } else if (this.ready && d.final === 0) {
      d.final++;
      this.toast(
        tr(
          '八幅画都有她的木箱，却少了她。把灯移向她吧。',
          'Her box appears in all eight pictures. Where is she? Move the light.',
        ),
      );
    } else if (this.ready && d.final === 1) {
      d.final++;
      this.toast(tr('把灯幕转过来，摊开身体，接住她的影子。', 'Turn the screen. Flatten out to catch her shadow.'));
    } else if (this.ready && d.final === 2) {
      if (this.h.a.s.spread < 0.62) {
        this.toast(tr('按住 C 摊开，再触碰灯幕', 'Hold Flatten, then touch the screen'));
        return;
      }
      d.final = 3;
      this.h.a.save.data.life.records['shadow-lamp'] = 1;
      this.beginShow();
      this.chime(987, 2);
      this.toast(
        tr(
          '“原来我也一直在画里。” 八城走马灯已挂在凝露小院陈列台上方。',
          '“I was in the picture all along.” Your lamp hangs above the courtyard display.',
        ),
      );
    } else if (d.final === 3) {
      this.beginShow();
    } else
      this.toast(
        tr(
          '每城完成一次主题冒险，就会多一扇会动的灯纸。',
          'Each city adventure brings one more paper panel to life.',
        ),
      );
    if (this.ready && d.final < 3) this.focus = 2;
    this.save();
  }
  private side(n: number, reverse = false) {
    const { page, i, h } = this,
      step = page.side[n],
      s = h.a.s;
    if (i === 2 && n === 1 && step === 1 && s.element !== 0 && !s.setElement(0)) {
      this.toast(tr('切到水属性，再浇花', 'Change to Water first'));
      return;
    }
    if (i === 3 && !n && !step && s.spread < 0.6) {
      this.toast(tr('按住 C 摊开钻入', 'Hold C to slide in'));
      return;
    }
    if (i === 4 && n === 1 && step === 1 && s.position[1] > -0.48) {
      this.toast(tr('潜入荷叶下', 'Dive below the lilies'));
      return;
    }
    if (i === 5 && !n && step === 1) page.choice = reverse ? 1 : 0;
    if (i === 3 && n === 1 && step === 2) page.choice = reverse ? 1 : 0;
    page.side[n]++;
    this.focus = step === 2 ? -1 : n;
    let text = say(this.book.sides[n][step + 1]);
    if (step === 2) text = ending(i, n, page.choice, text);
    this.toast(text);
    this.chime(392 + step * 132);
    this.save();
    this.life.respond(n, step);
  }
  nextAction(): Action | undefined {
    const { h, i, page } = this,
      { a } = h,
      p = a.s.position;
    if (a.flying || a.stage.spectate || a.game.forms.busy || h.builder.active) return;
    const main = this.main.action();
    if (this.playing) return main;
    if (this.life.racing || this.main.cruise) return;
    const choices: Action[] = main ? [main] : [];
    const add = (point: Vec, text: string, fn: () => void, r = 1.83) => {
      if (distance(p, point) < r) choices.push({ point, text, fn });
    };
    if (this.ready && this.data.final < 3) add(this.finalPoint, this.finalLabel(), () => this.finale(), 2.24);
    else add(this.granny, tr('借影人', 'Shadow artist'), () => this.finale(), 2.1);
    for (let n = 0; n < 2; n++) {
      const k = page.side[n];
      if (k === 3) continue;
      const target = this.sidePoint(n);
      const q: Vec = i === 4 && n === 1 && k === 1 && p[1] < -0.48 ? [target[0], p[1], target[2]] : target;
      add(q, say(this.book.sides[n][0]) + ' · ' + (k + 1) + '/3', () => this.side(n), i === 4 ? 2.24 : 1.94);
      if ((i === 5 && !n && k === 1) || (i === 3 && n === 1 && k === 2))
        add(this.routes[n][i === 5 ? 2 : 1], say(this.book.sides[n][0]), () => this.side(n, true));
    }
    this.events.forEach((q, n) =>
      add(
        q,
        say(this.book.fun[n]),
        () => {
          page.fun |= 1 << n;
          if (i === 0 && n < 3) page.kite ^= 1 << n;
          this.life.event(n);
          this.save();
        },
        1.32,
      ),
    );
    return choices.sort((u, v) => distance(u.point, p) - distance(v.point, p))[0];
  }
  spot() {
    const q = this.nextAction();
    if (!q) return;
    return {
      position: q.point,
      radius: 3,
      id: 'shadow',
      prompt: () => ({ title: q.text, sub: say(this.book.title) }),
      act: () => {
        if (this.nextAction()?.text === q.text) q.fn();
      },
    };
  }
  finalLabel() {
    return say(
      ['移动灯火|Move the lamp', '转动灯幕|Turn the screen', '摊开接影|Catch the shadow', '重看灯戏|Replay show'][
        this.data.final
      ],
    );
  }
  tick(dt: number) {
    const { h, page } = this,
      p = h.a.s.position;
    this.main.tick(dt);
    if (this.main.state.completions !== this.prior) this.completed();
    if (this.playing || (this.focus === -2 && !this.show)) this.focus = -1;
    if (this.focus >= 3 && distance(p, this.target) < 2) this.focus = -1;
    this.secrets.forEach((q, n) => {
      if (!(page.found & (1 << n)) && distance(q, p) < 1.36) {
        page.found |= 1 << n;
        this.toast(tr('藏景 · ', 'Secret · ') + say(this.book.secrets[n]));
        this.chime(880);
        this.save();
      }
    });
    this.show = Math.max(0, this.show - dt);
    const finale = this.data.final === 3 && this.show > 0 && this.focus === -2,
      scale = finale ? 1.42 : 0.54;
    this.lamp.group.scale.setScalar(scale);
    this.lamp.group.position.set(
      ...offset(
        this.granny,
        finale ? 3.15 : this.ready && this.data.final === 1 ? 3.75 : 1.24,
        finale ? 3.9 : 1.45,
        finale ? 4.82 : 0,
      ),
    );
    if (distance(this.granny, p) < 55)
      this.lamp.update(
        h.a.time,
        this.mask,
        finale ? Math.min(1, this.show / 2, (32 - this.show) / 3) : 0,
        this.life.night,
      );
    if (h.a.time > this.nextSound && this.audio) {
      this.nextSound = h.a.time + 6;
      this.chime([622, 174, 493, 440, 698, 523, 329, 784][this.i], 0.68);
    }
    this.life.tick(dt);
    this.art.update(p, this.life.night);
    this.map.tick();
  }
  hint() {
    const { s } = this.h.a,
      step = this.main.state.step;
    if (this.data.final === 3 && this.show > 0 && this.focus === -2)
      return tr('八城走马灯 · 自由绕行', 'Shadow show · Walk around');
    if (this.h.city?.playing) return this.h.city.hint();
    const q = this.target,
      p = s.position,
      next = this.map.next ?? q;
    const radians = Math.atan2(p[0] - next[0], p[2] - next[2]) - s.yaw;
    const d = Math.round(distance(p, q)),
      arrow = ['↑', '↖', '←', '↙', '↓', '↘', '→', '↗'][(Math.round((radians * 4) / Math.PI) + 16) % 8];
    let label =
      this.focus === 2
        ? this.ready
          ? this.finalLabel()
          : tr('借影人', 'Shadow artist')
        : this.focus >= 3
          ? say(this.book.rooms[this.focus - 3])
          : this.focus >= 0
            ? say(this.book.sides[this.focus][0])
            : say(this.book.steps[this.playing ? step : 0]);
    if (this.playing && (this.i === 4 || this.i === 1) && step >= 3) label += this.main.aligned ? ' ✓' : ' …';
    if (this.life.racing) return this.life.raceHint();
    if (d < 25 && q[1] - p[1] > 2.6) label += ' ⇧';
    return label + ' ' + arrow + ' ' + d + ' m' + (d > 65 ? tr(' · M 接驳', ' · M shuttle') : '');
  }
  help(): Words[] {
    const out: Words[] = [
      words(this.book.main),
      words(this.book.steps[this.main.state.step]),
      [
        '主锚按 M，选街区接驳到故事起点。走近按 F 或点提示开始、收尾。移动用 WASD 或摇杆。',
        'From the gate open M and take the story shuttle. Move with WASD or stick. Press F or tap the prompt to start and finish.',
      ],
      ...this.book.steps.map(words),
      words(tips[this.i]),
      [
        '空格跳、C 摊开或下潜，G 留分身，X 回收。触屏用同名按钮。起飞会暂停，回主锚或起点继续。',
        'Space jumps, C flattens or dives, G leaves a clone, X recalls. Touch uses the matching buttons. Flight pauses. Resume at the gate or start.',
      ],
      [
        '可选 · M 选择两条支线。前门起步，楼梯在右侧，后门通后巷。金环可玩，红签是藏景。B 八城游记看记录。',
        'Optional · Choose side stories in M. Enter from the front, use the stair on the right and exit to the rear. Rings are toys, red tags are secrets. Check B for notes.',
      ],
    ];
    for (const [n, v] of this.book.sides.entries())
      out.push(words(v[0]), words(v[Math.min(3, this.page.side[n] + 1)]));
    out.push([
      '按 8 或在 F2 菜单选择天气时间。离开一段距离可暂停，回到地图的主题起点按继续。走过藏景即可收集，支线结束后回到现场能看到故事留下的变化。',
      'Press 8 or use Weather & time in F2. Leave to pause and return to the start to resume. Walk over a secret to collect it. Revisit a completed side story to see what changed.',
    ]);
    out.push([
      '集齐八城主线后，在最后一城第一间店前找婆婆。按 F 移灯、转幕，按住 C 再按 F 接影。',
      'After all eight, meet the artist outside the first shop in the last city. Press F to move the flame and turn the screen, then hold C and press F.',
    ]);
    return out;
  }
  contacts(boxes: Box[]) {
    this.main.contacts(boxes);
  }
  suspend() {
    this.show = 0;
    this.main.suspend();
    this.life.stop();
  }
  dispose() {
    this.suspend();
    this.life.dispose();
    this.art.dispose();
    void this.audio?.close();
  }
}
