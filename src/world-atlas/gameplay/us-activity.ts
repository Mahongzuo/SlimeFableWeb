import { voice } from '../../audio/instruments';
import { output } from '../../audio/mix';
import type { Instrument } from '../../audio/score';
import { changeShells } from '../../life/shell-wallet';
import type { Vec } from '../../slime/types';
import { tr } from '../core/catalog';
import { newCityProgress, type CityProgress } from '../persistence/state';
import { CityScenery } from './city-scenery';
import type { DistrictHome } from './home';

type Words = [string, string];
const court: Words = ['纽约街头三球', 'New York street hoops'];
const band: Words = ['街角铜管合奏', 'Corner brass session'];
const phrases = [[0], [0, 2], [0, 1.5, 3]];
const colors = [0xffa648, 0x64e3ca, 0xef7dba];
const beatLength = 0.68;
const distance = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// A shot crosses the hoop plane on its descent. Both the animated ball and the
// scoring test use this trajectory, including shots released early or late.
export function streetShot(start: Vec, hoop: Vec, strength: number) {
  const up = 8.2,
    gravity = 9.8;
  const cross = (up + Math.sqrt(Math.max(0, up * up - 2 * gravity * (hoop[1] - start[1])))) / gravity;
  const scale = 0.6 + 0.8 * strength;
  const vx = ((hoop[0] - start[0]) * scale) / cross,
    vz = ((hoop[2] - start[2]) * scale) / cross;
  // Contact at ball radius from the near face of the board. Rebound and
  // score both sample this curve, including angled shots from either wing.
  const hit = vz > 0 ? (hoop[2] + .37 - start[2]) / vz : Infinity;
  const boardY = start[1] + up*hit - .5*gravity*hit*hit - hoop[1];
  const bank = hit>0 && hit<cross && Math.abs(start[0]+vx*hit-hoop[0])<=1.25 && boardY>=-.34 && boardY<=1.22;
  const at = (t: number): Vec => [
    start[0] + vx * t,
    start[1] + up * t - 0.5 * gravity * t * t,
    start[2] + vz * t - (bank ? Math.max(0,t-hit)*1.72*vz : 0),
  ];
  const p = at(cross);
  return { at, cross, inside: Math.hypot(p[0] - hoop[0], p[2] - hoop[2]) <= 0.34 };
}

