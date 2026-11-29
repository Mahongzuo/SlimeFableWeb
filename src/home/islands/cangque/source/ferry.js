// The working ferry uses a local frame with its bow toward -Z.
const awningY = (x) => 3.6 - 0.84 * (x / 1.46) ** 2;
function harborFerryMesh() {
  const mesh = new MB(),
    boatX = 0,
    boatZ = 0;
  function block(x, y, z, w, h, d, mat) {
    mesh.mat = mat;
    mesh.box(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2);
  }
  const hullPoint = (i, side, gunwale) => {
    const u = (i - 6) / 6,
      beam = 0.2 + 1.56 * (1 - u * u);
    return [
      boatX + side * beam * (gunwale ? 1 : 0.43),
      gunwale ? 1.02 + 0.68 * u ** 4 : -0.45 + 0.64 * u ** 4,
      boatZ + u * 7.6,
    ];
  };
  for (let i = 0; i < 12; i++) {
    for (const side of [-1, 1]) {
      mesh.mat = M.WOOD;
      mesh.poly(
        [hullPoint(i, side, 0), hullPoint(i + 1, side, 0), hullPoint(i + 1, side, 1), hullPoint(i, side, 1)],
        [side, -0.26, 0],
      );
    }
    mesh.mat = M.SCREEN;
    mesh.poly(
      [hullPoint(i, -1, 1), hullPoint(i, 1, 1), hullPoint(i + 1, 1, 1), hullPoint(i + 1, -1, 1)],
      [0, 1, 0],
    );
  }
  for (const i of [0, 12]) {
    mesh.mat = M.WOOD;
    mesh.poly(
      [hullPoint(i, -1, 0), hullPoint(i, 1, 0), hullPoint(i, 1, 1), hullPoint(i, -1, 1)],
      [0, 0, i ? 1 : -1],
    );
  }
  for (const side of [-1, 1]) {
    mesh.mat = M.OCHRE;
    mesh.tube(
      Array.from({ length: 13 }, (_, i) => {
        const [x, y, z] = hullPoint(i, side, 1);
        return [x, y + 0.04, z, 0.065];
      }),
      8,
    );
    for (const z of [-2.72, 2.72]) block(side * 1.26, 1.04, z, 0.13, awningY(1.26) - 1.04, 0.13, M.WOOD);
    block(side * 0.94, 1.05, 0, 0.42, 0.42, 4.65, M.WOOD);
  }
  // A dark arched bamboo awning with a visible woven lining and tied hoops.
  for (let i = 0; i < 14; i++) {
    const x = -1.46 + (i * 2.92) / 14,
      xx = -1.46 + ((i + 1) * 2.92) / 14;
    for (const [offset, n, mat] of [
      [0, 1, M.SLATE],
      [-0.065, -1, M.SCREEN],
    ]) {
      mesh.mat = mat;
      mesh.poly(
        [
          [x, awningY(x) + offset, -3.2],
          [x, awningY(x) + offset, 3.2],
          [xx, awningY(xx) + offset, 3.2],
          [xx, awningY(xx) + offset, -3.2],
        ],
        [(awningY(x) - awningY(xx)) * n, (xx - x) * n, 0],
      );
    }
  }
  for (const z of [-3.18, -1.6, 0, 1.6, 3.18]) {
    mesh.mat = M.SCREEN;
    mesh.tube(
      Array.from({ length: 15 }, (_, i) => {
        const x = -1.46 + (i * 2.92) / 14;
        return [x, awningY(x) + 0.035, z, 0.042];
      }),
      7,
    );
  }
  return mesh.build();
}

const ferryCurves = [
  [
    [0, 1370],
    [0, 1190],
    [0, 1050],
    [6, 945],
  ],
  [
    [6, 945],
    [12, 840],
    [55, 744],
    [61, 640],
  ],
  [
    [61, 640],
    [64, 588],
    [70, 515],
    [60, 474],
  ],
  [
    [60, 474],
    [55, 453],
    [46, 432],
    [55, 421],
  ],
  [
    [55, 421],
    [62, 412.55],
    [72, 412.55],
    [85, 412.55],
  ],
];
const berthPoint = ferryCurves[ferryCurves.length - 1][3];
let ferryMoving = false;

