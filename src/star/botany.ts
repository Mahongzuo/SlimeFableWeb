import * as T from 'three';
import { align, PlanetSurface, random, V, Y } from './world';

// Keep trunk anchors and collision footprints. Young trees frame the two dock sightlines.
export function crownSize(f: { id: string; size: number }) {
  const near = f.id.endsWith('-grove--6'),
    far = f.id.endsWith('-grove--13');
  return f.size * (near ? 0.32 : far ? 0.67 : 1);
}

// Folded, two-sided brush shapes. Batch all copies of a species into a single draw.
class Sprig {
  xyz: number[] = [];
  rgb: number[] = [];
  tri(a: T.Vector3, b: T.Vector3, c: T.Vector3, color: number) {
    const tint = new T.Color(color);
    this.xyz.push(...a.toArray(), ...b.toArray(), ...c.toArray());
    for (const k of [0.76, 1, 1.12]) this.rgb.push(tint.r * k, tint.g * k, tint.b * k);
  }
  blade(base: T.Vector3, tip: T.Vector3, width: number, angle: number, color: number) {
    const mid = base.clone().lerp(tip, 0.54),
      side = new V(Math.cos(angle) * width, 0, Math.sin(angle) * width);
    const left = mid.clone().sub(side),
      right = mid.clone().add(side);
    this.tri(base, left, tip, color);
    this.tri(base, tip, right, color);
  }
  plant(root: T.Group, rows: T.Matrix4[], name: string) {
    if (!rows.length || !this.xyz.length) return;
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3));
    geo.computeVertexNormals();
    const mat = new T.MeshStandardMaterial({ side: T.DoubleSide, vertexColors: true, roughness: 0.85 });
    const mesh = new T.InstancedMesh(geo, mat, rows.length);
    rows.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.name = name;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    root.add(mesh);
  }
}
function spray(id: string) {
  const s = new Sprig(),
    rng = random(417);
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4,
      r = 0.22 + 0.13 * rng(),
      x = r * Math.cos(a),
      z = r * Math.sin(a);
    const base = new V(x, 0.56 + rng() * 0.16, z);
    if (id === 'wisteria') {
      let prev = base;
      for (let j = 0; j < 6; j++) {
        const tip = prev.clone().add(new V(0.008 * Math.sin(j + a), -0.033 - 0.018 * rng(), 0.004));
        s.blade(prev, tip, 0.022 - j * 0.003, a + j * 0.8, [0x6750a9, 0xa57cde, 0xe5befc][Math.floor(j / 2)]);
        prev = tip;
      }
    } else if (id === 'ginkgo') {
      for (let j = 0; j < 4; j++) {
        const edge = (k: number) =>
          base
            .clone()
            .add(
              new V(
                0.045 * Math.cos(a) - k * 0.018 * Math.sin(a),
                -0.028 + 0.009 * Math.cos(k),
                0.045 * Math.sin(a) + k * 0.018 * Math.cos(a),
              ),
            );
        s.tri(base, edge(j - 2), edge(j - 1), i % 3 ? 0xffc441 : 0xffe785);
      }
    } else {
      for (let j = 0; j < 5; j++) {
        const b = j * 1.257;
        s.blade(
          base,
          base.clone().add(new V(0.024 * Math.cos(b), 0.018 * Math.sin(b), 0.018 * Math.sin(b))),
          0.012,
          b + 0.5,
          i % 2 ? 0xffc4da : 0xffe6dc,
        );
      }
    }
  }
  return s;
}

