// Each cluster shares a lane, a gate-to-door path and a small common green.
const HOMES = [
  { kind: 'court', width: 23, depth: 16, floors: 2 },
  { kind: 'step', width: 21, depth: 14, floors: 3 },
  { kind: 'gable', width: 20, depth: 14, floors: 2 },
  { kind: 'gallery', width: 33, depth: 14, floors: 5 },
  { kind: 'pair', width: 36, depth: 15, floors: 6 },
];
// Door centres are local to the building, facing +Z. The mesh, thresholds,
// paths, arrival camera and traversal tests all use these same entrances.
function homeEntries(spec) {
  const { width: w, depth: d, kind } = spec;
  if (kind === 'pair')
    return [-1, 1].map((sign, i) => ({ x: sign * w * 0.267, z: (d - 2) / 2 + sign * 0.95, unit: i + 1 }));
  if (kind === 'gallery') return [-1, 1].map((sign, i) => ({ x: sign * w * 0.235, z: d / 2, unit: i + 1 }));
  return [{ x: kind === 'court' ? 4 : 0, z: kind === 'court' ? 3 - d * 0.28 : d / 2, unit: 0 }];
}
function housingModel(spec, far, shapes) {
  const m = new MB(),
    { kind, width: w, depth: d, floors } = spec;
  function box(x, y, z, w, h, d, mat, solid = false) {
    m.mat = mat;
    m.box(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2);
    if (solid && shapes) shapes.push({ x, z, hx: w / 2, hz: d / 2, bottom: y, top: y + h });
  }
  const entries = homeEntries(spec);
  function doorway(e, back) {
    const x = e.x,
      z = e.z,
      pub = e.unit > 0,
      hw = pub ? 2.02 : 1.47;
    const frame = kind === 'pair' ? M.WOOD : M.RED;
    const head = pub ? 2.72 : 2.62;
    // The porch encloses an actual opening. The swung-in leaves sit against
    // its jambs, with the threshold level continuous into a recessed lobby.
    for (const side of [-1, 1]) {
      box(x + side * (hw - 0.1), 0, z, 0.2, head, 0.48, frame, true);
      // Open both glazed leaves about their real hinge lines. From the street
      // the face, kick plate and pull handle remain visible on each side.
      const hinge = x + side * (hw - 0.2),
        angle = side * 0.76,
        cs = cos(angle),
        sn = sin(angle),
        length = pub ? 1.53 : 1.1;
      m.fr = [hinge, 0.055, z, cs, sn, 1];
      box(0, 0, -length / 2, 0.11, 2.46, length, M.WOOD);
      for (const face of [-1, 1]) {
        box(face * 0.059, 0.47, -length / 2, 0.014, 1.69, length - 0.17, M.DOORGLASS);
        box(face * 0.065, 0.12, -length / 2, 0.016, 0.18, length - 0.17, M.OCHRE);
        box(face * 0.068, 1.46, -length / 2, 0.02, 0.065, length - 0.15, M.WOOD);
        box(face * 0.1, 0.88, -length + 0.16, 0.037, 0.53, 0.045, M.OCHRE);
      }
      m.fr = null;
      if (shapes)
        for (let k = 0; k < 6; k++) {
          const u = (length * (k + 0.5)) / 6;
          shapes.push({
            x: hinge - sn * u,
            z: z - cs * u,
            hx: (abs(sn) * length) / 12 + 0.07,
            hz: (cs * length) / 12 + 0.07,
            bottom: 0.055,
            top: 2.515,
          });
        }
      if (!far) {
        box(x + side * (hw + 0.3), 1.72, z + 0.1, 0.2, 0.45, 0.22, M.OCHRE);
      }
    }
    box(x, head, z, hw * 2 + 0.4, 0.32, 0.5, frame, true);
    box(x, 0, z - back, hw * 2, 3.02, 0.24, M.LIME, true);
    box(x, 0.015, z - back * 0.49, hw * 2, 0.055, back, M.COURT, true);
    box(x, 2.99, z - back * 0.49, hw * 2, 0.12, back, M.TRIM, true);
    // A closed interior door on the back wall gives the common vestibule depth.
    box(x + 0.52, 0.07, z - back + 0.15, 1.12, 2.21, 0.1, M.WOOD);
    box(x + 0.85, 1.04, z - back + 0.23, 0.075, 0.12, 0.12, M.OCHRE);
    if (pub) {
      box(x, 2.84, z + 1.29, 5.75, 0.23, 3.25, M.SLATE, true);
      box(x, 2.75, z + 2.85, 5.65, 0.12, 0.15, M.OCHRE);
      for (const side of [-1, 1]) box(x + side * 2.53, 0, z + 2.4, 0.25, 2.85, 0.25, M.WOOD, true);
      box(x, 2.11, z + 2.77, 2.2, 0.64, 0.12, M.JADE, true);
      if (!far) {
        // Unit numbers I and II on the hanging enamel plaque.
        for (let k = 0; k < e.unit; k++)
          box(x + (k - (e.unit - 1) / 2) * 0.26, 2.22, z + 2.85, 0.09, 0.39, 0.07, M.OCHRE);
        for (let row = 0; row < 3; row++)
          for (let i = 0; i < 3; i++)
            box(x - 0.95 + i * 0.29, 1 + row * 0.22, z - back + 0.17, 0.27, 0.2, 0.1, M.SCREEN);
        box(x - hw + 0.32, 0.1, z - back * 0.56, 0.58, 0.4, 1.32, M.WOOD, true);
      }
    } else {
      box(x, head + 0.22, z + 0.62, hw * 2 + 0.85, 0.18, 1.78, M.SLATE, true);
    }
  }
  function storey(x, y, z, width, depth, balcony, windows = true, doors = []) {
    const h = 3.12;
    if (!doors.length) box(x, y, z, width, h - .18, depth, M.LIME, true);
    else {
      let left = x - width / 2;
      for (const e of doors) {
        const hw = e.unit ? 2.02 : 1.47,
          back = min(5.7, depth - 0.42);
        const edge = e.x - hw;
        if (edge > left) box((left + edge) / 2, y, z, edge - left, h - .18, depth, M.LIME, true);
        const remaining = depth - back;
        if (remaining > 0.01) box(e.x, y, z - depth / 2 + remaining / 2, hw * 2, h - .18, remaining, M.LIME, true);
        doorway(e, back);
        left = e.x + hw;
      }
      const right = x + width / 2;
      if (right > left) box((left + right) / 2, y, z, right - left, h - .18, depth, M.LIME, true);
    }
    box(x, y + h - 0.18, z, width + 0.42, 0.18, depth + 0.48, M.SLATE);
    const bays = max(2, round(width / 3.8));
    for (const sign of [-1, 1]) {
      const zz = z + sign * (depth / 2 + 0.035);
      for (let k = 0; k < bays; k++) {
        const xx = x + width * ((k + 0.5) / bays - 0.5),
          bw = (width / bays) * 0.74;
        if (sign > 0 && doors.some((e) => abs(xx - e.x) < bw / 2 + (e.unit ? 2.14 : 1.59))) continue;
        box(xx, y + 0.64, zz, bw, 1.89, 0.12, M.WINDOW);
        if (!far && windows) {
          box(xx, y + 0.64, zz + sign * 0.07, 0.075, 1.89, 0.08, M.WOOD);
          const halfBar=(bw-.075)/2;
          for(const side of [-1,1]) box(xx+side*(bw-halfBar)/2,y+1.5,zz+sign*.07,halfBar,.07,.08,M.WOOD);
        }
      }
      if (balcony && sign > 0) {
        box(x, y + 0.06, zz + 0.65, width - 0.7, 0.18, 1.5, M.TRIM, true);
        box(x, y + 0.24, zz + 1.36, width - 0.85, 0.87, 0.14, M.LIME, true);
        box(x, y + 1.11, zz + 1.36, width - 0.78, 0.09, 0.2, M.WOOD);
      }
    }
    for (const sign of [-1, 1]) {
      const xx = x + sign * (width / 2 + 0.04);
      for (const u of [-0.24, 0.24]) box(xx, y + 0.73, z + depth * u, 0.12, 1.75, depth * 0.26, M.WINDOW);
    }
  }
  function roof(x, y, z, width, depth, raised) {
    if (!raised) {
      box(x, y, z, width + 0.8, 0.27, depth + 0.84, M.SLATE, true);
      box(x, y + 0.28, z - depth / 2, width, 0.45, 0.19, M.LIME, true);
      return;
    }
    const half = depth / 2 + 0.65,
      hw = width / 2 + 0.65,
      rise = 2.12;
    for (const sign of [-1, 1]) {
      const a = z + sign * half;
      m.mat = M.SLATE;
      m.poly(
        [
          [x - hw, y, a],
          [x + hw, y, a],
          [x + hw, y + rise, z],
          [x - hw, y + rise, z],
        ],
        [0, half, sign * rise],
      );
      box(x, y - 0.18, a, width + 1.36, 0.26, 0.22, M.WOOD);
    }
    for (const sign of [-1, 1]) {
      m.mat = M.LIME;
      const xx = x + (sign * width) / 2;
      m.poly(
        [
          [xx, y, z - half],
          [xx, y, z + half],
          [xx, y + rise, z],
        ],
        [sign, 0, 0],
      );
    }
    box(x, y + rise - 0.08, z, width + 1.52, 0.19, 0.29, M.SLATE);
    if (shapes)
      shapes.push({
        x,
        z,
        hx: hw,
        hz: half,
        bottom: y - 0.16,
        cap: (_, v) => y + rise * (1 - abs(v) / half) + 0.1,
      });
  }
  const floorH = 3.12;
  if (kind === 'court') {
    // Three sides enclose an open front court, screened by a freestanding wall.
    for (let f = 0; f < 2; f++) storey(0, f * floorH, -d * 0.28, w, 6, false, true, f === 0 ? entries : []);
    roof(0, 2 * floorH, -d * 0.28, w, 6, false);
    for (const side of [-1, 1]) {
      storey(side * (w / 2 - 2.5), 0, d * 0.18, 5, 8, false);
      roof(side * (w / 2 - 2.5), floorH, d * 0.18, 5, 8, true);
    }
    box(-2, 0, d * 0.47, 7, 1.85, 0.35, M.LIME, true);
  } else if (kind === 'pair') {
    // Split crowns and a recessed common stairwell interrupt the long frontage.
    for (const side of [-1, 1]) {
      const count = floors - (side > 0 ? 1 : 0),
        xx = side * w * 0.267,
        zz = side * 0.95;
      for (let f = 0; f < count; f++)
        storey(xx, f * floorH, zz, w * 0.46, d - 2, f > 0, true, f === 0 ? [entries[side < 0 ? 0 : 1]] : []);
      roof(xx, count * floorH, zz, w * 0.46, d - 2, true);
    }
    for (let f = 0; f < floors - 1; f++) storey(0, f * floorH, -2.3, 3.2, 6, false, false);
  } else {
    for (let f = 0; f < floors; f++) {
      const setback = kind === 'step' ? f * 3 : kind === 'gable' && f === 1 ? 4 : 0;
      const xx = -setback / 2,
        width = w - setback;
      storey(
        xx,
        f * floorH,
        0,
        width,
        d,
        (kind === 'gallery' && f > 0) || (kind === 'step' && f === 1),
        true,
        f === 0 ? entries : [],
      );
      if (f === floors - 1 || kind === 'step' || kind === 'gable')
        roof(xx, (f + 1) * floorH, 0, width, d, kind === 'gable' && f === floors - 1);
    }
    if (kind === 'gallery') {
      box(-w * 0.27, floors * floorH, 0, w * 0.32, 1.95, d * 0.52, M.LIME, true);
      roof(-w * 0.27, floors * floorH + 1.95, 0, w * 0.32, d * 0.52, true);
      for (const side of [-1, 1]) box(side * w * 0.36, 0, d / 2 + 1.45, 0.32, floors * floorH, 0.54, M.WOOD, true);
    }
  }
  return m.build();
}
function buildHousingDistricts({ place, block, paint, gH, occupied, doors }) {
  const neighborhoods = [
    {
      x: -436,
      z: -18,
      rows: [
        [3, 4, 3, 4],
        [0, 2, 1, 0],
      ],
      axis: 'z',
    },
    {
      x: 451,
      z: -18,
      rows: [
        [0, 1, 2, 0],
        [2, 0, 1, 2],
      ],
      axis: 'z',
    },
    {
      x: -474,
      z: 248,
      rows: [
        [1, 0, 2, 1],
        [3, 0, 4, 2],
      ],
      axis: 'x',
    },
    {
      x: 400,
      z: -332,
      rows: [
        [4, 3, 4, 3],
        [1, 2, 0, 1],
      ],
      axis: 'x',
    },
    {
      x: -132,
      z: -324,
      rows: [
        [2, 0, 1, 2],
        [3, 1, 4, 0],
      ],
      axis: 'x',
    },
  ];
  function path(ax, az, bx, bz, r, reserve = true) {
    const n = max(1, ceil(hypot(bx - ax, bz - az) / 3));
    for (let i = 0; i <= n; i++) {
      const x = mix(ax, bx, i / n),
        z = mix(az, bz, i / n);
      paint(x, z, r, 0, 255, 1);
      paint(x, z, r + 0.4, 3, 0, 1);
      if (reserve && i % 4 === 0) occupied.push([x, z, r + 3]);
    }
  }
  for (const { x, z, rows, axis } of neighborhoods) {
    const alongX = axis === 'x',
      p = (u, v) => [x + (alongX ? u : v), z + (alongX ? v : u)];
    path(...p(-101, 0), ...p(101, 0), 4);
    for (let row = 0; row < 2; row++)
      for (let i = 0; i < 4; i++) {
        const spec = HOMES[rows[row][i]],
          side = row * 2 - 1,
          u = (i - 1.5) * 48;
        const [xx, zz] = p(u, side * 22),
          yaw = alongX ? (side < 0 ? 0 : PI) : side < 0 ? PI / 2 : -PI / 2;
        const corners = [-1, 1].flatMap((a) =>
          [-1, 1].map((b) =>
            gH(
              xx + a * 0.5 * (alongX ? spec.width : spec.depth),
              zz + b * 0.5 * (alongX ? spec.depth : spec.width),
            ),
          ),
        );
        const y = max(...corners) + 0.12,
          lo = min(...corners) - 0.45;
        const frontExtension=spec.kind==='gallery'||spec.kind==='pair'?3:0;
        block(
          xx+sin(yaw)*frontExtension/2,
          lo,
          zz+cos(yaw)*frontExtension/2,
          (alongX ? spec.width : spec.depth+frontExtension) + 1,
          y - lo,
          (alongX ? spec.depth+frontExtension : spec.width) + 1,
          M.ASHLAR,
        );
        place(spec, xx, y, zz, yaw);
        for (const entry of homeEntries(spec)) {
          const cs = cos(yaw),
            sn = sin(yaw);
          const coord = (v) => [xx + entry.x * cs + v * sn, zz - entry.x * sn + v * cs];
          // A level stone apron extends to the edge of the foundation, then
          // shallow treads meet the lane at its actual terrain elevation.
          const edge = spec.depth / 2 + 0.5 + frontExtension,
            start = edge + 5;
          const [ax, az] = coord(start),
            ground = gH(ax, az);
          const steps = max(1, ceil(abs(y - ground) / 0.15)),
            tread = 5 / steps;
          for (let k = 0; k < steps; k++) {
            const [tx, tz] = coord(start - (k + 0.5) * tread),
              top = mix(ground, y, (k + 1) / steps) + 0.015;
            const bottom = min(gH(tx, tz), top) - 0.32;
            block(tx, bottom, tz, alongX ? 3.3 : tread, top - bottom, alongX ? tread : 3.3, M.COURT);
          }
          const [doorX, doorZ] = coord(entry.z),
            [laneX, laneZ] = coord(22);
          path(ax, az, laneX, laneZ, 1.68);
          doors.push({ x: doorX, y, z: doorZ, dx: sn, dz: cs, laneX, laneZ, kind: spec.kind, unit: entry.unit });
        }
      }
  }
  // Tie each lane into the existing street network on dry land.
  path(-436, -18, -316, -18, 3.6);
  path(451, -18, 377, -18, 3.6);
  path(-436, 83, -436, 248, 3.4);
  path(480, -119, 480, -332, 3.4);
  path(-32, -324, 0, -324, 3);
  path(-232, -324, -332, -324, 3);
  return neighborhoods;
}
