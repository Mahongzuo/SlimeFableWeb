// Four flights rise to three shared promenades. The finished treads and their
// collision profile use the same count and run, including the short landings.
function buildTideTerrace({ mesh, block, place, balRun, gardens }) {
  const levels = [LAND, LAND + 7, LAND + 14, LAND + 21];
  // Trace one perimeter per course. The wings and the nave share a tiled
  // cap; no buried masonry lid is drawn at the paving elevation.
  function podium(core, north, south, low, high, wing = core, suspended = false) {
    const wingNorth = -33.5,
      wingSouth = -2.5;
    function outline(outset) {
      const c = core + outset,
        w = wing + outset;
      const n = north - outset,
        s = south + outset,
        a = wingNorth - outset,
        b = wingSouth + outset;
      if (wing === core)
        return [
          [-c, n],
          [c, n],
          [c, s],
          [-c, s],
        ];
      return [
        [-c, n],
        [c, n],
        [c, a],
        [w, a],
        [w, b],
        [c, b],
        [c, s],
        [-c, s],
        [-c, b],
        [-w, b],
        [-w, a],
        [-c, a],
      ];
    }
    function band(inner, y0, outer, y1, material) {
      const a = outline(inner),
        b = outline(outer);
      mesh.mat = material;
      for (let i = 0; i < a.length; i++) {
        const j = (i + 1) % a.length,
          ex = a[j][0] - a[i][0],
          ez = a[j][1] - a[i][1];
        const normal = y0 === y1 ? [0, -1, 0] : [ez, 0, -ex];
        mesh.poly(
          [
            [a[i][0], y0, a[i][1]],
            [a[j][0], y0, a[j][1]],
            [b[j][0], y1, b[j][1]],
            [b[i][0], y1, b[i][1]],
          ],
          normal,
        );
      }
    }
    function cap(x0, x1, z0, z1, y, up, mat) {
      mesh.mat = mat;
      mesh.poly(
        [
          [x0, y, z0],
          [x1, y, z0],
          [x1, y, z1],
          [x0, y, z1],
        ],
        [0, up, 0],
      );
    }
    band(0, low, 0, high - 0.55, M.ASHLAR);
    band(0, high - 0.55, 0.12, high - 0.55, M.TRIM);
    band(0.12, high - 0.55, 0.12, high - 0.13, M.TRIM);
    band(0.12, high - 0.13, 0.16, high - 0.13, M.PAVE);
    band(0.16, high - 0.13, 0.16, high, M.PAVE);
    const c = core + 0.16,
      w = wing + 0.16;
    function tile(x0, x1, z0, z1) {
      cap(x0, x1, z0, z1, high, 1, M.PAVE);
      addStructure((x0 + x1) / 2, low, (z0 + z1) / 2, 0, 1, [
        { x: 0, z: 0, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, bottom: 0, top: high - low },
      ]);
    }
    if (wing === core) tile(-c, c, north - 0.16, south + 0.16);
    else {
      const a = wingNorth - 0.16,
        b = wingSouth + 0.16;
      tile(-c, c, north - 0.16, a);
      tile(-w, -c, a, b);
      tile(-c, c, a, b);
      tile(c, w, a, b);
      tile(-c, c, b, south + 0.16);
    }
    if (suspended) cap(-core, core, north, south, low, -1, M.ASHLAR);
    for (const zz of [north, south])
      for (let xx = -core + 5; xx < core; xx += 9)
        block(xx, low, zz, 1.15, high - low - 0.55, 0.55, M.ASHLAR, false);
    if (wing > core)
      for (const side of [-1, 1])
        for (const zz of [wingNorth, wingSouth])
          for (let u = core + 5; u < wing; u += 9)
            block(side * u, low, zz, 1.15, high - low - 0.55, 0.55, M.ASHLAR, false);
  }
  function bed(x, y, z, w, d, kind) {
    block(x, y, z, w, 0.55, d, M.ASHLAR);
    block(x, y + 0.55, z, w - 0.48, 0.12, d - 0.48, M.SOIL);
    gardens.push({ x, y: y + 0.67, z, w, d, kind });
  }
  function lantern(x, y, z) {
    block(x, y, z, 0.94, 0.22, 0.94, M.TRIM);
    block(x, y + 0.22, z, 0.36, 1.26, 0.36, M.RED);
    block(x, y + 1.48, z, 0.93, 0.82, 0.93, M.OCHRE);
    block(x, y + 2.3, z, 1.22, 0.19, 1.22, M.SLATE);
    block(x, y + 2.49, z, 0.55, 0.22, 0.55, M.SLATE);
  }
  function flight(x, z, dx, dz, run, width, low, high) {
    const n = 40,
      tread = run / n,
      rise = (high - low) / n;
    const half = width / 2,
      inlay = dz < 0;
    const point = (u, y, v) => [x + dx * u + dz * v, y, z + dz * u - dx * v];
    for (let i = 0; i < n; i++) {
      const u0 = i * tread,
        u1 = i === n - 1 ? run - 0.16 : (i + 1) * tread;
      const y0 = low + i * rise,
        y1 = low + (i + 1) * rise;
      function treadFace(left, right, material) {
        mesh.mat = material;
        mesh.poly(
          [point(u0, y1, left), point(u1, y1, left), point(u1, y1, right), point(u0, y1, right)],
          [0, 1, 0],
        );
      }
      // The last tread butts against the projecting 16 cm coping. The dark
      // stone is part of the tread surface, sharing edges with its neighbours.
      if (inlay) {
        treadFace(-half, -1.9, M.TRIM);
        treadFace(-1.9, 1.9, M.COURT);
        treadFace(1.9, half, M.TRIM);
      } else treadFace(-half, half, M.TRIM);
      mesh.mat = M.TRIM;
      mesh.poly(
        [point(u0, y0, -half), point(u0, y1, -half), point(u0, y1, half), point(u0, y0, half)],
        [-dx, 0, -dz],
      );
      for (const side of [-1, 1]) {
        const v = side * half;
        mesh.poly(
          [point(u0, low, v), point(u0, y1, v), point(u1, y1, v), point(u1, low, v)],
          [side * dz, 0, -side * dx],
        );
      }
    }
    for (const side of [-1, 1]) {
      const v = side * half;
      for (const [outset, base, top] of [
        [0, low, high - 0.55],
        [0.12, high - 0.55, high - 0.13],
      ]) {
        mesh.poly(
          [
            point(run - 0.16, base, v),
            point(run - 0.16, top, v),
            point(run - outset, top, v),
            point(run - outset, base, v),
          ],
          [side * dz, 0, -side * dx],
        );
      }
    }
    const cx = x + (dx * run) / 2,
      cz = z + (dz * run) / 2;
    addStructure(cx, low - 0.16, cz, 0, 1, [
      {
        x: 0,
        z: 0,
        hx: (dx ? run : width) / 2,
        stepsU:dx?n:1,stepsV:dz?n:1,
        hz: (dz ? run : width) / 2,
        bottom: 0,
        cap: (u, v) => 0.16 + rise * clamp(1 + floor((run / 2 + u * dx + v * dz) / tread), 1, n),
      },
    ]);
    for (const side of [-1, 1]) {
      const sx = x + side * dz * (width / 2 - 0.42),
        sz = z - side * dx * (width / 2 - 0.42);
      balRun([sx, low + 0.12, sz], [sx + dx * run, high + 0.12, sz + dz * run]);
      for (const i of [1, n - 2]) lantern(sx + dx * i * tread, low + (i + 1) * rise, sz + dz * i * tread);
    }
  }
  const bounds = [
    { west: 84, south: 103, north: -120 },
    { west: 64, south: 55, north: -93 },
    { west: 45, south: 10, north: -69 },
  ];
  for (let i = 0; i < 3; i++) {
    const { west, south, north } = bounds[i],
      low = levels[i],
      high = levels[i + 1];
    // A cruciform plan leaves four planted courts at the lower corners.
    const core = [49, 46, 45][i];
    podium(core, north, south, low, high, west);
    flight(0, south + [38, 32, 29][i], 0, -1, [38, 32, 29][i], [27, 24, 20][i], low, high);
    flight(0, north - [30, 21, 17][i], 0, 1, [30, 21, 17][i], 15, low, high);
    for (const sign of [-1, 1])
      flight(sign * (west + [30, 17, 16][i]), -18, -sign, 0, [30, 17, 16][i], 13, low, high);
    // End the rails before the next stair and retain full cross-axial access.
    for (const sign of [-1, 1]) {
      balRun([sign * core, high, north + 1], [sign * core, high, -36]);
      balRun([sign * core, high, 0], [sign * core, high, south - 1]);
      for (const zz of [south, north]) balRun([sign * 16, high, zz], [sign * (core - 1), high, zz]);
    }
  }
  place('throne', 0, levels[3], -16);
  // An astronomical tide dial on a stone drum behind the hall. Three bronze
  // meridians are tilted through a common sun, supported by four splayed feet.
  const z0 = -54,
    deck = levels[3],
    hub = deck + 45;
  // All four stone shoes fit inside the 24-sided, 9.4 m radius top course.
  for (const xx of [-5.25, 5.25])
    for (const zz of [-5.25, 5.25]) {
      const z = z0 + zz;
      block(xx, deck + 4.4, z, 2.55, .38, 2.55, M.TRIM);
      mesh.lathe([[1.22,0,M.MARBLE],[1.22,.15],[.96,.45],[.92,.62,M.RED],
        [.86,5.90],[.80,6.10]], {cx:xx,cy:deck+4.78,cz:z,seg:16});
      addStructure(xx,deck+4.78,z,0,1,[{x:0,z:0,hx:1.22,hz:1.22,disc:1.22,bottom:0,top:.62},
        {x:0,z:0,hx:.91,hz:.91,disc:.91,bottom:.62,top:6.1}]);
      block(xx, deck + 10.88, z, 2.25, .52, 2.25, M.RED);
      block(xx, deck + 11.40, z, 3.35, .53, 2.45, M.JADE);
      block(xx, deck + 11.93, z, 3.75, .67, 3.65, M.OCHRE);
    }
  podium(10, z0 - 10, z0 + 10, deck + 12.6, deck + 14.3, 10, true);
  for (const sign of [-1, 1]) {
    balRun([-9, deck + 14.3, z0 + sign * 9], [9, deck + 14.3, z0 + sign * 9]);
    balRun([sign * 9, deck + 14.3, z0 - 9], [sign * 9, deck + 14.3, z0 + 9]);
  }
  mesh.lathe(
    [
      [13, 0, M.ASHLAR],
      [13, 0.8],
      [11.5, 1.4],
      [11.5, 3.0],
      [9.4, 3.6, M.TRIM],
      [9.4, 4.4],
      [0, 4.4],
    ],
    { cx: 0, cy: deck, cz: z0, seg: 24 },
  );
  // Stepped walkable sections follow each course of the drum.
  for (const [radius,bottom,top] of [[13,0,.8],[11.5,.8,3.0],[9.4,3.0,4.4]])
    addStructure(0,deck,z0,0,1,[{x:0,z:0,hx:radius,hz:radius,bottom,top,disc:radius}]);
  function bronze(points, mat, ribSides = 10) {
    mesh.mat = mat;
    mesh.tube(points, ribSides, false);
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i],
        r = max(a[3], b[3]);
      const samples = max(1, ceil(hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / max(1, r)));
      for (let k = 0; k <= samples; k++) {
        const t = k / samples;
        addStructure(mix(a[0], b[0], t), mix(a[1], b[1], t) - r, mix(a[2], b[2], t), 0, 1, [
          { x: 0, z: 0, hx: r, hz: r, bottom: 0, top: 2 * r },
        ]);
      }
    }
  }
  for (let k = 0; k < 4; k++) {
    const a = ((k + 0.5) * PI) / 2,
      at = (r, y, w) => [r * cos(a), deck + y, z0 + r * sin(a), w];
    bronze([at(8, 14.3, 1.9), at(12, 17, 1.65), at(11, 21, 1.45), at(7, 24, 1.25), at(3, 25, 1)], M.OCHRE);
  }
  for (const [radius, yaw, tilt, mat, thick] of [
    [22, 0.13, 0.04, M.GOLD, 1.05],
    [19.6, 1.55, 0.51, M.OCHRE, 0.92],
    [17.8, 0.32, 1.06, M.GOLD, 0.82],
  ]) {
    const pts = [];
    for (let k = 0; k <= 80; k++) {
      const a = (k / 80) * TAU,
        u = radius * cos(a),
        v = radius * sin(a);
      pts.push([
        u * cos(yaw) + v * sin(tilt) * sin(yaw),
        hub + v * cos(tilt),
        z0 - u * sin(yaw) + v * sin(tilt) * cos(yaw),
        thick,
      ]);
    }
    bronze(pts, mat);
  }
  mesh.lathe(
    Array.from({ length: 21 }, (_, i) => {
      const a = (i * PI) / 20 - PI / 2;
      return [5.3 * cos(a), 5.3 * sin(a), M.GILT];
    }),
    { cy: hub, cz: z0, seg: 36 },
  );
  addStructure(0, hub - 5.3, z0, 0, 1, [{ x: 0, z: 0, hx: 5.3, hz: 5.3, bottom: 0, top: 10.6, disc: 5.3 }]);
  // The polar axle holds the gilt sphere and projects beyond both rims.
  bronze(
    [
      [-10, hub - 18, z0 - 5, 0.74],
      [0, hub, z0, 0.92],
      [10, hub + 18, z0 + 5, 0.55],
      [12, hub + 21.6, z0 + 6, 0.08],
    ],
    M.OCHRE,
  );
  // Pavilions, bell racks and resting alcoves animate the promenades.
  for (const side of [-1, 1]) {
    for (const [x, y, z, w, d, kind] of [
      [32, LAND, 122, 16, 24, 'pine'],
      [34, levels[1], 99, 18, 5, 'bloom'],
      [35, levels[1], 74, 15, 5, 'pine'],
      [41, levels[1], 62, 8, 8, 'bloom'],
      [34, levels[2], 49, 14, 5, 'bloom'],
      [35, levels[2], 21, 13, 12, 'pine'],
      [36, levels[3], 1, 12, 6, 'bloom'],
      [25, levels[3], -55, 9, 10, 'pine'],
      [30, levels[1], -107, 11, 12, 'bloom'],
      [66, LAND, 9, 11, 14, 'pine'],
      [70, LAND, -48, 14, 13, 'bloom'],
      [95, LAND, 26, 13, 18, 'pine'],
    ])
      bed(side * x, y, z, w, d, kind);
    place('garden', side * 31, levels[1], 89);
    place('garden', side * 31, levels[2], 40);
    place('hex', side * 33, levels[2], -82, 0, 0.77);
    for (const z of [148, 127, 110]) {
      lantern(side * 18, LAND, z);
      if (z !== 110) block(side * 24, LAND, z, 5, 0.52, 1.3, M.ASHLAR);
    }
    for (const [y, z] of [
      [levels[1], 79],
      [levels[2], 32],
      [levels[3], 4],
    ]) {
      block(side * 29, y, z, 5, 0.55, 1.4, M.TRIM);
      lantern(side * 23, y, z);
    }
    const x = side * 30,
      z = 63,
      y = levels[1];
    for (const end of [-1, 1]) block(x + end * 4, y, z, 0.55, 4.5, 0.7, M.RED);
    block(x, y + 4.15, z, 9, 0.42, 0.68, M.WOOD);
    for (let i = 0; i < 7; i++) {
      const xx = x + (i - 3) * 1.05,
        yy = y + 2.7 + i * 0.09;
      block(xx, yy, z, 0.09, y + 4.15 - yy, 0.09, M.OCHRE, false);
      mesh.lathe(
        [
          [0.48, 0, M.OCHRE],
          [0.51, 0.15],
          [0.36, 0.63],
          [0.19, 0.86],
          [0, 0.9],
        ],
        { cx: xx, cy: yy - 0.7, cz: z, seg: 12 },
      );
    }
    for (const x0 of [59, 91]) {
      place('garden', side * x0, LAND, 54, PI / 2, 0.86);
      place('wing', side * x0, LAND, -73, PI / 2, 0.8);
    }
  }
}
