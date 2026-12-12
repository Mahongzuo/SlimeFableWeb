import { floor, speciality } from './trim';
import type { Box, Vec } from '../../slime/types';
import type { DistrictHome } from '../gameplay/home';
import { offset } from './layout';
import { books, say } from './stories';

const palettes = [
  ['#842f21', '#e4ab51', '#424752', '#dad0bb', '#25615b'],
  ['#643d37', '#e3b96a', '#283950', '#d7c7ad', '#336879'],
  ['#894232', '#e49c36', '#37554b', '#ffe3ac', '#428456'],
  ['#702238', '#ecad49', '#28314c', '#f2ddba', '#af3435'],
  ['#486057', '#c1ad77', '#415360', '#e4e2d0', '#259a92'],
  ['#533f32', '#d7aa5b', '#435554', '#eee3c7', '#56887a'],
  ['#8d4226', '#ff9e35', '#423a37', '#c99465', '#bf3020'],
  ['#186172', '#ed9650', '#395766', '#f2f3df', '#49afbd'],
];
// One batch per primitive and room. Keep the silhouette when hiding the small trim at distance.
export class Workshop {
  root: any;
  fine: any;
  lamps: any;
  sign: any;
  inside: any;
  batches = new Map<any, any[]>();
  constructor(
    public art: Street,
    public at: Vec,
    public j: number,
  ) {
    const T = art.T;
    this.root = new T.Group();
    this.root.position.set(...at);
    art.root.add(this.root);
    this.fine = new T.Group();
    this.root.add(this.fine);
    this.inside = new T.Group();
    this.root.add(this.inside);
    this.lamps = new T.Group();
    this.root.add(this.lamps);
  }
  part(
    kind: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    rx = 0,
    ry = 0,
    rz = 0,
    group = this.root,
  ) {
    const key = kind + group.id;
    if (!this.batches.has(key)) this.batches.set(key, []);
    const o = this.art.tmp;
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, rz);
    o.scale.set(w, h, d);
    o.updateMatrix();
    this.batches.get(key)!.push({ matrix: o.matrix.clone(), color, group, kind });
  }
  solid(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    name = 'wall',
    group = this.root,
  ) {
    this.part('box', x, y, z, w, h, d, color, 0, 0, 0, group);
    this.art.boxes.push({
      name: 'street ' + name,
      min: offset(this.at, x - w / 2, y - h / 2, z - d / 2),
      max: offset(this.at, x + w / 2, y + h / 2, z + d / 2),
      camera: true,
    });
  }
  flush() {
    const { T, geo, mat, glow } = this.art;
    for (const list of this.batches.values()) {
      const { kind, group } = list[0],
        m = new T.InstancedMesh(geo[kind], group === this.lamps ? glow : mat, list.length);
      list.forEach(({ matrix, color }, i) => {
        m.setMatrixAt(i, matrix);
        m.setColorAt(i, new T.Color(color).multiplyScalar(0.97 + 0.06 * Math.sin(i * 43)));
      });
      group.add(m);
    }
    this.batches.clear();
  }
  build() {
    const { i, T, home } = this.art,
      j = this.j,
      [wood, gold, tile, plaster, accent] = palettes[i],
      modern = i === 7,
      west = i === 1,
      b = this.part.bind(this, 'box'),
      fine = (x, y, z, w, h, d, c, rz = 0) => b(x, y, z, w, h, d, c, 0, 0, rz, this.fine),
      round = this.part.bind(this, 'round'),
      pot = this.part.bind(this, 'pot'),
      solid = this.solid.bind(this);
    const [xx, yy, zz] = this.at,
      stone = '#837970',
      dark = '#30242a',
      oak = '#b07646',
      paper = '#ffe3a1';
    floor(this, wood, accent);
    for (let side of [-1, 1]) {
      for (let x of [-6, -3, 0, 3, 6]) {
        const ground = home.t.height(xx + x, zz + side * 4.5),
          h = yy - ground - 0.26;
        if (h > 0.06) {
          b(x, -0.29 - h / 2, side * 4.5, 0.44, h, 0.44, wood);
          if (h > 2.7)
            for (let u = 0.8; u < h - 0.8; u += 3.2) {
              b(x, -u, side * 4.5, 2.98, 0.21, 0.54, wood);
              if (x < 6 && u + 2.1 < h) b(x + 1.5, -u - 1, side * 4.5, 3.64, 0.17, 0.18, oak, 0, 0, -0.62);
            }
        }
      }
      // Open front and rear passages with inset lattices and window sills.
      solid(side * 5, 1.89, 0, 0.24, 3.78, 7.6, plaster);
      for (let f of [-1, 1]) {
        const z = f * 3.69;
        solid(side * 3.35, 0.43, z, 3.04, 0.86, 0.22, plaster);
        solid(side * 3.35, 3.23, z, 3.04, 1.1, 0.22, wood);
        b(side * 3.35, 0.904, z, 3.08, 0.088, 0.46, stone);
        for (let k of [1.68, 4.82]) {
          solid(side * k, 1.89, z, 0.26, 3.78, 0.29, wood, 'post');
          b(side * k, 0.195, z, 0.39, 0.39, 0.43, stone);
          b(side * k, 2.94, z, 0.4, 0.22, 0.42, gold);
        }
        for (let k = 0; k < 9; k++) {
          const x = side * (1.94 + k * 0.35);
          fine(x, 1.82, z, 0.042, 1.75, 0.08, wood);
          if (k % 2 === 0)
            for (let v of [-1, 1]) fine(x + v * 0.14, 2.32, z + 0.065, 0.04, 0.43, 0.045, accent, v * 0.79);
        }
        for (let y of [1.26, 2.14, 2.56]) fine(side * 3.35, y, z, 3.06, 0.055, 0.12, wood);
        b(side * 3.35, 1.8, z - f * 0.12, 2.94, 1.64, 0.035, west || modern ? '#497586' : paper, 0, 0, 0, this.lamps);
        if (!modern) for (let y of [3.12, 3.42]) b(side * 3.32, y, z + f * 0.15, 2.8, 0.047, 0.075, gold);
      }
      // Tables, stools, display bowls and a high shelf. A clear two-metre aisle remains.
      solid(side * 3.2, 0.84, 0.1, 1.65, 0.14, 4, oak, 'counter');
      for (let q of [-1, 1]) {
        b(side * 3.2, 0.39, 0.1 + q * 1.64, 1.44, 0.78, 0.13, wood);
        pot(side * 1.98, 0.26, 0.1 + q * 1.16, 0.59, 0.52, 0.59, wood);
        pot(side * 1.98, 0.54, 0.1 + q * 1.16, 0.71, 0.07, 0.71, accent);
        for (let k = 0; k < 3; k++) {
          const z = q * (0.36 + k * 0.53);
          pot(side * 3.22, 0.98, z, 0.43, 0.14, 0.43, j === 1 ? oak : plaster);
          if (i === 2 || i === 6)
            for (let s = -1; s <= 1; s++)
              round(side * 3.22 + s * 0.104, 1.085, z, 0.112, 0.106, 0.127, s === 1 ? gold : paper);
          else {
            fine(side * 3.24, 1.095, z, 0.21, 0.1, 0.18, accent);
            fine(side * 3.36, 1.147, z, 0.025, 0.23, 0.03, dark, 0.26);
          }
        }
      }
      for (let y of [1.6, 2.36]) {
        b(side * 4.57, y, 0, 0.62, 0.085, 5, wood);
        for (let k = 0; k < 13; k++)
          pot(side * 4.6, y + 0.22, -2.2 + k * 0.36, 0.24, 0.35, 0.24, [accent, plaster, gold][k % 3]);
      }
      for (let n = 0; n < 3; n++) {
        const x = side * (2.1 + n * 1.1);
        b(x, 3.25, 4.26, 0.038, 0.8, 0.038, dark);
        round(x, 2.72, 4.26, 0.51, 0.63, 0.51, n === 1 ? gold : accent, 0, 0, 0, this.lamps);
        for (let y of [2.42, 3.02]) pot(x, y, 4.26, 0.26, 0.085, 0.26, wood);
        fine(x, 2.25, 4.26, 0.045, 0.29, 0.045, gold);
      }
    }
    // Roof is also a terrace accessible on foot. Sloped eaves sit outside its walking line.
    solid(0, 3.91, 0, 10.42, 0.26, 8.14, tile, 'terrace', this.inside);
    for (let f of [-1, 1]) {
      if (modern || west || i === 2) {
        b(0, 3.68, 4.6 * f, 11.3, 0.25, 1.05, plaster);
        b(0, 3.68, 5.15 * f, 11.35, 0.24, 0.05, accent);
        for (let k = -12; k <= 12; k++) b(k * 0.42, 3.53, f * 4.56, 0.412, 0.05, 0.92, k % 2 ? wood : gold);
      } else {
        b(0, 3.74, f * 4.5, 11.52, 0.16, 0.98, tile, f * 0.36);
        for (let n = -28; n <= 28; n++) {
          const lift = Math.max(0, Math.abs(n) - 21) ** 2 * 0.008;
          pot(n * 0.2, 3.85 + lift, f * 4.49, 0.157, 1.09, 0.155, tile, Math.PI / 2 + f * (0.38 - lift * 0.8));
          fine(n * 0.2, 3.61 + lift, f * 5, 0.142, 0.14, 0.1, n % 4 ? stone : gold);
        }
      }
    }
    for (let k = 0; k < 16; k++) {
      const y = (4.04 * (k + 1)) / 16;
      solid(6.28, y / 2, 4.18 - k * 0.47, 1.92, y, 0.47, stone, 'stair');
      fine(6.28, y - 0.048, 4.422 - k * 0.47, 1.91, 0.055, 0.022, gold);
      if (k % 3 === 0) b(7.16, y + 0.46, 4.18 - k * 0.47, 0.105, 0.92, 0.105, wood);
    }
    b(7.16, 3.05, 0.65, 0.14, 0.13, 8.26, wood, 0.493);
    solid(6.28, 3.91, -3.69, 1.92, 0.26, 1.17, tile, 'landing');
    solid(5.265, 3.91, -3.56, 0.11, 0.26, 0.92, tile, 'join');
    for (let k = -5; k <= 5; k++) b(k, 4.47, -3.89, 0.105, 0.86, 0.105, wood);
    b(0, 4.94, -3.89, 10.14, 0.105, 0.15, wood);
    // Roof furniture and the city's own craft.
    for (let q of [-1, 1]) {
      const x = q * 3.94;
      pot(x, 4.32, -2.94, 0.88, 0.56, 0.88, stone);
      for (let n = 0; n < 8; n++)
        round(
          x + 0.21 * Math.sin(n),
          4.84,
          -2.94 + 0.19 * Math.cos(n),
          0.18,
          0.93,
          0.21,
          n % 2 ? accent : '#517951',
          0.64 * Math.cos(n),
          0,
          0.59 * Math.sin(n),
        );
    }
    if (modern || i === 6) {
      for (let x of [-3, 3]) b(x, 5.54, -2.18, 0.17, 3, 0.17, wood);
      for (let n = 0; n < 14; n++) b(n * 0.49 - 3.18, 7.06, -2.18, 0.29, 0.16, 2.28, modern ? plaster : wood);
      for (let y of [1.4, 2.4]) b(-5.28, y, 0, 0.16, 0.16, 7.42, modern ? accent : stone);
    } else if (west || i === 2) {
      for (let x of [-4, 4]) {
        b(x, 5, -2, 0.09, 1.92, 0.09, wood);
        b(x, 5.92, -2, 0.28, 0.17, 0.28, gold);
      }
      b(0, 5.76, -2, 8, 0.034, 0.036, wood);
      for (let n = 0; n < 9; n++)
        b(-3.33 + n * 0.82, 5.32, -2, 0.68, 0.9, 0.052, [plaster, accent, gold][n % 3], 0, 0, 0.045 * Math.sin(n));
    } else if (j !== 1) {
      for (let x of [-3.42, 3.42]) b(x, 5.16, -2, 0.21, 2.24, 0.21, wood);
      for (let f of [-1, 1]) {
        b(0, 6.42, -2 + f * 0.91, 8.29, 0.19, 2.04, tile, 0.37 * f);
        for (let n = -20; n <= 20; n++)
          pot(n * 0.2, 6.56, -2 + f * 0.91, 0.118, 2.09, 0.118, tile, Math.PI / 2 + f * 0.37);
      }
      b(0, 6.92, -2, 8.47, 0.18, 0.23, gold);
    }
    // Distinctive street props.
    for (let n = 0; n < 4; n++) {
      const x = -6.29,
        z = -3.1 + n * 1.24;
      b(x, 0.4, z, 1.13, 0.8, 1.1, oak);
      for (let y of [0.16, 0.68]) b(x, y, z, 1.16, 0.08, 1.13, wood);
      for (let k = 0; k < 6; k++)
        round(x + 0.27 * Math.cos(k), 0.9, z + 0.27 * Math.sin(k), 0.32, 0.35, 0.32, n % 2 ? gold : accent);
    }
    if ((i === 0 || i === 7) && j !== 0) {
      for (const x of [-4.56, -3.22]) {
        this.part('wheel', x, 0.48, 5, 0.88, 0.88, 0.88, dark);
        for (let n = 0; n < 6; n++) fine(x, 0.48, 5, 0.025, 0.84, 0.022, stone, n * 0.524);
      }
      for (let f of [-1, 1]) b(-3.89 + 0.37 * f, 0.73, 5, 0.11, 1.02, 0.09, accent, 0, 0, f * 0.88);
      b(-3.8, 1.04, 5, 1.18, 0.075, 0.08, wood);
    }
    if (i === 3 && j === 2) solid(-0.13, 1.51, 3.65, 3.36, 2.28, 0.22, plaster, 'paper rack');
    if (i === 6 && j === 0) pot(-3.2, 1.21, 0, 1.1, 0.49, 1.1, '#bd5a36');
    if (i === 5 || i === 4 || i === 2) {
      for (let f of [-1, 1]) {
        const x = f * 6.44,
          z = -5.02;
        pot(x, 2.91, z, 0.38, 5.82, 0.38, wood);
        for (let n = 0; n < 11; n++) {
          const u = Math.sin(n * 2.4),
            v = Math.cos(n * 2.4);
          round(
            x + u * 1.48,
            5.91 + 0.48 * Math.sin(n),
            z + v * 1.47,
            2.35,
            1.72,
            2.27,
            n % 2 ? '#73924b' : '#48683e',
          );
          if (i !== 2)
            for (let m = 0; m < 4; m++)
              round(
                x + u * (1.86 + m * 0.21),
                4.15,
                z + v * (1.86 + m * 0.21),
                0.113,
                2.1 + 0.9 * Math.sin(n + m),
                0.118,
                '#95ae53',
                -0.1 * v,
                0,
                0.14 * u,
              );
        }
      }
    }
    b(0, 3.13, 3.86, 3.05, 0.85, 0.21, wood);
    this.sign = this.art.label(say(books[i].rooms[j]), 3, 0.76, accent);
    this.sign.position.set(0, 3.13, 3.98);
    this.root.add(this.sign);
    speciality(this, wood, gold, tile, plaster, accent);
    this.flush();
  }
}

