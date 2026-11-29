function islandArchitecture({ type, put, balRun, paint, gH }) {
  const occupied = [],
    gardens = [], doors = [], cache = new Map(),
    riverBridges = [],
    mesh = new MB();
  function place(name, x, y, z, yaw = 0, scale = 1) {
    const spec = typeof name === 'string' ? HALLS[name] : name;
    if (!cache.has(spec)) {
      const solids = [];
      const make = spec.kind ? housingModel : hallModel;
      const near = make(spec, false, solids), far = make(spec, true);
      cache.set(spec, { ty: type([near, far], K.SOLID, spec.width > 40 ? 260 : 95, 1e9, 1e9), solids });
    }
    const { ty, solids } = cache.get(spec);
    put(ty, x, y, z, scale, qYaw(yaw));
    addStructure(x, y, z, yaw, scale, solids);
    occupied.push([x, z, (hypot(spec.width, spec.depth) * scale) / 2 + 1]);
  }
  // Royal bridge, simple radial crossings and two district bridges.
  function crossing(ax, az, bx, bz, hw, ya, yb, hump, arches, floor, style) {
    const b = bridge(mesh, ax, az, bx, bz, hw, ya, yb, hump, arches, floor);
    const at = (u, v) => [ax + b.ux * u + b.vx * v, b.top(u) + 0.32, az + b.uz * u + b.vz * v];
    for (const sd of [-1, 1]) {
      const n = max(2, round(b.L / 6));
      for (let i = 0; i < n; i++)
        balRun(at((b.L * i) / n, sd * (hw - 0.16)), at((b.L * (i + 1)) / n, sd * (hw - 0.16)));
    }
    if (style) riverBridges.push({ style, ax, az, bx, bz, hw, b });
    return b;
  }
  // A rectangular enclosure with three courts, a riverside customs quarter and a garden lake.
  function block(x, y, z, w, h, d, mat, solid = true) {
    mesh.mat = mat;
    mesh.box(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2);
    if (solid) addStructure(x, y, z, 0, 1, [{ x: 0, z: 0, hx: w / 2, hz: d / 2, bottom: 0, top: h }]);
  }
  function wall(x, z, length, alongZ, height = 6.5, thick = 4.6) {
    for (const [dy, h, width, mat] of [
      [0, 1.3, thick + 0.32, M.ASHLAR],
      [1.3, height - 1.3, thick, M.RED],
      [height, 0.38, thick + 0.48, M.SLATE],
      [height + 0.38, 0.2, thick + 0.2, M.SLATE],
    ]) {
      block(x, LAND + dy, z, alongZ ? width : length, h, alongZ ? length : width, mat, false);
    }
    addStructure(x, LAND, z, 0, 1, [
      {
        x: 0,
        z: 0,
        hx: (alongZ ? thick + 0.48 : length) / 2,
        hz: (alongZ ? length : thick + 0.48) / 2,
        bottom: 0,
        top: height + 0.58,
      },
    ]);
  }
  // Gatehouse: a vaulted masonry podium. The soffit sampled for collision is
  // the same polygonal arch that is drawn between the front and back facades.
  function gatehouse(x, z, yaw, major = false) {
    const width = major ? 52 : 27,
      depth = major ? 14 : 10,
      h = major ? 10.2 : 8.2;
    const holes = major
        ? [
            [-15, 3.3],
            [0, 5.3],
            [15, 3.3],
          ]
        : [[0, 4.3]],
      shapes = [];
    mesh.fr = [x, LAND, z, cos(yaw), sin(yaw), 1];
    function pier(a, b) {
      if (b <= a) return;
      for (const [y0, y1, mat] of [
        [0, 1.35, M.ASHLAR],
        [1.35, h - 0.45, M.RED],
        [h - 0.45, h, M.TRIM],
      ]) {
        mesh.mat = mat;
        mesh.box(a, y0, -depth / 2, b, y1, depth / 2);
      }
      shapes.push({ x: (a + b) / 2, z: 0, hx: (b - a) / 2, hz: depth / 2, bottom: 0, top: h });
    }
    let left = -width / 2;
    for (const [cx, r] of holes) {
      pier(left, cx - r);
      const spring = 2.4;
      const points = Array.from({ length: 25 }, (_, i) => {
        const a = (PI * i) / 24;
        return [-cos(a) * r, spring + r * sin(a)];
      });
      for (let i = 1; i < points.length; i++) {
        const [u, lo] = points[i - 1],
          [v, hi] = points[i],
          a = cx + u,
          b = cx + v;
        mesh.mat = M.ASHLAR;
        mesh.poly(
          [
            [a, lo, -depth / 2],
            [b, hi, -depth / 2],
            [b, hi, depth / 2],
            [a, lo, depth / 2],
          ],
          [hi - lo, u - v, 0],
        );
        for (const s of [-1, 1]) {
          const Z = (s * depth) / 2;
          mesh.mat = M.TRIM;
          mesh.poly(
            [
              [a, lo, Z],
              [b, hi, Z],
              [b, hi + 0.55, Z],
              [a, lo + 0.55, Z],
            ],
            [0, 0, s],
          );
          mesh.mat = M.RED;
          mesh.poly(
            [
              [a, lo + 0.55, Z],
              [b, hi + 0.55, Z],
              [b, h, Z],
              [a, h, Z],
            ],
            [0, 0, s],
          );
        }
        const span = v - u;
        shapes.push({
          x: (a + b) / 2,
          z: 0,
          hx: span / 2,
          hz: depth / 2,
          section: (t) => mix(lo, hi, t / span),
          deck: () => h,
        });
      }
      mesh.mat = M.TRIM;
      mesh.poly(
        [
          [cx - r, h, -depth / 2],
          [cx + r, h, -depth / 2],
          [cx + r, h, depth / 2],
          [cx - r, h, depth / 2],
        ],
        [0, 1, 0],
      );
      left = cx + r;
    }
    pier(left, width / 2);
    // A stone cornice and gate-tablet mark the vaulted entrance. Open timber leaves
    // sit along the jambs; their brass studs face the passage.
    mesh.mat = M.TRIM;
    mesh.box(-width / 2 - 0.3, h - 0.4, -depth / 2 - 0.3, width / 2 + 0.3, h + 0.12, depth / 2 + 0.3);
    for (const [cx, r] of holes)
      for (const side of [-1, 1]) {
        const xx = cx + side * (r - 0.19);
        mesh.mat = M.WOOD;
        mesh.box(xx - 0.16, 0, -depth / 2 + 0.4, xx + 0.16, 3.1, depth / 2 - 0.4);
        for (let j = 0; j < 3; j++)
          for (let k = 0; k < 5; k++) {
            mesh.mat = M.OCHRE;
            const zz = ((k - 2) * depth) / 6;
            mesh.box(xx - 0.19, 0.55 + j * 0.87, zz - 0.07, xx + 0.19, 0.67 + j * 0.87, zz + 0.07);
          }
        shapes.push({ x: xx, z: 0, hx: 0.18, hz: depth / 2 - 0.4, bottom: 0, top: 3.1 });
      }
    mesh.fr = null;
    addStructure(x, LAND, z, yaw, 1, shapes);
    place(major ? 'greatGate' : 'watch', x, LAND + h, z, yaw);
  }
  for (const sign of [-1, 1]) {
    const halfGate = sign > 0 ? 40 : 13.5;
    for (const side of [-1, 1]) {
      wall((side * (WALL_X + halfGate)) / 2, sign * WALL_Z, WALL_X - halfGate, false);
      // The side gates meet the market and garden streets slightly south of centre.
      const end = side < 0 ? -WALL_Z : WALL_Z,
        inner = -18 + side * 13.5;
      wall(sign * WALL_X, (end + inner) / 2, abs(end - inner), true);
      block(side * WALL_X, LAND, sign * WALL_Z, 14, 7.3, 14, M.RED);
      place('corner', side * WALL_X, LAND + 7.3, sign * WALL_Z, 0, .90);
    }
    gatehouse(0, sign > 0 ? 176 : -WALL_Z, 0, sign > 0);
    gatehouse(sign * WALL_X, -18, PI / 2);
  }
  crossing(0, OUTER_Z, 0, INNER_Z, 8.7, LAND, LAND, 2.1, 3, 3, 'royal');
  crossing(0, -OUTER_Z, 0, -INNER_Z, 5.2, LAND, LAND, 1.05, 3, 3);
  for (const s of [-1, 1]) crossing(s * INNER_X, -18, s * OUTER_X, -18, 5, LAND, LAND, 0.8, 3, 3);
  // The south gate's returning wings enclose a landing court above the moat.
  for (const sd of [-1, 1]) {
    wall(sd * 33, 176, 14, false, 7.0, 6.5);
    block(sd * 40, LAND, 182, 12, 7.2, 24, M.RED);
    block(sd * 40, LAND + 7.2, 182, 12.6, 0.45, 24.6, M.TRIM);
    place('watch', sd * 40, LAND + 7.65, 183, PI / 2, 0.88);
    place('wing', sd * 52, LAND, 153, PI / 2);
    wall(sd * 54, 108, 48, true, 2.65, 1.15);
    // Side compounds remain below the terraces. Cross streets along the
    // cardinal doors have a clear 13 m approach to each stair.
    for (const zz of [111,-109]) {
      const xx=sd*96;
      place('wing',xx,LAND,zz-14);
      for(const k of [-1,1]) place('sideHouse',xx+k*15,LAND,zz,PI/2);
      wall(xx,zz-22,46,false,2.5,1);
      for(const k of [-1,1]) wall(xx+k*23,zz,44,true,2.5,1);
    }
    place('garden',sd*50,LAND,-152);
    place('sideHouse',sd*96,LAND,-159);
  }
  buildTideTerrace({mesh,block,place,balRun,gardens});
  // Two long rows of customs sheds face the straight approach from the tidal landing.
  for (const s of [-1, 1]) {
    for (const zz of [273, 305, 337]) place('warehouse', s * 51, LAND, zz);
    for (const zz of [264, 291, 319]) place('house', s * 97, LAND, zz, PI / 2);
  }
  // Western dyers' street fronts a dogleg shipping channel. Leave alleys between shop groups.
  for (const xx of [-307, -242]) {
    for (let row = 0; row < 5; row++) {
      const zz = -80 + row * 34 - (xx===-242 && row===4 ? 2.5 : 0);
      for (const off of [-10, 0, 10]) if (abs(zz + off + 18) > 10) place('shop', xx, LAND, zz + off, PI / 2, 0.92);
    }
  }
  for (const zz of [58, 111]) for (const xx of [-231, -215, -199, -183]) place('house', xx, LAND, zz);
  crossing(-288, -18, -262, -18, 3.4, LAND, LAND, 3.2, 1, 3, 'west');
  for (const zz of [-81, 36]) {
    for (let k = 0; k < 10; k++) block(-288 + (k + 0.5) * 0.35, 6.6, zz, 0.35, 3.4 - 0.33 * k, 6, M.TRIM);
  }
  const bend = [249, 46];
  for (const [a, b] of [
    [[236, 33], bend],
    [bend, [262, 52]],
  ]) {
    const deck = crossing(...a, ...b, 2.35, 10.12, 10.12, 0, 1, 3, 'gallery');
    place(
      { width: deck.L - 2, depth: 3.0, height: 3.4, bays: 3, tile: M.GREEN, mode: 'gallery' },
      (a[0] + b[0]) / 2,
      10.12,
      (a[1] + b[1]) / 2,
      -atan2(deck.uz, deck.ux),
    );
  }
  block(bend[0], 3, bend[1], 7.8, 7.27, 7.8, M.ASHLAR);
  place('hex', bend[0], 10.27, bend[1], 0, 0.78);
  for (const [x, z, yaw] of [
    [192, -120, -0.25],
    [325, 54, 0.7],
    [214, 171, 0],
    [185, -11, PI / 2],
    [314, -117, -0.72],
  ])
    place('garden', x, LAND, z, yaw);
  buildSouthHarbor({mesh,block,place,balRun,paint,gH,gardens,occupied});
  // Tide marks on the outer approach and ropes on the freight wharf.
  for (const x of [-13.5, 13.5]) {
    block(x, 2.8, 222, 0.85, 8.4, 0.85, M.WOOD);
    for (let k = 0; k < 11; k++) block(x, 5.4 + k * 0.42, 222.44, k % 2 ? 0.32 : 0.61, 0.095, 0.05, M.TRIM, false);
  }
  for (const z of [468, 490, 512, 534]) {
    for (const x of [-96, -76]) {
      mesh.lathe(
        [
          [0.39, 0, M.WOOD],
          [0.42, 0.2],
          [0.28, 1.05],
          [0.4, 1.18],
          [0, 1.26],
        ],
        { cx: x, cz: z, cy: 8.1, seg: 8 },
      );
    }
    block(-88, 8.1, z, 3.8, 1.35, 2.1, M.WOOD);
    block(-87.4, 9.45, z, 1.8, 1.0, 1.6, M.WOOD);
  }
  const neighborhoods=buildHousingDistricts({place,block,paint,gH,occupied,doors});
  const templeX = -92,
    templeZ = -695;
  const foundation = max(...[-20, 20].flatMap((x) => [-12, 12].map((z) => gH(templeX + x, templeZ + z)))) + 0.3;
  block(templeX, foundation - 6, templeZ, 42, 6, 24, M.ASHLAR);
  place('temple', templeX, foundation, templeZ);
  put(type([mesh.build()], K.SOLID), 0, 0, 0);
  return { occupied, place, riverBridges, neighborhoods, gardens, doors };
}
