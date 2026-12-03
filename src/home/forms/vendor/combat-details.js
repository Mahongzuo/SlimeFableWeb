import { arenaMaterial } from "./arena-shot-material.js";
import * as T from "three";
const uniform = value => ({value});
import { clone as cloneSkeleton } from "three/addons/utils/SkeletonUtils.js";
import { clamp, smooth, gate, seed, TAU } from "./shared.js";

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const absMat = { transparent: true, depthWrite: false, side: T.DoubleSide };
const addMat = { ...absMat, blending: T.AdditiveBlending };
const mix = T.MathUtils.lerp;

function bellWard(scene, flameMap, clock, arena) {
  const group = new T.Group();
  scene.add(group);
  const strength = uniform(0);
  // The shoulder and flared mouth stay identifiable through the moving fire.
  const profile = [
    [1.99, 0.09],
    [1.99, 0.16],
    [1.77, 0.29],
    [1.61, 0.59],
    [1.51, 1.55],
    [1.43, 2.28],
    [1.33, 2.7],
    [1.16, 2.98],
    [0.86, 3.19],
    [0.53, 3.32],
    [0.36, 3.41],
    [0.28, 3.56],
    [0.12, 3.72],
  ];
  const geom = new T.LatheGeometry(
    profile.map((p) => new T.Vector2(...p)),
    128,
  );
  flameMap.wrapS = flameMap.wrapT = T.RepeatWrapping;
  const shell = new T.Mesh(geom, arenaMaterial(addMat,{fire:{value:flameMap},clock,power:strength},
    `vec2 p=vFilmUv; vec4 f=texture2D(fire,fract(vec2(p.x+clock*.071+p.y*1.16,p.y*1.5-clock*.52)));
    vec4 e=texture2D(fire,fract(vec2(p.x-clock*.046-p.y*.65,p.y*1.1-clock*.35)));
    float rim=pow(max(0.,vFilmRim),1.52);
    diffuseColor=vec4(mix(vec3(.93,.08,.006),vec3(3.5,1.25,.14),clamp(f.r*.69+rim*.46,0.,1.)),(f.r*.45+e.r*.18+rim*.28)*(e.g*.75+.25)*power);`,
    `float sway=pow(clamp(position.y/3.72,0.,1.),2.8); transformed+=sway*vec3(.14*sin(position.y*3.7-clock*6.),.13*sin(position.x*9.+clock*8.),.13*sin(position.z*6.+clock*7.));`));
  shell.renderOrder = 3;
  group.add(shell);
  const bands = [];
  for (const [radius, y, thickness] of [
    [1.96, 0.14, 0.026],
    [1.81, 0.27, 0.012],
    [1.48, 2.33, 0.016],
    [1.43, 2.49, 0.011],
    [0.57, 3.31, 0.015],
  ]) {
    const m = new T.MeshBasicMaterial({
      ...addMat,
      color: new T.Color(2.1, 0.66, 0.028),
    });
    const ring = new T.Mesh(new T.TorusGeometry(radius, thickness, 8, 128), m);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    group.add(ring);
    bands.push(ring);
  }
  // Curl pairs climb from the lip to the shoulders, then taper off like free flame.
  const curls = [];
  for (let i = 0; i < 12; i++) {
    const g = new T.PlaneGeometry(1, 1, 47, 1);
    const o = new T.Mesh(g, arenaMaterial(addMat,{fire:{value:flameMap},clock,power:strength,offset:{value:i*.13}},
      `vec4 f=texture2D(fire,fract(vec2(vFilmUv.x*.69+clock*.26,vFilmUv.y*.37+offset)));diffuseColor=vec4(mix(vec3(1.43,.11,.008),vec3(3.6,.95,.04),f.r),(f.g*.6+f.r*.4)*power*sin(vFilmUv.y*3.14159));`));
    o.frustumCulled = false;
    o.renderOrder = 3;
    group.add(o);
    curls.push(o);
  }
  const glyphAtlas = new Map(),
    glyphs = [];
  for (const ch of "金钟罩") {
    const c = document.createElement("canvas");
    c.width = c.height = 192;
    const g = c.getContext("2d");
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#ffde75";
    g.font = "bold 145px KaiTi, STKaiti, SimSun, serif";
    g.fillText(ch, 96, 100);
    glyphAtlas.set(ch, new T.CanvasTexture(c));
  }
  for (const ch of "金钟罩金钟罩金钟罩") {
    const m = new T.MeshBasicMaterial({
      ...addMat,
      map: glyphAtlas.get(ch),
      color: new T.Color(2.45, 1.53, 0.42),
    });
    const o = new T.Mesh(new T.PlaneGeometry(0.56, 0.65), m);
    o.renderOrder = 4;
    group.add(o);
    glyphs.push(o);
  }
  return (t) => {
    const energy = gate(t, 2.8, 3.13, 3.71, 4.46);
    group.visible = energy > 0.001;
    if (!group.visible) return;
    strength.value = energy;
    group.scale.setScalar(0.82 + 0.18 * smooth(2.8, 3.19, t));
    bands.forEach(
      (o, i) =>
        (o.material.opacity = energy * (0.5 + 0.19 * Math.sin(13 * t + i))),
    );
    glyphs.forEach((o, i) => {
      const a =
        (Math.floor(i / 3) * TAU) / 3 +
        (i % 3) * 0.31 +
        (t - 3.1) * 0.77 -
        0.29;
      o.position.set(
        Math.sin(a) * 2.16,
        1.68 + 0.18 * Math.sin(a + 0.49),
        Math.cos(a) * 2.16,
      );
      o.rotation.set(-0.09, a, -0.055 * Math.sin(a));
      o.material.opacity = energy * 0.96;
    });
    curls.forEach((o, j) => {
      const pos = o.geometry.attributes.position;
      for (let k = 0; k < 48; k++) {
        const u = k / 47,
          ang =
            (j * TAU) / 12 +
            u * (j < 8 ? 2.42 : 1.24) +
            (t - 3) * 1.52 +
            0.14 * Math.sin(u * 11 - t * 6 + j);
        const crest = j >= 8;
        const height = crest
          ? 2.89 + u * (1.25 + 0.23 * Math.sin(t * 7 + j))
          : 0.29 + u * (2.7 + 0.32 * Math.sin(j + t * 3));
        const r = crest
          ? 0.82 * (1 - u) + 0.16 + 0.12 * Math.sin(u * 12 - t * 7 + j)
          : 1.86 - 0.52 * u - 0.45 * u ** 3;
        for (let side = 0; side < 2; side++) {
          const w =
            (side - 0.5) *
            (0.055 + 0.28 * Math.sin(Math.PI * u) ** 1.5) *
            Math.pow(1 - u, 0.46);
          pos.setXYZ(
            k + 48 * side,
            Math.sin(ang + w) * r,
            height,
            Math.cos(ang + w) * r,
          );
        }
      }
      pos.needsUpdate = true;
    });
  };
}

