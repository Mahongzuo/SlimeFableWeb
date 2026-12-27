import { Rig, joint, sides, ink, ivory, gold, cos, sin, PI, type Point } from './guest-rig';

export function insect(r: Rig, id: string) {
  const moth = id === 'hawk-moth',
    butterfly = id === 'citrus-swallowtail',
    stick = id === 'stick-insect';
  const flying = moth || butterfly,
    leaf = !stick && !flying;
  const c = stick ? 0x796336 : leaf ? 0x759f2d : moth ? 0x806650 : ink;
  const body = joint(r.root, 0, flying ? 0.09 : stick ? 0.115 : 0.14, 0, 'thorax');
  const w = stick ? 0.032 : leaf ? 0.084 : moth ? 0.074 : 0.041;
  r.loft(
    body,
    c,
    [-0.46, 0.021, 0.004, 0.004],
    [-0.37, 0.018, w * 0.74, w * 0.87],
    [-0.057, 0, w, w],
    [0.126, 0.007, w * 1.1, w * 1.11],
    [0.184, 0, w * 0.34, w * 0.41],
  );
  const head = joint(body, 0, 0, 0.179, 'face');
  r.oval(head, c, 0, 0, 0.03, w, w * 1.06, w);
  r.eyes(head, w * 0.76, 0.024, 0.053, w * 0.42, leaf ? gold : 0x625043);
  for (let j = 0; j < 7; j++) {
    const rim = w * (0.98 - 0.041 * j);
    r.oval(
      body,
      moth ? (j % 2 ? ivory : ink) : butterfly ? gold : stick ? 0x88754b : 0xadbf46,
      0,
      0.003 * j,
      -0.058 * j,
      rim * 1.09,
      rim * 1.12,
      0.012,
    );
  }
  if (moth) {
    const tongue = joint(head, 0, -0.028, 0.083, 'proboscis');
    r.arc(tongue, 0x774132, 0.006, [0, 0, 0], [0, -0.067, 0.135], [0, -0.132, 0.276], [0, -0.23, 0.305]);
    r.animate.push(({ t, alert }) => {
      tongue.scale.setScalar((0.69 + 0.29 * sin(3 * t)) * (1 - 0.92 * alert));
    });
    for (let i = -2; i <= 2; i++) r.oval(body, ink, i * 0.025, 0.022, -0.404, 0.021, 0.024, 0.066, 0, -i * 0.2);
  }
  for (const s of sides) {
    const antenna = joint(head, s * 0.018, 0.024, 0.03, 'antenna'),
      tip: Point = [s * 0.107, 0.114, leaf ? 0.59 : 0.262];
    r.arc(antenna, c, 0.005, [0, 0, 0], [s * 0.054, 0.095, 0.12], tip);
    if (butterfly) r.oval(antenna, ink, ...tip, 0.012, 0.012, 0.036, 0, s * 0.34);
    r.animate.push(({ t }) => {
      antenna.rotation.y = s * (0.12 + 0.15 * sin(t * 3 + s));
      antenna.rotation.x = 0.13 * sin(4 * t + s);
    });
    for (let i = 0; i < 3; i++) {
      const knee = joint(body, s * w * 0.73, -0.01, 0.12 - i * 0.14, 'tarsus');
      const long = i === 2 && leaf,
        reach = flying ? 0.086 : stick ? 0.208 : 0.17;
      const pivot: Point = [s * reach, long ? 0.216 : flying ? -0.038 : 0.077, long ? -0.235 : reach * (1 - i) * 1.22];
      r.link(knee, c, [0, 0, 0], pivot, long ? 0.033 : 0.013, long ? 0.025 : 0.009);
      const end: Point = [s * reach * 1.46, flying ? -0.078 : stick ? -0.104 : -0.13, pivot[2] * 1.38];
      r.link(knee, c, pivot, end, 0.011, 0.005);
      r.link(knee, 0x614929, end, [end[0], end[1], end[2] + 0.048], 0.006, 0.003);
      r.animate.push(({ step, walk }) => {
        knee.rotation.y = walk * 0.39 * cos(step + i * PI + (s < 0 ? PI : 0));
        knee.rotation.z = walk * s * 0.22 * Math.max(0, sin(step + i * PI + (s < 0 ? PI : 0)));
      });
    }
    if (leaf) {
      const cover = joint(body, s * 0.033, 0.056, 0.132, 'tegmen');
      r.oval(cover, 0x709926, s * 0.024, 0, -0.282, 0.04, 0.104, 0.338, 0.046, 0, -s * 0.24);
      r.arc(cover, 0xc7d76a, 0.006, [s * 0.038, 0.017, 0], [s * 0.068, 0.006, -0.27], [s * 0.04, 0.009, -0.615]);
      for (let j = 0; j < 9; j++) {
        const z = -0.078 - j * 0.052;
        r.link(
          cover,
          0xacc54c,
          [s * 0.061, 0.008, z],
          [s * 0.038, 0.09 - 0.014 * Math.abs(j - 4), z - 0.073],
          0.004,
          0.002,
        );
      }
      r.animate.push(({ t, alert }) => {
        cover.rotation.y = s * 0.095 * Math.max(0, sin(4 * t)) * sin(t * 51) * (1 - alert);
      });
    }
    if (!flying) continue;
    const wing = joint(body, s * w * 0.66, 0.024, 0.102, 'wing');
    if (butterfly) {
      // Scalloped hindwing, tails, red ocelli and separate lemon cells between dark veins.
      r.oval(wing, ink, s * 0.18, 0, -0.241, 0.181, 0.013, 0.207, 0, -s * 0.38);
      r.oval(wing, ink, s * 0.263, 0, -0.41, 0.025, 0.009, 0.153, 0, -s * 0.24);
      for (let j = 0; j < 6; j++) {
        const a = j * 0.41 - 0.35,
          x = 0.167 + 0.147 * cos(a),
          z = -0.245 - 0.155 * sin(a);
        r.oval(wing, ink, s * x, 0, z, 0.065, 0.012, 0.067);
        r.oval(wing, j === 4 ? 0xff633c : 0xffde73, s * x, 0, z, 0.032, 0.017, 0.031);
        if (j === 4) r.oval(wing, 0x244881, s * x, 0, z, 0.016, 0.02, 0.017);
      }
      for (let j = 0; j < 6; j++) {
        const x = 0.138 + j * 0.029,
          z = -0.177 - 0.017 * j;
        r.oval(wing, j < 3 ? 0xd4db84 : 0x6fb6be, s * x, 0, z, 0.02, 0.017, 0.067, 0, -s * 0.4);
      }
      r.oval(wing, ink, s * 0.253, 0.024, 0.011, 0.308, 0.016, 0.165, 0, -s * 0.23);
      for (let j = 0; j < 7; j++) {
        const z = 0.114 - 0.041 * j,
          x = 0.232 - 0.009 * j;
        r.oval(wing, 0xffdf74, s * x, 0.024, z, 0.145 - j * 0.011, 0.02, 0.016, 0, -s * (0.37 - 0.095 * j));
        r.oval(wing, ivory, s * (0.457 - 0.003 * (j - 2) ** 2), 0.024, z + 0.047, 0.032, 0.017, 0.012, 0, -s * 0.18);
      }
    } else {
      r.oval(wing, 0xe5812d, s * 0.197, 0, -0.181, 0.22, 0.012, 0.119, 0, s * 0.41);
      r.oval(wing, 0x64544c, s * 0.256, 0.022, -0.076, 0.307, 0.014, 0.114, 0, s * 0.36);
      for (let i = 0; i < 4; i++)
        r.oval(
          wing,
          i % 2 ? 0xb2a38f : 0x443738,
          s * (0.2 + 0.068 * i),
          0.022,
          -0.048 - i * 0.025,
          0.012,
          0.017,
          0.108 - i * 0.009,
          0,
          -s * 0.19,
        );
    }
    r.animate.push(({ t, fly, alert }) => {
      const frequency = moth ? 56 : 13;
      wing.rotation.z = s * ((1 - fly) * 1.14 + 0.22 + (0.19 + 0.66 * fly) * sin(t * frequency) + alert * 0.13);
      wing.rotation.x = 0.11 * cos(t * frequency);
    });
  }
  r.animate.push(({ t, fly, alert }) => {
    body.rotation.y = stick ? 0.14 * sin(t * 2.7) * (1 - alert) : 0.022 * sin(t * 4);
    body.rotation.x = flying ? -0.14 + 0.14 * fly : 0.025 * cos(3 * t);
    head.rotation.y = 0.28 * sin(3 * t) * (1 - alert);
  });
}
