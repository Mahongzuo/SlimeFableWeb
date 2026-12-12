import type { Region, Site } from '../core/catalog';
import { anchorShade, finishes } from './finishes';
import { sculpture } from './sculpture';
function glowMap(T: any, star = false) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!,
    grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [k, a] of [
    [0, 1],
    [0.12, 0.72],
    [0.34, 0.23],
    [0.7, 0.044],
    [1, 0],
  ])
    grad.addColorStop(k, 'rgba(255,255,255,' + a + ')');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  if (star) {
    g.fillStyle = 'white';
    g.beginPath();
    g.moveTo(64, 0);
    for (const [x, y] of [
      [69, 57],
      [108, 64],
      [69, 71],
      [64, 128],
      [59, 71],
      [20, 64],
      [59, 57],
    ])
      g.lineTo(x, y);
    g.fill();
  }
  return new T.CanvasTexture(c);
}
export function crystal(stage: any, r: Region, s: Site) {
  const { T } = stage,
    root = new T.Group(),
    main = s.p.kind === 'main',
    m = finishes(T, r.art.glow, r.art.stone, stage.autoExposure, stage);
  // Reuse the bevelled meshes across a district. Each beacon has independent animation uniforms.
  const cache: Map<string, any> = (stage.sculptures ??= new Map());
  const key = s.p.kind + ':' + r.art.sides + ':' + (r.art.crest ?? 'star');
  if (!cache.has(key)) {
    const model = sculpture(T, m, r.art.sides, r.art.crest, main);
    for (const group of Object.values(model) as any[])
      group.traverse((o) => {
        if (o.material) o.userData.finish = Object.keys(m).find((k) => m[k] === o.material);
      });
    cache.set(key, model);
  }
  const model = cache.get(key),
    base = model.base.clone(),
    dial = model.dial.clone(),
    heart = model.heart.clone();
  const detail = new T.Group(),
    far = new T.Group();
  detail.add(base, dial, heart);
  const simple = (stage.simpleAnchor ??= {
    plinth: new T.CylinderGeometry(0.87, 1.68, 1.3, 12),
    ring: new T.TorusGeometry(1.46, 0.067, 5, 24),
    gem: new T.OctahedronGeometry(0.65),
    wing: new T.ConeGeometry(0.35, 3.1, 5),
  });
  const foot = new T.Mesh(simple.plinth, m.ivory),
    rim = new T.Mesh(simple.ring, m.gold),
    spark = new T.Mesh(simple.gem, m.gem);
  foot.position.y = 0.65;
  rim.position.y = spark.position.y = 3.92;
  spark.scale.y = 1.76;
  far.add(foot, rim, spark);
  for (const side of [-1, 1]) {
    const o = new T.Mesh(simple.wing, m.gold);
    o.position.set(side * 1.29, 2.24, 0);
    o.rotation.z = -side * 0.43;
    far.add(o);
  }
  far.visible = false;
  root.add(detail, far);
  root.traverse((o) => {
    if (o.userData.finish) o.material = m[o.userData.finish];
  });
  root.rotation.y = Math.PI / 2 - (s.p.approach ?? 0);
  root.position.set(s.x, s.y, s.z);
  root.scale.setScalar(main ? 1 : 0.41);
  const depth = (stage.anchorDepth ??= new T.MeshDepthMaterial());
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.receiveShadow = o.material !== m.gem && o.material !== m.rune;
    stage.world.shadows.register(o, depth, 7);
  });
  stage.world.wedges[r.i].group.add(root);
  const halo = new T.Sprite(
    new T.SpriteMaterial({
      map: (stage.glowMap ??= glowMap(T)),
      color: r.art.glow,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  halo.scale.set(4.5, 4.5, 1);
  root.add(halo);
  const dust = new Float32Array(64 * 3),
    g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(dust, 3));
  const particles = new T.Points(
    g,
    new T.PointsMaterial({
      map: (stage.sparkMap ??= glowMap(T, true)),
      color: 0xffedab,
      size: 0.15,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  particles.frustumCulled = false;
  root.add(particles);
  const ring = new T.Mesh(
    new T.RingGeometry(0.973, 1, 96),
    new T.MeshBasicMaterial({
      color: r.art.glow,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.69;
  root.add(ring);
  let open = main ? 1 : 0;
  return {
    root,
    distance(d: number) {
      const limit = (main ? 205 : 95) * (detail.visible ? 1.1 : 1);
      detail.visible = d < limit;
      far.visible = !detail.visible;
      if (d > 80) particles.visible = false;
    },
    update(t: number, on: boolean, near: boolean, burst: number, shade?: number) {
      open += (Number(on) - open) * 0.09;
      m.u.clock.value = t;
      m.u.power.value = open;
      m.u.flare.value = burst;
      const G = stage.G;
      m.u.night.value = shade ?? anchorShade(1 - G.uNight.value, G.uWeather?.value.w, G.uFront?.value.y);
      const glow = 1 - 0.72 * m.u.night.value;
      dial.position.set(0, 3.92, -0.14);
      dial.rotation.z = t * 0.13;
      dial.rotation.x = 0.21 * Math.sin(t * 0.36) + (1 - open) * 1.26;
      dial.scale.setScalar(0.56 + 0.44 * open + burst * 0.13);
      heart.position.y = 2.92 + open + 0.13 * Math.sin(1.9 * t);
      heart.rotation.y = t * 0.49;
      heart.scale.setScalar(0.7 + 0.3 * open);
      spark.position.y = heart.position.y;
      rim.scale.copy(dial.scale);
      spark.rotation.y = heart.rotation.y;
      halo.position.copy(heart.position);
      halo.material.opacity = open * glow * (0.24 + 0.06 * Math.sin(t * 2) + 0.32 * burst);
      ring.visible = burst > 0;
      ring.scale.setScalar(1 + (1 - burst) * 6);
      ring.material.opacity = 0.75 * burst * glow;
      particles.material.opacity = glow;
      particles.visible = on && near;
      if (particles.visible) {
        for (let i = 0; i < 64; i++) {
          const a = i * 2.4 + t * 0.42,
            h = (t * 0.19 + i * 0.618) % 1,
            d = 0.83 + 0.63 * Math.sin(i) + burst * 2;
          dust.set([Math.cos(a) * d, h * 6.6, Math.sin(a) * d], i * 3);
        }
        g.attributes.position.needsUpdate = true;
      }
    },
  };
}