function installHarborFerry(type, put) {
  const [x, z] = berthPoint;
  put(type([harborFerryMesh()], K.SOLID, 1e9, 1e9, 2800, 0, NO_BAKE), x, 0, z, 1, qYaw(-PI / 2));
  const shapeAt = (v, f) => {
    const u = clamp((v / 7.6) * 6 + 6, 0, 12),
      i = min(11, floor(u));
    return mix(f((i - 6) / 6), f((i + 1 - 6) / 6), u - i);
  };
  addStructure(
    x,
    0,
    z,
    -PI / 2,
    1,
    [
      {
        x: 0,
        z: 0,
        hx: 1.76,
        hz: 7.6,
        bottom: -0.45,
        cap: (_, v) => shapeAt(v, (u) => 1.02 + 0.68 * u ** 4),
        halfWidthAt: (v) => shapeAt(v, (u) => 0.2 + 1.56 * (1 - u * u)),
      },
      { x: 0, z: 0, hx: 1.46, hz: 3.2, roof: awningY, lip: 0.075 },
      ...[-1, 1].flatMap((side) => [
        { x: side * 0.94, z: 0, hx: 0.21, hz: 2.325, bottom: 1.05, top: 1.47 },
        ...[-2.72, 2.72].map((z) => ({
          x: side * 1.26,
          z,
          hx: 0.065,
          hz: 0.065,
          bottom: 1.04,
          top: awningY(1.26),
        })),
      ]),
    ],
    () => !ferryMoving,
  );
  // The gangway has its own instance so it can be stowed during the crossing.
  const plank = new MB(),
    length = 2.85,
    near = 1.75,
    far = 1.04;
  plank.mat = M.WOOD;
  for (const [y, normal] of [
    [0, 1],
    [-0.12, -1],
  ])
    plank.poly(
      [
        [-0.81, near + y, 0],
        [0.81, near + y, 0],
        [0.81, far + y, length],
        [-0.81, far + y, length],
      ],
      [0, normal, (normal * (near - far)) / length],
    );
  for (const sign of [-1, 1])
    plank.poly(
      [
        [sign * 0.81, near, 0],
        [sign * 0.81, far, length],
        [sign * 0.81, far - 0.12, length],
        [sign * 0.81, near - 0.12, 0],
      ],
      [sign, 0, 0],
    );
  const entryX = x + 4.3,
    entryZ = 409.76;
  put(type([plank.build()], K.SOLID, 1e9, 1e9, 2800, 0, NO_BAKE), entryX, 0, entryZ);
  addStructure(
    entryX,
    0,
    entryZ + length / 2,
    0,
    1,
    [
      {
        x: 0,
        z: 0,
        hx: 0.81,
        hz: length / 2,
        bottom: 0.8,
        cap: (_, v) => mix(near, far, clamp(v / length + 0.5, 0, 1)),
      },
    ],
    () => !ferryMoving,
  );
}
function harborPassage() {
  const route = [];
  let length = 0;
  for (const [a, b, c, d] of ferryCurves)
    for (let i = route.length ? 1 : 0; i <= 100; i++) {
      const t = i / 100,
        u = 1 - t;
      const at = (k) => u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * d[k];
      const x = at(0),
        z = at(1),
        prev = route[route.length - 1];
      if (prev) length += hypot(x - prev.x, z - prev.z);
      route.push({ x, z, s: length });
    }
  return { route, length };
}
function createHarborPassage(world, upload, onLand) {
  const { route, length } = harborPassage(),
    start = world.ferryStart;
  const ship = new Float32Array(world.inst, start * 48, 8),
    plank = new Float32Array(world.inst, (start + 1) * 48, 4);
  let distance = 0,
    i = 1,
    hold = 0;
  function gangway(stowed) {
    plank[1] = stowed ? -300 : 0;
    upload((start + 1) * 48, plank);
  }
  function placeShip(x, z, yaw) {
    ship[0] = x;
    ship[2] = z;
    ship[5] = sin(yaw / 2);
    ship[7] = cos(yaw / 2);
    upload(start * 48, ship);
  }
  function finish() {
    ferryMoving = false;
    placeShip(...berthPoint, -PI / 2);
    gangway(false);
  }
  function update(dt) {
    const remaining = length - distance;
    const speed = min(18, 1.35 + remaining * 0.065);
    distance = min(length, distance + dt * speed);
    while (i < route.length - 1 && route[i].s < distance) i++;
    const a = route[i - 1],
      b = route[i],
      span = b.s - a.s,
      t = clamp((distance - a.s) / span, 0, 1);
    const x = mix(a.x, b.x, t),
      z = mix(a.z, b.z, t),
      ux = (b.x - a.x) / span,
      uz = (b.z - a.z) / span;
    placeShip(x, z, atan2(-ux, -uz));
    // Ease from a stern chase view to the offshore side so the quay and
    // the gap between the hull and fenders are visible on the final approach.
    const side = 1 - sstep(0, 95, remaining);
    F[CX] = x - ux * 14 - uz * side * 9;
    F[CZ] = z - uz * 14 + ux * side * 9;
    F[CY] = 7 + 2 * side;
    const tx = x + ux * 5 - F[CX],
      tz = z + uz * 5 - F[CZ];
    F[YAW] = atan2(tx, -tz);
    F[PIT] = atan2(1.8 - F[CY], hypot(tx, tz));
    F[VX] = F[VY] = F[VZ] = 0;
    if (distance === length) {
      gangway(false);
      hold += dt;
      if (hold >= 2.5) {
        finish();
        onLand();
      }
    }
  }
  return {
    get active() {
      return ferryMoving;
    },
    get distance() {
      return distance;
    },
    begin() {
      ferryMoving = true;
      distance = hold = 0;
      i = 1;
      gangway(true);
      F[RESET] = 1;
      update(0);
    },
    cancel() {
      if (ferryMoving) finish();
    },
    update,
  };
}
