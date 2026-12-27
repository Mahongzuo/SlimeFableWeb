import { Rig, joint, sides, ink, ivory, gold, cos, sin, sat, PI } from './guest-rig';

const plumage: Record<string, number[]> = {
  'barn-swallow': [0x203355, 0x365377, 0xffe7c2, 0xbb5637, 0x19263e],
  'white-wagtail': [0x818797, 0x32323e, 0xfff9e8, 0x292633, 0x242332],
  'eurasian-jay': [0xbd866d, 0x463e46, 0xe8b998, 0xf3d6bc, 0x393239],
  'long-tailed-tit': [0xf7ecdd, 0x292735, 0xfff9ed, 0xfffbef, 0x302938],
  'little-egret': [0xfff8ec, 0xe0e6eb, 0xfffbf3, 0xfff5da, 0x3f383b],
  'greylag-goose': [0x988475, 0x6b605c, 0xe6d8c9, 0xa49284, 0xf7a06a],
  'spot-billed-duck': [0x79604b, 0x534742, 0xb89d7d, 0xcdb595, 0x302a31],
};
export function bird(r: Rig, id: string) {
  const [coat, wing, belly, chin, bill] = plumage[id];
  const tit = id === 'long-tailed-tit',
    jay = id === 'eurasian-jay',
    wag = id === 'white-wagtail',
    sw = id === 'barn-swallow',
    goose = id === 'greylag-goose',
    duck = id === 'spot-billed-duck',
    water = goose || duck,
    eg = id === 'little-egret';
  const leg = eg ? 0.43 : water ? 0.09 : sw ? 0.087 : 0.16;
  const h = tit ? 0.203 : sw ? 0.12 : water ? 0.178 : eg ? 0.126 : 0.163;
  const w = tit ? 0.196 : sw ? 0.115 : water ? 0.201 : eg ? 0.133 : 0.156;
  const body = joint(r.root, 0, leg + h, 0, 'breast');
  r.loft(
    body,
    coat,
    [-0.38, 0.067, 0.008, 0.009],
    [-0.24, 0.038, w * 0.6, h * 0.66],
    [-0.06, 0, w, h],
    [0.124, -0.005, w * 0.95, h],
    [0.244, 0.023, w * 0.52, h * 0.62],
    [0.27, 0.047, 0.01, 0.01],
  );
  r.oval(body, belly, 0, -0.049, 0.052, w * 0.94, h * 0.84, sw ? 0.182 : 0.213, -0.12);
  const neck = joint(body, 0, h * 0.18, 0.145, 'neck');
  const rise = eg ? 0.38 : goose ? 0.295 : duck ? 0.155 : tit ? 0.154 : 0.142;
  const head = joint(neck, 0, rise, eg ? 0.105 : water ? 0.079 : 0.028, 'crown');
  const rad = eg ? 0.079 : water ? 0.106 : sw ? 0.109 : tit ? 0.169 : 0.137;
  if (eg) {
    r.arc(neck, coat, 0.049, [0, 0, 0], [0, 0.105, 0.066], [0, 0.25, -0.034], [0, 0.355, 0.041], [0, 0.38, 0.105]);
    for (const s of sides) r.arc(head, ivory, 0.006, [0, 0.03, 0], [s * 0.018, 0.04, -0.1], [s * 0.047, -0.015, -0.22]);
  } else if (water) {
    r.link(neck, chin, [0, -0.02, 0], [0, rise, 0.074], 0.115, 0.073);
    for (let j = 0; j < 6 && !r.far; j++)
      r.oval(neck, coat, 0.022 * (j - 2.5), rise * 0.39, 0.109, 0.01, 0.062, 0.008, -0.2);
  } else r.oval(neck, belly, 0, 0.03, 0.02, w * 0.86, 0.122, 0.114);
  r.oval(head, wag ? ivory : water ? chin : coat, 0, 0, 0, rad, rad * 0.97, rad * 1.07);
  if (!water && !eg) r.oval(head, chin, 0, -rad * 0.43, rad * 0.33, rad * 0.88, rad * 0.62, rad * 0.83);
  if (sw || wag) r.oval(head, ink, 0, -rad * 0.88, 0.037, rad * 0.85, rad * 0.34, rad * 0.63);
  if (wag || jay) r.oval(head, wag ? ink : chin, 0, rad * 0.6, -0.034, rad * 0.88, rad * 0.49, rad * 0.865);
  if (sw) r.oval(head, chin, 0, 0.056, 0.086, 0.067, 0.037, 0.03);
  for (const s of sides) {
    if (tit || duck || wag)
      r.oval(head, wing, s * rad * 0.76, rad * 0.23, -0.01, 0.032, tit ? 0.038 : 0.022, rad * 0.95, -0.1, -s * 0.22);
    if (jay) {
      r.oval(head, ink, s * 0.073, -0.046, 0.096, 0.017, 0.025, 0.064, -0.45, -s * 0.58);
      for (let j = 0; j < 4; j++)
        r.oval(head, wing, s * (0.008 + 0.019 * j), 0.142 - 0.006 * j, -0.015, 0.006, 0.009, 0.055, 0.12);
    }
    if (tit) r.oval(head, 0xf5c7b7, s * 0.138, -0.046, 0.064, 0.022, 0.024, 0.044);
    if (duck) r.oval(head, ivory, s * 0.081, 0.051, 0.008, 0.014, 0.013, 0.076, -0.14, -s * 0.2);
  }
  r.eyes(head, rad * 0.72, rad * 0.121, rad * 0.67, rad * (tit ? 0.14 : 0.16), eg || jay ? gold : 0x50332a);
  const beak = joint(head, 0, -0.012, rad * 0.84, 'beak');
  if (water) {
    r.oval(beak, bill, 0, 0, 0.054, 0.048, 0.026, 0.086);
    r.oval(beak, duck ? gold : 0xf8c5a2, 0, -0.004, 0.123, 0.042, 0.014, 0.024);
    for (const s of sides) r.oval(beak, ink, s * 0.024, 0.022, 0.04, 0.006, 0.003, 0.011);
  } else {
    r.link(
      beak,
      bill,
      [0, 0.009, 0],
      [0, 0, eg ? 0.243 : jay ? 0.116 : tit ? 0.056 : 0.086],
      eg ? 0.019 : 0.035,
      0.002,
    );
    r.link(beak, eg ? 0x606264 : ink, [0, -0.013, 0], [0, -0.005, eg ? 0.228 : tit ? 0.046 : 0.075], 0.018, 0.001);
  }
  const fan = joint(body, 0, 0.045, -0.24, 'tail');
  const len = sw ? 0.45 : tit || wag ? 0.43 : jay ? 0.316 : water ? 0.165 : 0.19;
  for (let j = -3; j <= 3; j++) {
    const f = Math.abs(j) / 3,
      d = len * (sw ? 0.48 + f * f * 0.56 : 1 - f * 0.13);
    r.oval(
      fan,
      (wag || tit) && f === 1 ? ivory : wing,
      j * 0.016,
      0.009 * (3 - Math.abs(j)),
      -d * 0.39,
      0.03,
      0.009,
      d * 0.61,
      0.12,
      -j * (sw ? 0.11 : 0.055),
    );
  }
  for (const s of sides) {
    const shoulder = joint(body, s * w * 0.69, h * 0.42, -0.005, 'wing');
    const wrist = joint(shoulder, s * 0.173, 0, -0.032, 'primaries');
    r.oval(shoulder, wing, s * 0.09, 0, -0.029, 0.156, 0.053, 0.112);
    const span = sw ? 0.464 : goose ? 0.54 : eg ? 0.466 : 0.346;
    for (let j = 0; j < 8; j++) {
      const d = span * (1 - (sw ? 0.068 : 0.038) * j);
      r.oval(
        wrist,
        j > 5 && wag ? ivory : j % 2 ? wing : eg ? 0xf8faf9 : sw ? 0x293e63 : 0x3a3741,
        s * d * 0.43,
        -0.013 - 0.003 * j,
        0.038 - 0.026 * j,
        d * 0.57,
        0.014,
        0.038,
        0,
        s * (0.17 + j * 0.059),
        0,
      );
    }
    for (let j = 0; j < 5; j++)
      r.oval(
        shoulder,
        jay ? 0x3c98ca : tit ? 0xca8d78 : duck ? 0x256663 : coat,
        s * (0.1 + j * 0.023),
        0.043 - j * 0.001,
        -0.024,
        0.024,
        0.016,
        0.072,
        0,
        s * 0.21,
      );
    if (jay || duck || wag || sw)
      for (let j = 0; j < 5; j++)
        r.oval(
          shoulder,
          jay ? ink : ivory,
          s * (0.108 + j * 0.023),
          0.058,
          -0.058,
          0.012,
          0.006,
          jay ? 0.026 : 0.011,
          0,
          s * 0.22,
        );
    // Layered folded coverts lie along the flank, with the primary tips tucked under the tail.
    const folded = joint(body, s * w * 0.84, 0.021, -0.073, 'coverts');
    r.oval(folded, wing, 0, 0, -0.029, 0.052, h * 0.72, 0.206, 0.1);
    for (let j = 0; j < 6; j++) {
      const shade = jay && j < 3 ? 0x348bb9 : tit && j < 3 ? 0xcf8b78 : duck && j < 3 ? 0x216756 : eg ? 0xffffff : wing;
      r.oval(
        folded,
        shade,
        s * (0.034 + 0.002 * j),
        h * (0.45 - 0.16 * j),
        -0.047 - j * 0.011,
        0.018,
        0.028,
        0.159 - j * 0.003,
        0.14 - 0.032 * j,
      );
      if (jay || wag || duck)
        r.oval(
          folded,
          jay ? ink : ivory,
          s * (0.051 + 0.002 * j),
          h * (0.45 - 0.16 * j),
          -0.093 - j * 0.009,
          0.008,
          0.011,
          0.022,
        );
    }
    r.animate.push(({ fly }) => {
      const open = sw || tit || goose ? fly : 0;
      folded.scale.setScalar(Math.max(0.001, 1 - open));
      shoulder.scale.setScalar(Math.max(0.001, open));
    });
    const hip = joint(body, s * w * 0.43, -h * 0.54, 0.056, 'leg');
    const legLen = leg + h * 0.46;
    const colour = water ? 0xde7840 : eg ? 0x34303c : 0x754335;
    r.link(hip, colour, [0, 0, 0], [0, -legLen * 0.53, -0.048], 0.016, 0.011);
    const foot = joint(hip, 0, -legLen * 0.53, -0.048, 'hock');
    r.link(foot, colour, [0, 0, 0], [0, -legLen * 0.47, 0.05], 0.011, 0.009);
    if (water) r.oval(foot, colour, 0, -legLen * 0.47, 0.092, 0.055, 0.012, 0.087);
    for (const j of [-1, 0, 1])
      r.link(
        foot,
        eg ? gold : colour,
        [0, -legLen * 0.47 + 0.009, 0.05],
        [j * 0.029, -legLen * 0.47 + 0.006, 0.124 - 0.014 * Math.abs(j)],
        0.009,
        0.003,
      );
    r.animate.push(({ walk, step, beat, fly, t, alert }) => {
      const flight = sw || tit ? fly : goose ? fly : 0,
        fold = 1 - flight;
      const flap = sin(beat * (tit ? 1.34 : goose ? 0.42 : 0.85));
      shoulder.rotation.order = 'YXZ';
      shoulder.rotation.y = s * fold * 1.13;
      shoulder.rotation.z = s * (flight * (0.19 + 0.91 * flap) - fold * 0.24 + 0.028 * sin(t * 3));
      shoulder.position.x = s * w * (0.69 + 0.21 * fold);
      shoulder.rotation.x = fold * 0.21;
      shoulder.scale.z *= 1 - 0.26 * fold;
      wrist.rotation.y = s * (fold * 0.27 + 0.16);
      wrist.rotation.z = s * (flight * (0.38 * sin(beat * 0.85 - 0.8) - 0.21));
      wrist.scale.x = 0.7 + 0.3 * flight;
      const stride = step + (s < 0 ? PI : 0),
        lift = walk * Math.max(0, sin(stride));
      hip.rotation.x = flight * 1.21 + walk * cos(stride) * (eg ? 0.41 : 0.64);
      foot.rotation.x = -lift * 0.82;
      hip.position.y = -h * 0.54 + 0.043 * lift;
      if (water) hip.rotation.x = 0.36 + sin(t * 6 + s) * walk * 0.54;
      if (tit) hip.rotation.x += alert * 0.12;
    });
  }
  r.animate.push(({ t, walk, step, look, feed, alert, fly }) => {
    const dip = water ? sat(2.3 * cos(t * 0.98) - 1.18) * (1 - alert) : feed;
    body.position.y = leg + h + (water ? 0.01 * sin(t * 3) : walk * 0.023 * Math.abs(sin(step))) + 0.005 * sin(4 * t);
    body.rotation.x = duck ? 1.02 * dip : goose ? -0.16 * fly : eg ? 0.29 * dip : feed * 0.52;
    if (sw) fan.scale.x = 0.42 + 0.58 * fly;
    const fluff = tit ? (1 - fly) * 0.09 : 0;
    body.scale.set(1 + fluff + 0.025 * sin(3 * t), 1 + fluff + 0.02 * cos(t * 3), 1);
    neck.rotation.x = eg ? 1.08 * dip : water ? 0.64 * dip : feed * 0.63 - 0.09 * alert;
    head.rotation.y = look + 0.28 * sin(t * 2.37) + 0.14 * sin(t * 4.3);
    head.rotation.z = tit ? 0.27 * sin(3.1 * t) : 0.076 * sin(t * 2);
    head.rotation.x = 0.085 * sin(4 * t) + (eg ? 0.86 * dip : feed * 0.31);
    fan.rotation.x = wag ? 0.16 + 0.41 * sin(t * 8) : tit ? 0.33 + 0.16 * sin(5 * t) : 0.08 * sin(3 * t);
    fan.rotation.y = 0.066 * sin(t * 4);
    if (duck) body.rotation.z = 0.055 * sin(29 * t) * sat(1 - Math.abs((t % 6.41) - 1.34) * 3);
  });
  if (jay || sw) {
    const item = joint(beak, 0, -0.028, sw ? 0.078 : 0.108, 'cargo');
    r.oval(item, sw ? 0x89573b : 0xb27336, 0, 0, 0, 0.034, 0.04, 0.029);
    if (jay) r.oval(item, 0x593621, 0, 0.026, 0, 0.039, 0.018, 0.034);
    r.animate.push(({ t, feed, fly }) => {
      item.scale.setScalar(0.001 + 0.999 * (sw ? fly : sat(1 - feed * 2) * sat(4 * sin(1.48 * t))));
    });
  }
}