function makeScars(scene, cuts, mask, clock, arena) {
  const groups = [];
  for (const [index, cut] of cuts.entries()) {
    const points = cut.points.map(([x, z]) => V(x, 0.023 + index * 0.002, z));
    const positions = [],
      uvs = [],
      indices = [];
    for (let i = 0; i < points.length; i++) {
      const axis = points[Math.min(i + 1, points.length - 1)]
        .clone()
        .sub(points[Math.max(0, i - 1)])
        .normalize();
      const u = i / (points.length - 1),
        width = cut.width * (0.22 + 0.78 * Math.sin(Math.PI * u) ** 0.32);
      for (const side of [-1, 1]) {
        positions.push(
          points[i].x + axis.z * width * side,
          points[i].y,
          points[i].z - axis.x * width * side,
        );
        uvs.push(u, (side + 1) / 2);
      }
      if (i) {
        let k = i * 2;
        indices.push(k - 2, k - 1, k + 1, k - 2, k + 1, k);
      }
    }
    const geom = new T.BufferGeometry();
    geom.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    geom.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    const o = new T.Mesh(geom, arenaMaterial({...absMat,polygonOffset:true,polygonOffsetFactor:-2},{mask:{value:mask},clock,start:{value:cut.start},stop:{value:cut.end}},
      `vec4 s=texture2D(mask,vFilmUv);float age=clock-mix(start,stop,vFilmUv.x);float fresh=1.-clamp(age/.37,0.,1.), ember=pow(1.-clamp(age/3.3,0.,1.),1.5);
      diffuseColor=vec4(vec3(.012,.007,.011)+s.g*.014+vec3(1.49,.18,.024)*pow(s.r,1.6)*ember+vec3(1.68,2.55,4.2)*pow(s.r,2.6)*fresh,s.a*smoothstep(-.015,.008,age)*.96);`));
    o.renderOrder = 1;
    scene.add(o);
    groups.push(o);
  }
  const rand = seed(831),
    embers = [];
  for (const cut of cuts) {
    for (let i = 0; i < 122; i++) {
      const u = rand(),
        k = u * (cut.points.length - 1),
        j = Math.min(Math.floor(k), cut.points.length - 2),
        v = k - j;
      const a = cut.points[j],
        b = cut.points[j + 1],
        d = V(b[0] - a[0], 0, b[1] - a[1]).normalize(),
        side = rand() < 0.5 ? -1 : 1;
      const speed = side * (0.11 + rand() * 0.68),
        p = V(
          mix(a[0], b[0], v) + d.z * speed * 0.12,
          0.036,
          mix(a[1], b[1], v) - d.x * speed * 0.12,
        );
      embers.push({
        p,
        velocity: V(
          d.z * speed + d.x * 0.14,
          0.24 + rand() * 1.11,
          -d.x * speed + d.z * 0.14,
        ),
        time: mix(cut.start, cut.end, u) + rand() * 0.06,
        life: 0.25 + rand() * 0.47,
        size: 0.008 + rand() * 0.016,
        color: new T.Color(rand() < 0.72 ? 0xc0d9ff : 0xffa776).multiplyScalar(
          1.3 + rand() * 2.3,
        ),
      });
    }
  }
  const debris = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial(addMat),
    embers.length,
  );
  const scratch = new T.Object3D(),
    up = V(0, 1, 0),
    vel = V();
  debris.frustumCulled = false;
  debris.renderOrder = 4;
  scene.add(debris);
  return (t) => {
    groups.forEach((o, i) => (o.visible = t >= cuts[i].start - 0.014));
    let count = 0;
    for (const e of embers) {
      const age = t - e.time;
      if (age < 0 || age >= e.life) continue;
      scratch.position.copy(e.p).addScaledVector(e.velocity, age);
      scratch.position.y -= 1.6 * age * age;
      if (scratch.position.y < 0.018) continue;
      vel.copy(e.velocity);
      vel.y -= 3.2 * age;
      scratch.quaternion.setFromUnitVectors(up, vel.normalize());
      const k = e.size * (1 - age / e.life);
      scratch.scale.set(k, k * 3.1, k);
      scratch.updateMatrix();
      debris.setMatrixAt(count, scratch.matrix);
      debris.setColorAt(count++, e.color);
    }
    debris.count = count;
    debris.instanceMatrix.needsUpdate = true;
    if (debris.instanceColor) debris.instanceColor.needsUpdate = true;
  };
}
export function afterimageMaterial(map, strength, alternate=0) {
  return arenaMaterial({...addMat, side:T.FrontSide, map},{strength,alternate:{value:alternate}},
        `float l=dot(diffuseColor.rgb,vec3(.25,.6,.15)),rim=pow(max(0.,vFilmRim),1.4);
        diffuseColor=vec4(mix(vec3(.075,.11,.52),mix(vec3(.96,1.58,2.24),vec3(.57,.95,1.95),alternate),clamp(rim*.8+l*.52,0.,1.)),strength*(rim*.76+l*.32+.13));`);
}
function ghosts(scene, asset, place, arena, stageOffset) {
  const spots = [
    [5.51, 0.56, 0.12],
    [5.91, 1.18, -1.06],
    [6.48, 0.98, 1.03],
    [6.88, 0.64, 0.26],
    [7.27, 0.58, 0.43],
    [7.97, 0.54, 0.32],
    [8.12, 0.68, -0.34],
  ];
  const copies = spots.map(([birth, life, drift], i) => {
    const actor = cloneSkeleton(asset.scene);
    place(actor, birth);
    const mixer = new T.AnimationMixer(actor);
    mixer.clipAction(asset.animations[0]).play();
    mixer.setTime(birth);
    const anchor = actor.position.clone(),
      opacity = uniform(0);
    actor.traverse((o) => {
      if (!o.isMesh) return;
      o.material = afterimageMaterial(o.material.map,opacity,i%2);
      o.renderOrder = 3;
      o.castShadow = false;
      o.frustumCulled = false;
    });
    scene.add(actor);
    return { actor, opacity, birth, life, drift, anchor };
  });
  return (t) =>
    copies.forEach(({ actor, opacity, birth, life, drift, anchor }) => {
      const u = (t - birth) / life;
      actor.visible = u >= 0 && u < 1;
      if (actor.visible) {
        actor.position.copy(anchor);
        if(stageOffset) actor.position.add(stageOffset(birth));
        actor.position.x += drift * smooth(0, 1, u);
        actor.position.y += 0.1 * u;
        opacity.value = gate(u, 0, 0.07, 0.3, 1) * (0.65 - 0.13 * u);
      }
    });
}

