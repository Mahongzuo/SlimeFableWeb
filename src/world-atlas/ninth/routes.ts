import type { Vec } from '../../slime/types';
import { changeShells } from '../../life/shell-wallet';
import { tr as l } from '../core/catalog';
import { newCityProgress, type CityProgress } from '../persistence/state';
import { Street, add, dist, gold, mint, ink, cream, wood } from './street';
import { sample } from './music';
import type { Pair } from './stories';

export function wave(t: number, x: number) {
  return 0.39 + 0.29 * Math.sin(1.95 * t - x * 0.24) + 0.07 * Math.cos(t * 3 + x * 0.51);
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const place = (a: Vec, b: Vec, t: number): Vec => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
];
const locations = [
  [0, 0],
  [1964, -81],
  [1259, 30],
  [0, 0],
  [0, 0],
  [2108, -158],
  [2420, -222],
  [1793, -92],
];
export class Route {
  path: Vec[];
  state: CityProgress;
  playing = false;
  time = 0;
  clock = 0;
  rings: any[] = [];
  moving: any;
  actor: any;
  pad: any[] = [];
  vehicle: any;
  signal: any;
  crowd: any[] = [];
  surfX = 0;
  surfZ = 0;
  lean = 0;
  boost = 0;
  ride = false;
  cast = false;
  film: any;
  frames: any[] = [];
  show = 0;
  private foam: any;
  private stills: HTMLCanvasElement[] = [];
  private filmIndex = -1;
  private heldJump = false;
  private passed = false;
  private screen?: any;
  private wasScreen?: any;
  get a() {
    return this.art.home.a;
  }
  get i() {
    return this.art.i;
  }
  get s() {
    return this.a.s;
  }
  get step() {
    return this.state.step;
  }
  get target() {
    return this.playing && this.i === 6 && this.step === 1
      ? (this.vehicle.position.toArray() as Vec)
      : this.path[this.playing ? this.step : 0];
  }
  get current() {
    return this.art.q.steps[Math.max(0, this.step - 1)];
  }
  constructor(public art: Street) {
    const i = this.i,
      p = locations[i],
      origin = i === 4 ? art.gate : art.ground(p[0], p[1]);
    this.state = (this.a.data.cities ??= {})[art.home.t.r.id] ??= newCityProgress();
    this.path = [-11, -6, 0, 6, 11].map((x) => art.offset(origin, i === 5 ? 0 : x, i === 5 ? x : 1));
    if (i === 4)
      this.path = [
        [-8, 2],
        [-14, 4],
        [-14, 10],
        [-8, 15],
        [-3, 12],
      ].map(([x, z]) => art.offset(origin, x, z));
    if (i === 2)
      this.path = [origin, [1223, 0.25, 26.5], [1236, 0.25, 33.5], [1249, 0.25, 26.5], art.ground(1259, 34)];
    if (i === 6) this.path = [11, 7, 0, -7, -11].map((x) => art.offset(origin, x, 1));
    if (i === 7)
      this.path = [
        [-9, 1],
        [-5, 2],
        [0, -1],
        [5, 2],
        [9, -1],
      ].map(([x, z]) => art.offset(origin, x, z));
    const start = this.path[0];
    for (const [j, v] of this.path.entries()) {
      const m = art.ring(add(v, 0, 0.105), j === 0 ? 1.55 : 1.06, j ? mint : gold);
      this.rings.push(m);
    }
    const post = add(start, i === 5 ? 2.6 : 0, 0, i === 2 ? 2.6 : i === 5 ? 0 : -2.6);
    art.part(add(post, 0, 1.06), 0.13, 2.09, 0.13, ink);
    art.label(add(post, 0, 2.43), art.q.title, 4.6, i === 5 ? Math.PI / 2 : 0);
    if (i === 1) this.mirrors();
    if (i === 2) this.surf();
    if (i === 4) this.neon();
    if (i === 5) this.set();
    if (i === 6) this.tram();
    if (i === 7) this.market();
    const finish = this.path[4],
      base = add(finish, i === 5 ? 1.6 : 0, 0, i === 5 ? 0 : -1.65);
    art.solid('sound console', add(base, 0, 0.44), 1.27, 1.1, 0.66, ink);
    art.part(add(base, 0, 1.045), 1.35, 0.1, 0.74, wood);
    this.signal = art.mesh(add(base, 0, 1.3), 0.34, 0.42, 0.34, gold, 'round');
    for (const side of [-1, 1]) art.part(add(base, side * 0.44, 1.12), 0.18, 0.07, 0.18, mint, 'round');
  }
  private mirrors() {
    const a = this.art;
    for (let j = 1; j <= 3; j++) {
      const p = this.path[j],
        y = j === 2 ? 0.45 : 1.48;
      const mirror = a.mesh(
        add(p, 0, y, -3.3),
        4.55,
        j === 2 ? 0.15 : 2.78,
        j === 2 ? 2.25 : 0.24,
        '#406683',
        j === 3 ? 'oval' : 'cube',
      );
      mirror.material.metalness = 0.48;
      mirror.material.roughness = 0.17;
      for (let k = -6; k <= 6; k++) {
        const h = 0.35 + Math.cos(k * 1.7 + j) ** 2 * 1.03;
        const b = a.mesh(
          add(p, k * 0.284, j === 2 ? 0.55 : 1.51 - h * 0.5, -3.14),
          0.26,
          h,
          0.071,
          k % 2 ? '#639cb2' : '#86bcca',
        );
        if (j === 2) b.rotation.x = -Math.PI / 2;
      }
      for (const s of [-1, 1]) a.part(add(p, s * 1.9, 1.51, -3.52), 0.126, 3.19, 0.14, ink);
      a.part(add(p, 0, 3.1, -3.52), 4.32, 0.14, 0.14, wood);
      this.pad.push(a.ring(add(p, 0, y, -2.93), 0.76, cream, true));
      const print = a.mesh(add(this.path[4], (j - 2) * 1.2, 1.98, -2.2), 1.12, 0.78, 0.07, cream);
      print.visible = false;
      this.frames.push(print);
    }
    this.moving = a.group(add(this.path[3], 0, 1.74, -2.74));
    a.mesh([0, 0, 0], 2.34, 0.58, 0.18, '#bb4831', 'cube', this.moving);
    for (let j = -2; j <= 2; j++) a.mesh([j * 0.44, 0.04, 0.1], 0.32, 0.26, 0.045, gold, 'cube', this.moving);
  }
  private surf() {
    const a = this.art;
    this.vehicle = a.group(this.path[0]);
    a.mesh([0, 0, 0], 3.24, 0.24, 1.16, '#ff7347', 'oval', this.vehicle);
    a.mesh([0, 0.065, 0], 3, 0.162, 0.28, cream, 'oval', this.vehicle);
    for (const p of this.path.slice(1, 4))
      for (const u of [-1, 1]) {
        a.part(add(p, 0, 0.08, u * 2.45), 0.69, 1.16, 0.69, '#f65235', 'round');
        a.part(add(p, 0, 0.42, u * 2.45), 0.705, 0.17, 0.705, cream, 'round');
      }
    // Fading breakers. Geometry and the board sample the same travelling crest.
    const T = this.a.ctx.THREE;
    this.foam = new T.Mesh(
      new T.PlaneGeometry(49, 21, 110, 32),
      new T.ShaderMaterial({
        uniforms: { sec: { value: 0 } },
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        vertexShader: `uniform float sec; varying vec2 st; varying float crest;
      void main(){st=uv; float x=position.x+1229.;float y=position.y;
        float phase=sec*1.95-x*.24+.25*sin(y*.95)+.065*sin(3.*y+x);
        crest=sin(phase); float h=.09+.27*crest+.07*cos(sec*3.+x*.51);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x,h,y,1.);}`,
        fragmentShader: `varying vec2 st;varying float crest;uniform float sec;
      void main(){vec2 p=st*vec2(170.,62.);
        float spray=sin(p.x+sin(p.y*2.1)+sec*4.)*cos(p.y*3.+sin(p.x*4.));
        float alpha=smoothstep(.55,1.,crest+spray*.24);
        vec2 v=smoothstep(vec2(0.),vec2(.12),min(st,1.-st));
        gl_FragColor=vec4(mix(vec3(.03,.42,.51),vec3(.87,1.,.95),alpha),v.x*v.y*(.22+.67*alpha));}`,
      }),
    );
    this.foam.position.set(1229, 0, 30);
    a.root.add(this.foam);
    for (let k of [-1, 1]) a.part(add(this.path[0], 0, 1.44, k * 1.75), 0.105, 4, 0.105, wood);
    a.part(add(this.path[0], 0, 3.28), 1.7, 0.2, 4.3, '#ee6855');
  }
  private neon() {
    const a = this.art;
    for (const p of this.path.slice(1, 4)) {
      const q = a.offset(p, 4, 0);
      this.pad.push(a.ring(add(q, 0, 0.13), 1.26, '#ce7fff'));
      a.part(add(p, 0, 1, -1.65), 0.31, 2.35, 0.31, ink, 'round');
      this.crowd.push(a.mesh(add(p, 0, 2.28, -1.65), 0.72, 0.72, 0.72, '#58285f', 'oval'));
    }
    this.screen = this.a.stage.world.ctx[4].group.children.find(
      (m) => m.name === 'Exosphere' || m.material?.uniforms?.film,
    );
    if (this.screen) {
      this.wasScreen = this.screen.material;
      const mat = (this.screen.material = this.wasScreen.clone());
      mat.uniforms = { ...this.wasScreen.uniforms };
      mat.uniforms.ninthShow = { value: 0 };
      mat.fragmentShader =
        'uniform float ninthShow;\n' +
        mat.fragmentShader.replace(
          'gl_FragColor=',
          `
        if(ninthShow>0.){
          vec2 s=vec2(atan(n.z,n.x)-1.,(n.y+.14)*1.34);
          s.x=1.27*sin(s.x*2.);
          s.y+=.045*sin(ninthShow*5.);
          float jelly=length(vec2(s.x*.62,(s.y+.06)*1.4));
          col=.5+.48*cos(vec3(0.,2.,4.)+12.*length(s)-ninthShow*3.);
          if(jelly<.48 && s.y>-.31+.043*cos(s.x*14.))col=vec3(.08,1.2,.88);
          if(length(vec2(abs(s.x)-.22,s.y*2.))<.067)col=vec3(.01,.07,.11);
          if(abs(s.x)<.135&&abs(s.y+.1-s.x*s.x*2.)<.015)col=vec3(.03,.1,.12);
        }
        gl_FragColor=`,
        );
    }
  }
  private set() {
    const a = this.art,
      p = this.path[2];
    for (const u of [-1, 1]) {
      a.solid('studio door', add(p, u * 1.7, 1.47, -1.2), 0.34, 3.07, 0.46, wood);
      for (let j = 0; j < 9; j++) a.part(add(p, u * 1.7, j * 0.33 + 0.12, -0.94), 0.29, 0.16, 0.054, gold);
      a.part(add(p, 2.32 + u * 0.32, 0.095, 0), 0.057, 0.08, 22, ink);
    }
    a.solid('flatten here', add(p, 0, 1.87, -1.2), 3.05, 2.39, 0.41, '#247f88');
    a.label(add(p, 0, 2, -1.49), ['摊开', 'FLATTEN'], 2.6, Math.PI);
    this.vehicle = a.group(this.path[0]);
    a.mesh([0, 0.36, 0], 1, 0.24, 1.19, ink, 'cube', this.vehicle);
    for (const u of [-1, 1])
      for (const v of [-1, 1])
        a.mesh([0.32 * u, 0.215, 0.4 * v], 0.166, 0.115, 0.166, wood, 'round', this.vehicle).rotation.z =
          Math.PI / 2;
    a.mesh([0, 1.55, 0.47], 0.34, 0.29, 0.34, '#476479', 'round', this.vehicle).rotation.x = Math.PI / 2;
    a.mesh([0, 1.55, 0.64], 0.26, 0.079, 0.26, '#122739', 'round', this.vehicle).rotation.x = Math.PI / 2;
    a.mesh([0, 0.49, 0.58], 1.26, 0.069, 0.05, gold, 'cube', this.vehicle);
    a.mesh([0, 0.97, 0], 0.092, 1.14, 0.092, wood, 'cube', this.vehicle);
    a.mesh([0, 1.56, 0], 0.63, 0.42, 0.84, ink, 'cube', this.vehicle);
    for (const z of [-0.2, 0.23])
      a.mesh([0, 1.94, z], 0.41, 0.27, 0.41, gold, 'round', this.vehicle).rotation.z = Math.PI / 2;
    this.actor = a.character(add(p, -2.8, 0, 0), '#e34f44');
    this.moving = a.mesh(add(p, -4, 1.5), 0.14, 3, 4, '#d96a48');
  }
  private tram() {
    const a = this.art,
      p = this.path[2];
    this.vehicle = a.group(p);
    for (let j = -12; j < 12; j++) {
      const u = a.offset(p, j, 0),
        v = a.offset(p, j + 1, 0),
        slope = v[1] - u[1];
      for (const z of [-0.64, 0.64])
        a.part(
          add(u, 0.5, 0.11 + slope / 2, z),
          Math.hypot(1, slope) - 0.009,
          0.075,
          0.085,
          ink,
          'cube',
          0,
          0,
          Math.atan(slope),
        );
      a.part(add(u, 0.45, 0.052 + slope / 2), 0.25, 0.08, 1.78, wood, 'cube', 0, 0, Math.atan(slope));
    }
    const m = (x, y, z, w, h, d, c) => a.mesh([x, y, z], w, h, d, c, 'cube', this.vehicle);
    m(0, 0.46, 0, 4.8, 0.26, 2, wood);
    m(0, 2.85, 0, 5.26, 0.23, 2.38, '#98372e');
    m(0, 3.08, 0, 4.6, 0.22, 1.36, cream);
    for (const u of [-1, 1]) {
      m(u * 2.25, 1.1, 0, 0.18, 0.99, 1.93, '#ae342a');
      m(u * 2.36, 1.22, 0, 0.1, 0.31, 0.31, gold);
      m(0, 1.08, u * 0.95, 2.42, 0.93, 0.105, '#a33823');
      m(0, 1.57, u * 0.96, 2.44, 0.072, 0.14, gold);
      for (const x of [-2.24, -1.18, 0, 1.18, 2.24]) m(x, 1.66, u * 0.918, 0.078, 2.23, 0.081, cream);
      for (const x of [-1.55, 1.55]) {
        a.mesh([x, .252, u*.66], .486, .174, .486, ink, 'round', this.vehicle).rotation.x = Math.PI/2;
        a.mesh([x, .252, u*.756], .31, .041, .31, '#9b8981', 'round', this.vehicle).rotation.x = Math.PI/2;
        a.mesh([x, .252, u*.788], .121, .044, .121, gold, 'round', this.vehicle).rotation.x = Math.PI/2;
      }
      for(const x of [-.62,.62]){
        m(x, 1.018, u*.615, 1.121,.095,.465,wood);
        m(x, 1.266, u*.816, 1.121,.463,.078,'#7e3826');
        for(let i=-1;i<=1;i++)
          m(x+i*.316,1.215,u*.762,.256,.331,.043,'#b35833');
      }
    }
    // Clerestory glazing, route plates, brass handholds and enamel headlamps.
    for (const u of [-1, 1]) {
      for (let k = -4; k <= 4; k++) {
        m(k * 0.5, 3.08, u * 0.692, 0.406, 0.157, 0.03, '#577580');
        m(k * 0.5, 1.17, u * 1.011, 0.038, 0.65, 0.023, wood);
      }
      m(0, 0.68, u * 1.025, 4.58, 0.09, 0.04, gold);
      m(0, 2.62, u * 1.04, 4.7, 0.19, 0.065, wood);
      m(u * 2.41, 0.52, 0, 0.12, 0.25, 2.19, ink);
      for (const v of [-1, 1]) {
        m(u * 1.61, 0.315, v * 1.12, 0.92, 0.098, 0.4, wood);
        m(u * 1.99, 1.41, v * 1.066, 0.047, 1.76, 0.047, gold);
        m(u * 2.5, 0.56, v * 0.82, 0.11, 0.16, 0.28, '#ae342a');
        m(u * 2.28, 2.07, v * 0.414, 0.072, 1.02, 0.045, cream);
        a.mesh([u * 2.35, 2.58, v * 0.73], 0.18, 0.21, 0.21, '#ffb344', 'oval', this.vehicle);
      }
      const plaque = a.label([u * 2.29, 2.56, 0], ['09  末班车', '09  LAST CAR'], 1.34, (u * Math.PI) / 2);
      this.vehicle.add(plaque);
      a.mesh([u * 2.44, 1.22, 0], 0.425, 0.153, 0.425, ink, 'round', this.vehicle).rotation.z = Math.PI / 2;
      a.mesh([u * 2.525, 1.22, 0], 0.12, 0.346, 0.346, '#ffd688', 'oval', this.vehicle);
      m(u * 2.24, 1.59, 0, 0.24, 0.083, 1.89, cream);
      m(u * 2.15, 2.72, 0, 0.12, 0.096, 2.04, wood);
    }
    this.moving = a.group(this.path[3]);
    for (let j = -8; j <= 8; j++) {
      const z = j * 0.26;
      a.mesh(
        [0, 0.18, z],
        Math.sqrt(5.54 - z * z) * 2,
        0.11,
        0.25,
        j % 2 ? wood : '#ac6437',
        'cube',
        this.moving,
      );
    }
    a.ring(add(this.path[3], 0, 0.26), 2.57, gold);
    const lever = add(p, 0, 0, 1.54);
    a.part(add(lever, 0, 0.26), 0.41, 0.56, 0.47, ink);
    this.pad.push(a.mesh(add(lever, 0, 0.95), 0.1, 1.12, 0.1, gold, 'round'));
    this.pad.push(a.mesh(add(lever, 0, 1.52), 0.34, 0.34, 0.34, '#347063', 'oval'));
    this.actor = a.character(add(this.path[0], 0, 0, 2.5), '#247a68');
  }
  private market() {
    const a = this.art,
      p = this.path[2];
    for (let j = -2; j <= 2; j++) {
      const q = a.offset(p, j * 3, -2.85);
      a.solid('fish counter', add(q, 0, 0.41), 2.68, 1.03, 1.22, wood);
      for (let k = -2; k <= 2; k++)
        a.part(add(q, k * 0.45, 1.02), 0.36, 0.24, 1.03, k % 2 ? '#87baba' : '#b2c7ce', 'oval', 0, 0.15);
      a.part(add(q, 0, 1.33, -0.5), 0.145, 3.68, 0.145, ink);
      a.part(add(q, 0, 3.02), 2.99, 0.17, 3, j % 2 ? '#df5943' : cream, 'cube', 0.18);
    }
    this.actor = a.character(add(p, 0, 0, -4.01), ink);
    this.moving = a.group(p);
    a.mesh([0, 0, 0], 1.04, 0.41, 0.42, '#63b5cb', 'oval', this.moving);
    a.mesh([-0.52, 0, 0], 0.5, 0.38, 0.35, '#396578', 'peak', this.moving).rotation.z = -Math.PI / 2;
    a.mesh([0.29, 0.079, 0.17], 0.075, 0.075, 0.075, ink, 'oval', this.moving);
  }
  get aligned() {
    const p = this.path[this.step];
    return (
      !!p &&
      Math.cos(this.s.yaw - Math.atan2(this.s.position[0] - p[0], this.s.position[2] - p[2] + 3.3)) > 0.89
    );
  }
  get hasClone() {
    const plate = this.pad[this.step - 1];
    return (
      !!plate &&
      this.s.latest?.generation === this.s.generation &&
      this.s.latest.shots.some((q) => q.phase === 'active' && dist(q.center, plate.position.toArray()) < 1.78)
    );
  }
  get ready() {
    if (!this.playing || this.step === 4) return true;
    switch (this.i) {
      case 1:
        return (
          this.aligned &&
          (this.step !== 2 || this.s.keys.has('KeyC')) &&
          (this.step !== 3 || Math.abs(Math.sin(this.time * 1.25)) < 0.41)
        );
      case 4:
        return this.hasClone;
      case 5:
        return Math.abs(this.clock - 3.2) < 1.12 && (this.step !== 2 || this.passed);
      case 6:
        return this.step === 1 || this.clock >= 2.75;
    }
    return false;
  }
  prompt(): Pair {
    if (!this.playing) return this.step ? ['继续故事', 'Resume'] : ['开始故事', 'Begin story'];
    if (this.step === 4)
      return [
        ['', ''],
        ['显影', 'Develop'],
        ['还板', 'Return board'],
        ['', ''],
        ['放映', 'Show'],
        ['打板', 'Cut'],
        ['转动转盘', 'Turn the car'],
        ['开市', 'Open market'],
      ][this.i] as Pair;
    if (this.i === 6)
      return (
        [
          ['', ''],
          ['上车', 'Board'],
          ['切换道岔', 'Switch points'],
          ['下车', 'Step down'],
        ] as Pair[]
      )[this.step];
    if (this.i === 4) return ['接通光路', 'Connect'];
    if (this.i === 1) return ['曝光', 'Expose'];
    return ['接镜', 'Match cut'];
  }
  action() {
    if (!this.playing) {
      this.playing = true;
      this.state.step ||= 1;
      this.clock = 0;
      if (this.i === 1) this.s.yaw = 0;
      if (this.i === 2 && this.step < 4) {
        this.surfX = this.path[this.step][0] - 12;
        this.surfZ = 30;
        this.lean = 0;
        this.s.yaw = -Math.PI / 2;
        this.s.pitch = 0.24;
        this.s.arm = 7;
        this.ride = true;
      }
      if (this.i === 6 && this.step >= 2 && this.step < 4) this.ride = true;
      this.a.save.write();
      return;
    }
    if (!this.ready) {
      this.a.game.ui.toast(l(...this.current), 2300);
      return;
    }
    if (this.step === 4) {
      const v = this.state;
      if (!v.completions) changeShells(this.a.save.data.life, 15, 'earn', 'voyage');
      v.completions++;
      v.best = v.best ? Math.min(v.elapsed, v.best) : v.elapsed;
      v.step = 0;
      v.elapsed = 0;
      this.playing = false;
      this.show = 12;
      this.clock = 0;
      if (this.i === 4) {
        this.s.yaw = 0.51;
        this.s.pitch = -0.26;
        this.s.arm = 6;
      }
      this.a.game.life.refresh(this.a.save.data.life);
      this.a.save.write();
      return;
    }
    if (this.i === 6) {
      this.ride = this.step !== 3;
      if (!this.ride) {
        this.s.releaseDeck();
        this.a.move(add(this.path[3], 0, 0.32, 2.46));
      } else {
        this.s.yaw = 0.75;
        this.s.pitch = 0.32;
        this.s.arm = 8;
      }
    }
    if (this.i === 1) this.photo();
    this.advance();
  }
  projector(screen: any) {
    const T = this.a.ctx.THREE,
      c = document.createElement('canvas');
    c.width = 512;
    c.height = 300;
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    screen.material = new T.MeshBasicMaterial({ map: tex });
    this.film = screen;
    this.project(0);
  }
  private project(t: number) {
    const index = Math.floor(t * 5) % 30;
    if (this.filmIndex === index) return;
    this.filmIndex = index;
    const tex = this.film.material.map,
      g = tex.image.getContext('2d');
    const frame = this.stills[Math.floor((index * this.stills.length) / 30)];
    if (t && frame) g.drawImage(frame, 0, 0, 512, 300);
    else {
      const sky = g.createLinearGradient(0, 0, 0, 300);
      sky.addColorStop(0, '#624184');
      sky.addColorStop(0.72, '#ff9758');
      sky.addColorStop(1, '#fddc9b');
      g.fillStyle = sky;
      g.fillRect(0, 0, 512, 300);
      g.fillStyle = '#ffe898';
      g.beginPath();
      g.arc(360, 135, 69, 0, 7);
      g.fill();
      for (let j = 0; j < 27; j++) {
        g.fillStyle = j % 3 ? '#1d3244' : '#2a4550';
        g.fillRect(j * 20 - 4, 173 + 35 * Math.sin(j * 11), 25, 145);
      }
      g.font = 'bold 81px Georgia';
      g.fillStyle = '#fff2c6';
      g.fillText(l('第九镜', 'TAKE 09'), 58, 129);
      if (t) {
        g.fillStyle = '#fff4be';
        g.beginPath();
        g.arc(40 + index * 14, 229 + Math.sin(index) * 5, 20, Math.PI, 2 * Math.PI);
        g.fill();
      }
    }
    g.fillStyle = '#131929';
    for (const y of [0, 274]) {
      g.fillRect(0, y, 512, 26);
      for (let x = 4; x < 512; x += 24) g.clearRect(x, y + 6, 13, 13);
    }
    tex.needsUpdate = true;
  }
  private photo() {
    const stage = this.a.stage,
      canvas = document.createElement('canvas'),
      m = this.frames[this.step - 1];
    canvas.width = 320;
    canvas.height = 200;
    stage.drawFrame(this.a.time);
    canvas.getContext('2d')!.drawImage(stage.renderer.domElement, 0, 0, 320, 200);
    if (this.i === 5) {
      this.stills.push(canvas);
      if (this.stills.length > 30) this.stills.shift();
      return;
    }
    const T = this.a.ctx.THREE;
    if (m.material.map) {
      m.material.map.dispose();
      m.material.dispose();
    }
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    m.material = new T.MeshBasicMaterial({ map: tex });
    m.visible = true;
  }
  advance() {
    sample(this.i);
    this.state.step++;
    this.clock = 0;
    this.passed = false;
    this.a.save.write();
    this.a.game.ui.toast(l(...this.current), 2700);
  }
  tick(dt: number, axis: number) {
    if (!this.playing && !this.show && dist(this.s.position, this.path[0]) > 175) return;
    this.time += dt;
    this.show = Math.max(0, this.show - dt);
    if (this.playing) {
      this.clock += dt;
      this.state.elapsed += dt;
      if (!this.ride && Math.min(...this.path.map((p) => dist(p, this.s.position))) > 56) this.suspend();
    }
    const k = this.step,
      s = this.s,
      act = this.playing && k > 0 && k < 4,
      t = this.time;
    this.rings.forEach((m, j) => {
      m.visible = j === (this.playing ? k : 0);
      m.scale.setScalar(1 + 0.09 * Math.sin(t * 4));
      m.material.color.set(this.ready ? gold : mint);
    });
    this.signal.material.emissive.setHex(this.show || this.step === 4 ? 0xc77925 : 0x161306);
    switch (this.i) {
      case 1:
        this.moving.position.x = this.path[3][0] + Math.sin(t * 1.25) * 3.65;
        this.pad.forEach((m, j) => m.material.color.set(act && k === j + 1 && this.ready ? gold : cream));
        break;
      case 2:
        this.waveRide(dt, axis);
        break;
      case 4: {
        const held = s.keys.has('KeyG');
        if (
          act &&
          held &&
          !this.cast &&
          dist(s.position, add(this.path[k], 4, 0, 0)) < 1.55 &&
          (s.latest?.shots.length ?? 0) < 5
        )
          s.launch(this.pad[k - 1].position.toArray());
        this.cast = held;
        this.pad.forEach((m, j) => {
          m.visible = act && k === j + 1;
          m.material.color.set(m.visible && this.hasClone ? mint : '#bf64ff');
          this.crowd[j].scale.y = k > j + 1 || this.show ? 1.5 + 0.51 * Math.sin(t * 5 + j) : 0.72;
        });
        if (this.screen) this.screen.material.uniforms.ninthShow.value = this.show;
        break;
      }
      case 5: {
        this.project(this.show ? 12 - this.show : 0);
        if (act) {
          if (Math.floor(this.clock * 2) !== Math.floor((this.clock - dt) * 2) && this.clock < 4)
            this.photo();
          if (
            k === 2 &&
            s.keys.has('KeyC') &&
            Math.abs(s.position[2] - this.path[2][2] + 1.2) < 1.3 &&
            Math.abs(s.position[0] - this.path[2][0]) < 1.48
          )
            this.passed = true;
          if (this.clock > 4.65) {
            this.clock = 0;
            this.a.game.ui.toast(l('重拍本段', 'Retake this mark'), 1200);
          }
        }
        const u = act ? Math.min(1, this.clock / 3.2) : 0,
          p = place(this.path[act ? k - 1 : 0], this.path[act ? k : 1], u);
        this.vehicle.position.set(...add(p, 2.32, 0));
        this.actor.position.set(...add(p, -2.65, 0));
        this.actor.rotation.y = act
          ? Math.PI / 2 + Math.min(Math.PI, Math.max(0, this.clock - 3.3) * 2.4)
          : Math.PI / 2;
        this.moving.position.z = this.path[2][2] + Math.sin(t) * 3;
        break;
      }
      case 6: {
        const u = Math.min(1, this.clock / 3);
        const p = this.show
          ? this.path[3]
          : !act
            ? this.path[1]
            : k === 1
              ? add(this.path[1], 1.82 * Math.sin(t * 1.25))
              : place(this.path[k - 1], this.path[k], u);
        const h = this.art.home.t.height(p[0], p[2]);
        const y = Math.max(h, p[1]);
        this.vehicle.position.set(p[0], y, p[2]);
        this.vehicle.rotation.y = this.show ? Math.min(1, (12 - this.show) / 2) * Math.PI : 0;
        this.moving.rotation.y = this.vehicle.rotation.y;
        const switched = k >= 3 || !!this.show;
        this.pad[0].rotation.z = switched ? -0.48 : 0.48;
        this.pad[1].position.x = this.path[2][0] + (switched ? 0.26 : -0.26);
        this.pad[1].material.emissive.setHex(act && this.ready ? 0xf6a227 : 0x051015);
        if (this.ride) s.attachDeck([p[0] + 1.7, y + 0.61, p[2] + 0.76], [0, 1, 0]);
        if (this.ride || this.show) this.actor.position.set(p[0], y + 0.61, p[2]);
        else this.actor.position.set(...add(this.path[0], 0, 0, 2.5));
        break;
      }
      case 7: {
        const u = act ? this.clock / 2.3 : 0,
          p = place(add(this.path[2], 0, 1.8, -3.5), this.path[act ? k : 1], Math.min(1, u));
        this.moving.position.set(...add(p, 0, Math.sin(Math.PI * u) * 2.35 + 0.28));
        this.moving.rotation.z = u * 6.28;
        if (act) {
          if (!s.keys.has('KeyC')) {
            s.velocity[0] *= 1 + dt * 0.53;
            s.velocity[2] *= 1 + dt * 0.53;
          }
          if (u >= 1) {
            if (dist(this.target, s.position) < 1.95 && s.keys.has('KeyC')) this.advance();
            else this.clock = 0;
          }
        }
      }
    }
  }
  private waveRide(dt: number, axis: number) {
    const s = this.s,
      t = this.time;
    this.foam.material.uniforms.sec.value = t;
    if (!this.ride) {
      this.vehicle.position.set(...add(this.path[0], 0, 1.63, -1.23));
      this.vehicle.rotation.z = 1.51;
      return;
    }
    const y = wave(t, this.surfX),
      jump = s.keys.has('Space');
    if (jump && !this.heldJump && y > 0.46) this.boost = 1.25;
    this.heldJump = jump;
    this.boost = Math.max(0, this.boost - dt);
    this.lean += (axis * 5.5 - this.lean) * Math.min(1, dt * 5);
    this.surfX += dt * (3.42 + y + this.boost * 2);
    this.surfZ = Math.max(22, Math.min(38, this.surfZ + dt * this.lean));
    const p: Vec = [this.surfX, y, this.surfZ];
    this.vehicle.position.set(...p);
    this.vehicle.rotation.x = this.lean * 0.055;
    this.vehicle.rotation.z = 0.1 * Math.sin(t * 2);
    s.attachDeck(add(p, 0, 0.15), [0, 1, 0]);
    if (this.surfX >= this.target[0]) {
      if (Math.abs(this.surfZ - this.target[2]) < 2.43) {
        this.advance();
        if (this.step === 4) {
          this.ride = false;
          s.releaseDeck();
          this.a.move(add(this.path[0], 0, 0.25));
        }
      } else {
        this.surfX = this.target[0] - 10;
        this.surfZ = 30;
        this.lean = 0;
        this.a.game.ui.toast(l('回到漏过的浮标前', 'Retry this buoy gate'), 1500);
      }
    }
  }
  suspend() {
    if (this.ride) this.s.releaseDeck();
    this.ride = false;
    this.playing = false;
    this.clock = 0;
    this.passed = false;
    this.a.save.write();
  }
  dispose() {
    if (this.playing) this.suspend();
    if (this.foam) {
      this.foam.geometry.dispose();
      this.foam.material.dispose();
    }
    if (this.film) {
      this.film.material.map.dispose();
      this.film.material.dispose();
    }
    if (this.screen) {
      this.screen.material.dispose();
      this.screen.material = this.wasScreen;
    }
    for (const m of this.frames)
      if (m.material.map) {
        m.material.map.dispose();
        m.material.dispose();
      }
  }
}
