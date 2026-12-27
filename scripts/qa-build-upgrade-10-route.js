(mode) => {
  const planet = mode === 'star',
    f = planet ? v.field : null,
    w = f?.w,
    ground = f?.g,
    T = a.ctx.THREE;
  const obj = planet
    ? f.objects.find((o) => o.site.house)?.node.children[0]
    : [...at.local.builder.props.values()].find((o) => o.data.house)?.model.group;
  if (!obj) throw Error('missing house');
  const eye = planet ? v.camera : a.camera;
  const V = (...args) => new T.Vector3(...args);
  const world = (x, y, z) => obj.localToWorld(V(x, y, z)),
    local = (p) => obj.worldToLocal(p.clone());
  const inv = obj.getWorldQuaternion(new T.Quaternion());
  const foot = () => (planet ? ground.point(w.n, w.alt) : V(...s.position));
  const pos = () => local(foot()),
    cam = () => local(eye.position);
  const issues = [],
    trace = [];
  let scans = 0;
  const vec = (u) => u.toArray().map((x) => +x.toFixed(3));
  const forward = (x, z) => {
    const d = V(x, 0, z).applyQuaternion(inv);
    if (planet) d.applyQuaternion(w.q.clone().invert());
    return d.normalize();
  };
  const start = world(0, 0.02, 4.55);
  if (planet) w.reset(start.normalize());
  else at.move(start.toArray());
  let time = s.elapsed;
  const update = () => {
    if (planet) f.updateHouses(0.016, foot(), true);
    else {
      s.camera(0.016);
      at.local.builder.stepPlayer(g.player, time, 0.016);
    }
  };
  const step = (dx, dz) => {
    let dir = forward(dx, dz);
    if (planet) w.step(0.016, dir.x, dir.z, false, false, false, false);
    else {
      if (dx || dz) {
        s.yaw = Math.atan2(-dir.x, -dir.z);
        s.keys.add('KeyW');
      } else s.keys.clear();
      s.movement(0.016, (time += 0.016));
    }
    update();
  };
  function walk(x, z) {
    for (let i = 0; i < 130; i++) {
      let t = pos();
      if (Math.hypot(x - t.x, z - t.z) < 0.075) break;
      step(x - t.x, z - t.z);
    }
    for (let i = 0; i < 14; i++) step(0, 0);
    let p = pos();
    trace.push(vec(p));
    if (Math.hypot(x - p.x, z - p.z) > 0.24) issues.push('walk ' + x + ',' + z + ' got ' + vec(p));
  }
  const view = (yaw, pitch, zoom) => {
    const d = forward(Math.sin(yaw), Math.cos(yaw)),
      target = planet ? v : s;
    target.yaw = Math.atan2(d.x, d.z);
    target.pitch = pitch;
    if (planet) {
      v.zoom = zoom;
      v.surfaceFrame(0);
    } else {
      s.arm = s.currentArm = zoom;
      update();
    }
  };
  const ray = new T.Raycaster();
  function check(label) {
    scans++;
    obj.updateWorldMatrix(true, true);
    eye.updateMatrixWorld();
    const focus = foot().add(V(0, 0.4, 0).applyQuaternion(inv));
    const dir = focus.clone().sub(eye.position);
    ray.near = 0.015;
    ray.far = dir.length() - 0.1;
    ray.set(eye.position, dir.normalize());
    const hits = [];
    obj.traverseVisible((m) => {
      if (m.isMesh && !m.material.transparent) m.raycast(ray, hits);
    });
    if (hits.length)
      issues.push(
        label + ' blocked ' + vec(cam()) + ' -> ' + vec(pos()) + ' at ' + hits[0].distance.toFixed(2)
      );
    const point = focus.project(eye);
    if (Math.abs(point.y) > 0.98 || Math.abs(point.x) > 0.98 || point.z > 1)
      issues.push(label + ' offscreen');
    const p = cam();
    if (
      label !== 'door' &&
      (Math.abs(p.x) >= 3.5 || Math.abs(p.z) >= 3.5 || p.y > (label === 'upper' ? 6.1 : 3.1))
    )
      issues.push(label + ' escaped ' + vec(p));
  }
  walk(0, 3.2);
  view(0, 0.21, 5);
  check('door');
  walk(0, 1.1);
  walk(1.5, 0.25);
  for (let j = 0; j < 92; j++) step(0, 0);
  for (let j = 0; j < 12; j++) {
    view((j * Math.PI) / 6, 0.27, 7);
    check('rotate-' + j);
  }
  view(0.2, 1, 7);
  check('ceiling');
  view(0.3, 0.45, planet ? ground.r * 0.52 : 24);
  check('zoom');
  walk(2.97, 0.1);
  view(Math.PI / 2, 0.25, 6);
  check('wall');
  walk(1.1, 1.05);
  view(0.55, 0.24, 4);
  const floor = (level) => {
    const q = world(1.1, 0.23 + 3 * level, 1.05);
    if (planet) {
      w.reset(q.clone().normalize());
      w.alt = q.length() - ground.r;
    } else at.move(q.toArray());
    for (let j = 0; j < 10; j++) step(0, 0);
    view(0.55, 0.24, 4);
  };
  window.upstairs = () => {
    floor(1);
    view(0.55, 0.82, 7);
    check('upper');
    return { pos: vec(pos()), eye: vec(cam()), ok: Math.abs(pos().y - 3.23) < 0.08, issues };
  };
  window.fluid = () =>
    planet ? [v.body.frame?.count, v.body.primaryCenterY, v.phase] : [s.mode, s.position[1]];
  window.backDown = () => floor(0);
  window.routeExit = () => {
    walk(0, 1.45);
    walk(0, 3.3);
    walk(0, 4.55);
    for (let j = 0; j < 92; j++) step(0, 0);
    view(0.1, 0.3, 6);
  };
  window.statusExit = () => ({
    ok: pos().z > 4.25 && issues.every((x) => !x.startsWith('walk')),
    pos: vec(pos()),
    issues,
  });
  return { issues, trace, scans, cam: vec(cam()), visible: obj.children.filter((m) => m.visible).length };
};
