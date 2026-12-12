import type { PersonAppearance } from './wardrobe';
import { blend } from './wardrobe';
import { Shapes, cloth, metal, tau } from './shapes';

const black = 0x23212b,
  ivory = 0xfff5da;
function portrait(q: Shapes, p: PersonAppearance) {
  const { skin, dye, hair, face } = p,
    style = Math.floor(hair / 4),
    v = hair % 4,
    near = !q.lod;
  const w = 0.097 + (face % 4) * 0.004,
    z = 0.061 + Math.floor(face / 4) * 0.004;
  const blush = blend(skin, 0xa43e36, 0.31);
  const ball = q.oval.bind(q),
    path = q.line.bind(q);
  q.style(0);
  q.form(
    blend(skin, 0x824233, 0.15),
    [
      [1.404, 0.065, 0.074],
      [1.503, 0.055, 0.051],
      [1.573, 0.056, 0.061],
    ],
    near ? 12 : 7,
  );
  q.style(1);
  const jaw = 0.06 + Math.floor(face / 4) * 0.007;
  const rows = [
    [1.511, 0.024, 0.033, 0.048],
    [1.52, 0.046, jaw * 0.76, 0.042],
    [1.54, 0.073, jaw * 1.11, 0.024],
    [1.565, 0.09, w * 0.93, 0.014],
    [1.59, 0.103, w * 0.98, 0.005],
    [1.612, 0.105, w, 0.004],
    [1.642, 0.103, w * 0.99, 0.002],
    [1.679, 0.115, w * 0.98, -0.002],
    [1.727, 0.093, 0.084, -0.013],
    [1.755, 0.054, 0.057, -0.015],
    [1.763, 0.02, 0.022, -0.017],
  ];
  q.form(skin, near ? rows : rows.filter((_, i) => i % 2 === 0 || i === 1), near ? 30 : 14);
  const brow = blend(dye, black, 0.44);
  for (const f of [-1, 1]) {
    ball(skin, 0, 1.604, w * f, 0.019, 0.029, 0.016, near ? 9 : 6, 5);
    if (near) {
      ball(blush, 0.012, 1.604, (w + 0.006) * f, 0.01, 0.016, 0.009, 6, 4);
      // Ear fold and lower lid follow the head, including the street blink channel.
      path(blend(skin,blush,.72),[[.007,1.584,(w+.011)*f],[.003,1.599,(w+.015)*f],[.009,1.621,(w+.014)*f],[.016,1.607,(w+.01)*f]], [.001,.003,.0025,.001],5)
      // Painted lids pivot in the human vertex rig; the glint is bound to the same blink.
      q.style(1, 0, 0.6);
      const pupil = 0.036 * f;
      path(blend(blush,skin,.35),[[.103,1.617,.021*f],[.105,1.609,.034*f],[.097,1.613,.051*f]],[.001,.0018,.0007],5)
      
      ball(0xfff9eb, 0.101, 1.62, pupil, 0.006, 0.01, 0.018, 12, 7);
      ball(blend(dye, 0x4c3023, 0.32), 0.107, 1.62, pupil, 0.0035, 0.009, 0.008, 9, 5);
      ball(0x191626, 0.11, 1.619, pupil, 0.002, 0.0065, 0.005, 7, 4);
      ball(0xfffdeb, 0.112, 1.623, pupil - 0.002, 0.0015, 0.0023, 0.0023, 6, 4);
      path(
        brow,
        [
          [0.108, 1.618, 0.019 * f],
          [0.107, 1.629, 0.034 * f],
          [0.102, 1.627, 0.05 * f],
          [0.096, 1.624, 0.055 * f],
        ],
        [0.001, 0.0024, 0.002, 0.0005],
        5,
      );
      q.style(1);
      path(
        brow,
        [
          [0.107, 1.645, 0.018 * f],
          [0.106, 1.649, 0.03 * f],
          [0.102, 1.651 + (face % 3) * 0.001, 0.041 * f],
          [0.099, 1.65, 0.052 * f],
          [0.092, 1.645, z * f],
        ],
        [0.002, 0.003, 0.0034, 0.002, 0.0007],
        7,
      );
    } else ball(black, 0.103, 1.62, 0.034 * f, 0.007, 0.011, 0.008, 6, 4);
  }
  path(
    skin,
    [
      [0.101, 1.624, 0],
      [0.112, 1.602, 0],
      [0.118 + (face % 3) * 0.002, 1.591, 0],
      [0.11, 1.585, 0],
    ],
    [0.006, 0.008, 0.011, 0.009],
    near ? 9 : 5,
  );
  path(
    blend(skin, 0x811d2a, 0.68),
    [
      [0.101, 1.565, -0.023],
      [0.104, 1.563, -0.012],
      [0.106, 1.562, 0],
      [0.104, 1.563, 0.012],
      [0.101, 1.566, 0.023],
    ],
    [0.001, 0.0022, 0.002, 0.0022, 0.001],
    5,
  );
  if (near) ball(blush, 0.103, 1.556, 0, 0.004, 0.003, 0.013);
  // Scalp has a shaped hairline with shorter temple strands and a full nape.
  const cut = style === 0 && v === 0,
    vol = cut ? 0 : 0.009 + 0.004 * v;
  const count = near ? 20 : 10;
  q.use(dye);
  q.g.loft(
    [0, 0.27, 0.6, 0.86, 0.994].map((t) =>
      Array.from({ length: count }, (_, j) => {
        const a = (j * tau) / count;
        const edge = 1.66 - 0.51 * Math.cos(a) + 0.09 * Math.sin(a * 3 + v);
        const b = edge * (1 - t);
        return [
          -0.009 + (0.134 + vol) * Math.cos(a) * Math.sin(b),
          1.624 + (0.148 + vol) * Math.cos(b),
          (w + 0.018 + vol) * Math.sin(a) * Math.sin(b),
        ];
      }),
    ),
    { flip: true, caps: false },
  );
  const shine = blend(dye, 0xe8bd82, 0.13),
    dark = blend(dye, black, 0.21);
  if (!cut) {
    const fringe = style === 2 || style === 7 || style === 11,
      n = near ? 14 : 6;
    const sweep = (v % 2 === 0 ? 1 : -1) * 0.045;
    for (let j = 0; j < n; j++) {
      const u = (j / (n - 1)) * 2 - 1;
      const roots = 0.103 * u,
        arc = Math.sqrt(1 - u * u * 0.89),
        h = (fringe ? 0.031 : 0.004) + 0.013 * Math.cos(j * 1.35 + v);
      path(
        j % 4 === 0 ? shine : j % 3 === 0 ? dark : dye,
        [
          [-0.067, 1.674 + arc * (0.05 + vol), roots * 0.83 - sweep * 0.36],
          [-0.011, 1.673 + arc * (0.093 + vol), roots * 0.91 - sweep * 0.26],
          [0.044 * arc, 1.674 + arc * (0.079 + vol), roots],
          [0.091 * arc, 1.66 + arc * (0.071 + vol), roots + sweep * 0.32],
          [0.117 * arc, 1.642 + arc * (0.061 - h * 0.4), roots + sweep * 0.53],
          [0.119 * arc, 1.631 + arc * (0.057 - h), roots + sweep * 0.72],
        ],
        [0.009, 0.017, 0.021, 0.019, 0.012, 0.001],
        near ? 8 : 5,
      );
    }
    for (const side of [-1, 1])
      for (let j = 0; j < (near ? 5 : 2); j++) {
        const a = j * 0.028 - 0.066;
        path(
          j % 3 ? dye : dark,
          [
            [a * 0.63, 1.743, 0.059 * side],
            [a * 0.92, 1.701, 0.096 * side],
            [a, 1.66, (w + 0.003) * side],
            [a + 0.012, 1.62 + 0.012 * Math.cos(j), w * side],
          ],
          [0.014, 0.026, 0.019, 0.002],
          6,
        );
      }
  }
  if ([2, 3, 4, 5, 11].includes(style)) {
    q.style(1, 0, 0.7);
    const len = [0, 0, 0.15, 0.29, 0.49, 0.39, 0, 0, 0, 0, 0, 0.24][style] + v * 0.028;
    for (let j = 0; j < (near ? 11 : 6); j++) {
      const u = (j / (near ? 10 : 5)) * 2 - 1,
        side = Math.sin(u * 1.64),
        b = -0.132 * Math.cos(u * 1.64);
      path(
        j % 4 === 0 ? shine : j % 2 ? dark : dye,
        [
          [b * 0.6, 1.718, side * 0.082],
          [b, 1.619, side * 0.113],
          [b - 0.043, 1.59 - len * 0.48, side * 0.126],
          [b - 0.048 + 0.02 * Math.cos(j + v), 1.605 - len * 0.86, side * 0.149],
          [b - 0.06, 1.587 - len + 0.028 * Math.sin(j), side * 0.14],
        ],
        [0.027, 0.048, 0.043, 0.036, 0.005],
        near ? 7 : 5,
      );
    }
  }
  if (style === 5 || style === 6 || style === 7) {
    const y = 1.62 + 0.03 * v;
    ball(p.colors[2], -0.147, y, 0, 0.029, 0.047, 0.048);
    q.style(1, 0, 0.7);
    if (style === 7) ball(dye, -0.165, y + 0.046, 0, 0.087, 0.083, 0.089, near ? 13 : 8, 7);
    else
      for (let f of [-1, 1])
        path(
          f === 1 ? shine : dye,
          [
            [-0.14, y, 0],
            [-0.21, y + 0.021, f * 0.027],
            [-0.235, y - 0.113, f * 0.038],
            [-0.229, y - 0.226, f * 0.027],
            [-0.245, y - 0.27 - v * 0.043, f * 0.035],
          ],
          [0.028, 0.053, 0.049, 0.036, 0.004],
          near ? 9 : 5,
        );
  }
  if (style === 8 || style === 9) {
    const n = near ? 22 : 10;
    for (let j = 0; j < n; j++) {
      const a = j * 2.4,
        r = Math.sqrt((j + 1) / n) * 0.104,
        s = (style === 8 ? 0.045 : 0.062) + v * 0.006;
      ball(
        j % 5 === 0 ? shine : dye,
        Math.cos(a) * r,
        1.755 - r * 0.59,
        Math.sin(a) * r,
        s,
        s * 0.91,
        s,
        near ? 8 : 5,
        near ? 5 : 3,
      );
    }
  }
  if (style === 10) {
    q.style(1, 0, 0.7);
    for (const f of [-1, 1])
      for (let j = 0; j < (near ? 8 : 5); j++)
        ball(
          j % 2 ? dye : dark,
          -0.055 + 0.012 * Math.cos(j * 3),
          1.63 - j * (near ? 0.052 : 0.083),
          f * (0.106 + j * 0.006),
          0.046 - j * 0.002,
          0.052,
          0.038,
          near ? 8 : 5,
          near ? 5 : 3,
        );
  }
  q.style(1);
  const a = p.accessory;
  if ([1, 8, 12, 13, 22, 27].includes(a)) {
    const frame = a === 13 ? 0xb78854 : 0x322734;
    for (const f of [-1, 1]) {
      if (a === 12 || a === 22) ball(0x293448, 0.115, 1.621, f * 0.042, 0.008, 0.023, 0.034, 9, 5);
      if (near)
        path(
          frame,
          Array.from({ length: 15 }, (_, i) => [
            0.12 + 0.004 * Math.cos((i * tau) / 14),
            1.622 + Math.sin((i * tau) / 14) * 0.023,
            f * (0.042 + Math.cos((i * tau) / 14) * 0.034),
          ]),
          0.0027,
          5,
        );
      path(
        frame,
        [
          [0.113, 1.628, 0.076 * f],
          [0.071, 1.641, 0.102 * f],
          [-0.012, 1.63, 0.109 * f],
        ],
        0.0035,
        4,
      );
    }
    path(
      frame,
      [
        [0.119, 1.627, -0.01],
        [0.122, 1.632, 0],
        [0.119, 1.627, 0.01],
      ],
      0.003,
      4,
    );
  }
  if ([5, 14, 15, 18, 20, 25, 28, 30, 31].includes(a)) {
    const straw = a === 15 || a === 14,
      beanie = a === 18 || a === 25;
    const c = straw ? 0xe2ba79 : p.colors[2];
    ball(c, -0.01, 1.733, 0, 0.15, 0.096, 0.139, near ? 16 : 9, 7);
    if (!beanie)
      ball(c, straw ? 0 : 0.125, 1.704, 0, straw ? 0.243 : 0.122, 0.014, straw ? 0.224 : 0.105, near ? 16 : 8, 4);
    else ball(p.colors[1], 0, 1.723, 0, 0.157, 0.046, 0.145, near ? 14 : 8, 5);
  }
  if (near && [2, 3, 16, 23, 24].includes(a)) {
    q.style(1, metal);
    for (const f of [-1, 1]) ball(0xf8c966, 0.01, 1.576, f * (w + 0.01), 0.007, 0.01 + 0.004 * (a % 3), 0.007);
  }
}