function flares(scene, star, prism, glintMap, waveMap, caster, fighter, stageOffset) {
  const sword = fighter.getObjectByName("BellfallSword"),
    hand = caster.getObjectByName("mixamorigRightHand");
  function sprite(map, color, order) {
    const m = new T.SpriteMaterial({
      map,
      color,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      depthTest: false,
    });
    const o = new T.Sprite(m);
    o.renderOrder = order;
    scene.add(o);
    return o;
  }
  const cross = sprite(glintMap, 0xdbedff, 8);
  const wave = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      ...addMat,
      map: waveMap,
      color: new T.Color(0.7, 0.94, 1.63),
    }),
  );
  wave.rotation.x = -Math.PI / 2;
  wave.position.set(5, 0.037, 2.75);
  wave.renderOrder = 2;
  scene.add(wave);
  const starburst = sprite(star, 0xffffff, 8),
    ghost = sprite(prism, 0xffffff, 9);
  const right = V(),
    up = V(),
    anchor = V();
  const pulses = [
    [0.54, 0.64, 0.99, hand, 0xffbb49, 3.48],
    [4.96, 5.15, 5.48, sword, 0xc5e6ff, 4.05],
    [5.74, 5.81, 5.96, sword, 0xacceff, 1.53],
    [6.48, 6.53, 6.69, sword, 0xd3ebff, 1.63],
    [8.16, 8.21, 8.39, sword, 0xe4f5ff, 2.1],
  ];
  const rand = seed(578);
  const shards = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial(addMat),
    52,
  );
  const petals = Array.from({ length: 52 }, (_, i) => ({
    angle: (i * TAU) / 52 + rand() * 0.07,
    height: (rand() - 0.5) * 0.93,
    radius: 0.51 + rand() * 1.02,
    width: 0.009 + rand() * 0.019,
    length: 0.052 + rand() * 0.13,
  }));
  const scratch = new T.Object3D(),
    dir = V(),
    yAxis = V(0, 1, 0);
  shards.frustumCulled = false;
  shards.renderOrder = 5;
  scene.add(shards);
  return (t, camera) => {
    starburst.visible = ghost.visible = cross.visible = shards.visible = false;
    wave.visible = t > 4.91 && t < 5.84;
    if (wave.visible) {
      if(stageOffset) wave.position.set(5,.037,2.75).add(stageOffset(5.37));
      wave.scale.setScalar(0.8 + 5.3 * smooth(4.91, 5.77, t));
      wave.material.opacity = gate(t, 4.91, 5.08, 5.27, 5.84) * 0.61;
    }
    const ev = pulses.find(([a, , c]) => t >= a && t < c);
    if (!ev) return;
    const [a, b, c, source, tint, size] = ev;
    anchor.set(0, 0, source === sword ? 0.13 : 0);
    scene.worldToLocal(source.localToWorld(anchor));
    const env = gate(t, a, b, b + 0.032, c);
    starburst.visible = true;
    starburst.position.copy(anchor);
    starburst.scale.setScalar(size * (0.4 + 0.6 * smooth(a, b + 0.085, t)));
    starburst.material.color.set(tint).multiplyScalar(1.35 + 0.95 * env);
    starburst.material.opacity = env;
    if (a === 4.96) {
      const fan = smooth(5.13, 5.24, t);
      starburst.material.opacity *= 0.1 + 0.9 * fan;
      cross.visible = true;
      cross.position.copy(anchor);
      cross.scale.setScalar(size * (0.63 + 0.43 * env));
      cross.material.color.setRGB(1.47, 1.87, 2.65);
      cross.material.opacity = env * (1 - 0.76 * fan);
    }
    starburst.material.rotation = 0.01 * Math.sin(t * 17);
    shards.visible = t > b - 0.035;
    if (shards.visible) {
      const age = clamp((t - b + 0.035) / (c - b + 0.035));
      petals.forEach((p, i) => {
        dir.set(Math.cos(p.angle), p.height, Math.sin(p.angle)).normalize();
        scratch.position
          .copy(anchor)
          .addScaledVector(dir, (0.18 + age) * p.radius);
        scratch.quaternion.setFromUnitVectors(yAxis, dir);
        const fade = (1 - age) ** 0.6;
        scratch.scale.set(
          p.width * fade,
          p.length * fade,
          p.width * 0.6 * fade,
        );
        scratch.updateMatrix();
        shards.setMatrixAt(i, scratch.matrix);
      });
      shards.material.color.set(tint).multiplyScalar(2.4);
      shards.instanceMatrix.needsUpdate = true;
    }
    if (a === 4.96) {
      // Lens ghost lives in the view plane, on the upper-left ray of the star.
      right.setFromMatrixColumn(camera.matrixWorld, 0);
      up.setFromMatrixColumn(camera.matrixWorld, 1);
      ghost.position
        .copy(anchor)
        .addScaledVector(right, -0.67)
        .addScaledVector(up, 0.79);
      ghost.scale.set(0.9, 0.54, 1);
      ghost.material.rotation = 0.46;
      ghost.visible = true;
      ghost.material.opacity = gate(t, a + 0.05, b + 0.01, b + 0.11, c) * 0.23;
    }
  };
}

