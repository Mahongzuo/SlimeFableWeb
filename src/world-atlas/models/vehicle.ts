import { Shapes, tau, metal, rubber, paint, light, glass, cloth } from './shapes';
import { colors, mix, skin } from './wardrobe';
// length, height, beam, belt line, roof start and end, axle offset and radius
export const profiles: Record<string, number[]> = {
  hatch: [4, 1.52, 1.78, 0.61, -0.39, 0.135, 0.318, 0.319],
  sedan: [4.68, 1.47, 1.84, 0.633, -0.287, 0.105, 0.316, 0.327],
  suv: [4.79, 1.8, 1.96, 0.63, -0.412, 0.164, 0.325, 0.381],
  wagon: [4.85, 1.52, 1.87, 0.66, -0.425, 0.111, 0.31, 0.324],
  sport: [4.54, 1.29, 1.96, 0.634, -0.247, 0.064, 0.31, 0.34],
  convertible: [4.42, 1.38, 1.87, 0.62, -0.22, 0.081, 0.322, 0.33],
  classic: [5.18, 1.49, 1.98, 0.607, -0.267, 0.082, 0.314, 0.359],
  pickup: [5.54, 1.84, 2, 0.646, -0.103, 0.147, 0.34, 0.395],
  taxi: [4.53, 1.57, 1.82, 0.58, -0.324, 0.166, 0.32, 0.326],
  van: [5.16, 2.13, 2.04, 0.52, -0.451, 0.272, 0.324, 0.368],
  cargo: [5.72, 2.54, 2.12, 0.48, -0.477, 0.28, 0.332, 0.379],
  bus: [11, 3.22, 2.47, 0.46, -0.48, 0.442, 0.313, 0.49],
  double: [11.8, 4.3, 2.52, 0.31, -0.485, 0.465, 0.335, 0.51],
  school: [10.1, 3.2, 2.45, 0.53, -0.48, 0.309, 0.327, 0.5],
  rv: [7.1, 3.09, 2.46, 0.48, -0.483, 0.269, 0.328, 0.431],
  truck: [9, 3.53, 2.5, 0.445, 0.182, 0.418, 0.352, 0.502],
  offroad: [4.42, 1.96, 1.91, 0.652, -0.405, 0.155, 0.314, 0.414],
  farm: [3.8, 2.56, 1.93, 0.531, -0.356, 0.019, 0.3, 0.491],
  trike: [2.91, 1.87, 1.36, 0.412, -0.429, 0.185, 0.334, 0.268],
  bike: [1.79, 1.12, 0.57, 0.6, 0, 0, 0.31, 0.34],
  metro: [16, 3.46, 2.91, 0.45, -0.476, 0.476, 0.343, 0.44],
  express: [22, 3.77, 3.26, 0.52, -0.46, 0.22, 0.346, 0.41],
  cable: [3.1, 3.26, 2.5, 0.35, -0.427, 0.427, 0.32, 0.23],
  trailer: [12, 3.8, 2.5, 0.31, -0.49, 0.49, 0.347, 0.48],
};
export const usa = [
  'sedan',
  'sport',
  'convertible',
  'suv',
  'pickup',
  'classic',
  'taxi',
  'van',
  'bus',
  'school',
  'rv',
  'truck',
];
const aliases: Record<string, string> = {
  car: 'sedan',
  camper: 'rv',
  safari: 'offroad',
  rickshaw: 'trike',
  cart: 'trike',
  tractor: 'truck',
  farmtractor: 'farm',
  bullet_head: 'express',
  bullet_car: 'metro',
  alpineloco: 'metro',
  alpinecar: 'metro',
  cablecar: 'cable',
};
export const supported = (k: string) => !!(profiles[k] || aliases[k]);
const lacquer = colors('e84332 307fc0 78c6b6 f4e8d4 364351 d34358 879eb9 c3d555 ee8246 078482 f6f6fc 635384');
const chrome = 0xd2dce1,
  ink = 0x191e26,
  tyre = 0x252731,
  tint = 0x355060,
  white = 0xf9ffff;
