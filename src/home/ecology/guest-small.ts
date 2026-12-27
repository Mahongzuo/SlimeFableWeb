import { Rig, joint, sides, ink, ivory, gold, cos, sin, sat, PI, type Point } from './guest-rig';
export function mammal(r: Rig, id: string) {
  const hare = id === 'mountain-hare',
    mouse = id === 'striped-mouse';
  const fur = hare ? 0xe4e3de : mouse ? 0x926245 : 0xc57424,
    soft = hare ? 0xfffaf2 : mouse ? 0xe2ba91 : 0xffdf98;
  const h = hare ? 0.222 : mouse ? 0.144 : 0.114,
    w = hare ? 0.181 : mouse ? 0.136 : 0.094,
    base = hare ? 0.33 : mouse ? 0.17 : 0.153;
  const body = joint(r.root, 0, base, 0, 'spine');
  r.loft(
    body,
    fur,
    [-0.314, 0.01, 0.01, 0.01],
    [-0.203, 0.011, w * 0.93, h * 0.91],
    [-0.09, 0.017, w, h],
    [0.082, -0.01, w * 0.88, h * 0.86],
    [0.213, 0.012, w * 0.64, h * 0.76],
    [0.286, 0.04, 0.04, 0.042],
  );
  r.oval(body, soft, 0, -h * 0.51, 0.046, w * 0.84, h * 0.49, 0.213);
  if (mouse)
    r.arc(
      body,
      0x3f3029,
      0.017,
      [0, 0.066, -0.287],
      [0, 0.159, -0.134],
      [0, 0.156, -0.044],
      [0, 0.12, 0.074],
      [0, 0.1, 0.202],
    );
  const head = joint(body, 0, hare ? 0.174 : 0.065, 0.219, 'head');
  const sz = hare ? 1 : mouse ? 0.72 : 0.66;
  head.scale.setScalar(sz);
  r.loft(
    head,
    fur,
    [-0.106, 0.015, 0.02, 0.02],
    [-0.037, 0.045, 0.139, 0.142],
    [0.067, 0.031, 0.135, 0.135],
    [0.158, -0.009, 0.084, 0.075],
    [0.217, -0.024, 0.03, 0.027],
  );
  r.oval(head, soft, 0, -0.053, 0.113, 0.103, 0.051, 0.098);
  r.oval(head, hare ? 0xac7477 : mouse ? 0xd98778 : ink, 0, -0.016, 0.211, 0.036, 0.025, 0.024);
  r.eyes(head, 0.111, 0.059, 0.091, hare ? 0.032 : 0.037, hare ? 0x726358 : 0x59382d);
  for (const s of sides) {
    const ear = joint(head, s * 0.075, 0.128, -0.011, 'pinna');
    const high = hare ? 0.322 : mouse ? 0.118 : 0.079;
    r.oval(ear, hare ? 0x454053 : fur, 0, high * 0.38, 0, 0.063, high * 0.64, 0.039);
    r.oval(ear, fur, 0, high * 0.342, 0.005, 0.062, high * 0.559, 0.04);
    r.oval(ear, hare ? 0xe1b4af : mouse ? 0xf2a79e : 0x914424, 0, high * 0.435, 0.027, 0.043, high * 0.402, 0.024);
    if (!r.far)
      for (let i = -1; i <= 1; i++)
        r.arc(
          head,
          hare ? 0xa69289 : 0xfbe6bf,
          0.0021,
          [s * 0.049, -0.03, 0.18],
          [s * 0.137, -0.023 + i * 0.022, 0.192],
          [s * 0.219, -0.06 + i * 0.048, 0.155],
        );
    r.animate.push(({ alert, t }) => {
      ear.rotation.z = s * (-0.34 + 0.2 * alert + 0.08 * sin(3 * t + s));
      ear.rotation.x = hare ? -0.44 + 0.46 * alert + 0.22 * Math.pow(Math.max(0, sin(5 * t + s)), 10) : -0.12;
    });
    for (const rear of [false, true]) {
      const leg = joint(body, s * w * 0.665, 0, rear ? -0.161 : 0.152, 'paw');
      const scale = hare && rear ? 1.55 : 1,
        foot = joint(leg, 0, -base * 0.62, rear ? 0.027 : -0.015, 'ankle');
      r.oval(leg, fur, 0, -base * 0.24, 0, w * 0.41 * scale, base * 0.64, 0.061 * scale, rear ? -0.41 : 0.19);
      r.link(foot, fur, [0, 0, 0], [0, -base * 0.31, 0.006], 0.035, 0.022);
      r.oval(foot, mouse ? 0xd89783 : soft, 0, -base * 0.38 + 0.022, 0.042, 0.035, 0.023, 0.06 * scale);
      if (!r.far)
        for (let j = -1; j < 2; j++)
          r.oval(foot, soft, 0.017 * j, -base * 0.38 + 0.014, 0.034 + 0.052 * scale, 0.011, 0.013, 0.016);
      r.animate.push(({ step, walk, feed, alert }) => {
        const phase = step + (rear ? PI : 0) + (hare ? 0 : s < 0 ? PI : 0);
        leg.rotation.x = walk * (hare ? 0.77 : 0.67) * cos(phase) + (rear ? 0 : feed * 0.56);
        leg.position.y = 0.045 * walk * Math.max(0, sin(phase));
        foot.rotation.x = -0.75 * leg.rotation.x;
        if (!rear && mouse) foot.rotation.x += feed * 0.99;
        if (!rear && !mouse && !hare) leg.rotation.x -= alert * 0.29;
      });
    }
  }
  let parent = joint(body, 0, 0.035, -0.239, 'tail');
  if (hare) r.oval(parent, ivory, 0, 0.019, -0.078, 0.078, 0.078, 0.094);
  else
    for (let j = 0; j < 7; j++) {
      const rad = mouse ? 0.012 - 0.001 * j : 0.059 - 0.005 * j;
      const link = joint(parent, 0, 0, j ? -0.071 : 0, 'tail-segment');
      if (j === 6) r.oval(link, mouse ? 0xac7161 : 0x834517, 0, 0, -0.073, rad * 0.92, rad * 0.92, rad);
      r.link(link, mouse ? 0xac7161 : j > 4 ? 0x834517 : fur, [0, 0, 0.009], [0, 0, -0.078], rad, rad * 0.91);
      r.animate.push(({ t, walk }) => {
        link.rotation.y = 0.19 * sin(4 * t - j * 0.46) + 0.091;
        link.rotation.x = (j < 2 ? -0.25 : 0.13) + walk * 0.063 * sin(7 * t - j);
      });
      parent = link;
    }
  if (mouse) {
    const grain = joint(head, 0, -0.111, 0.181, 'grain');
    r.link(grain, 0xc4893c, [0, -0.051, 0], [0, 0.084, 0], 0.008);
    for (let j = 0; j < 6; j++)
      r.oval(
        grain,
        gold,
        j % 2 ? 0.017 : -0.017,
        -0.038 + 0.018 * j,
        0,
        0.017,
        0.027,
        0.012,
        0,
        0,
        j % 2 ? -0.42 : 0.42,
      );
    r.animate.push(({ feed, t }) => {
      grain.scale.setScalar(0.001 + feed);
      grain.rotation.z = 0.1 * sin(22 * t);
    });
  }
  r.animate.push(({ walk, t, step, look, alert, feed }) => {
    const rise = mouse ? 0.34 * feed : hare ? 0.06 * alert : 0.59 * alert;
    body.position.y = base + 0.019 * walk * Math.abs(sin(step)) + 0.14 * rise;
    body.rotation.x = -rise + 0.044 * walk * sin(step) + (!mouse ? 0.22 * feed : 0);
    body.rotation.y = hare ? 0 : 0.097 * sin(step) * walk;
    head.rotation.y = look + 0.128 * sin(2 * t);
    head.rotation.x = (mouse ? 0.09 * sin(t * 21) : 0.38) * feed + 0.21 * alert + 0.04 * sin(t * 4);
  });
}