export class USActivity {
  art: CityScenery;
  state: CityProgress;
  playing = false;
  path: Vec[];
  private hoop: Vec;
  private markers: any[] = [];
  private lights: any[] = [];
  private cursor: any;
  private performers: any[] = [];
  private ball: any;
  private bell: any;
  private clock = 0;
  private noteIndex = 0;
  private lastBeat = -1;
  private shot?: ReturnType<typeof streetShot>;
  private shotTime = 0;
  private audio?: AudioContext;
  private lastWrite = 0;
  private celebration = 0;
  constructor(
    public home: DistrictHome,
    public basketball: boolean,
  ) {
    this.art = new CityScenery(home);
    this.state = (home.a.data.cities ??= {})[home.t.r.id] ??= newCityProgress();
    const [x, , z] = home.t.sites[0].land;
    const place = (dx: number, dz: number): Vec => {
      const px = x + dx + (basketball ? 17 : 0),
        pz = z + dz,
        h = home.t.height(px, pz);
      return [px, home.t.top(px, pz, h, 1.2), pz];
    };
    this.path = basketball
      ? [place(3, 2), place(7, 7), place(2, 5), place(11, 2), place(7, 10)]
      : [place(-3, 1), place(-6, -3), place(-11, -1), place(-8, 5), place(-5, 1)];
    this.hoop = place(7, 12);
    this.hoop[1] += 3.05;
    const sign = basketball ? place(4.3, -1.6) : place(-2.1, 3.25);
    this.art.sign(sign, ...this.titleWords(), 2.8);
    if (basketball) this.makeCourt();
    else this.makeBand();
    this.paint();
  }
  private titleWords(): Words {
    return this.basketball ? court : band;
  }
  title() {
    return tr(...this.titleWords());
  }
  private ring(p: Vec, radius: number, color: string, thickness = 0.048) {
    const m = this.art.mesh(new this.home.a.ctx.THREE.TorusGeometry(radius, thickness, 6, 32), color);
    m.rotation.x = Math.PI / 2;
    m.position.set(...p);
    return m;
  }
  private box(name: string, p: Vec, size: Vec, color: string, solid = false) {
    return this.art.box(name, p, size, color, solid);
  }
  private courtArc(x: number, z: number, radius: number) {
    const T = this.home.a.ctx.THREE,
      t = this.home.t,
      positions: number[] = [];
    const strip = (theta: number, edge: number) => {
      const X = x + Math.cos(theta) * (radius + edge),
        Z = z - Math.sin(theta) * (radius + edge),
        h = t.height(X, Z);
      return [X, t.top(X, Z, h, 1.2) + 0.075, Z];
    };
    let last = [strip(0.15, -0.075), strip(0.15, 0.075)];
    for (let i = 1; i <= 32; i++) {
      const angle = 0.15 + ((Math.PI - 0.3) * i) / 32;
      const next = [strip(angle, -0.075), strip(angle, 0.075)];
      positions.push(...last[0], ...last[1], ...next[1], ...last[0], ...next[1], ...next[0]);
      last = next;
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.computeVertexNormals();
    this.art.mesh(geo, '#d9cfa9');
  }
  private makeCourt() {
    const T = this.home.a.ctx.THREE,
      [x, y, z] = this.hoop;
    this.box('basket support', [x, y - 1.22, z + 1.4], [0.19, 3.66, 0.2], '#3a535c', true);
    this.box('backboard', [x, y + 0.44, z + 0.68], [2.5, 1.57, 0.11], '#e5ebe4', true);
    for (const dx of [-0.35, 0.35])
      this.box('shooter square', [x + dx, y + 0.29, z + 0.605], [0.05, 0.52, 0.035], '#b7523d');
    for (const dy of [0.05, 0.53])
      this.box('shooter square', [x, y + dy, z + 0.605], [0.65, 0.05, 0.035], '#b7523d');
    this.courtArc(x, z, 3.55);
    this.courtArc(x, z, 8.15);
    this.ring(this.hoop, 0.55, '#de5839', 0.055);
    this.ring([x, y - 0.46, z], 0.37, '#e9e1c9', 0.022);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      const net = this.box(
        'net cord',
        [x + 0.45 * Math.cos(a), y - 0.23, z + 0.45 * Math.sin(a)],
        [0.025, 0.51, 0.025],
        '#e9e1c9',
      );
      net.rotation.z = -0.35 * Math.cos(a);
      net.rotation.x = 0.35 * Math.sin(a);
    }
    this.ball = this.art.mesh(new T.SphereGeometry(0.25, 18, 12), '#cf662e');
    for (let i = 0; i < 3; i++) {
      const seam = this.art.mesh(new T.TorusGeometry(0.251, 0.009, 5, 28), '#52352a', this.ball);
      seam.rotation.y = (i * Math.PI) / 3;
    }
    const [bx, by, bz] = this.path[4];
    this.box('bell post', [bx + 1.1, by + 0.65, bz], [0.12, 1.3, 0.12], '#474e54', true);
    this.bell = this.art.mesh(new T.CylinderGeometry(0.14, 0.26, 0.28, 16), '#b8924b');
    this.bell.position.set(bx + 1.1, by + 1.48, bz);
    this.markStations();
    this.box('score rail', [x, y + 1.52, z + 0.7], [2.3, 0.51, 0.16], '#223942');
    for (let i = 0; i < 3; i++)
      this.lights.push(
        this.box(
          'score lamp',
          [x + (i - 1) * 0.58, y + 1.52, z + 0.59],
          [0.42, 0.23, 0.05],
          ['#a07449', '#518578', '#966483'][i],
        ),
      );
    const p = this.path[0];
    this.box('ball crate', [p[0] + 0.9, p[1] + 0.25, p[2]], [0.76, 0.5, 0.75], '#906744', true);
    for (const side of [-1, 1])
      for (const level of [0.13, 0.34]) {
        this.box(
          'crate slat',
          [p[0] + 0.9, p[1] + level, p[2] + side * 0.386],
          [0.82, 0.09, 0.035],
          '#c28b57',
        );
      }
    for (const side of [-1, 1])
      this.box('crate corner', [p[0] + 0.9 + side * 0.4, p[1] + 0.26, p[2]], [0.08, 0.54, 0.81], '#795134');
    this.cursor = this.box('release bead', [x, y + 1.99, z + 0.61], [0.14, 0.25, 0.1], '#edcf70');
    this.box('power rail', [x, y + 1.9, z + 0.69], [2.65, 0.09, 0.09], '#324d54');
    this.box('release target', [x, y + 1.9, z + 0.61], [0.36, 0.16, 0.05], '#64c996');
  }
  private markStations() {
    for (let i = 1; i <= 3; i++) {
      const [x, y, z] = this.path[i];
      this.markers.push(this.ring([x, y + 0.09, z], 0.9, ['#edb264', '#65b6aa', '#d68cb1'][i - 1]));
    }
  }
  private musician(p: Vec, index: number) {
    const { a } = this.home,
      T = a.ctx.THREE;
    const geometry = a.stage.world.models.person(
      index === 1 ? 'woman' : 'man', 6600 + index, ['#974f49', '#20716d', '#cf9648'][index], 'band',
    );
    const colors = geometry.getAttribute('aColor');
    const positions = geometry.getAttribute('position');
    const normals = geometry.getAttribute('normal');
    const posedNormals = new Float32Array(colors.count * 3);
    for (let k = 0; k < colors.count; k++) {
      // The original humanoids face +X. Pose their arms toward the instruments.
      const bone = colors.getW(k);
      let nx = normals.getX(k),
        ny = normals.getY(k);
      const nz = normals.getZ(k);
      if (bone >= 2 && bone <= 5) {
        const theta = [0.74, 1.03, 1.21][index];
        const x = positions.getX(k),
          y = positions.getY(k),
          elbow = 1.12;
        const a = 0.55 * (1 - T.MathUtils.smoothstep(y, elbow - 0.076, elbow + 0.076));
        const u = x * Math.cos(a) - (y - elbow) * Math.sin(a);
        const v = x * Math.sin(a) + (y - elbow) * Math.cos(a) + elbow - 1.4;
        const angle = a + theta,
          rotatedX = nx * Math.cos(angle) - ny * Math.sin(angle);
        ny = nx * Math.sin(angle) + ny * Math.cos(angle);
        nx = rotatedX;
        positions.setXY(
          k,
          u * Math.cos(theta) - v * Math.sin(theta),
          1.4 + u * Math.sin(theta) + v * Math.cos(theta),
        );
      }
      posedNormals.set([nx, ny, nz], k * 3);
    }
    geometry.setAttribute('normal', new T.BufferAttribute(posedNormals, 3));
    const musician = this.art.mesh(geometry, '#fffffe');
    musician.material.vertexColors = true;
    musician.position.set(...p);
    musician.rotation.y = Math.PI / 2;
    this.performers.push(musician);
    this.art.boxes.push({
      name: 'band musician',
      min: [p[0] - 0.25, p[1], p[2] - 0.22],
      max: [p[0] + 0.25, p[1] + 1.7, p[2] + 0.22],
      walkable: false,
      climbable: false,
    });
  }
  private makeBand() {
    const T = this.home.a.ctx.THREE;
    this.markStations();
    for (let i = 0; i < 3; i++) {
      const [x, y, z] = this.path[i + 1],
        X = x - 1.35;
      const stand = this.box('music stand', [X, y + 0.66, z], [0.1, 1.32, 0.1], '#524441', true);
      this.box('music score', [X, y + 1.29, z], [0.75, 0.46, 0.075], '#c4a575').rotation.x = -0.22;
      this.lights.push(
        this.box('cue lamp', [X, y + 1.65, z], [0.46, 0.2, 0.16], ['#9d6349', '#467b71', '#875679'][i]),
      );
      if (i === 0) {
        const drum = this.art.mesh(new T.CylinderGeometry(0.5, 0.5, 0.6, 20), '#a55746');
        drum.position.set(X - 0.6, y + 0.55, z);
        this.ring([X - 0.6, y + 0.85, z], 0.5, '#dec28a');
        const skin = this.art.mesh(new T.CylinderGeometry(0.485, 0.485, 0.025, 20), '#e7cb97');
        skin.position.set(X - 0.6, y + 0.86, z);
      } else if (i === 1) {
        const bass = this.art.mesh(new T.SphereGeometry(0.48, 16, 12), '#aa652e');
        bass.scale.set(0.84, 1.28, 0.43);
        bass.position.set(X - 0.58, y + 0.72, z);
        this.box('bass neck', [X - 0.58, y + 1.54, z], [0.13, 1.05, 0.12], '#52382d');
        for (let k = -1; k <= 1; k++)
          this.box(
            'bass string',
            [X - 0.58 + k * 0.038, y + 1.23, z - 0.122],
            [0.012, 1.28, 0.012],
            '#edcf81',
          );
      } else {
        const bell = this.art.mesh(new T.ConeGeometry(0.42, 0.72, 22, 1, true), '#dca449');
        bell.rotation.z = 1.14;
        bell.position.set(X - 0.72, y + 1.24, z);
        const coil = this.art.mesh(new T.TorusGeometry(0.33, 0.08, 8, 22), '#cc943c');
        coil.position.set(X - 0.3, y + 0.92, z);
      }
      for (const face of [-1, 1]) {
        const sheet = this.box('paper score', [X, y + 1.3, z + face * 0.067], [0.6, 0.32, 0.018], '#e7dab2');
        for (let n = 0; n < 3; n++)
          this.art.box(
            'printed note',
            [-0.18 + 0.17 * n, 0.035 * (n % 2), face * 0.015],
            [0.05, 0.07, 0.014],
            '#4b4035',
            false,
            sheet,
          );
      }
      const foot = this.box('stand foot', [X, y + 0.055, z], [0.52, 0.1, 0.42], '#584c40');
      foot.rotation.y = 0.3;
      if (i === 0)
        for (let n = 0; n < 8; n++) {
          const theta = (n * Math.PI) / 4;
          this.box(
            'snare lug',
            [X - 0.6 + 0.494 * Math.cos(theta), y + 0.55, z + 0.494 * Math.sin(theta)],
            [0.032, 0.42, 0.032],
            '#e0c190',
          );
        }
      if (i === 2)
        for (let n = 0; n < 3; n++)
          this.box('horn valve', [X - 0.5 + n * 0.11, y + 1.19, z], [0.055, 0.21, 0.055], '#e8c879');
      this.musician([X - 0.58, y, z + 0.6], i);
      stand.receiveShadow = true;
    }
    const [x, y, z] = this.path[4];
    this.box('bandstand case', [x, y + 0.34, z + 1], [1.65, 0.68, 0.65], '#6a4043', true);
    this.box('case lining', [x, y + 0.697, z + 1], [1.48, 0.035, 0.51], '#a56957');
    for (const side of [-0.54, 0.54])
      this.box('case latch', [x + side, y + 0.5, z + 0.65], [0.115, 0.16, 0.065], '#c8a65f');
    this.cursor = this.box('baton', [x, y + 1.23, z + 1], [0.1, 0.95, 0.1], '#f5daa0');
  }
  private startAudio() {
    if (typeof AudioContext === 'undefined') return;
    try {
      this.audio ??= new AudioContext();
      void this.audio.resume().catch(() => {});
    } catch {}
  }
  private tone(midi: number, instrument: Instrument, level = 0.13, delay = 0) {
    const ctx = this.audio;
    if (!ctx || ctx.state !== 'running' || document.hidden) return;
    voice(
      ctx,
      output(ctx, 'effects'),
      { beat: 0, duration: 0.56, midi, voice: instrument, level, pan: 0 },
      ctx.currentTime + 0.008 + delay,
      beatLength,
    );
  }
  private get target() {
    return this.path[this.playing ? this.state.step : 0];
  }
  private get power() {
    // Ease through the target so a tap and a key press have the same usable release window.
    return 0.5 - 0.5 * Math.cos(this.clock * Math.PI * 0.72) ** 3;
  }
  private get beat() {
    return this.clock / beatLength;
  }
  private get pattern() {
    return phrases[Math.min(2, Math.max(0, this.state.step - 1))];
  }
  private expected() {
    return 4 + this.pattern[this.noteIndex];
  }
  private resetPhrase() {
    this.noteIndex = 0;
    this.clock = 0;
    this.lastBeat = -1;
  }
  private actionWords(): Words {
    if (!this.playing)
      return this.state.step
        ? ['继续挑战', 'Resume challenge']
        : this.basketball
          ? ['拿起篮球', 'Pick up ball']
          : ['加入乐队', 'Join band'];
    if (this.state.step === 4)
      return this.basketball
        ? ['敲响场边铃', 'Ring the court bell']
        : ['指挥收尾和弦', 'Cue the final chord'];
    return this.basketball ? ['出手投篮', 'Release shot'] : ['应答领拍', 'Play the response'];
  }
  hint() {
    if (
      !this.playing &&
      this.state.completions &&
      !this.state.step &&
      distance(this.home.a.s.position, this.path[4]) < 3
    )
      return this.title() + ' · ' + tr('最佳', 'Best') + ' ' + Math.ceil(this.state.best) + ' s';
    const distanceText = Math.round(distance(this.home.a.s.position, this.target)) + ' m';
    if (this.playing && this.state.step <= 3) {
      const n = this.state.step;
      if (this.basketball)
        return (
          tr('站进亮圈，光标到绿格时投篮', 'Stand in the lit ring. Shoot on green') +
          ' · ' +
          n +
          '/3 · ' +
          distanceText
        );
      return (
        this.title() +
        ' · ' +
        n +
        '/3 · ' +
        (this.beat % 8 < 4 ? tr('看领奏', 'Watch the call') : tr('跟着亮灯应答', 'Answer the lights')) +
        ' · ' +
        distanceText
      );
    }
    return tr(...this.actionWords()) + ' · ' + distanceText;
  }
  help(): Words[] {
    const step = this.state.step;
    const action = this.actionWords();
    const current: Words =
      this.playing && step < 4
        ? [
            `当前第 ${step} 圈。走到亮圈，${action[0]}。`,
            `Current station ${step}. Reach the lit ring and ${action[1].toLowerCase()}.`,
          ]
        : [`接下来请${action[0]}。`, `Next, ${action[1].toLowerCase()}.`];
    return [
      this.titleWords(),
      current,
      ...((this.basketball
        ? [
            [
              '从帝国大厦主锚到球筐旁按 F 拿球。三个地圈依次亮起。',
              'From the Empire State gate, press F by the ball crate. Three shooting rings light up in order.',
            ],
            [
              '站进亮圈，观察篮板上来回移动的光标。到中间绿格时按 F 出手；离中点越远，落点偏差越大。',
              'Stand in the lit ring. Press F when the moving bead above the backboard crosses green. Releasing early or late changes the range.',
            ],
            [
              '看球从篮圈上方落下。未中会自动回手，在同一圈重投。三球全进后到篮下按 F 响铃。',
              'Watch the ball descend through the rim. A miss returns to your hands. Sink all three, then press F under the hoop to ring the bell.',
            ],
          ]
        : [
            [
              '从教堂主锚走到街角乐牌旁按 F 加入。依次站进鼓、贝斯、铜管前的亮圈。',
              'Join at the street sign by the cathedral gate with F. Visit the lit rings at the drum, bass and horn in order.',
            ],
            [
              '先听四拍领奏，看谱架示范亮灯。接下来四拍，在同样的位置按 F 应答。三段节奏是第一拍；第一和第三拍；第一、第二拍后半和第四拍。',
              'Watch the stand play a four-beat call. Answer with F in the next four beats. The patterns are beat one; one and three; then one, the offbeat after two, and four.',
            ],
            [
              '错过或抢拍会重演当前乐句，已完成的声部保留。三段合上后，到指挥箱按 F 让整个乐队奏收尾和弦。',
              'Early or missed responses repeat the current phrase. Completed parts stay. After all three, press F by the bandstand case to cue the final chord.',
            ],
          ]) as Words[]),
      [
        '触屏用摇杆移动，点附近交互提示完成每次操作。离开后到主锚活动牌续玩。可选挑战是刷新个人最佳时间。',
        'Use the touch stick to move and tap the nearby prompt for each action. Resume at the gate activity sign after leaving. Beating your best time is optional.',
      ],
    ];
  }
  interactable() {
    const a = this.home.a;
    if (
      a.flying ||
      a.stage.spectate ||
      a.game.forms.busy ||
      this.shot ||
      distance(a.s.position, this.target) > (this.playing && this.state.step < 4 ? 1.55 : 3.35)
    )
      return;
    return {
      id: 'city-activity',
      radius: 3.35,
      position: this.target,
      prompt: () => ({ title: tr(...this.actionWords()), sub: this.cueLabel() }),
      act: () => this.use(),
    };
  }
  private cueLabel() {
    if (!this.playing || this.state.step === 4) return this.title();
    if (this.basketball) {
      const dots = ['·', '·', '·', '·', '◇', '·', '·', '·', '·'];
      dots[Math.round(this.power * 8)] = '●';
      return tr('力度 ', 'Power ') + dots.join(' ');
    }
    const t = this.beat % 8,
      n = (Math.floor(t) % 4) + 1;
    return (t < 4 ? tr('领奏', 'Call') : tr('应答', 'Answer')) + '  ' + n + (t % 1 >= 0.5 ? ' +' : '');
  }
  private use() {
    if (!this.interactable()) return;
    if (!this.playing) {
      this.startAudio();
      const tour=this.home.ninth;
      if(tour){this.home.a.game.ui.toast(tr(...tour.q.intro),4400);this.home.a.tracked=this.home.t.r.id+'/local-nine-0'}
      this.playing = true;
      this.state.step ||= 1;
      if(this.basketball){this.home.a.s.yaw=Math.PI;this.home.a.s.pitch=.18;}
      this.resetPhrase();
      this.lastWrite = this.state.elapsed;
      this.home.a.save.write();
      return;
    }
    if (this.state.step === 4) {
      this.finish();
      return;
    }
    if (this.basketball) {
      const p = this.home.a.s.position;
      this.shot = streetShot([p[0], p[1] + 1, p[2]], this.hoop, this.power);
      this.shotTime = 0;
    } else {
      const delta = (this.beat % 8) - this.expected();
      if (Math.abs(delta) > 0.4) {
        this.feedback(['再听一遍领奏', 'Listen to the call again']);
        this.resetPhrase();
        return;
      }
      this.playPart(this.state.step - 1, this.noteIndex);
      if (++this.noteIndex === this.pattern.length) this.advance();
    }
  }
  private playPart(part: number, n: number) {
    this.tone([[50], [43, 48], [62, 65, 67]][part][n], (['wood', 'bass', 'reed'] as Instrument[])[part]);
  }
  private advance() {
    this.state.step++;
    this.resetPhrase();
    this.home.a.save.write();
    this.feedback(
      this.state.step === 4
        ? this.actionWords()
        : this.basketball
          ? ['进球！换到下个亮圈', 'Basket! Move to the next ring']
          : ['接上了！跟下一个声部', 'In time! Join the next part'],
    );
  }
  private feedback(w: Words) {
    this.home.a.game.ui.toast(tr(...w), 1400);
  }
  private finish() {
    const s = this.state,
      a = this.home.a,
      first = !s.completions;
    s.completions++;
    s.best = s.best ? Math.min(s.best, s.elapsed) : s.elapsed;
    s.step = 0;
    s.elapsed = 0;
    this.playing = false;
    this.celebration = 2.8;
    if (first) changeShells(a.save.data.life, 15, 'earn', 'voyage');
    a.save.write();
    a.game.life.refresh(a.save.data.life);
    if (this.basketball) {
      this.tone(82, 'mallet', 0.18);
      this.tone(89, 'mallet', 0.11, 0.1);
    } else {
      this.tone(43, 'bass', 0.21);
      this.tone(62, 'reed', 0.15);
      this.tone(65, 'keys', 0.15, 0.1);
      this.tone(69, 'reed', 0.16, 0.21);
    }
    this.feedback(
      first
        ? ['首次完成 · 15 贝壳', 'First clear · 15 shells']
        : ['完成 · 成绩已记录', 'Complete · Score saved'],
    );
  }
  private musicTick() {
    const beat = this.beat % 8,
      tick = Math.floor(this.beat * 2);
    if (tick !== this.lastBeat) {
      this.lastBeat = tick;
      const local = tick % 16;
      for (let i = 0; i < this.state.step - 1; i++) {
        const n = phrases[i].indexOf((local % 8) / 2);
        if (n >= 0) this.playPart(i, n);
      }
      if (local % 2 === 0) this.tone(45, 'wood', 0.048);
      const idx = this.pattern.indexOf(local / 2);
      if (local < 8 && idx >= 0) this.playPart(this.state.step - 1, idx);
    }
    if (beat > this.expected() + 0.4 && this.noteIndex > 0) {
      this.resetPhrase();
      this.feedback(['这一句再来一次', 'Try this phrase again']);
    }
  }
  tick(dt: number) {
    const a = this.home.a;
    if (this.playing && (a.flying || a.local?.builder.active || distance(a.s.position, this.path[0]) > 55))
      this.suspend();
    if (this.playing) {
      this.state.elapsed += dt;
      if (this.state.elapsed - this.lastWrite > 12) {
        this.lastWrite = this.state.elapsed;
        a.save.write();
      }
      this.clock += dt;
      if (!this.basketball && this.state.step < 4) this.musicTick();
      if (this.shot) {
        const old = this.shotTime;
        this.shotTime += dt;
        if (old < this.shot.cross && this.shotTime >= this.shot.cross && this.shot.inside) this.advance();
        if (this.shotTime > this.shot.cross + 0.46) {
          if (!this.shot.inside)
            this.feedback(['球弹回来了，还在本圈重投', 'Rebound! Try again from this ring']);
          this.shot = undefined;
        }
      }
    }
    this.celebration = Math.max(0, this.celebration - dt);
    this.paint();
  }
  private paint() {
    this.art.labels();
    for (let i = 0; i < 3; i++) {
      const active = this.playing && this.state.step === i + 1;
      this.markers[i].material.emissive.setHex(active ? colors[i] : 0x161210);
      this.markers[i].scale.setScalar(active ? 1 + 0.065 * Math.sin(this.home.a.time * 5) : 1);
      if (this.performers[i]) {
        const playing = this.playing && i < this.state.step;
        this.performers[i].rotation.z = playing
          ? 0.05 * Math.sin(this.beat * Math.PI + i)
          : 0.012 * Math.sin(this.home.a.time + i);
      }
      const lit = this.playing ? i < this.state.step - 1 : this.state.completions > 0;
      const beat = this.beat % 4,
        pulse = this.pattern.some((n) => Math.abs(n - beat) < 0.3);
      this.lights[i].material.emissive.setHex(
        this.celebration > 0 || lit || (active && !this.basketball && pulse) ? colors[i] : 0x080909,
      );
    }
    if (this.basketball) {
      const p = this.home.a.s.position,
        start = this.path[0];
      const v = this.shot
        ? this.shot.at(this.shotTime)
        : this.playing
          ? [p[0] + 0.4, p[1] + 0.26 + 0.63 * Math.abs(Math.sin(this.clock * 5)), p[2]]
          : [start[0] + 0.9, start[1] + 0.76, start[2]];
      this.ball.position.set(v[0], v[1], v[2]);
      this.ball.rotation.z = this.playing ? this.clock * 2 : 0;
      this.bell.rotation.z = this.celebration * 0.16 * Math.sin(this.celebration * 18);
      this.cursor.position.x = this.hoop[0] + (this.power - 0.5) * 2.65;
      this.cursor.material.emissive.setHex(Math.abs(this.power - 0.5) < 0.075 ? 0x69dc8a : 0x9b6534);
    } else this.cursor.rotation.z = this.playing ? 0.62 * Math.sin(this.beat * Math.PI) : -0.32;
  }
  hull() {
    return undefined;
  }
  suspend() {
    if (!this.playing) return;
    this.playing = false;
    this.shot = undefined;
    this.resetPhrase();
    this.home.a.save.write();
    this.paint();
  }
  dispose() {
    this.suspend();
    if (this.audio) void this.audio.close().catch(() => {});
    this.art.dispose();
  }
}
