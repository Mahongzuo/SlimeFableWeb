// Offline scouting in a loaded sector. Save the chosen approach with each region.
() => {
  const t = a.terrain,
    r = t.r,
    world = t.stage.world,
    { c, s: sin } = world.ctx[r.i],
    japan = r.id.endsWith('/japan');
  const extras = [];
  for (const [name, set] of world.sets) {
    if (
      !/bamboo|willow|spruce|fir|redwood|mangrove|birch|baobab|poplar|ginkgo|tree|conifer|bus|truck/i.test(
        name,
      )
    )
      continue;
    const m = set.levels[0]?.run?.sorted;
    if (!m) continue;
    for (let i = 0; i < m.length; i += 12) {
      const x = c * m[i] - sin * m[i + 2],
        z = sin * m[i] + c * m[i + 2];
      if (x > 0 && Math.abs(z) < 0.43 * x) extras.push([x, z]);
    }
  }
  const targets = r.points.filter((p) => p.kind === 'poi'),
    chosen = [],
    dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const goal = japan ? { x: 1735, z: -15 } : targets[0];
  const special = [
    [972, -170],
    [1010, 152],
    [777, 60],
    [902, -299],
  ];
  const cache = new Map();
  function top(x, z) {
    const key = x + ',' + z;
    if (!cache.has(key)) cache.set(key, t.top(x, z, t.height(x, z), 850));
    return cache.get(key);
  }
  for (const [i, old] of t.sites.filter((q) => q.p.kind !== 'poi').entries()) {
    const main = !i,
      d = main ? 4 : 2.3,
      arm = main ? 10 : 6;
    let target = main
      ? goal
      : targets
          .slice()
          .sort(
            (u, v) => Math.min(...chosen.map((q) => dist(q, v))) - Math.min(...chosen.map((q) => dist(q, u))),
          )[0];
    if (japan) target = { x: special[i][0], z: special[i][1] };
    const focus = main ? goal : target,
      options = [];
    for (let k = 0; k < 1800; k++) {
      const angle = k * 2.399963,
        h = 6 * Math.pow(k, 0.54);
      const x = k ? Math.round(target.x + h * Math.cos(angle)) : old.x,
        z = k ? Math.round(target.z + h * Math.sin(angle)) : old.z;
      if (
        x < 60 ||
        Math.abs(z) + 30 > x * 0.414 ||
        Math.hypot(x, z) > (r.n === 5 ? 3460 : 2160) ||
        chosen.some((q) => dist(q, { x, z }) < 75)
      )
        continue;
      const y = t.height(x, z),
        near = t.trees(x, z, 26);
      if (near.some((b) => Math.hypot(b.min[0] - x, b.min[2] - z) < (main ? 10 : 6))) continue;
      const more = extras.filter(([u, v]) => Math.abs(u - x) < 26 && Math.abs(v - z) < 26);
      if (more.some(([u, v]) => Math.hypot(u - x, v - z) < 10)) continue;
      const dry = (u, v, delta) => {
        const f = t.height(u, v);
        return Math.abs(f - y) < delta && (t.water(u, v) ?? -Infinity) < f - 0.15;
      };
      if (
        ![
          [0, 0],
          [2, 0],
          [-2, 0],
          [0, 2],
          [0, -2],
        ].every(([u, v]) => dry(x + u, z + v, 0.32))
      )
        continue;
      const base = Math.atan2(z - focus.z, x - focus.x) + 0.27;
      for (let j = 0; j < 8; j++) {
        const yaw = base + (j * Math.PI) / 4,
          dx = Math.cos(yaw),
          dz = Math.sin(yaw);
        const at = (v, u = 0) => [x + dx * v - dz * u, z + dz * v + dx * u];
        if (![d, d + 2, d + arm * 0.6, d + arm].every((v) => dry(...at(v), v < 7 ? 0.55 : 1.4))) continue;
        const [cx, cz] = at(d + arm * 0.67);
        if (t.trees(cx, cz, main ? 7 : 5).length || more.some(([u, v]) => Math.hypot(u - cx, v - cz) < 9))
          continue;
        const score =
          dist({ x, z }, target) +
          Math.min(45, near.length + more.length) * 2 +
          32 * (1 - Math.cos(yaw - base)) +
          Math.abs(t.height(...at(d)) - y) * 80;
        options.push({ x, z, approach: +yaw.toFixed(5), score, at });
      }
    }
    options.sort((a, b) => a.score - b.score);
    let best;
    for (const q of options.slice(0, 450)) {
      const { x, z, at } = q,
        y = t.height(x, z);
      if (
        [
          [0, 0],
          [1.7, 0],
          [-1.7, 0],
          [0, 1.7],
          [0, -1.7],
          [d, 0],
          [d, 1],
          [d, -1],
          [d + 2, 0],
          [d + arm * 0.55, 0],
          [d + arm, 0],
          [d + arm, 2],
          [d + arm, -2],
        ].some(([v, u]) => {
          const [px, pz] = at(v, u),
            f = t.height(px, pz),
            g = top(px, pz);
          return (
            g > f + 0.48 ||
            Math.abs(g - y) > (v <= d ? 0.48 : 1.6) ||
            (t.water(px, pz) ?? -Infinity) > f - 0.08
          );
        })
      )
        continue;
      best = q;
      break;
    }
    chosen.push(
      best
        ? { key: old.p.key, x: best.x, z: best.z, approach: best.approach }
        : { key: old.p.key, x: old.x, z: old.z, fallback: true },
    );
  }
  return { id: r.id, chosen };
};
