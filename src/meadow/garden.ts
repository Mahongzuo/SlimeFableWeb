import * as T from 'three';
import { models, ball } from './models';
import { growth, stage } from '../life/farming';
import type { PlotState } from '../life/state';
const beds = new WeakMap<object, any>(),
  clock = { value: 0 },
  activeBeds = new Set<any>(),
  point = new T.Vector3();
export function gardenLod(camera: any) {
  for (const b of activeBeds) {
    if (!b.plant) continue;
    const far = camera.position.distanceToSquared(point.setFromMatrixPosition(b.root.matrixWorld)) > 225;
    for (const mesh of [b.plant, b.soil, b.prize])
      if (mesh)
        mesh.geometry = mesh.userData.sprouting ?? (far ? mesh.userData.low : mesh.userData.high);
  }
}
export const special = (k?: string) => ['seed-corn', 'seed-cabbage', 'seed-tomato'].includes(k ?? '');
export function clearBed(v: any) {
  const b = beds.get(v);
  if (!b) return;
  b.root.removeFromParent();
  b.root.traverse((o) => {
    o.dispose?.();
    o.material?.dispose();
  });
  activeBeds.delete(b);
  beds.delete(v);
}
export function garden(v: any, p: PlotState | null | undefined, t: number) {
  if (!p || !special(p.crop) || typeof document === 'undefined') {
    clearBed(v);
    return;
  }
  let b = beds.get(v);
  if (!b) {
    b = { root: new T.Group(), id: '', age: 0 };
    beds.set(v, b);
    activeBeds.add(b);
    v.group.add(b.root);
    models('garden').then((m) => {
      if (m && beds.get(v) === b) {
        b.lib = m;
        v.key = '';
      }
    });
  }
  if (!b.lib) return;
  v.bodyMesh.count = v.accentMesh.count = 0;
  const st = stage(p, t),
    giant = !!p.giantKg && st === 5,
    k = p.crop.slice(5) + (giant ? 7 : st);
  b.wet = t < p.watered;
  b.g = growth(p, t);
  if (b.id === k) {
    for (const m of b.stalks) m.material.color.setHex(p.variant === 'rare' ? 0xffdc81 : p.warmBoost ? 0xffe7ab : 0xffffff);
    return;
  }
  b.id = k;
  b.age = 0;
  b.open = { value: 0 };
  for (const m of [b.plant, b.soil, b.star, b.prize])
    if (m) {
      m.removeFromParent();
      m.dispose?.();
      m.material.dispose();
    }
  const { rows, cols, width: w, depth: d } = v.spec,
    positions: number[][] = [];
  // Every stage uses the same roots, including even grids with no exact centre.
  const scale = Math.min(1.16, w / cols, d / rows);
  for (let i = 0; i < rows * cols; i++)
    positions.push([
      (((i % cols) + 0.5) / cols - 0.5) * w,
      ((Math.floor(i / cols) + 0.5) / rows - 0.5) * d,
      0.47 * Math.sin(i * 9),
      scale * (0.86 + 0.075 * Math.cos(i * 4)),
    ]);
  const centre = Math.floor((rows - 1) / 2) * cols + Math.floor((cols - 1) / 2);
  b.prize = null;
  b.stalks = [];
  b.centre = giant ? centre : -1;
  b.enlarge = p.crop === 'seed-cabbage' ? 1.42 : 1.65;
  for (const kind of giant ? ['soil', 'plant', 'prize'] : ['soil', 'plant']) {
    const spots = kind === 'soil' || !giant ? positions :
        kind === 'prize' ? [positions[centre]] : positions.filter((_, i) => i !== centre),
      name = kind === 'soil' ? 'mound' : kind === 'prize' ? k : p.crop.slice(5) + st,
      base = b.lib.getObjectByName(name),
      mat = base.material.clone();
    if (kind !== 'soil') {
      mat.color.setHex(p.variant === 'rare' ? 0xffdc81 : 0xffffff);
      mat.onBeforeCompile = (s) => {
        s.uniforms.orchardClock = clock;
        s.uniforms.unfold = b.open;
        s.vertexShader =
          'uniform float orchardClock,unfold;\n' +
          s.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\n transformed.xz*=mix(.55,1.,unfold); transformed.y+=.16*length(position.xz)*(1.-unfold); transformed.x+=.022*position.y*position.y*sin(orchardClock*1.7+instanceMatrix[3].x*2.+instanceMatrix[3].z);',
          );
      };
    }
    const m = (b[kind] = new T.InstancedMesh(base.geometry, mat, spots.length));
    m.castShadow = m.receiveShadow = true;
    m.userData.walkThrough = true;
    const far = b.lib.getObjectByName(name + 'Far')?.geometry;
    m.userData.high = base.geometry;
    m.userData.low = far ?? base.geometry;
    if (kind !== 'soil') b.stalks.push(m);
    spots.forEach(([x, z, a, s], i) => {
      const o = new T.Object3D();
      o.position.set(x, kind === 'soil' ? 0 : 0.046 * s, z);
      o.rotation.y = a;
      // Scale the prize around its own root without moving it or its mound.
      if (kind === 'prize') {
        m.position.copy(o.position);
        o.position.set(0, 0, 0);
      }
      o.scale.setScalar(s);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    b.root.add(m);
  }
  if (st === 5) {
    b.star = new T.InstancedMesh(ball, new T.MeshBasicMaterial({ color: 0xffec85 }), positions.length * 2);
    b.star.frustumCulled = false;
    b.root.add(b.star);
    b.points = positions;
    b.height = p.crop === 'seed-corn' ? 1.19 : p.crop === 'seed-tomato' ? 0.73 : 0.52;
  } else b.star = null;
}
export function burst(v: any, harvest: boolean) {
  const b = beds.get(v);
  const m = new T.InstancedMesh(ball, new T.MeshBasicMaterial({ color: harvest ? 0xffca3a : 0x77dcff }), 24);
  v.group.add(m);
  m.frustumCulled = false;
  let age = 0;
  const picked =
    harvest &&
    b?.lib?.getObjectByName(
      b.id.startsWith('corn') ? 'pickedCorn' : b.id.startsWith('tomato') ? 'pickedTomato' : b.id,
    );
  const item = picked ? new T.Mesh(picked.geometry, picked.material.clone()) : null;
  if (item) v.group.add(item);
  let last = performance.now();
  function frame(now: number) {
    age += (now - last) / 1000;
    last = now;
    if (age >= 1 || !v.group.parent) {
      m.removeFromParent();
      item?.removeFromParent();
      item?.material.dispose();
      m.material.dispose();
      m.dispose();
      return;
    }
    const o = new T.Object3D();
    for (let i = 0; i < 24; i++) {
      const a = i * 2.4,
        f = (age + i * 0.13) % 1;
      o.position.set(
        Math.cos(a) * f * v.spec.width * 0.4,
        harvest ? 0.25 + Math.sin(f * Math.PI) : 1 - f,
        Math.sin(a) * f * v.spec.depth * 0.4,
      );
      o.scale.set(0.022, 0.052, 0.022).multiplyScalar(1 - age);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
    if (item) {
      item.position.y = 0.5 + age * 1.5 + 0.32 * Math.sin(age * Math.PI);
      item.rotation.y = age * 4;
      item.scale.setScalar((b.id.endsWith('7') ? 2.2 : 1) * (1 - age ** 3));
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
function growStalks(b: any, height: number, progress: number) {
  b.plant.scale.y = height;
  if (!b.prize) return;
  const size = 1 + (b.enlarge - 1) * progress * progress * (3 - 2 * progress);
  b.prize.scale.set(size, size * height, size);
}
export function animateBed(v: any, dt: number) {
  clock.value = performance.now() / 1000;
  const b = beds.get(v);
  if (!b?.plant) return;
  b.age += dt;
  b.open.value = 1 - Math.exp(-b.age * 5);
  if (!Object.hasOwn(b.plant.userData, 'sprouting'))
    growStalks(b, 1 - 0.13 * Math.exp(-b.age * 6) + 0.035 * b.g, Math.min(1, b.age / 0.65));
  b.soil.material.color.lerp(new T.Color(b.wet ? 0x966751 : 0xffffff), Math.min(1, dt * 5));
  if (b.star) {
    const o = new T.Object3D();
    b.points.forEach(([x, z, a, s], i) => {
      const t = clock.value * 2 + i,
        r = 0.012 + 0.019 * (0.5 + 0.5 * Math.sin(t));
      o.position.set(x + 0.26 * s * Math.cos(t * 0.35), s * (i === b.centre ? b.prize.scale.y : 1) * (b.height + 0.13 * Math.sin(t)), z + 0.25 * s);
      for (let j = 0; j < 2; j++) {
        o.scale.set(j ? r : r * 0.24, j ? r * 0.24 : r * 1.6, 0.009);
        o.updateMatrix();
        b.star.setMatrixAt(i * 2 + j, o.matrix);
      }
    });
    b.star.instanceMatrix.needsUpdate = true;
  }
}

export function ripeningFx(v: any, giant: boolean, from: number) {
  const originalKey = v.key;
  const n = giant ? 76 : 42,
    root = v.group,
    b = beds.get(v);
  const dots = new T.InstancedMesh(ball, new T.MeshBasicMaterial({ color: 0xffffff }), n);
  dots.frustumCulled = false;
  root.add(dots);
  const o = new T.Object3D(),
    start = performance.now(),
    plant = b?.plant,
    stalks = b?.stalks;
  for (let i = 0; i < n; i++) dots.setColorAt(i, new T.Color(i % 3 ? 0xffdc52 : 0xaaff82));
  function frame(now: number) {
    const t = Math.min(1, (now - start) / 1050);
    if (t >= 1 || !root.parent || (!plant && originalKey !== v.key) || (plant && plant !== beds.get(v)?.plant)) {
      dots.removeFromParent();
      dots.dispose();
      dots.material.dispose();
      if (plant) {
        for (const m of stalks) {
          delete m.userData.sprouting;
          m.geometry = m.userData.high;
        }
      } else v.bodyMesh.scale.y = v.accentMesh.scale.y = 1;
      return;
    }
    const size = Math.min(1, t * 2.7),
      k = 0.45 + 0.55 * size + 0.13 * Math.sin(Math.PI * size) + 0.075 * Math.sin(4 * Math.PI * t) * (1 - t);
    if (plant) {
      // Keep every root anchored to its mound. Only the display advances through
      // intermediate meshes. The saved plot is already harvestable.
      const st = Math.min(5, from + Math.floor(((6 - from) * t) / 0.46));
      const mesh = st < 5 ? b.lib.getObjectByName(b.id.slice(0, -1) + st)?.geometry : undefined;
      for (const m of stalks) {
        m.userData.sprouting = mesh;
        m.geometry = mesh ?? m.userData.high;
      }
      growStalks(b, k, Math.min(1, Math.max(0, (t - 0.36) / 0.52)));
    } else v.bodyMesh.scale.y = v.accentMesh.scale.y = k;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + t * 1.3,
        r = giant ? 0.64 + 0.35 * Math.sin(i * 3) : 0.44 * Math.sqrt((i + 0.5) / n),
        h = t * (1.1 + (i % 7) * 0.19);
      o.position.set(
        (b?.prize?.position.x ?? 0) + Math.cos(a) * r * (giant ? 1.35 : v.spec.width),
        h * (giant ? 1.65 : 1),
        (b?.prize?.position.z ?? 0) + Math.sin(a) * r * (giant ? 1.35 : v.spec.depth),
      );
      const d = (giant ? 0.046 : 0.03) * Math.sin(Math.PI * t);
      o.scale.set(d, d * 2.1, d);
      o.updateMatrix();
      dots.setMatrixAt(i, o.matrix);
    }
    dots.instanceMatrix.needsUpdate = true;
    requestAnimationFrame(frame);
  }
  frame(start);
}
