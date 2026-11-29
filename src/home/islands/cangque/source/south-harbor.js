// South is seaward. The gate forecourt, waiting terrace and passenger quay
// meet edge to edge. Quay walls descend below the sampled seabed.
function buildSouthHarbor({ mesh, block, place, balRun, paint, gH, gardens, occupied }) {
  const deck = LAND + 0.12;
  function quay(x0, x1, z0, z1, top) {
    let bottom = -2;
    for (const x of [x0, (x0 + x1) / 2, x1])
      for (const z of [z0, (z0 + z1) / 2, z1]) bottom = min(bottom, gH(x, z) - 1.2);
    const x = (x0 + x1) / 2,
      z = (z0 + z1) / 2;
    block(x, bottom, z, x1 - x0, top - 0.32 - bottom, z1 - z0, M.ASHLAR, false);
    block(x, top - 0.32, z, x1 - x0, 0.32, z1 - z0, M.PAVE, false);
    addStructure(x, bottom, z, 0, 1, [
      { x: 0, z: 0, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, bottom: 0, top: top - bottom },
    ]);
  }
  const sections = [
    [423, 468, 17],
    [468, 483, 24],
    [483, 504, 15],
    [504, 533, 9.5],
    [533, 554, 13.5],
  ];
  for (const [a, b, half] of sections) quay(-half, half, a, b, deck);
  quay(-97.5, -74.5, 433, 547, 8.1);
  quay(-74.5, -18.5, 441, 455, 8.1);
  // Gate columns and their entire stone shoes sit inboard of the landward plaza.
  place('harbor', 0, deck, 451, 0, 0.83);
  for (const x of [-103, -67]) place('warehouse', x, gH(x, 422), 422);

  function lamp(x, y, z, tall = false) {
    const h = tall ? 4.5 : 2.1;
    block(x, y, z, 1.05, 0.35, 1.05, M.TRIM);
    block(x, y + 0.35, z, 0.37, h - 0.35, 0.37, M.WOOD);
    block(x, y + h, z, 0.87, 0.82, 0.87, M.OCHRE);
    block(x, y + h + 0.82, z, 1.15, 0.18, 1.15, M.SLATE);
  }
  function seat(x, y, z) {
    for (const v of [-1, 1]) block(x, y, z + v * 1.35, 0.76, 0.46, 0.46, M.ASHLAR);
    block(x, y + 0.46, z, 1.02, 0.23, 3.7, M.WOOD);
  }
  function banner(x, y, z, inward) {
    const h = 6.35,
      arm = 2.4,
      xx = x + inward * arm * 0.5;
    block(x, y, z, 0.84, 0.4, 0.84, M.ASHLAR);
    block(x, y + 0.4, z, 0.24, h - 0.4, 0.24, M.WOOD);
    block(xx, y + h - 0.3, z, arm + 0.3, 0.15, 0.16, M.OCHRE);
    // The hem curves down away from the fastening rings. Front and back
    // share the cloth silhouette, with a narrow woven border at the foot.
    for (let i = 0; i < 8; i++) {
      const a = 0.25 + (1.95 * i) / 8,
        b = 0.25 + (1.95 * (i + 1)) / 8;
      const cloth = (u, t) => [
        x + inward * u,
        y + h - 0.28 - (2.45 + 0.3 * sin((PI * u) / 2.4)) * t,
        z + 0.12 * sin(3 * u) * (t + 0.2),
      ];
      for (const [lo, hi, mat] of [
        [0, 0.83, M.RED],
        [0.83, 0.91, M.OCHRE],
        [0.91, 1, M.RED],
      ]) {
        const pts = [cloth(a, lo), cloth(b, lo), cloth(b, hi), cloth(a, hi)];
        mesh.mat = mat;
        mesh.poly(pts, [0, 0, 1]);
        mesh.poly(
          pts.map(([px, py, pz]) => [px, py, pz - 0.035]),
          [0, 0, -1],
        );
      }
    }
  }
  function goods(x, y, z, fruit) {
    block(x, y, z, 4.7, 0.86, 1.35, M.WOOD);
    for (let k = -1; k <= 1; k++) {
      block(x + k * 1.39, y + 0.86, z, 1.25, 0.12, 1.1, M.SCREEN);
      for (let i = 0; i < 3; i++)
        mesh.lathe(
          [
            [0.19, 0, fruit ? M.OCHRE : M.JADE],
            [0.24, 0.18],
            [0.12, 0.38],
            [0, 0.4],
          ],
          { cx: x + k * 1.39 + (i - 1) * 0.35, cy: y + 0.98, cz: z + 0.11 * (i % 2), seg: 8 },
        );
    }
  }
  function stall(x, z, side, fruit) {
    const y = gH(x, z);
    for (const i of [-1, 1]) for (const j of [-1, 1]) block(x + i * 2.75, y, z + j * 1.35, 0.2, 3.1, 0.2, M.WOOD);
    // A shallow fabric canopy faces the street. The seven panels share seams.
    for (let k = 0; k < 7; k++) {
      const a = z - 3.5 + k,
        b = a + 1;
      const v = (u, zz, h) => [x + side * u, y + h, zz];
      mesh.mat = k % 2 ? M.LIME : fruit ? M.RED : M.JADE;
      const pts = [v(-3.4, a, 2.75), v(3.4, a, 3.48), v(3.4, b, 3.48), v(-3.4, b, 2.75)];
      mesh.poly(pts, [-side * 0.11, 1, 0]);
      mesh.poly(
        pts.map(([px, py, pz]) => [px, py - 0.06, pz]),
        [side * 0.11, -1, 0],
      );
      mesh.poly([v(-3.4, a, 2.75), v(-3.4, b, 2.75), v(-3.4, b, 2.38), v(-3.4, a, 2.38)], [-side, 0, 0]);
    }
    addStructure(x, y, z, 0, 1, [
      { x: 0, z: 0, hx: 3.4, hz: 3.5, roof: (u) => 3.115 + (side * u * 0.73) / 6.8, lip: 0.08 },
    ]);
    goods(x, y, z, fruit);
    occupied.push([x, z, 5.6]);
  }
  function planted(x, y, z, width, length, species) {
    block(x, y, z, width, 0.43, length, M.ASHLAR);
    block(x, y + 0.43, z, width - 0.4, 0.1, length - 0.4, M.SOIL);
    gardens.push({ x, y: y + 0.53, z, w: width, d: length, kind: species });
    occupied.push([x, z, max(width, length) / 2 + 1]);
  }
  // Rest places flank the approach. Paint cross paths into the original
  // ground material, retaining the uninterrupted gate-to-gate walking line.
  for (const side of [-1, 1]) {
    for (const z of [243, 322, 401, 461, 541]) {
      const x = side * (z >= 423 ? 10.7 : 9.6);
      banner(x, z >= 423 ? deck : gH(x, z), z, -side);
    }
    for (const z of [262, 357, 428, 496, 550]) {
      const x = side * (z >= 483 ? 11.7 : 10.4);
      lamp(x, z >= 423 ? deck : gH(x, z), z, z === 550);
    }
    for (const z of [282, 372, 414]) {
      for (let t = 8; t <= 28; t += 2.5) paint(side * t, z, 2.4, 0, 255, 0.8);
      const bedX=side>0 && z===414 ? 10.8 : side*12.8;
      planted(bedX, gH(bedX, z + 7), z + 7, 3.1, 7, z === 372 ? 'pine' : 'bloom');
      seat(side * 11.7, gH(side * 11.7, z + 1), z + 1);
    }
    for (const z of [291, 345]) stall(side * 19.5, z + (side > 0 ? 5 : 0), side, z === 291);
    // The dredged basin cuts under the former east shelter. Keep its feet,
    // bench and roof together on the flat strip north of the freight apron.
    const px = side < 0 ? -22.5 : 27,
      pz = side < 0 ? 385 : 371;
    place('garden', px, gH(px, pz), pz, PI / 2, 0.85);
    seat(px, gH(px, pz), pz);
    place('garden', side * 17.7, deck, 475, PI / 2, 0.72);
    seat(side * 17.7, deck, 475);
    planted(side * 12.8, deck, 437, 3.4, 7, 'bloom');
    for (const [a, b, x] of [
      [484, 502, 14.4],
      [506, 531, 8.95],
      [534, 552, 12.9],
    ])
      if (side < 0 || a !== 506) balRun([side * x, deck, a], [side * x, deck, b]);
    for (const z of [510, 525]) block(side * 7.5, deck, z, 0.72, 1.15, 0.72, M.WOOD);
  }
  // Landing steps descend along the east side, from the waiting terrace to
  // the low boarding stage. A moored, covered passenger skiff identifies it from the sea.
  const waterDeck = 1.58,
    n = 48,
    tread = 0.5;
  for (let i = 0; i < n; i++)
    quay(9.5, 15.0, 504 + i * tread, 504 + (i + 1) * tread, deck - ((i + 1) * (deck - waterDeck)) / n);
  quay(9.5, 20, 528, 533, waterDeck);
  quay(13.5, 20, 533, 547, waterDeck);
  for (const z of [530, 545]) block(19.1, waterDeck, z, 0.56, 0.86, 0.56, M.WOOD);
  // The inner quay reaches into the excavated basin. Steps run along the
  // retaining wall, connecting the high road to the lower freight apron.
  quay(27, 105, 385, 396, deck);
  quay(27, 40, 396, 410, deck);
  for (let i = 0; i < 44; i++) {
    const a = 40 + i * 0.6;
    quay(a, a + 0.6, 396, 410, deck - ((i + 1) * (deck - 1.75)) / 44);
  }
  quay(66.4, 105, 396, 410, 1.75);
  quay(105, 112, 401, 479, 1.75);
  // Return berth against the east bank, with a clear open water face.
  for (const x of [69, 78, 91, 102]) {
    block(x, 1.75, 408.85, 0.68, 0.65, 0.68, M.WOOD);
    block(x, 0.25, 410.15, 0.55, 1.55, 0.44, M.WOOD);
  }
  for (const z of [416, 434, 453, 472]) {
    block(106, 1.75, z, 0.68, 0.65, 0.68, M.WOOD);
    block(104.85, 0.25, z, 0.44, 1.55, 0.55, M.WOOD);
  }
  // Lighted channel marks stand outside the navigable corridor.
  for (const [x, z] of [
    [0, 1010],
    [31, 790],
    [61, 638],
  ])
    for (const side of [-1, 1]) {
      const xx = x + side * 28,
        bed = gH(xx, z);
      mesh.lathe(
        [
          [0.44, bed, M.WOOD],
          [0.44, 1.2],
          [1.05, 1.4, side < 0 ? M.RED : M.JADE],
          [0.83, 2.5],
          [0.26, 3.2],
          [0.25, 4, M.OCHRE],
          [0, 4.4],
        ],
        { cx: xx, cz: z, seg: 12 },
      );
      addStructure(xx, bed, z, 0, 1, [{ x: 0, z: 0, hx: 1, hz: 1, disc: 1, bottom: 0, top: 4.4 - bed }]);
    }
  place('warehouse', 85, gH(85, 373), 373);
  for (const x of [72, 79, 97]) {
    block(x, deck, 392, 2.7, 1.2, 1.8, M.WOOD);
    block(x + 0.25, deck + 1.2, 392, 1.6, 0.7, 1.4, M.SCREEN);
  }
  for (let x = 9; x < 29; x += 2) paint(x, 389, 2.8, 0, 255, 0.8);
}