export function botanicalDetails(root: T.Group, g: PlanetSurface) {
  const id = g.p.id,
    rng = random(g.p.seed + 811),
    rows: T.Matrix4[] = [];
  const place = (n: T.Vector3, k: number) =>
    rows.push(
      new T.Matrix4().compose(
        g.point(n, g.height(n) - 0.025),
        align(n).multiply(new T.Quaternion().setFromAxisAngle(Y, rng() * 6.28)),
        new V(k, k, k),
      ),
    );
  if (['wisteria', 'ginkgo', 'sakura'].includes(id)) {
    // Rotationally distributed sprays follow the local up vector even on the far hemisphere.
    for (const f of g.trees) place(f.n, crownSize(f));
    spray(id).plant(root, rows, 'Blossom sprays');
    rows.length = 0;
    const litter = new Sprig();
    for (let j = 0; j < 5; j++) {
      const a = j * 1.26;
      litter.tri(
        new V(0, 0.055, 0),
        new V(0.11 * Math.cos(a), 0.073, 0.11 * Math.sin(a)),
        new V(0.11 * Math.cos(a + 0.94), 0.061, 0.11 * Math.sin(a + 0.94)),
        id === 'ginkgo' ? 0xffb631 : id === 'sakura' ? 0xffcad7 : 0xbd90d8,
      );
    }
    for (const f of g.trees)
      for (let j = 0; j < 12; j++) {
        const n = g.at((rng() - 0.5) * f.size * 0.84, (rng() - 0.5) * f.size * 0.84).applyQuaternion(align(f.n));
        if (g.height(n) > 0.45) place(n, 0.75 + rng() * 0.55);
      }
    litter.plant(root, rows, 'Fallen petals');
    return;
  }
  if (!['daisy', 'sun', 'wheat', 'honey', 'coral'].includes(id)) return;
  const s = new Sprig(),
    reef = id === 'coral',
    flower = id === 'daisy' || id === 'sun';
  if (reef) {
    for (let j = 0; j < 10; j++) {
      const a = j * 2.4,
        top = new V(0.4 * Math.cos(a), 0.27 + rng() * 0.46, 0.4 * Math.sin(a)),
        color = [0xfa7368, 0xffb580, 0xd2658c][j % 3];
      s.blade(new V(), top, 0.08, a + 1, color);
      s.blade(top.clone().multiplyScalar(0.5), top.clone().add(new V(0.13, -0.04, 0.08)), 0.045, a, color);
    }
  } else {
    const h = flower ? 0.43 : 0.74;
    s.blade(new V(), new V(0.04, h, 0), 0.015, 0, 0x78844b);
    s.blade(new V(), new V(0.04, h, 0), 0.012, 1.57, 0x78844b);
    if (flower) {
      for (let j = 0; j < 10; j++) {
        const a = j * 0.628;
        s.blade(
          new V(0.04, h, 0),
          new V(0.04 + 0.13 * Math.cos(a), h + 0.035, 0.13 * Math.sin(a)),
          0.034,
          a + 1.57,
          id === 'sun' ? 0xffc841 : 0xfffaea,
        );
        s.tri(
          new V(0.04, h + 0.03, 0),
          new V(0.04 + 0.046 * Math.cos(a), h + 0.016, 0.046 * Math.sin(a)),
          new V(0.04 + 0.046 * Math.cos(a + 0.63), h + 0.016, 0.046 * Math.sin(a + 0.63)),
          id === 'sun' ? 0x884521 : 0xffb52e,
        );
      }
    } else {
      for (let j = 0; j < 14; j++) {
        const a = j * 2.4,
          y = h - 0.22 + j * 0.016;
        s.blade(
          new V(0.04, y, 0),
          new V(0.04 + 0.049 * Math.cos(a), y + 0.094, 0.049 * Math.sin(a)),
          0.022,
          a + 1.57,
          id === 'wheat' ? (j % 2 ? 0xffda78 : 0xd6993b) : j % 2 ? 0x8752ba : 0xd19cf7,
        );
      }
    }
  }
  for (let i = 0; i < (reef ? 3600 : 2100); i++) {
    const x = (rng() - 0.5) * 43,
      z = (rng() - 0.58) * 40,
      n = g.at(x, z),
      h = g.height(n);
    if (reef ? h < -0.48 || h > 0.18 : h < 1 || Math.abs(x) < 1.6 || g.blocked(n)) continue;
    if (!reef && (flower ? Math.sin(x * 1.55) + Math.cos(z * 1.21) < 0.48 : Math.cos(x * 3.3 + z * 0.55) < -0.12))
      continue;
    place(n, (reef ? 1.25 : 1) * (0.78 + rng() * 0.54));
  }
  s.plant(root, rows, 'Local flora');
}