function bladeTrail(scene, asset, place, filament, stageOffset) {
  const sampleModel = cloneSkeleton(asset.scene),
    sword = sampleModel.getObjectByName("BellfallSword"),
    mixer = new T.AnimationMixer(sampleModel);
  mixer.clipAction(asset.animations[0]).play();
  const fps = 75,
    start = 5.28,
    samples = [];
  for (let i = 0; i <= 230; i++) {
    const t = start + i / fps;
    place(sampleModel, t);
    mixer.setTime(t);
    sword.updateWorldMatrix(true, false);
    samples.push([
      V(0, 0, 0.15).applyMatrix4(sword.matrixWorld),
      V(0, 0, 1.081).applyMatrix4(sword.matrixWorld),
    ]);
  }
  const n = 18,
    g = new T.PlaneGeometry(1, 1, n - 1, 1),
    m = new T.MeshBasicMaterial({
      ...addMat,
      map: filament,
      color: new T.Color(1.2, 1.13, 2.65),
    });
  const o = new T.Mesh(g, m);
  o.frustumCulled = false;
  o.renderOrder = 4;
  scene.add(o);
  return (t) => {
    o.visible = t > 5.39 && t < 8.31;
    if (!o.visible) return;
    m.opacity =
      gate(t, 5.39, 5.53, 8.21, 8.31) *
      (0.4 + 0.44 * gate(t, 7.88, 7.99, 8.22, 8.32));
    for (let i = 0; i < n; i++) {
      const s = clamp(
          (t - start - (1 - i / (n - 1)) * 0.13) * fps,
          0,
          samples.length - 1,
        ),
        a = Math.floor(s),
        b = Math.min(a + 1, samples.length - 1);
      const offset = stageOffset?.(start+s/fps);
      for (let k = 0; k < 2; k++) {
        const p = samples[a][k],
          q = samples[b][k];
        g.attributes.position.setXYZ(
          i + n * k,
          mix(p.x, q.x, s - a)+(offset?.x ?? 0),
          mix(p.y, q.y, s - a),
          mix(p.z, q.z, s - a)+(offset?.z ?? 0),
        );
      }
    }
    g.attributes.position.needsUpdate = true;
  };
}
export async function buildCombatDetails(
  scene,
  asset,
  caster,
  place,
  { filament, arena = false, stageOffset = null },
) {
  const loader = new T.TextureLoader();
  const [fire, mask, star, prism, glint, wave, cuts] = await Promise.all([
    ...[
      "bell-flame",
      "blade-scorch",
      "skill-flash",
      "prism-arc",
      "blade-glint",
      "pressure-wave",
    ].map((n) => loader.loadAsync("/forms/" + n + ".png")),
    new T.FileLoader()
      .setResponseType("json")
      .loadAsync("/forms/sword-cuts.json"),
  ]);
  const clock = uniform(0),
    ward = bellWard(scene, fire, clock, arena),
    scars = makeScars(scene, cuts, mask, clock, arena);
  const echoes = ghosts(scene, asset, place, arena, stageOffset),
    flash = flares(scene, star, prism, glint, wave, caster, asset.scene, stageOffset),
    trail = bladeTrail(scene, asset, place, filament, stageOffset);
  return (t, camera) => {
    clock.value = t;
    ward(t);
    scars(t);
    echoes(t);
    flash(t, camera);
    trail(t);
  };
}