export interface VehicleAppearance {
  kind: string;
  length: number;
  height: number;
  width: number;
  body: number;
  interior: number;
  rim: number;
  seed: number;
}
export function vehicle(kind: string, seed: number, volume = 0, area = 0): VehicleAppearance {
  const h = mix(seed);
  if (kind === 'car')
    kind = (
      volume === 5
        ? usa.slice(0, 6)
        : ['hatch', 'sedan', 'sedan', 'wagon', 'sport', 'classic', 'suv', 'van', 'cargo', 'pickup', 'convertible']
    )[(h + area) % (volume === 5 ? 6 : 11)];
  if (kind === 'bus' && area % 3 === 1 && h % 3 === 0) kind = 'double';
  kind = aliases[kind] ?? kind;
  const [length, height, width] = profiles[kind];
  return {
    kind,
    seed,
    length,
    height,
    width,
    body:
      kind === 'taxi' || kind === 'school'
        ? 0xffb819
        : kind === 'metro' || kind === 'express'
          ? 0xe5f2f6
          : kind === 'bus' || kind === 'double'
            ? [0x2ba9ba, 0xd95144, 0x3c74ad][area % 3]
            : lacquer[h % lacquer.length],
    interior: [0x885744, 0x353642, 0xb89a79, 0x485867][h % 4],
    rim: (h >> 8) & 3,
  };
}
const rounded = (x: number) => Math.sign(x) * Math.abs(x) ** 0.46;
export function automobile(g: any, v: VehicleAppearance, lod: number, T: any) {
  const q = new Shapes(g, lod),
    { kind: k, body: c, interior } = v;
  const [L, H, W, belt, rear, front, ax, r] = profiles[k],
    w = W / 2,
    B = H * belt,
    F = L * front,
    A = L * rear;
  const rail = k === 'metro' || k === 'express',
    cab = k === 'cable',
    bus = rail || k === 'bus' || k === 'school' || k === 'double',
    work = ['truck', 'pickup', 'farm'].includes(k);
  const bike = k === 'bike',
    trike = k === 'trike',
    classic = k === 'classic' || k === 'offroad',
    open = k === 'convertible';
  const tall = bus || cab || ['trike', 'van', 'rv', 'truck', 'cargo'].includes(k);
  const near = lod === 0,
    small = lod >= 2,
    far = lod === 3,
    n = [24, 14, 9, 6][lod];
  const oval = q.oval.bind(q),
    line = q.line.bind(q),
    box = q.box.bind(q),
    loop = q.loop.bind(q);
  const pivots: number[][] = [[0, 0, 0, 0]];
  if (far && !bike) {
    q.style(0, paint);
    q.use(c);
    g.loft(
      [
        [-0.5, 0.77, 0.87],
        [-0.399, 0.998, 1],
        [0.34, 1, 1],
        [0.5, 0.76, 0.87],
      ].map(([x, h, width]) => [
        [x * L, 0.22, -w * width],
        [x * L, B * h, -w * width],
        [x * L, B * h, w * width],
        [x * L, 0.22, w * width],
      ]),
    );
    q.style(0, glass);
    q.use(tint);
    const top = cab ? H * 0.79 : H;
    g.loft(
      [
        [B * 0.86, w * 0.94, Math.max(-0.472 * L, A - 0.14 * L), Math.min(0.477 * L, F + 0.165 * L)],
        [top, w * 0.82, A, F],
      ].map(([y, b, a, d]) => [
        [a, y, -b],
        [a, y, b],
        [d, y, b],
        [d, y, -b],
      ]),
    );
    if (!open) {
      q.style(0, paint);
      box(c, (A + F) * 0.5, top, 0, F - A, 0.098, w * 1.71);
    }
    if (k === 'taxi') box(0xffdc50, 0, H + 0.058, 0, 0.22, 0.101, 0.39);
    if (k === 'truck') box(white, -L * 0.16, (B + H) * 0.5, 0, L * 0.61, H - B, W);
    if (!cab)
      for (const s of [-1, 1])
        for (const side of [-1, 1]) {
          if (trike && s > 0 && side < 0) continue;
          const x = L * ax * s,
            z = trike && s > 0 ? 0 : side * (w - 0.03);
          q.style(pivots.push([x, r, z, r]) - 1, rubber);
          oval(tyre, x, r, z, r, r, 0.17, 8, 4);
          oval(chrome, x, r, z + side * 0.133, r * 0.52, r * 0.52, 0.051, 6, 3);
        }
  } else {
    function wheels(x: number, side: number, R: number) {
      const narrow = bike || trike,
        z = side * (w - (bike ? 0 : trike ? 0.052 : Math.min(0.152, R * 0.326) - 0.043)),
        width = bike ? 0.025 : trike ? 0.074 : Math.min(0.152, R * 0.326);
      const o = side || 1,
        face = z + width * o,
        ring = (color: number, depth: number, radius: number, d: number, segments = n) =>
          loop(color, x, R, depth, radius, radius, d, segments);
      const id = pivots.push([x, R, z, R]) - 1;
      q.style(id, rubber);
      if (bike) ring(tyre, z, R - width, width, far ? 7 : n);
      else {
        q.use(tyre);
        const rows = far
          ? [
              [-1, 0.92],
              [1, 0.92],
            ]
          : [
              [-1, 0.84],
              [-0.82, 0.97],
              [-0.57, 1],
              [0.57, 1],
              [0.82, 0.97],
              [1, 0.84],
            ];
        g.loft(
          rows.map(([u, d]) =>
            Array.from({ length: n }, (_, j) => [
              x + R * d * Math.cos((j * tau) / n),
              R + R * d * Math.sin((j * tau) / n),
              z + u * width,
            ]),
          ),
        );
        if (near) {
          ring(0x35363c, face, R * 0.8, 0.009);
          for (let i = 0; i < 24; i++) {
            const a = (i * tau) / 24;
            line(
              ink,
              [-0.62, 0, 0.62].map((f) => [
                x + R * Math.cos(a + 0.046 * Math.abs(f)),
                R + R * Math.sin(a + 0.046 * Math.abs(f)),
                z + width * f,
              ]),
              0.005,
              3,
            );
          }
        }
      }
      q.style(id, metal);
      const depth = face + o * 0.013;
      if (!bike) oval(far ? chrome : 0x494f59, x, R, depth, R * 0.673, 0.674 * R, 0.018, n, far ? 3 : 5);
      if (!small || (bike && !far)) {
        ring(chrome, depth + o * 0.016, R * (bike ? 0.91 : 0.644), bike ? 0.011 : 0.014);
        const count = bike ? (near ? 24 : 7) : 5 + v.rim;
        for (let i = 0; i < count; i++) {
          const a = (i * tau) / count;
          line(
            chrome,
            [
              [x, R, depth + o * 0.045],
              [
                x + Math.cos(a) * R * (bike ? 0.92 : 0.63),
                R + Math.sin(a) * R * (bike ? 0.92 : 0.63),
                depth + o * 0.029,
              ],
            ],
            bike ? 0.003 : [0.032, 0.02],
            near ? 6 : 4,
          );
        }
        if (!bike && near) {
          ring(0x8a9096, depth + 0.019 * o, 0.433 * R, 0.024, 18);
          box(0xa7372a, x - R * 0.37, R, depth + 0.018 * o, 0.056, 0.135, 0.024, 0.01);
        }
        oval(chrome, x, R, depth + 0.035 * o, 0.074, 0.074, 0.039, 10, 4);
      }
      q.style();
    }
    if (bike) {
      const back = [-L * ax, r, 0],
        pedal = [-0.092, 0.299, 0],
        saddle = [-0.25, 0.89, 0],
        fork = [0.403, 0.84, 0],
        head = [L * ax, r, 0];
      q.style(0, paint);
      line(c, [pedal, back, saddle, pedal, fork, saddle], 0.024, near ? 12 : 6);
      line(c, [head, fork, [0.39, 1, 0]], 0.027);
      q.style(0, metal);
      line(
        chrome,
        [
          [0.36, 1.029, -w],
          [0.418, 0.965, -0.147],
          [0.418, 0.965, 0.147],
          [0.36, 1.029, w],
        ],
        0.018,
      );
      oval(ink, -0.25, 0.925, 0, 0.133, 0.045, 0.083, n, 6);
      loop(ink, -0.092, 0.299, 0.043, 0.106, 0.106, 0.014, n);
      line(
        ink,
        [
          [-0.57, 0.373, 0.045],
          [-0.092, 0.403, 0.045],
          [0.016, 0.301, 0.045],
          [-0.092, 0.19, 0.045],
          [-0.57, 0.309, 0.045],
        ],
        0.008,
      );
      for (const s of [-1, 1]) {
        line(
          chrome,
          [
            [-0.092, 0.299, 0],
            [-0.092, 0.299 + s * 0.154, s * 0.076],
          ],
          0.014,
        );
        box(ink, -0.092, 0.299 + s * 0.154, s * 0.123, 0.078, 0.025, 0.117);
        wheels(L * ax * s, 0, r);
      }
    } else {
      const bottom = Math.min(0.256, B * 0.29),
        nose = tall ? 0.47 : 0.412,
        deck = 0.472 * L;
      const rf = Math.min(L * 0.485, F + (tall ? 0.044 : k === 'sport' ? 0.241 : 0.165) * L),
        ra = work ? A - 0.036 * L : Math.max(-0.486 * L, A - L * (tall ? 0.022 : 0.144));
      const top = H * (cab ? 0.793 : 1),
        roofW = w * (tall ? 0.937 : 0.796);
      q.style(0, paint);
      // Stations run tail to nose. Each cross-section has a rolled shoulder and a flatter bonnet.
      q.use(c);
      const stations = far
        ? [
            [-0.5, 0.82, 0.945],
            [-0.39, 1, 1],
            [0.37, 1, 1],
            [0.5, 0.846, 0.9],
          ]
        : [
            [-0.5, 0.72, 0.845],
            [-0.49, 0.916, 0.962],
            [-0.435, 0.989, 0.992],
            [-0.325, 1, 1],
            [-0.13, 1.012, 0.994],
            [0.153, 1.01, 0.993],
            [0.33, 0.999, 0.997],
            [nose, 0.97, 0.993],
            [0.487, 0.868, 0.933],
            [0.5, 0.73, 0.798],
          ];
      g.loft(
        stations.map(([a, d, b]) =>
          Array.from({ length: n }, (_, j) => {
            const t = (j * tau) / n;
            return [
              a * L,
              bottom + (B * d - bottom) * (0.5 + 0.5 * rounded(Math.cos(t))),
              w * b * rounded(Math.sin(t)),
            ];
          }),
        ),
      );
      if (!cab) {
        for (const s of [-1, 1]) {
          if (trike && s > 0) {
            wheels(L * ax, 0, r);
            q.style(0, metal);
            for (const side of [-1, 1])
              line(
                chrome,
                [
                  [L * ax, r, 0.095 * side],
                  [L * 0.293, B, 0.095 * side],
                ],
                0.027,
              );
          } else
            for (const f of [-1, 1]) {
              const R = k === 'farm' && s < 0 ? r * 1.43 : r,
                X = L * ax * s;
              wheels(X, f, R);
              if (!small || !bus) {
                q.style(0, rubber);
                line(
                  ink,
                  Array.from({ length: 13 }, (_, j) => [
                    X + Math.cos((j * Math.PI) / 12) * R * 1.069,
                    R + Math.sin((j * Math.PI) / 12) * R * 1.062,
                    f * (w + 0.012),
                  ]),
                  0.046,
                  8,
                );
              }
            }
          if (!small)
            line(
              ink,
              [
                [s * L * ax, r, -w * 0.89],
                [s * L * ax, r, w * 0.89],
              ],
              0.045,
            );
        }
      } else {
        line(
          ink,
          [
            [0, top, 0],
            [0, H, 0],
          ],
          0.064,
        );
        line(
          chrome,
          [
            [-L * 0.354, H, 0],
            [L * 0.354, H, 0],
          ],
          0.061,
        );
      }
      if (k === 'truck' || k === 'trailer') {
        const end = k === 'truck' ? A - 0.16 : deck;
        box(0xe8e7dd, (end - deck) / 2, (B + H) * 0.5, 0, end + deck, H - B + 0.09, W, 0.092);
        for (const s of [-1, 1]) box(c, (end - deck) / 2, B + 0.153, s * (w + 0.006), end + deck, 0.12, 0.018);
      }
      if (k === 'pickup') {
        box(ink, -L * 0.292, B + 0.006, 0, L * 0.323, 0.049, W * 0.86, 0.024);
        for (const side of [-1, 1]) box(c, -L * 0.29, B + 0.067, w * 0.908 * side, L * 0.36, 0.153, 0.117, 0.032);
        box(c, -L * 0.465, B + 0.048, 0, 0.119, 0.173, W * 0.94, 0.041);
      }
      if (rail || cab || k === 'double') {
        q.style(0, paint);
        box(c, 0, B - 0.057, 0, L * 0.953, 0.136, W * 0.97, 0.044);
        if (k === 'double') box(c, 0, (B + H) / 2, 0, L * 0.967, 0.164, W * 0.991, 0.041);
      }
      if (!small && k !== 'trailer') {
        // Dark door liners and padded rear bench hide the painted top of the lower shell.
        q.style(0, rubber);
        box(ink, (ra + rf) / 2, B + 0.013, 0, rf - ra - 0.287, 0.085, W * 0.889, 0.035);
        box(interior, A + 0.093, B + 0.068, 0, 0.18, 0.196, W * 0.72, 0.079);
        for (const s of [-1, 1]) {
          oval(interior, A + 0.124, B + 0.193, s * w * 0.43, 0.089, 0.114, 0.145);
          line(
            ink,
            [
              [ra, B - 0.047, s * w * 0.889],
              [(F + A) * 0.5, B + 0.017, s * w * 0.919],
              [rf, B - 0.047, s * w * 0.89],
            ],
            0.041,
          );
          const x = (F + A) / 2;
          if (!bus && !work) {
            for (const d of [x, Math.min(L * 0.206, rf - 0.04)]) {
              line(
                0x344352,
                [
                  [d, B + 0.014, s * w * 0.958],
                  [d, B - 0.146, s * w * 0.996],
                  [d - 0.012, bottom + 0.168, s * w * 0.996],
                  [d - 0.034, bottom + 0.098, s * w * 0.977],
                ],
                0.007,
                5,
              );
            }
          }
          if (near) {
            for (let j = 0; j < 3; j++)
              line(
                0x4f5961,
                [
                  [L * 0.23, B * 0.6 - j * 0.031, s * (w + 0.003)],
                  [L * 0.247, B * 0.62 - j * 0.031, s * (w + 0.003)],
                ],
                0.009,
              );
          }
        }
      }
      const layers = k === 'double' ? 2 : 1;
      for (let l = 0; l < layers && k !== 'trailer'; l++) {
        const step = (top - B) / layers,
          Y = B + step * l - 0.029,
          U = Y + step - 0.058;
        const cols = bus
          ? Math.round((F - A) / 1.32)
          : k === 'rv' || k === 'van'
            ? 3
            : work || cab || trike || open
              ? 1
              : 2;
        if (!open) {
          q.style(0, paint);
          q.use(classic || trike ? 0xf5dfb6 : c);
          g.loft(
            [
              [-0.09, 0.92, -0.021],
              [0, 1, 0],
              [(F - A) * 0.23, 1.016, 0.027],
              [(F - A) * 0.64, 1.021, 0.034],
              [F - A, 1, 0],
              [F - A + 0.078, 0.947, -0.019],
            ].map(([x, scale, dy]) =>
              Array.from({ length: small ? 8 : 22 }, (_, j) => {
                const t = (j * tau) / (small ? 8 : 22);
                return [
                  x + A,
                  U + 0.025 + dy + 0.053 * rounded(Math.cos(t)),
                  (roofW + 0.067) * scale * rounded(Math.sin(t)),
                ];
              }),
            ),
          );
        }
        for (const s of [-1, 1]) {
          q.style(0, paint);
          line(
            c,
            [
              [rf, Y - 0.046, s * w * 0.919],
              [F, U, s * roofW],
            ],
            tall ? 0.066 : 0.047,
          );
          if (!open)
            line(
              c,
              [
                [ra, Y - 0.052, s * w * 0.923],
                [A, U, s * roofW],
              ],
              tall ? 0.072 : 0.079,
            );
          if (!open)
            for (let i = 1; i < cols; i += small ? 2 : 1) {
              const x = A + ((F - A) * i) / cols;
              q.style(0, rubber);
              line(
                ink,
                [
                  [x, Y - 0.023, s * w * 0.956],
                  [x - 0.036, U, s * roofW],
                ],
                0.044,
              );
            }
          if (!small) {
            q.style(0, metal);
            line(
              classic ? chrome : ink,
              [
                [ra, Y, s * w * 0.925],
                [(A + F) * 0.5, Y + 0.013, s * w * 0.961],
                [rf, Y, s * w * 0.927],
              ],
              0.018,
            );
          }
          if (!open && (small || bus || k === 'cargo' || k === 'rv' || !work)) {
            const end = small ? F : F - (F - A) / cols;
            q.style(0, k === 'cargo' ? paint : glass);
            line(
              k === 'cargo' ? c : tint,
              [
                [A, U - 0.042, s * roofW],
                [end, U - 0.042, s * roofW],
              ],
              0.022,
            );
            if (end > A) {
              q.use(k === 'cargo' ? c : tint);
              g.loft(
                [
                  [Y, w * 0.929, ra],
                  [U, roofW, A],
                ].map(([h, z, a]) => [
                  [a, h, s * z],
                  [end, h, s * z],
                  [end, h, s * z + 0.013],
                  [a, h, s * z + 0.013],
                ]),
                { smooth: false },
              );
            }
          }
        }
        // Windshield and heated backlight, with wedge-shaped slim pillars.
        for (const s of [-1, 1]) {
          if (open && s < 0) continue;
          const x = s > 0 ? rf : ra,
            xx = s > 0 ? F : A;
          q.style(0, glass);
          q.use(tint);
          g.loft(
            [
              [x, Y, w * 0.92],
              [xx, U, roofW],
            ].map(([a, y, b]) => [
              [a, y, -b],
              [a + 0.02, y, -b],
              [a + 0.02, y, b],
              [a, y, b],
            ]),
            { smooth: false },
          );
          if (near && s > 0)
            for (const f of [-1, 1]) {
              q.style(0, rubber);
              line(
                ink,
                [
                  [x + 0.032, Y + 0.008, f * w * 0.37],
                  [x + 0.019, Y + 0.02, f * w * 0.37 - 0.17],
                  [x - 0.015, Y + 0.068, f * w * 0.37 - 0.342],
                ],
                0.012,
                5,
              );
            }
        }
        if (!small && !l) {
          const seatX = F - (tall ? 0.48 : 0.271),
            D = Y + 0.115;
          for (const s of [-1, 1]) {
            const Z = w * 0.45 * s;
            q.style(0, cloth);
            box(interior, seatX - 0.12, D - 0.019, Z, 0.132, 0.39, w * 0.52, 0.06);
            oval(interior, seatX - 0.113, D + 0.205, Z, 0.084, 0.099, 0.148);
            if (s > 0) continue;
            const face = skin[v.seed % 16],
              y = Math.min(U - 0.151, D + 0.218);
            oval(0x658596, seatX, D - 0.054, Z, 0.136, 0.208, 0.195, 12, 6);
            oval(face, seatX + 0.036, y, Z, 0.108, 0.142, 0.109, 12, 7);
            oval(0x35211d, seatX + 0.01, y + 0.079, Z, 0.123, 0.091, 0.117);
            for (const a of [-1, 1]) {
              line(
                0x658596,
                [
                  [seatX, D + 0.013, Z + a * 0.173],
                  [seatX + 0.112, D - 0.116, Z + a * 0.196],
                  [seatX + 0.295, D + 0.054, Z + a * 0.113],
                ],
                0.053,
              );
              oval(face, seatX + 0.303, D + 0.065, Z + a * 0.118, 0.041, 0.051, 0.036);
              if (near) oval(ink, seatX + 0.14, y + 0.017, Z + a * 0.04, 0.006, 0.011, 0.008);
            }
            q.style(0, rubber);
            line(
              ink,
              Array.from({ length: 17 }, (_, i) => [
                seatX + 0.347 - 0.07 * Math.sin((i * tau) / 16),
                D + 0.016 + 0.128 * Math.sin((i * tau) / 16),
                Z + 0.15 * Math.cos((i * tau) / 16),
              ]),
              0.017,
            );
            line(
              ink,
              [
                [seatX + 0.325, D + 0.006, Z - 0.13],
                [seatX + 0.346, D, Z + 0.13],
              ],
              0.018,
            );
          }
          box(ink, rf - 0.312, Y + 0.012, 0, 0.261, 0.152, W * 0.832, 0.045);
        }
      }
      for (const s of [-1, 1]) {
        q.style(0, rubber);
        box(ink, (L * 0.49 + 0.017) * s, bottom + 0.087, 0, 0.162, 0.142, W * 0.886, small ? 0 : 0.048);
        if (!small) {
          q.style(0, metal);
          box(white, (L * 0.5 + 0.072) * s, bottom + 0.117, 0, 0.022, 0.128, 0.414);
          box(ink, (L * 0.5 + 0.087) * s, bottom + 0.12, 0, 0.012, 0.046, 0.29);
          if (k !== 'trailer' && !cab && !rail)
            for (let i = 0; i < (bus ? 5 : 2); i++) {
              const X = (F + A) * 0.5 + (i - (bus ? 2 : 0.5)) * (bus ? 1.25 : 0.84);
              box(chrome, X, B - 0.133, s * (w + 0.011), 0.164, 0.029, 0.032, 0.011);
            }
          if (k !== 'trailer' && !rail && !cab) {
            line(
              ink,
              [
                [rf - 0.194, B, s * w * 0.936],
                [rf - 0.201, B + 0.078, s * (w + 0.121)],
              ],
              0.032,
            );
            q.style(0, paint);
            oval(c, rf - 0.196, B + 0.104, s * (w + 0.142), 0.076, 0.065, 0.115, 10, 5);
            q.style(0, metal);
            oval(chrome, rf - 0.253, B + 0.106, s * (w + 0.153), 0.026, 0.048, 0.092);
          }
          line(
            classic ? chrome : ink,
            [
              [-L * 0.23, bottom + 0.124, s * w * 0.986],
              [L * 0.23, bottom + 0.124, s * w * 0.986],
            ],
            0.032,
          );
        }
        for (const dir of [-1, 1]) {
          const X = dir * (L * 0.492 + 0.011),
            Y = B * 0.659,
            Z = w * s * 0.618;
          if (!small) {
            q.style(0, rubber);
            box(ink, X - 0.041 * dir, Y, Z, 0.148, tall ? 0.224 : 0.161, w * 0.464, 0.04);
            q.style(0, metal);
            line(
              chrome,
              [
                [X + 0.042 * dir, Y + 0.06, Z - s * w * 0.21],
                [X + 0.032 * dir, Y + 0.08, Z],
                [X - 0.036 * dir, Y + 0.093, Z + s * w * 0.235],
              ],
              0.012,
            );
          }
          q.style(0, light, dir > 0 ? 0.1 : 0.2, 0.26);
          if (classic && !small) oval(dir > 0 ? white : 0xff3523, X, Y, Z, 0.078, 0.108, 0.108, n, 7);
          else box(dir > 0 ? white : 0xf63129, X, Y, Z, 0.117, tall ? 0.159 : 0.092, w * 0.419, small ? 0 : 0.035);
          if (!small) {
            q.style(0, light, s < 0 ? 0.3 : 0.4);
            box(0xff991e, X, Y - 0.089, Z, 0.13, 0.029, 0.132);
          }
        }
      }
      q.style(0, rubber);
      box(ink, L * 0.501, B * 0.609, 0, 0.061, 0.198, W * 0.352, small ? 0 : 0.021);
      if (!small) {
        q.style(0, metal);
        for (let i = -2; i <= 2; i++)
          box(chrome, L * 0.501 + 0.034, B * 0.609 + 0.034 * i, 0, 0.016, 0.009, W * 0.338);
        line(
          ink,
          [
            [-deck, bottom, 0.4],
            [-deck - 0.176, bottom - 0.014, 0.4],
          ],
          0.046,
        );
      }
      if (k === 'taxi' && !small) {
        box(0xffcf49, 0, H + 0.051, 0, 0.218, 0.135, 0.392, 0.04);
        for (const s of [-1, 1])
          for (let j = -6; j <= 6; j++) {
            const x = j * 0.117;
            box(ink, x, B - 0.237 + (j % 2 === 0 ? 0.028 : 0), s * (w + 0.007), 0.112, 0.054, 0.018);
          }
      }
      if (bus)
        for (const s of [-1, 1])
          box(k === 'school' ? ink : 0xffb638, 0, B - 0.237, s * (w + 0.018), L * 0.886, 0.078, 0.026);
    }
  }
  const geo = g.build({ bones: true }),
    a = geo.attributes.aColor,
    pivot = new Float32Array(4 * a.count);
  for (let i = 0; i < a.count; i++) pivot.set(pivots[a.getW(i)], 4 * i);
  geo.setAttribute('axle', new T.BufferAttribute(pivot, 4));
  return geo;
}