export function snail(r: Rig) {
  const foot = joint(r.root, 0, 0, 0, 'mantle');
  r.loft(
    foot,
    0xa87348,
    [-0.48, 0.016, 0.009, 0.008],
    [-0.285, 0.047, 0.101, 0.043],
    [0.032, 0.075, 0.158, 0.072],
    [0.246, 0.063, 0.126, 0.057],
    [0.332, 0.066, 0.044, 0.04],
  );
  r.oval(foot, 0xe5c18a, 0, 0.018, -0.01, 0.145, 0.022, 0.356);
  const shell = joint(foot, 0, 0.275, -0.071, 'shell');
  r.oval(shell, 0xd7a864, 0, 0, 0, 0.192, 0.258, 0.269);
  for (const s of sides) {
    const points: Point[] = [];
    for (let i = 0; i < 54; i++) {
      const R = 0.01 + i * 0.0045,
        a = i * 0.287;
      points.push([s * 0.19 * Math.sqrt(1 - (R / 0.265) ** 2), R * sin(a), R * cos(a)]);
    }
    r.arc(shell, 0x824024, 0.017, ...points);
    r.arc(shell, 0xf3cf89, 0.007, ...points.map(([x, y, z]) => [x, y + 0.017, z] as Point));
  }
  const head = joint(foot, 0, 0.083, 0.186, 'feelers');
  r.oval(head, 0xc98e55, 0, 0.074, 0.112, 0.092, 0.081, 0.164, -0.54);
  for (const s of sides) {
    r.link(head, 0xaf7443, [s * 0.046, 0.14, 0.183], [s * 0.113, 0.317, 0.297], 0.026, 0.013);
    r.link(head, 0xbf804e, [s * 0.057, 0.117, 0.178], [s * 0.126, 0.103, 0.289], 0.016, 0.007);
  }
  r.eyes(head, 0.113, 0.319, 0.297, 0.023);
  r.animate.push(({ t, alert, walk }) => {
    head.scale.setScalar(1 - 0.97 * alert);
    head.rotation.y = 0.24 * sin(2 * t);
    shell.rotation.z = 0.04 * sin(5 * t);
    foot.scale.z = 1 + 0.053 * walk * sin(t * 6);
  });
}

