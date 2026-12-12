import { court } from './courts';
/** Assemble bevelled architectural sections and batch static faces by material. */
export function sculpture(T: any, m: any, n: number, crest = 'star', main = true) {
  const base = new T.Group(),
    dial = new T.Group(),
    heart = new T.Group();
  function add(parent, g, mat, x = 0, y = 0, z = 0) {
    const o = new T.Mesh(g, mat);
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  }
  function lathe(profile: number[][], mat) {
    add(
      base,
      new T.LatheGeometry(
        profile.map(([r, y]) => new T.Vector2(r, y)),
        64,
      ),
      mat,
    );
  }
  function arc(parent, r, tube, mat, start = 0, length = Math.PI * 2, z = 0) {
    const o = add(
      parent,
      new T.TorusGeometry(r, tube, 10, Math.max(12, Math.ceil((100 * length) / 6.28)), length),
      mat,
      0,
      0,
      z,
    );
    o.rotation.z = start;
    return o;
  }
  function line(parent, pts: number[][], width, mat) {
    add(
      parent,
      new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), 22, width, 7, false),
      mat,
    );
  }
  function relief(parent, shape, mat, z, depth, bevel = 0.014) {
    return add(
      parent,
      new T.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelSegments: 3,
        bevelSize: bevel,
        bevelThickness: bevel,
        curveSegments: 18,
      }),
      mat,
      0,
      0,
      z,
    );
  }
  function star(parent, x, y, z, h, w, mat) {
    const shape = new T.Shape();
    shape.moveTo(0, h);
    for (const [a, b] of [
      [w * 0.19, h * 0.19],
      [w, 0],
      [w * 0.19, -h * 0.19],
      [0, -h],
      [-w * 0.19, -h * 0.19],
      [-w, 0],
      [-w * 0.19, h * 0.19],
      [0, h],
    ])
      shape.lineTo(a, b);
    const o = relief(parent, shape, mat, z, 0.028, 0.006);
    o.position.x = x;
    o.position.y = y;
    return o;
  }
  // Travertine courses, recessed blue enamel and spun brass mouldings.
  lathe(
    [
      [0, -0.9],
      [1.84, -0.9],
      [1.84, 0.06],
      [1.8, 0.12],
      [1.54, 0.12],
      [1.54, 0.22],
      [1.5, 0.26],
      [1.32, 0.26],
      [1.32, 0.35],
      [1.28, 0.39],
      [0, 0.39],
    ],
    m.ivory,
  );
  lathe(
    [
      [1.52, 0.13],
      [1.56, 0.15],
      [1.56, 0.19],
      [1.52, 0.2],
    ],
    m.gold,
  );
  lathe(
    [
      [0, 0.395],
      [1.22, 0.395],
      [1.25, 0.42],
      [1.23, 0.48],
      [1.11, 0.51],
      [0.86, 0.74],
      [0.8, 1.03],
      [0.87, 1.16],
      [0.95, 1.22],
      [0.93, 1.29],
      [0, 1.29],
    ],
    m.enamel,
  );
  lathe(
    [
      [1.24, 0.44],
      [1.26, 0.455],
      [1.26, 0.48],
      [1.12, 0.525],
      [1.1, 0.52],
    ],
    m.gold,
  );
  lathe(
    [
      [0.84, 0.81],
      [0.835, 0.86],
      [0.817, 0.87],
    ],
    m.rune,
  );
  lathe(
    [
      [0.82, 0.94],
      [0.82, 1.04],
      [0.9, 1.15],
      [0.92, 1.19],
    ],
    m.ivory,
  );
  lathe(
    [
      [0.93, 1.19],
      [0.98, 1.21],
      [0.98, 1.27],
      [0.94, 1.31],
      [0.82, 1.31],
      [0.81, 1.28],
    ],
    m.gold,
  );
  for (const [r, y, w, mat] of [
    [1.69, 0.126, 0.008, m.gold],
    [1.4, 0.266, 0.009, m.gold],
    [0.73, 1.3, 0.018, m.rune],
    [0.57, 1.3, 0.012, m.gold],
  ] as any[]) {
    const o = arc(base, r, w, mat);
    o.position.y = y;
    o.rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < n * 2; i++) {
    const petal = new T.Group();
    base.add(petal);
    petal.rotation.y = (i * Math.PI) / n;
    star(petal, 0, 0.69, 0.951, 0.125, 0.062, m.gold).rotation.x = -0.75;
    const a = add(petal, new T.OctahedronGeometry(0.066), m.rune, 0, 1.32, 0.72);
    a.scale.set(0.75, 0.76, 1.45);
    const pin = add(petal, new T.BoxGeometry(0.023, 0.011, 0.14), m.gold, 0, 0.126, 1.68);
    pin.rotation.y = 0.45;
  }
  // Paired porcelain wings. Curved profiles have real thickness and gold cloisonné seams.
  for (const side of [-1, 1]) {
    const wing = new T.Group();
    base.add(wing);
    wing.scale.x = side;
    const shape = new T.Shape();
    shape.moveTo(0.35, 0.94);
    shape.bezierCurveTo(0.46, 1.8, 1.63, 1.98, 1.77, 3.75);
    shape.bezierCurveTo(2.09, 2.67, 1.63, 1.65, 0.83, 0.95);
    shape.quadraticCurveTo(0.58, 0.81, 0.35, 0.94);
    relief(wing, shape, m.ivory, -0.18, 0.32, 0.045);
    for (const z of [-0.237, 0.197]) {
      line(
        wing,
        [
          [0.39, 0.96, z],
          [0.65, 1.48, z],
          [1.23, 2.06, z],
          [1.61, 2.79, z],
          [1.77, 3.71, z],
        ],
        0.037,
        m.gold,
      );
      line(
        wing,
        [
          [0.77, 0.98, z],
          [1.24, 1.46, z],
          [1.68, 2.16, z],
          [1.87, 2.96, z],
          [1.77, 3.71, z],
        ],
        0.027,
        m.gold,
      );
      line(
        wing,
        [
          [0.71, 1.22, z],
          [1.18, 1.86, z],
          [1.58, 2.45, z],
          [1.76, 3.21, z],
        ],
        0.049,
        m.enamel,
      );
      line(
        wing,
        [
          [0.71, 1.22, z + 0.046 * Math.sign(z)],
          [1.18, 1.86, z + 0.046 * Math.sign(z)],
          [1.58, 2.45, z + 0.046 * Math.sign(z)],
          [1.76, 3.21, z + 0.046 * Math.sign(z)],
        ],
        0.012,
        m.gold,
      );
      star(wing, 1.29, 1.94, z + 0.06 * Math.sign(z), 0.18, 0.083, m.gold).rotation.z = -0.53;
    }
    const plume = new T.Shape();
    plume.moveTo(0.82, 1.05);
    plume.quadraticCurveTo(1.53, 1.46, 2.16, 2.61);
    plume.quadraticCurveTo(2.13, 1.72, 0.82, 1.05);
    relief(wing, plume, m.gold, -0.35, 0.13, 0.028);
    line(
      wing,
      [
        [0.1, 1.32, 0],
        [0.55, 1.58, 0],
        [0.78, 1.97, 0],
        [0.72, 2.28, 0],
      ],
      0.05,
      m.gold,
    );
    star(wing, 0.72, 2.32, 0, 0.19, 0.078, m.gold);
  }
  // Regional finials are modelled on both faces, so their silhouette survives a fly-by.
  for (const side of [-1, 1]) {
    const tip = new T.Group();
    base.add(tip);
    tip.position.set(side * 1.78, 3.7, 0);
    tip.scale.x = side;
    if (crest === 'palace' || crest === 'lantern') {
      for (let i = 0; i < 3; i++) {
        const y = i * 0.12,
          w = 0.19 + i * 0.095;
        line(
          tip,
          [
            [-w, y + 0.12, 0],
            [-w * 0.62, y, 0],
            [0, y - 0.025, 0],
            [w * 0.62, y, 0],
            [w, y + 0.12, 0],
          ],
          0.035,
          m.gold,
        );
        add(tip, new T.BoxGeometry(w, 0.098, 0.18), m.enamel, 0, y + 0.05);
      }
      line(
        tip,
        [
          [0.39, 0.34, 0],
          [0.39, 0.02, 0],
        ],
        0.012,
        m.gold,
      );
      const lamp = add(tip, new T.OctahedronGeometry(0.09), m.rune, 0.39, -0.09);
      lamp.scale.y = 1.67;
      line(
        tip,
        [
          [0.39, -0.23, 0],
          [0.39, -0.5, 0],
        ],
        0.017,
        m.enamel,
      );
      if (crest === 'lantern') arc(tip, 0.15, 0.019, m.gold, 0, Math.PI * 2).position.set(0.39, -0.09, 0);
    } else if (crest === 'lotus' || crest === 'sakura') {
      const flower = new T.Group();
      tip.add(flower);
      flower.position.y = 0.13;
      for (let j = 0; j < 5; j++) {
        const leaf = new T.Group();
        flower.add(leaf);
        leaf.rotation.z = crest === 'lotus' ? (j - 2) * 0.63 : j * Math.PI * 0.4;
        const p = new T.Shape();
        p.moveTo(0, 0);
        p.quadraticCurveTo(-0.16, 0.17, 0, 0.34);
        p.quadraticCurveTo(0.16, 0.17, 0, 0);
        relief(leaf, p, m.gold, -0.042, 0.084, 0.016);
        const inlay = relief(leaf, p, m.enamel, -0.07, 0.14, 0.005);
        inlay.scale.set(0.76, 0.78, 1);
        inlay.position.y = 0.04;
      }
      add(flower, new T.OctahedronGeometry(0.085), m.rune);
    } else if (crest === 'sun') {
      arc(tip, 0.28, 0.029, m.gold).position.y = 0.23;
      add(tip, new T.SphereGeometry(0.18, 18, 12), m.rune, 0, 0.23);
      for (let j = -3; j <= 3; j++) {
        const rod = new T.Group();
        tip.add(rod);
        rod.position.y = 0.23;
        rod.rotation.z = j * 0.38;
        add(rod, new T.ConeGeometry(0.046, 0.18, 5), m.gold, 0, 0.39);
      }
    } else if (crest === 'ice' || crest === 'neon') {
      for (let j = -1; j <= 1; j++) {
        const spire = add(
          tip,
          new T.OctahedronGeometry(0.105),
          j === 0 ? m.gem : m.rune,
          j * 0.16,
          0.12 + Number(!j) * 0.21,
        );
        spire.scale.y = j === 0 ? 4.6 : 2.2;
        spire.rotation.z = -j * 0.31;
      }
      if (crest === 'neon')
        for (const w of [0.37, 0.48])
          line(
            tip,
            [
              [0, -0.27, 0],
              [-w, 0.23, 0],
              [0, 0.9, 0],
              [w, 0.23, 0],
              [0, -0.27, 0],
            ],
            0.014,
            m.enamel,
          );
    } else if (crest === 'meander') {
      line(
        tip,
        [
          [-0.3, 0, 0],
          [-0.3, 0.48, 0],
          [0.25, 0.48, 0],
          [0.25, 0.08, 0],
          [-0.08, 0.08, 0],
          [-0.08, 0.27, 0],
          [0.06, 0.27, 0],
        ],
        0.044,
        m.gold,
      );
    }
  }
  // Armillary dial, with open quadrants, minute marks and a compass rose.
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    arc(dial, 1.42, 0.045, m.gold, a + 0.11, Math.PI / 2 - 0.22);
    arc(dial, 1.48, 0.013, m.rune, a + 0.19, Math.PI / 2 - 0.38);
    arc(dial, 1.29, 0.018, m.gold, a + 0.08, Math.PI / 2 - 0.16);
    const arm = new T.Group();
    dial.add(arm);
    arm.rotation.z = a;
    star(arm, 0, 1.42, 0, 0.35, 0.13, m.gold);
    star(arm, 0, 1.42, 0.046, 0.21, 0.065, m.rune);
    for (let i = 1; i < 16; i++) {
      const angle = (i * Math.PI) / 32,
        r = 1.37,
        h = i % 4 === 0 ? 0.105 : 0.045;
      const tick = add(arm, new T.BoxGeometry(0.014, h, 0.019), m.gold, r * Math.sin(angle), r * Math.cos(angle));
      tick.rotation.z = -angle;
    }
  }
  star(base, 0, 6.03, 0, 0.55, 0.24, m.gold);
  star(base, 0, 6.03, 0.05, 0.36, 0.12, m.enamel);
  for (const side of [-1, 1])
    line(
      base,
      [
        [0, 5.83, 0],
        [side * 0.3, 5.7, 0],
        [side * 0.6, 5.71, 0],
        [side * 0.79, 5.85, 0],
      ],
      0.019,
      m.gold,
    );
  // Long, asymmetric brilliant cut with alternating crown and pavilion facets.
  const tiers = [
      [-1.19, 0.015, 0],
      [-0.36, 0.49, 0.29],
      [0.24, 0.64, 0],
      [0.58, 0.42, 0.29],
      [1.22, 0.013, 0],
    ],
    verts: number[] = [];
  const pt = (j, i) => {
    const [y, r, a] = tiers[j],
      b = a + (i * Math.PI) / 4;
    return [Math.cos(b) * r, y, Math.sin(b) * r];
  };
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 8; i++) {
      const a = pt(j, i),
        b = pt(j + 1, i),
        c = pt(j + 1, i + 1),
        d = pt(j, i + 1);
      verts.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  g.computeVertexNormals();
  add(heart, g, m.gem);
  const orbit = arc(heart, 0.89, 0.016, m.gold);
  orbit.rotation.x = 1.07;
  orbit.rotation.y = 0.42;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const o = add(orbit, new T.OctahedronGeometry(0.08), m.rune, 0.89 * Math.cos(a), 0.89 * Math.sin(a));
    o.scale.y = 1.8;
  }
  function batch(group) {
    group.updateMatrixWorld(true);
    const batches = new Map<any, { p: number[]; n: number[] }>();
    group.traverse((o) => {
      if (!o.geometry) return;
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(o.matrixWorld);
      const b = batches.get(o.material) ?? { p: [], n: [] },
        p = g.attributes.position.array,
        n = g.attributes.normal.array;
      for (let j = 0; j < p.length; j += 9)
        for (const k of o.matrixWorld.determinant() < 0 ? [0, 6, 3] : [0, 3, 6])
          for (let h = 0; h < 3; h++) {
            b.p.push(p[j + k + h]);
            b.n.push(n[j + k + h]);
          }
      batches.set(o.material, b);
      g.dispose();
      o.geometry.dispose();
    });
    group.clear();
    for (const [mat, b] of batches) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3));
      add(group, g, mat);
    }
  }
  court(T, base, m, main);
  batch(base);
  batch(dial);
  batch(heart);
  return { base, dial, heart };
}
