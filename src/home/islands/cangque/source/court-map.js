// The royal precinct and its moat are measured from four straight survey lines.

const WALL_X = 130,
  WALL_Z = 188;
const INNER_X = 139,
  INNER_Z = 198,
  OUTER_X = 166,
  OUTER_Z = 226;
const rectLoop = (x0, z0, x1, z1) => [
  [x0, z0],
  [x1, z0],
  [x1, z1],
  [x0, z1],
];
const innerBank = rectLoop(-INNER_X, -INNER_Z, INNER_X, INNER_Z);
const feed = riverX(-CITY_Z);
const outerBank = [
  [-166, -226],
  [81, -226],
  [93, -276],
  [78, -308],
  [feed - 9, -CITY_Z],
  [feed + 9, -CITY_Z],
  [98, -308],
  [113, -275],
  [101, -226],
  [166, -226],
  [166, 226],
  [-166, 226],
  [-166, 96],
  [-288, 96],
  [-288, -105],
  [-262, -105],
  [-262, 72],
  [-166, 72],
];
// A narrow throat joins two garden pools. Its straight banks receive the bent gallery.
const gardenBank = [
  [204, -111],
  [230, -132],
  [278, -122],
  [324, -85],
  [323, -56],
  [302, -24],
  [264, 8],
  [260, 28],
  [260, 62],
  [292, 83],
  [316, 110],
  [302, 137],
  [270, 151],
  [230, 135],
  [203, 112],
  [211, 84],
  [238, 62],
  [238, 28],
  [230, 9],
  [200, -27],
  [188, -65],
];
const bankLoops = [outerBank, innerBank, gardenBank];
const CITY_BED = 3;
const urbanWaterBands = [];
function insideLoop(x, z, p) {
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[j],
      b = p[i];
    if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
function cityWet(x, z) {
  if (abs(x) < INNER_X && abs(z) < INNER_Z) return false;
  if (x >= 188 && x <= 324 && z >= -132 && z <= 151) return insideLoop(x, z, gardenBank);
  return insideLoop(x, z, outerBank);
}
function cityPaved(x, z) {
  if (abs(x) < WALL_X && abs(z) < WALL_Z) {
    if (z < -131 && abs(x) > 12 && abs(x) < 110) return false;
    return abs(x) < 81 || abs(z - 82) < 6 || abs(z + 77) < 5 || abs(x) > 117 || abs(z) > 174;
  }
  return (
    (abs(x) < 13 && z > 186) ||
    (abs(z + 18) < 6 && (x < -130 || x > 130)) ||
    (x < -180 &&
      x > -324 &&
      z > -113 &&
      z < 127 &&
      (abs(x + 306) < 9 || abs(x + 242) < 8 || abs(z - 85) < 25 || abs(z + 18) < 6 || abs(z + 98) < 5)) ||
    (z > 245 &&
      z < 350 &&
      abs(x) < 105 &&
      (abs(abs(x) - 32) < 6 || abs(abs(x) - 83) < 4 || abs(z - 256) < 6 || abs(z - 319) < 5)) ||
    (abs(x) < 8 && z < -185)
  );
}
function urbanMeshes() {
  const ground = new MB(),
    water = new MB();
  // Scan each interval between shoreline vertices, so the land, bed and water
  // share an exact edge even along the oblique garden and river banks.
  const edges = [];
  for (const loop of bankLoops)
    for (let i = 0; i < loop.length; i++) {
      const a = loop[i],
        b = loop[(i + 1) % loop.length];
      if (a[1] !== b[1])
        edges.push({
          minZ: min(a[1], b[1]),
          maxZ: max(a[1], b[1]),
          xAt: (z) => a[0] + ((z - a[1]) * (b[0] - a[0])) / (b[1] - a[1]),
        });
      if (a[1] === -CITY_Z && b[1] === -CITY_Z) continue;
      const nx = b[1] - a[1],
        nz = a[0] - b[0],
        l = hypot(nx, nz);
      const sign = cityWet((a[0] + b[0]) * 0.5 + (0.12 * nx) / l, (a[1] + b[1]) * 0.5 + (0.12 * nz) / l) ? 1 : -1;
      // Put the collision box behind the visible wall face, on the dry side.
      const halfDepth = .55, count = ceil(l/12), yaw = -atan2(b[1]-a[1], b[0]-a[0]);
      for (let j=0; j<count; j++) {
        const t=(j+.5)/count;
        addStructure(mix(a[0],b[0],t)-sign*nx/l*halfDepth, 0, mix(a[1],b[1],t)-sign*nz/l*halfDepth,
          yaw, 1, [{x:0,z:0,hx:l/(2*count)+.025,hz:halfDepth,bottom:CITY_BED-.1,top:LAND,grass:false}]);
      }
      for (const [y0, y1, mat] of [
        [CITY_BED, 9.63, M.QUAY],
        [9.63, LAND, M.TRIM],
      ]) {
        ground.mat = mat;
        ground.poly(
          [
            [a[0], y0, a[1]],
            [b[0], y0, b[1]],
            [b[0], y1, b[1]],
            [a[0], y1, a[1]],
          ],
          [nx * sign, 0, nz * sign],
        );
      }
    }
  const levels = [...new Set([-CITY_Z, CITY_Z, ...bankLoops.flat().map((p) => p[1])])].sort((a, b) => a - b);
  const left = { xAt: () => -CITY_X },
    right = { xAt: () => CITY_X };
  function strip(m, l, r, a, b, y, mat) {
    m.mat = mat;
    m.poly(
      [
        [l.xAt(a), y, a],
        [r.xAt(a), y, a],
        [r.xAt(b), y, b],
        [l.xAt(b), y, b],
      ],
      [0, 1, 0],
    );
  }
  urbanWaterBands.length=0;
  for (let i = 1; i < levels.length; i++) {
    const a = levels[i - 1],
      b = levels[i],
      z = (a + b) / 2;
    const crossings = [
      left,
      ...edges.filter((e) => e.minZ < z && e.maxZ > z).sort((e, f) => e.xAt(z) - f.xAt(z)),
      right,
    ];
    for (let j = 1; j < crossings.length; j++) {
      const l = crossings[j - 1],
        r = crossings[j],
        wet = cityWet((l.xAt(z) + r.xAt(z)) / 2, z);
      strip(ground, l, r, a, b, wet ? CITY_BED : LAND, wet ? M.FLOOR : M.GROUND);
      if (wet) {
        strip(water, l, r, a, b, WATER, 0);
        urbanWaterBands.push([a,b,l.xAt(a),l.xAt(b),r.xAt(a),r.xAt(b)]);
      }
    }
  }
  return { ground: ground.build(), water: water.build() };
}