export class Street {
  T: any;
  root: any;
  mat: any;
  glow: any;
  tmp: any;
  geo: any;
  boxes: Box[] = [];
  shops: Workshop[] = [];
  i: number;
  constructor(
    public home: DistrictHome,
    rooms: Vec[],
  ) {
    this.i = home.t.r.i;
    const T = (this.T = home.a.ctx.THREE);
    this.root = new T.Group();
    home.scene.add(this.root);
    this.tmp = new T.Object3D();
    this.geo = {
      box: new T.BoxGeometry(),
      pot: new T.CylinderGeometry(0.5, 0.43, 1, 12),
      round: new T.SphereGeometry(0.5, 10, 7),
      wheel: new T.TorusGeometry(0.48, 0.038, 5, 20),
      cone: new T.ConeGeometry(0.5, 1, 8),
    };
    this.mat = new T.MeshStandardMaterial({ roughness: 0.8 });
    this.glow = new T.MeshBasicMaterial({ color: 0xffffff });
    this.shops = rooms.map((p, j) => {
      const shop = new Workshop(this, p, j);
      shop.build();
      return shop;
    });
  }
  label(text: string, w: number, h: number, col: string) {
    const T = this.T,
      c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = col;
    g.fillRect(0, 0, 512, 128);
    g.fillStyle = '#251d22ad';
    g.fillRect(0, 0, 512, 128);
    g.strokeStyle = '#efc279';
    g.lineWidth = 3;
    g.strokeRect(6, 6, 500, 116);
    g.strokeRect(13, 13, 486, 102);
    g.textAlign = 'center';
    g.fillStyle = '#fff1c6';
    g.font = 'bold 60px serif';
    g.fillText(text, 256, 84, 444);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, side: T.DoubleSide }));
  }
  model(p: Vec, draw: (q: Workshop) => void) {
    const q = new Workshop(this, p, 0);
    draw(q);
    q.flush();
    return q.root;
  }
  readonly people: any[] = [];
  private cast = 0;
  person(p: Vec, coat: string, granny = false) {
    const id = this.cast++;
    const root = this.model(p, (q) => {
      if (granny) {
        q.part('box', 0, 1.12, -0.24, 0.38, 0.47, 0.22, '#703a20');
        q.part('box', 0, 1.23, -0.24, 0.39, 0.035, 0.23, '#d09b40');
      }
    });
    const geo = this.home.a.stage.world.models.person(
      granny || id % 2 ? 'woman' : 'man', granny ? 131 : 3100 + this.i * 31 + id, coat,
      granny ? 'granny' : 'guest', [0,10,70,110,100,100,30,90][this.i] + id % 10,
    );
    const mat = new this.T.MeshStandardMaterial({ vertexColors: true });
    const mesh = new this.T.Mesh(geo, mat);
    mesh.rotation.y = -Math.PI / 2;
    root.add(mesh);
    this.people.push(root);
    if (!granny) {
      // Follow the route animation's actual distance, including reversals and pauses.
      let x = p[0], z = p[2], phase = id;
      const step = { value: 0 };
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.stride = step;
        shader.vertexShader = 'attribute vec4 aColor; uniform float stride;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>', `
          #include <begin_vertex>
          float b = aColor.a;
          if (b >= 2. && b <= 9.) {
            float hip = b < 6. ? 1.4 : .92;
            float a = stride * ((b < 4. || (b >= 8.)) ? -1. : 1.);
            transformed.xy = mat2(cos(a),sin(a),-sin(a),cos(a)) * (position.xy-vec2(0.,hip)) + vec2(0.,hip);
          }`);
      };
      mesh.onBeforeRender = () => {
        const d = Math.hypot(root.position.x-x, root.position.z-z);
        x = root.position.x; z = root.position.z;
        if (d > 0.0001 && d < 1) {
          phase += d * 4.7;
          step.value = Math.sin(phase) * .34;
        } else if (d === 0) step.value *= .82;
      };
    }
    return root;
  }
  update(p: Vec, night: number) {
    this.glow.color.setScalar(1 + night * 3.5);
    this.mat.color.setScalar(1.23 + night * 1.22);
    for (const s of this.shops) {
      const dx = p[0] - s.at[0],
        dz = p[2] - s.at[2],
        d = dx * dx + dz * dz;
      s.root.visible = d < 230 * 230;
      s.fine.visible = d < 64 * 64;
      s.inside.visible = !(Math.abs(dx) < 5 && Math.abs(dz) < 4 && p[1] < s.at[1] + 3.45);
    }
  }
  dispose() {
    this.root.removeFromParent();
    const resources = new Set<any>([this.mat, this.glow, ...Object.values(this.geo)]);
    this.root.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
      if (o.material) {
        resources.add(o.geometry);
        resources.add(o.material);
        if (o.material.map) resources.add(o.material.map);
      }
    });
    for (const q of resources) q.dispose();
  }
}
