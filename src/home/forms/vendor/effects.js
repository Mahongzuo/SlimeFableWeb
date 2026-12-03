import { arenaMaterial } from "./arena-shot-material.js";
import * as T from "three";
import { TAU, clamp, gate, smooth, mix, seed, sigil } from "./shared.js";

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const ramp = (x) => Math.sin(Math.PI * clamp(x));
export function createEffects(scene, tex) {
  const random = seed(98027),
    scratch = new T.Object3D(),
    q = new T.Quaternion();
  const vec = V(),
    rotAxis = V(0, 0, 1),
    up = V(0, 1, 0);
  const planes = [],
    sprites = [],
    sparks = [],
    strokes = [];
  // Billows are sampled from six pre-integrated density fields, with per-instance lighting and opacity.
  for (let i = 0; i < 6; i++) {
    const g = new T.PlaneGeometry(1, 1);
    const n = 256;
    g.setAttribute(
      "mistTint",
      new T.InstancedBufferAttribute(new Float32Array(n * 3), 3),
    );
    g.setAttribute(
      "mistAlpha",
      new T.InstancedBufferAttribute(new Float32Array(n), 1),
    );
    const mist = arenaMaterial({transparent:true,depthWrite:false,map:tex.smoke[i]}, {},
      "diffuseColor *= vMist;", "vMist=vec4(mistTint,mistAlpha);",
      "attribute vec3 mistTint; attribute float mistAlpha; varying vec4 vMist;");
    if (tex.arena) {
      const compile = mist.onBeforeCompile;
      mist.onBeforeCompile = shader => { compile(shader); shader.fragmentShader = "varying vec4 vMist;\n" + shader.fragmentShader; };
    }
    const mesh = new T.InstancedMesh(g, mist, n);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(mesh);
    planes.push(mesh);
  }
  function mist(count, start, spread, life, make) {
    for (let i = 0; i < count; i++) {
      const p = make(i, i / count, random() * TAU);
      sprites.push({
        id: i % 6,
        start: start + random() * spread,
        life: life * (0.76 + random() * 0.45),
        angle: random() * TAU,
        spin: random() - 0.5,
        phase: random() * TAU,
        ...p,
      });
    }
  }
  const hot = new T.Color(0xff6431),
    soot = new T.Color(0x533139),
    wine = new T.Color(0xbb4844),
    dust = new T.Color(0x927c77);
  const ice = new T.Color(0x26bde6),
    navy = new T.Color(0x657aa7),
    frost = new T.Color(0xd3f5ff);
  const puff = (p, v, size, grow, col, alpha = 0.85, swirl = 0.15) => ({
    p,
    v,
    size,
    grow,
    col,
    alpha,
    swirl,
  });
  for (const [x, z] of [
    [-1.9, 0.34],
    [1.9, -0.34],
  ]) {
    mist(54, 1.51, 0.72, 1.35, (i, u, a) =>
      puff(
        V(x + 0.95 * Math.cos(a), 0.1, z + 0.95 * Math.sin(a)),
        V(0.75 * Math.cos(a), 0.4 + random() * 0.6, 0.75 * Math.sin(a)),
        0.42,
        1.23,
        dust,
        0.67,
      ),
    );
  }
  mist(135, 2.82, 0.39, 1.65, (i, u, a) =>
    puff(
      V(Math.cos(a) * 1.05, 0.18, Math.sin(a) * 1.05),
      V(
        Math.cos(a) * (2 + random() * 1.3),
        0.14 + random() * 0.5,
        Math.sin(a) * (2 + random() * 1.3),
      ),
      0.49,
      1.85,
      soot.clone().lerp(dust, random() * 0.55),
      0.95,
      0.26,
    ),
  );
  mist(100, 2.85, 0.94, 1.37, (i, u, a) =>
    puff(
      V(0.64 * Math.cos(a), 1.9 + 1.05 * random(), 0.64 * Math.sin(a)),
      V(-0.54 * Math.cos(a) + 0.32, 2.7 + random() * 1.45, -0.54 * Math.sin(a)),
      0.37,
      1.18,
      hot
        .clone()
        .lerp(wine, u)
        .multiplyScalar(2.7 - u),
      0.64,
      0.37,
    ),
  );
  mist(65, 3.14, 1.33, 1.28, (i, u, a) =>
    puff(
      V(0.42 * Math.cos(a), 2.79, 0.42 * Math.sin(a)),
      V(0.2, 2 + random(), -0.1),
      0.56,
      1.56,
      soot,
      0.75,
      0.5,
    ),
  );
  mist(76, 4.91, 0.26, 1.03, (i, u, a) =>
    puff(
      V(5 + 0.68 * Math.cos(a), 0.19, 2.75 + 0.68 * Math.sin(a)),
      V(Math.cos(a) * 1.9, 0.42 + random(), Math.sin(a) * 1.9),
      0.36,
      1.28,
      navy,
      0.63,
    ),
  );
  mist(79, 8.51, 0.5, 1.37, (i, u, a) =>
    puff(
      V(Math.cos(a) * 0.65, 0.35, Math.sin(a) * 0.65),
      V(Math.cos(a) * 1.8, 0.68 + random(), Math.sin(a) * 1.8),
      0.42,
      1.25,
      navy,
      0.76,
    ),
  );
  // An upward fan and a fast, low annulus define the shape of the final blue detonation.
  mist(125, 9.69, 0.46, 1.58, (i, u, a) => {
    const r = 0.85 + random() * 1.4;
    return puff(
      V(0.35 * Math.cos(a), 0.19, 0.35 * Math.sin(a)),
      V(r * Math.cos(a), 1.4 + random() * 3.65, r * Math.sin(a)),
      0.4,
      1.7,
      navy.clone().lerp(ice, random() * 0.9),
      0.92,
      0.42,
    );
  });
  mist(104, 9.76, 0.31, 1.31, (i, u, a) =>
    puff(
      V(0.4 * Math.cos(a), 0.18, 0.4 * Math.sin(a)),
      V(3.38 * Math.cos(a), 0.25 + random() * 0.45, 3.38 * Math.sin(a)),
      0.5,
      1.53,
      ice.clone().lerp(navy, random()),
      0.77,
    ),
  );
  mist(38, 10.05, 1.4, 1.4, (i, u, a) =>
    puff(
      V(random() - 0.5, 0.12, random() - 0.5),
      V(0.26 * Math.cos(a), 0.48 + random(), 0.26 * Math.sin(a)),
      0.45,
      0.99,
      ice,
      0.52,
    ),
  );
  const sparkG = new T.OctahedronGeometry(1);
  const sparkMesh = new T.InstancedMesh(
    sparkG,
    new T.MeshBasicMaterial({
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
    1800,
  );
  sparkMesh.frustumCulled = false;
  sparkMesh.renderOrder = 4;
  scene.add(sparkMesh);
  function spray(n, start, spread, life, center, power, scale, col, gravity) {
    for (let i = 0; i < n; i++) {
      const a = random() * TAU,
        r = power * (0.16 + random() * 0.94),
        v = V(
          Math.cos(a) * r,
          (0.12 + random() * 0.94) * power * 0.81,
          Math.sin(a) * r,
        );
      sparks.push({
        start: start + random() * spread,
        life: life * (0.5 + random() * 0.72),
        p: center
          .clone()
          .add(V(random() - 0.5, random() * 0.4, random() - 0.5)),
        v,
        col: new T.Color(col).multiplyScalar(1.5 + random() * 3.5),
        scale: scale * (0.4 + random()),
        gravity,
      });
    }
  }
  spray(74, 0.61, 0.39, 1.07, V(0, 0.9, 0), 2.1, 0.018, 0xffbf39, 1.5);
  spray(260, 2.8, 0.77, 1.55, V(0, 0.24, 0), 4.7, 0.017, 0xff9e32, 2.15);
  spray(136, 5.15, 0.48, 0.95, V(5, 0.4, 2.75), 2.8, 0.014, 0xacb9ff, 1.1);
  spray(184, 5.82, 1.68, 1.05, V(0, 1, 0), 4.5, 0.018, 0xa3afff, 1.8);
  spray(180, 8.51, 0.39, 1.95, V(0, 1, 0), 4, 0.016, 0x77daff, 0.7);
  spray(400, 9.68, 0.32, 2.5, V(0, 0.65, 0), 5.8, 0.016, 0x72eaff, 2.2);
  const rune = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      map: sigil(),
      color: new T.Color(0xffa62d).multiplyScalar(2.8),
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  rune.rotation.x = -Math.PI / 2;
  rune.position.y = 0.049;
  scene.add(rune);
  const rings = [];
  for (let i = 0; i < 4; i++) {
    const m = new T.MeshBasicMaterial({
      color: new T.Color(i < 2 ? 0xe77a37 : 0x74bffc).multiplyScalar(1.6),
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
    });
    const o = new T.Mesh(new T.RingGeometry(0.988, 1, 144), m);
    o.rotation.x = -Math.PI / 2;
    o.position.y = 0.055;
    scene.add(o);
    rings.push(o);
  }
  function ribbon(start, life, path, width, color, brightness, linger = 0.25) {
    const N = 96;
    const geom = new T.PlaneGeometry(1, 1, N, 1);
    const mat = new T.MeshBasicMaterial({
      map: tex.filament,
      color: new T.Color(color).multiplyScalar(brightness),
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
    });
    const mesh = new T.Mesh(geom, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    scene.add(mesh);
    strokes.push({ start, life, path, width, mesh, N, linger });
  }

  function arc(
    start,
    life,
    center,
    U,
    W,
    from,
    span,
    width,
    color,
    brightness,
    linger,
  ) {
    // The blade sweeps a plane in world space. Taper and separate fine edge tracks catch the fast motion.
    function path(s, side) {
      const a = from + span * s;
      const w =
        side * width * (0.015 + 0.985 * Math.pow(Math.sin(Math.PI * s), 0.64));
      return V()
        .copy(center)
        .addScaledVector(U, Math.cos(a) * (1 + w))
        .addScaledVector(W, Math.sin(a) * (1 + w))
        .addScaledVector(up, 0.16 * Math.sin(s * TAU));
    }
    ribbon(start, life, path, width, color, brightness, linger);
    for (let j = 0; j < 2; j++) {
      const offset = j ? 0.83 : -0.55;
      ribbon(
        start + 0.012 * j,
        life * 0.98,
        (s, side) => path(s, offset + side * (j ? 0.056 : 0.02)),
        width,
        j ? 0xe3faff : 0xc9abff,
        j ? 8.5 : 4,
        linger,
      );
    }
  }
  function beam(start, life, a, b, w, col, lum, linger) {
    const axis = V(0.09, 1, 0.17),
      bend = V(0, 0.2, 0.08);
    const path = (s, side) =>
      a
        .clone()
        .lerp(b, s)
        .addScaledVector(bend, Math.sin(Math.PI * s))
        .addScaledVector(axis, side * w * ramp(s) ** 0.63);
    ribbon(start, life, path, w, col, lum, linger);
    ribbon(
      start + 0.013,
      life * 0.98,
      (s, k) => path(s, 0.44 + k * 0.095),
      w,
      0xe4ffff,
      9.1,
      linger,
    );
  }
  arc(
    5.46,
    0.72,
    V(2.68, 1.12, 1.06),
    V(2.8, -0.4, 0.94),
    V(0.48, 1.3, -0.62),
    -0.44,
    3.97,
    0.13,
    0x8c80ff,
    2.1,
    0.28,
  );
  arc(
    5.79,
    0.69,
    V(-0.36, 1.16, 0.1),
    V(2.47, 0.16, 0.33),
    V(-0.28, 1.95, 1.07),
    1.91,
    4.45,
    0.13,
    0xa396ff,
    2.6,
    0.22,
  );
  arc(
    6.05,
    0.72,
    V(0.1, 1.6, 0),
    V(2.98, 1.52, -0.29),
    V(0.58, -0.64, 2.2),
    -0.67,
    4.75,
    0.19,
    0x7161ff,
    2.5,
    0.24,
  );
  arc(
    6.32,
    0.81,
    V(0.09, 1.37, 0),
    V(1.65, -0.45, 0.29),
    V(0.29, 1.77, -1.3),
    -2.2,
    4.36,
    0.16,
    0x9a8bff,
    3,
    0.26,
  );
  arc(
    6.61,
    1.03,
    V(0.35, 1.78, -0.15),
    V(3.08, 1.55, -0.67),
    V(-0.63, 1.57, -1.06),
    -0.61,
    3.67,
    0.22,
    0xa19aff,
    3.2,
    0.3,
  );
  beam(
    7.04,
    1.04,
    V(-1.45, 1.83, -0.48),
    V(4.68, 0.6, 2.46),
    0.48,
    0x7665ff,
    2.0,
    0.48,
  );
  beam(
    7.96,
    1.96,
    V(-6.85, 1.1, -0.76),
    V(6.88, 1.06, 1.1),
    0.23,
    0xbaaaff,
    3.8,
    0.62,
  );
  beam(
    8.06,
    1.26,
    V(-5.61, 0.67, -1.67),
    V(5.78, 1.85, 1.9),
    0.11,
    0xb8cfff,
    3.2,
    0.56,
  );
  arc(
    8.01,
    1.64,
    V(-0.16, 1.39, 0),
    V(4.37, -0.22, 0.42),
    V(0.36, 1.29, 1.72),
    0.28,
    4.82,
    0.11,
    0xb2a5ff,
    3.2,
    0.57,
  );
  function helix(s, side) {
    const a = s * TAU * 1.53 + 0.48,
      waist = 0.45 + 0.55 * Math.sin(s * Math.PI);
    const radius = waist * (1 + side * 0.22 * Math.sin(Math.PI * s));
    return V(
      -4.35 + 7.1 * s,
      1.24 + Math.sin(a) * 1.48 * radius,
      0.82 * Math.cos(a) * radius + 0.37 * s,
    );
  }
  ribbon(8.015, 1.35, helix, 0.25, 0xc6bdff, 3.2, 0.48);
  ribbon(
    8.03,
    1.32,
    (s, k) => helix(s, 0.69 + k * 0.06),
    0.02,
    0xe6ffff,
    7,
    0.48,
  );
  Array.from({ length: 4 }, (_, i) => {
    const c = i % 2 ? 0xf4491b : 0xff9d38;
    arc(
      2.83 + i * 0.038,
      0.86 + i * 0.06,
      V(0, 1.45 + i * 0.25, 0),
      V(1.44 + i * 0.1, 0.5, 0),
      V(0, 0.7, 1.42 + i * 0.11),
      i * 0.97,
      4,
      0.042,
      c,
      2,
      0.25,
    );
  });
  function update(t, camera) {
    let j = 0;
    for (const s of sparks) {
      const age = t - s.start,
        u = age / s.life;
      if (u <= 0 || u >= 1) continue;
      scratch.position.copy(s.p).addScaledVector(s.v, age * (1 - 0.26 * u));
      scratch.position.y -= s.gravity * age * age * 0.5;
      if (scratch.position.y < 0.035) continue;
      vec.copy(s.v);
      vec.y -= s.gravity * age;
      scratch.quaternion.setFromUnitVectors(up, vec.normalize());
      const k = s.scale * ramp(u) ** 0.4;
      scratch.scale.set(k, k * (2.1 + 2 * u), k * 0.75);
      scratch.updateMatrix();
      sparkMesh.setMatrixAt(j, scratch.matrix);
      sparkMesh.setColorAt(j++, s.col);
    }
    sparkMesh.count = j;
    sparkMesh.instanceMatrix.needsUpdate = true;
    if (sparkMesh.instanceColor) sparkMesh.instanceColor.needsUpdate = true;
    const layers = planes.map(() => []);
    for (const p of sprites) {
      const age = t - p.start,
        u = age / p.life;
      if (u < 0 || u >= 1) continue;
      const pos = p.p.clone().addScaledVector(p.v, age * (1 - 0.24 * u));
      pos.x += p.swirl * Math.sin(u * 4 + p.phase) * u;
      pos.z += p.swirl * Math.cos(u * 4 + p.phase) * u;
      layers[p.id].push({
        p,
        pos,
        u,
        dist: pos.distanceToSquared(camera.position),
      });
    }
    layers.forEach((items, i) => {
      const o = planes[i],
        g = o.geometry;
      items.sort((a, b) => b.dist - a.dist);
      items.forEach(({ p, pos, u }, j) => {
        scratch.position.copy(pos);
        scratch.quaternion
          .copy(camera.quaternion)
          .multiply(q.setFromAxisAngle(rotAxis, p.angle + u * p.spin));
        scratch.scale.setScalar(p.size + p.grow * smooth(0, 1, u));
        scratch.updateMatrix();
        o.setMatrixAt(j, scratch.matrix);
        const heat = p.start > 2.68 && p.start < 3.65 && p.p.y > 1.85;
        const cool = heat ? smooth(0.12, 0.86, u) : 0;
        g.attributes.mistTint.setXYZ(
          j,
          p.col.r * (1 - 0.88 * cool),
          p.col.g * (1 - 0.96 * cool),
          p.col.b * (1 - 0.8 * cool),
        );
        g.attributes.mistAlpha.setX(j, p.alpha * gate(u, 0, 0.15, 0.53, 1));
      });
      o.count = items.length;
      o.instanceMatrix.needsUpdate = true;
      g.attributes.mistTint.needsUpdate =
        g.attributes.mistAlpha.needsUpdate = true;
    });
    rune.visible = t >= 2.77 && t < 4.88;
    if (rune.visible) {
      rune.scale.setScalar(3.3 + 5.6 * smooth(2.76, 3.32, t));
      rune.rotation.z = t * 0.23;
      rune.material.opacity = gate(t, 2.77, 3.02, 3.48, 4.88);
    }
    rings.forEach((o, i) => {
      const a = [2.87, 3, 5.09, 9.71][i],
        u = clamp((t - a) / [1.05, 1.23, 0.8, 1.1][i]);
      o.visible = i !== 2 && u > 0 && u < 1;
      if (o.visible) {
        o.scale.setScalar(
          0.6 + Math.sin((u * Math.PI) / 2) * [4.7, 3.9, 2.53, 5.3][i],
        );
        o.material.opacity = (1 - u) ** 2 * 0.67;
        o.position.x = i === 2 ? 5 : 0;
        o.position.z = i === 2 ? 2.75 : 0;
      }
    });
    for (const s of strokes) {
      const u = (t - s.start) / s.life,
        mesh = s.mesh;
      mesh.visible = u > 0 && u < 1;
      if (!mesh.visible) continue;
      const head = smooth(0, 0.34, u),
        tail = smooth(1 - s.linger, 1, u);
      mesh.material.opacity = gate(u, 0, 0.09, 1 - s.linger, 1);
      const pos = mesh.geometry.attributes.position;
      for (let i = 0; i <= s.N; i++) {
        const x = mix(tail, head, i / s.N);
        const tip = Math.pow(Math.max(0, Math.sin((Math.PI * i) / s.N)), 0.5);
        for (let k = 0; k < 2; k++) {
          const p = s.path(x, (k ? -0.9 : 1) * tip);
          pos.setXYZ(i + k * (s.N + 1), p.x, p.y, p.z);
        }
      }
      pos.needsUpdate = true;
    }
  }
  return update;
}