export function crab(r: Rig) {
  const body = joint(r.root, 0, 0.177, 0, 'carapace');
  r.oval(body, 0x942f25, 0, 0, 0, 0.218, 0.105, 0.14);
  r.oval(body, 0xe4662a, 0, 0.035, 0.008, 0.234, 0.087, 0.154);
  r.oval(body, 0xffbf77, 0, -0.027, 0.084, 0.155, 0.069, 0.093);
  for (const s of sides) {
    r.link(body, 0x883a30, [s * 0.09, 0.068, 0.1], [s * 0.117, 0.24, 0.134], 0.023, 0.018);
    for (let i = 0; i < 4; i++) {
      const z = 0.081 - i * 0.058,
        k = joint(body, s * 0.158, 0, z, 'leg');
      const bend: Point = [s * (0.16 + 0.03 * sin(i)), 0.063, z * 1.1];
      r.link(k, 0xd6471b, [0, 0, 0], bend, 0.027, 0.023);
      r.link(k, 0xff9140, bend, [s * 0.306, -0.176, z * 1.79], 0.026, 0.005);
      r.animate.push(({ step, walk }) => {
        k.rotation.z = s * walk * 0.26 * sin(step + i * PI + s * 1.7);
        k.rotation.y = 0.18 * walk * cos(step + i * PI);
      });
    }
    const claw = joint(body, s * 0.166, 0.014, 0.112, 'forceps');
    claw.scale.setScalar(s === 1 ? 1 : 0.45);
    r.oval(claw, 0xf57b22, s * 0.112, 0.036, 0.109, 0.132, 0.114, 0.103);
    r.link(claw, 0xffdf9b, [s * 0.146, 0.075, 0.102], [s * 0.048, 0.296, 0.084], 0.078, 0.012);
    const thumb = joint(claw, s * 0.057, 0.089, 0.109);
    r.link(thumb, ivory, [0, 0, 0], [-s * 0.071, 0.173, 0], 0.043, 0.011);
    r.animate.push(({ feed, t, alert, walk }) => {
      const wave = s === 1 ? sat(2 * sin(t * 1.9)) * (1 - alert) * (1 - walk) : feed;
      claw.rotation.z = s * (wave * 1.06 - 0.56);
      claw.rotation.x = -0.44 * wave;
      claw.position.y = 0.014 + 0.09 * wave;
      thumb.rotation.z = -s * (0.18 + 0.32 * sin(t * 6));
    });
  }
  r.eyes(body, 0.117, 0.25, 0.134, 0.037);
  r.animate.push(({ walk, step, alert }) => {
    body.position.y = 0.177 + 0.015 * walk * sin(step * 2) - 0.036 * alert;
  });
}