function silhouette(g: any, p: PersonAppearance) {
  const q = new Shapes(g, 3);
  const [jacket, trousers] = p.colors;
  q.form(
    jacket,
    [
      [0.872, 0.115, 0.18],
      [1.39, 0.127, 0.229],
      [1.48, 0.079, 0.091],
    ],
    5,
  );
  q.style(1);
  q.oval(p.skin, 0, 1.608, 0, 0.114, 0.155, 0.114, 6, 4);
  q.oval(p.dye, -0.022, 1.704, 0, 0.124, 0.094, 0.119, 6, 3);
  for (const side of [-1, 1]) {
    const arm = side < 0 ? 2 : 4,
      leg = arm + 4;
    q.style(arm);
    q.form(
      jacket,
      [
        [1.071, 0.053, 0.05, 0, 0.238 * side],
        [1.416, 0.073, 0.069, 0, 0.196 * side],
      ],
      4,
    );
    q.style(arm + 1);
    q.form(
      p.skin,
      [
        [0.734, 0.034, 0.029, 0.023, 0.24 * side],
        [1.111, 0.054, 0.049, 0, 0.233 * side],
      ],
      4,
    );
    q.style(leg);
    q.form(
      trousers,
      [
        [0.46, 0.065, 0.064, 0, 0.086 * side],
        [0.951, 0.104, 0.098, 0, 0.09 * side],
      ],
      4,
    );
    q.style(leg + 1);
    q.form(
      trousers,
      [
        [0.036, 0.072, 0.055, 0, 0.096 * side],
        [0.523, 0.068, 0.069, 0, 0.085 * side],
      ],
      4,
    );
    q.oval(black, 0.043, 0.067, 0.092 * side, 0.139, 0.065, 0.065, 4, 3);
  }
  return g.build({ bones: true });
}
export function human(g: any, p: PersonAppearance, lod: number, street = false) {
  if (lod === 3) return silhouette(g, p);
  const q = new Shapes(g, lod),
    near = lod === 0,
    small = lod >= 2,
    far = lod === 3;
  const { top, bottom, skin, shoe, accessory: a, build, shoulder, waist } = p;
  const [coat, denim, trim, inner] = p.colors;
  const pant = top >= 36 ? coat : denim;
  const skirt = bottom >= 12 && bottom < 20,
    short = bottom >= 20;
  const jacket = top >= 18 && top < 32,
    hood = top >= 12 && top < 18;
  const cuff = top % 4,
    tee = top < 6 || (top >= 32 && top < 38) || top === 40,
    rolled = !tee && cuff === 2;
  const over = (top >= 26 && top < 32) || top >= 47;
  const n = [20, 10, 7, 4][lod],
    k = [13, 7, 5, 3][lod],
    b = build;
  const hip = 0.177 * waist,
    sw = 0.19 * shoulder,
    mid = 0.151 * waist;
  const hem = skirt ? 1.003 : over ? 0.742 - 0.044 * cuff : 1.004 - 0.027 * cuff;
  const flared = over && !skirt;
  const hemRadius = flared ? 0.174 : 0.136;
  const hemWidth = flared ? Math.max(0.235, hip + 0.047) : hip + 0.021;
  const shade = blend(coat, black, 0.29),
    seam = blend(coat, ivory, 0.32);
  const form = q.form.bind(q),
    line = q.line.bind(q),
    oval = q.oval.bind(q);
  q.style(0, cloth);
  form(
    coat,
    far
      ? [
          [0.89, 0.119 * b, hip],
          [1.383, 0.113 * b, sw],
          [1.49, 0.065, 0.078],
        ]
      : [
          [hem, hemRadius * b, hemWidth],
          [hem + 0.019, (hemRadius - 0.002) * b, hemWidth - 0.002],
          ...(flared
            ? [
                [0.895, 0.153 * b, Math.max(0.223, hip + 0.031)],
                [0.96, 0.145 * b, hip + 0.029],
              ]
            : []),
          [1.067, 0.105 * b, mid],
          [1.16, 0.103 * b, mid + 0.008],
          [1.29, 0.125 * b, sw - 0.009, 0.006],
          [1.382, 0.111 * b, sw + 0.013],
          [1.415, 0.099 * b, sw + 0.005],
          [1.439, 0.08 * b, sw - 0.017],
          [1.466, 0.071, 0.092],
          [1.47, 0.061, 0.067],
        ],
    n,
    0.011 * (cuff + 1),
  );
  if (!small) {
    form(
      shade,
      [
        [hem - 0.009, (hemRadius + 0.004) * b, hemWidth + 0.005],
        [hem + 0.011, (hemRadius + 0.003) * b, hemWidth + 0.004],
      ],
      n,
      0.011 * (cuff + 1),
    );
    if (jacket || top >= 43) {
      q.style(0, cloth);
      line(
        inner,
        [
          [0.079, 1.445, 0],
          [0.122 * b, 1.34, 0],
          [0.118 * b, 1.203, 0],
        ],
        [0.066, 0.049, 0.011],
        7,
      );
      for (const s of [-1, 1]) {
        line(
          cuff === 0 ? trim : shade,
          [
            [0.034, 1.47, s * 0.074],
            [0.113 * b, 1.381, s * 0.087],
            [0.138 * b, 1.31, s * 0.058],
            [0.119 * b, 1.182, 0],
          ],
          [0.018, 0.034, 0.027, 0.003],
          6,
        );
        if (near)
          line(
            shade,
            [
              [0.117 * b, 1.092, s * 0.068],
              [0.089 * b, 1.025, s * 0.127],
            ],
            0.009,
          );
      }
    } else if (hood) {
      oval(shade, -0.091, 1.392, 0, 0.093, 0.09, 0.169, 12, 6);
      for (const s of [-1, 1])
        line(
          outer(),
          [
            [0.068, 1.447, s * 0.043],
            [0.129 * b, 1.348, s * 0.063],
            [0.143 * b, 1.265, s * 0.042],
          ],
          0.004,
          4,
        );
    }
    function outer() {
      return cuff === 2 ? trim : inner;
    }
    const collar = top % 3 === 0;
    form(
      collar ? outer() : shade,
      [
        [1.422, 0.112 * b, sw * 0.816],
        [1.455, 0.09, 0.117],
        [collar ? 1.5 : 1.477, 0.065, 0.075],
      ],
      n,
    );
    if (near && (jacket || top % 3 === 1 || top >= 43)) {
      line(
        shade,
        [
          [0.122 * b, 1.21, 0],
          [0.112 * b, 1.094, 0],
          [0.134 * b, hem, 0],
        ],
        0.005,
      );
      for (let i = 0; i < 4; i++)
        oval(trim, (0.127 + Math.abs(2 - i) * 0.008) * b, 1.203 - i * 0.064, 0.009, 0.006, 0.008, 0.008, 6, 4);
    }
    if (near && top % 3 === 1)
      line(
        seam,
        [
          [0.134 * b, 1.31, 0.034],
          [0.124 * b, 1.302, 0.105],
        ],
        0.006,
      );
    if (top >= 36)
      form(
        trim,
        [
          [1.045, 0.122 * b, mid + 0.037],
          [1.092, 0.118 * b, mid + 0.03],
        ],
        n,
      );
  }
  if (skirt) {
    q.style(10, cloth);
    const y = [0.37, 0.58, 0.68, 0.235, 0.31, 0.465, 0.205, 0.632][bottom - 12],
      flair = 0.21 + 0.027 * (bottom % 4);
    form(
      pant,
      [
        [y, flair * 0.82, flair],
        [y + 0.033, flair * 0.815, flair],
        [0.88, 0.147 * b, hip + 0.028],
        [1.033, 0.093 * b, mid + 0.006],
      ],
      near ? 36 : n,
      bottom % 2 ? 0.07 : 0.021,
    );
  } else {
    q.style(0, cloth);
    form(
      pant,
      [
        [0.841, 0.091 * b, 0.153 * waist],
        [0.913, 0.112 * b, hip - 0.006],
        [1.032, 0.096 * b, mid + 0.007],
      ],
      n,
    );
  }
  for (const s of [-1, 1]) {
    const leg = s < 0 ? 6 : 8,
      arm = leg - 4,
      z = 0.094 * s;
    const loose = 0.059 + (bottom % 4) * 0.009,
      exposed = short || skirt;
    const calf = exposed ? 0.046 : loose;
    const boot = shoe >= 12,
      shoeC = shoe < 4 ? inner : shoe < 8 ? trim : shoe < 12 ? black : blend(denim, black, 0.58);
    q.style(leg + 1, exposed ? 0 : cloth);
    form(
      exposed ? skin : pant,
      far
        ? [
            [0.067, 0.054, 0.055, 0, z],
            [0.52, 0.066, 0.063, 0, z],
          ]
        : [
            [0.097, calf * 0.85, calf * 0.84, 0, z],
            [0.142, calf + 0.006, calf + 0.006, 0, z],
            [0.162, calf, calf, 0, z],
            [0.33, calf + 0.019, calf + 0.014, -0.011, z],
            [0.438, calf + 0.013, calf + 0.01, -0.005, z],
            [0.525, calf + 0.003, calf, 0.007, z],
          ],
      k,
    );
    q.style(leg, exposed ? 0 : cloth);
    form(
      exposed ? skin : pant,
      [
        [0.468, calf + 0.009, calf + 0.004, 0.005, z],
        [0.568, calf + 0.015, calf + 0.014, 0.004, z],
        [0.756, 0.094 * b, 0.089 * b, 0, z],
        [0.943, 0.092 * b, 0.078 * b, 0, z],
      ],
      k,
    );
    if (short) {
      q.style(leg, cloth);
      form(
        pant,
        [
          [0.55 + 0.038 * (bottom - 20), 0.108, 0.097, 0, z],
          [0.889, 0.095 * b, 0.085 * b, 0, z],
        ],
        k,
      );
    }
    q.style(leg + 1);
    form(
      shoeC,
      [
        [0.024, 0.137, 0.059, 0.05, z],
        [0.069, 0.128, 0.056, 0.049, z],
        [0.104, 0.085, 0.054, 0.014, z],
        [boot ? 0.222 + 0.021 * (shoe % 4) : 0.131, 0.061, 0.052, -0.012, z],
      ],
      k,
    );
    if (!small) {
      form(
        shoe < 8 ? ivory : 0x322731,
        [
          [0.002, 0.128, 0.06, 0.046, z],
          [0.031, 0.141, 0.062, 0.05, z],
        ],
        k,
      );
      if (near && shoe < 8)
        for (let j = 0; j < 3; j++)
          line(
            shoe % 2 ? trim : ivory,
            [
              [0.075 + j * 0.016, 0.109 - j * 0.005, z - 0.034],
              [0.072 + j * 0.016, 0.118 - j * 0.006, z],
              [0.075 + j * 0.016, 0.109 - j * 0.005, z + 0.034],
            ],
            0.004,
            4,
          );
    }
    const az = (sw + 0.034) * s,
      ez = (sw + 0.052) * s;
    q.style(arm + 1, tee || rolled ? 0 : cloth);
    form(
      tee || rolled ? skin : coat,
      [
        [0.819, 0.033, 0.029, 0.028, ez],
        [0.881, 0.038, 0.034, 0.022, ez],
        [1.004, 0.054, 0.051, 0.009, ez],
        [1.071, 0.056, 0.052, 0, ez],
        [1.146, 0.045, 0.043, 0, ez],
      ],
      k,
    );
    if (!small && !tee && !rolled)
      form(
        shade,
        [
          [0.827, 0.044, 0.042, 0.03, ez],
          [0.87, 0.049, 0.043, 0.027, ez],
        ],
        k,
      );
    q.style(arm + 1);
    oval(skin, 0.037, 0.79, ez, 0.041, 0.068, 0.026, small ? 4 : 9, small ? 3 : 5);
    if (near) {
      oval(skin, 0.078, 0.793, ez - s * 0.018, 0.019, 0.044, 0.015, 6, 4);
      for (let j = 0; j < 4; j++)
        oval(skin, 0.009 + 0.019 * j, 0.743 - 0.009 * Math.sin(j), ez, 0.011, 0.032, 0.014, 6, 4);
    }
    if (tee) {
      q.style(arm);
      form(
        skin,
        [
          [1.085, 0.05, 0.046, 0, ez],
          [1.337, 0.057, 0.057, 0, az],
        ],
        k,
      );
    }
    q.style(arm, cloth);
    const low = tee ? 1.203 + cuff * 0.023 : rolled ? 1.06 : 1.086;
    form(
      coat,
      [
        [low, 0.066, 0.066, 0, tee ? az : ez],
        [1.317, 0.075, 0.073, 0, az],
        [1.382, 0.078, 0.074, 0, az * 0.92],
        [1.414, 0.064, 0.056, 0, az * 0.867],
        [1.433, 0.038, 0.047, 0, az * 0.79],
        [1.442, 0.008, 0.011, 0, az * 0.71],
      ],
      k,
    );
    if (!small && (tee || rolled))
      form(
        cuff % 2 ? trim : shade,
        [
          [low - 0.01, 0.069, 0.068, 0, tee ? az : ez],
          [low + 0.022, 0.069, 0.069, 0, tee ? az : ez],
        ],
        k,
      );
  }
  if (near && street) {
    q.style(5, metal, 0.9);
    q.box(0x243139, 0.078, 0.761, 0.226, 0.016, 0.131, 0.074, 0.006);
    q.box(0x85c9df, 0.087, 0.761, 0.226, 0.005, 0.113, 0.063);
  }
  if (small) {
    q.style(1);
    oval(skin, 0, 1.612, 0, 0.107, 0.154, 0.106, n, far ? 3 : 5);
    oval(p.dye, -0.021, 1.705, 0, 0.127, 0.101, 0.119, n, far ? 3 : 5);
  } else portrait(q, p);
  q.style(0, cloth, 0.8);
  if ([4, 6, 8, 13, 17, 20, 31].includes(a)) {
    oval(trim, -0.163 * b, 1.181, 0, 0.103, 0.165 + 0.018 * (a % 4), 0.155, n, near ? 8 : 5);
    if (!small)
      for (const s of [-1, 1])
        line(
          denim,
          [
            [-0.189 * b, 1.12, 0.083 * s],
            [-0.061, 1.43, 0.138 * s],
            [0.033, 1.436, 0.137 * s],
            [0.103 * b, 1.316, 0.134 * s],
            [0.058, 1.117, 0.148 * s],
            [-0.171, 1.094, 0.121 * s],
          ],
          0.016,
        );
  } else if ([7, 9, 10, 11, 19, 21, 26].includes(a)) {
    line(
      trim,
      [
        [0.015, 1.46, -0.121],
        [0.128 * b, 1.353, -0.06],
        [0.148 * b, 1.268, 0.017],
        [0.122 * b, 1.144, 0.095],
        [0.107, 1.009, 0.148],
      ],
      0.012,
    );
    q.box(a === 19 ? black : trim, 0.118, 0.972, 0.126, 0.104, 0.132, 0.204, small ? 0 : 0.027);
    if (a === 19) oval(0x344656, 0.176, 0.977, 0.129, 0.056, 0.059, 0.059);
  } else if ([1, 12, 22, 27, 29].includes(a)) {
    oval(trim, 0, 1.449, 0, 0.128, 0.051, 0.152, n, 5);
    line(
      trim,
      [
        [0.076, 1.459, -0.048],
        [0.148 * b, 1.318, -0.057],
        [0.136 * b, 1.13, -0.065],
      ],
      [0.04, 0.039, 0.026],
    );
  }
  const geometry = g.build({ bones: true });
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    pos.setY(i, y + Math.min(0.92, y) * (p.leg - 1));
  }
  return geometry;
}
