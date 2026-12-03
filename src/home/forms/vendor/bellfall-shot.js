import * as T from "three";
import { TAU, clamp, smooth, gate, mix, seed, contact } from "./shared.js";
import { closedAt, revealAt, fractureAt } from "./camera.js";
import { buildCombatDetails } from "./combat-details.js";
import { createEffects } from "./effects.js";

import { createFootwork } from "./character-footwork.js";
import { combatPath, stagedPath } from "./shot-path.js";
const V = (x=0, y=0, z=0) => new T.Vector3(x,y,z);

// In-world version uses the island camera, lighting, renderer and terrain.
export async function createBellfallShot({scene:parent,camera:worldCamera}, gltf, casterAsset, fighterAsset) {
  const scene = new T.Group();
  scene.visible = false;
  const camera = new T.PerspectiveCamera();
  const loader = new T.TextureLoader().setPath("/forms/");
  const [filament, ...smoke] = await Promise.all(["filament.png",...Array.from({length:6},(_,i)=>`smoke-${i}.png`)].map(f=>loader.loadAsync(f)));
  filament.colorSpace = T.SRGBColorSpace;
  function light(color) {
    return new T.PointLight(color, 0, 22, 2);
  }
  const fire = light(0xff4a15),
    cold = light(0x649fff),
    gold = light(0xffb934),
    burst = light(0x4ee6ff);
  const bell = gltf.scene.getObjectByName("Bell");
  const guardian = casterAsset.scene;
  const duelist = fighterAsset.scene;
  function bindPerformance(asset) {
    const mixer = new T.AnimationMixer(asset.scene);
    const action = mixer.clipAction(asset.animations[0]);
    action.setLoop(T.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.play();
    return (time) => {
      action.paused = false;
      mixer.setTime(time);
    };
  }
  const poseCaster = bindPerformance(casterAsset);
  const poseFighter = bindPerformance(fighterAsset);
  const fissures = gltf.scene.getObjectByName("Fissures");
  scene.add(fissures);
  const seam = new T.MeshBasicMaterial({
    color: new T.Color(0.62, 1.25, 2.65),
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
  });
  fissures.traverse((o) => {
    if (o.isMesh) o.material = seam;
  });
  const halves = ["LeftBell", "RightBell"].map((name) =>
    gltf.scene.getObjectByName(name),
  );
  scene.add(bell, guardian, duelist, ...halves);
  for (const model of [bell, guardian, duelist, ...halves])
    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
  const rand = seed(491),
    fragments = bell.children.map((o, i) => {
      const rest = o.position.clone(),
        a = Math.atan2(rest.z, rest.x) + (rand() - 0.5) * 0.44;
      return {
        o,
        rest,
        a,
        v: 0.34 + rand() ** 1.6 * 2.7,
        lift: 0.08 + rand() ** 2 * 1.08,
        turn: V(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(4.4),
        landing: 0.08 + rand() * 0.19,
      };
    });
  const shade = [contact(3.65), contact(1.85), contact(1.8)];
  scene.add(...shade);
  const geom = new T.IcosahedronGeometry(1, 0),
    chipMat = new T.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.4,
      metalness: 0.32,
    });
  const chips = new T.InstancedMesh(geom, chipMat, 170);
  chips.frustumCulled = false;
  scene.add(chips);
  // Adding lights to the island recompiles its visible PBR materials on the first cut.
  // Apply the four animated point sources to the bell and debris with Three's own BRDF.
  const flashes = [fire, cold, gold, burst];
  const flashPositions = flashes.map(() => new T.Vector3());
  const flashColors = flashes.map(() => new T.Color());
  const shotMaterials = new Map();
  function illuminate(material) {
    if (!material.isMeshStandardMaterial) return material;
    if (shotMaterials.has(material)) return shotMaterials.get(material);
    const local = material === chipMat ? material : material.clone();
    local.onBeforeCompile = shader => {
      shader.uniforms.shotPositions = {value: flashPositions};
      shader.uniforms.shotColors = {value: flashColors};
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>
          uniform vec3 shotPositions[4];
          uniform vec3 shotColors[4];`)
        .replace("#include <lights_fragment_begin>", `#include <lights_fragment_begin>
          for (int i = 0; i < 4; i++) {
            vec3 delta = (viewMatrix * vec4(shotPositions[i], 1.0)).xyz - geometryPosition;
            float d = length(delta);
            directLight.direction = delta / max(d, 0.0001);
            directLight.color = shotColors[i] * getDistanceAttenuation(d, 22.0, 2.0);
            directLight.visible = true;
            RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
          }`);
    };
    shotMaterials.set(material, local);
    return local;
  }
  for (const root of [bell, ...halves, chips]) {
    root.traverse(o => {
      if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(illuminate) : illuminate(o.material);
    });
  }
  const chipSeed = Array.from({ length: 170 }, (_, i) => ({
    a: rand() * TAU,
    r: 0.24 + rand() * 1.95,
    y: rand() * 1.2,
    h: rand() * 2.4,
    d: 0.2 + rand() * 0.62,
    k: 0.025 + rand() ** 2 * 0.125,
    s: rand(),
    spin: rand() * TAU,
    col: new T.Color().setHSL(
      0.49 + rand() * 0.052,
      0.48 + rand() * 0.47,
      0.2 + rand() * 0.43,
    ),
  }));
  const obj = new T.Object3D();
  const effects = createEffects(scene, { smoke, filament, arena: true });
  let currentCast = null;
  const stageOffset = t => currentCast ? stagedPath(t,currentCast).sub(combatPath(t)) : V();
  const fighterPath = combatPath;
  const feet = createFootwork(duelist);
  function placeFighter(actor, t, p = fighterPath(t)) {
    actor.position.copy(p);
    const motion = gate(t, 5.4, 5.62, 7.31, 7.55);
    actor.rotation.set(
      0.12 * motion,
      -1.96 + mix(motion*(t-5.4)*7.3,TAU*2,smooth(6.91,7.31,t)) + 3.12*smooth(7.91,8.19,t),
      -0.27 * motion - 0.21 * gate(t, 7.93, 8.13, 9.67, 10.52),
    );
  }
  const detail = await buildCombatDetails(
    scene,
    fighterAsset,
    guardian,
    placeFighter,
    { filament, arena: true, stageOffset },
  );


  function draw(t, shakeStrength = 1, localFighter = null, defeated = false, cast = null) {
    currentCast = cast;
    const blue = gate(t, 7.83, 8.21, 11.0, 13.93),
      flare = gate(t, 9.6, 9.73, 9.77, 10.05),
      golden = gate(t, 0.43, 0.72, 0.84, 1.62);
    const summoning = gate(t, 2.69, 2.96, 3.38, 4.74),
      slash = gate(t, 5.06, 5.33, 7.62, 8.0);
    const second = smooth(8.2, 8.55, t);
    scene.updateWorldMatrix(true,false);
    worldCamera.updateWorldMatrix(true,false);
    camera.matrix.copy(scene.matrixWorld).invert().multiply(worldCamera.matrixWorld);
    camera.matrix.decompose(camera.position,camera.quaternion,camera.scale);
    camera.updateMatrixWorld();
    const rise = smooth(1.47, 2.44, t),
      merge = smooth(2.53, 2.94, t);
    halves.forEach((o, i) => {
      const s = i ? 1 : -1;
      o.visible = t >= 1.44 && t < closedAt;
      o.position.set(
        s * 1.7 * (1 - merge),
        -3.0 * (1 - rise),
        -s * 0.34 * (1 - merge),
      );
      o.rotation.y = s * (0.72 + 0.21 * (1 - rise)) * (1 - merge);
      o.scale.setScalar(0.91 + merge * 0.09);
    });
    guardian.visible = t < 9.82 && (t < closedAt || t > fractureAt + 0.14);
    guardian.position.set(
      0,
      0.02 + 0.16 * golden + 0.24 * gate(t, 7.24, 7.89, 9.59, 9.8),
      0,
    );
    guardian.rotation.set(
      0.11 * golden,
      1.1 + 0.12 * Math.sin(t * 3) * golden,
      -0.12 * blue,
    );
    if (t >= 9.82) {
      guardian.visible = true;
      const fall = smooth(9.82,11.35,t);
      guardian.rotation.x = defeated ? -1.46*fall : -.32*(1-fall);
      guardian.position.y += defeated ? .32*fall : 0;
    }
    poseCaster(t);
    bell.visible = t >= closedAt && t < 11.75;
    fissures.visible = t >= revealAt && t < fractureAt + 0.045;
    seam.opacity = gate(
      t,
      revealAt,
      revealAt + 0.055,
      fractureAt,
      fractureAt + 0.045,
    );
    const first = clamp((t - fractureAt) / 0.48),
      freeze = clamp((t - (fractureAt + 0.48)) / (9.7 - (fractureAt + 0.48))),
      detonate = clamp((t - 9.7) / 1.27);
    for (const f of fragments) {
      const d =
        (1 - (1 - first) ** 2) * f.v + 0.105 * freeze + detonate * f.v * 0.72;
      const pos = f.o.position;
      pos.copy(f.rest);
      pos.x += Math.cos(f.a) * d;
      pos.z += Math.sin(f.a) * d;
      const high =
        f.rest.y * 0.24 + first * f.lift + Math.sin(first * Math.PI) * 0.37;
      pos.y =
        mix(f.rest.y, high, first) +
        freeze * 0.06 +
        Math.sin(detonate * Math.PI) * f.lift * 1.5;
      pos.y = mix(pos.y, f.landing, detonate ** 2);
      f.o.rotation.set(
        f.turn.x * (first * 0.87 + freeze * 0.035 + detonate),
        f.turn.y * (first * 0.43 + freeze * 0.03 + detonate),
        f.turn.z * (first * 0.93 + detonate),
      );
      f.o.scale.setScalar((1 - 0.38 * first) * (1 - smooth(9.74, 11.14, t)));
    }
    const p = fighterPath(t);
    // The target's feet anchor the bell; the swordswoman may land higher or lower on the island.
    const groundY=localFighter?.y ?? 0;
    if(localFighter){p.x=localFighter.x;p.z=localFighter.z;p.y+=groundY;}
    placeFighter(duelist, t, p);
    feet?.restore();
    poseFighter(t);
    if (feet) {
      const contact = 1 - gate(t,5.37,5.48,7.31,7.42) - gate(t,7.91,7.98,8.13,8.19);
      feet.plant(scene,p.x,p.z,t < 8.05 ? -1.96 : 1.16,contact,groundY);
    }
    shade[0].visible = bell.visible;
    shade[0].material.opacity = 0.82 * (1 - first);
    shade[1].position.set(p.x,groundY+.021,p.z);
    shade[1].material.opacity = 0.78 - (p.y-groundY)*.34;
    shade[2].visible = false;
    fire.position.set(0.15, 1.67, 0.62);
    fire.intensity = summoning * 48;
    gold.position.set(0.25, 1.6, 0.8);
    gold.intensity = golden * 16 + 8 * gate(t, 2.25, 2.6, 2.95, 3.4);
    cold.position.set(mix(p.x, 0, second), 1.56, mix(p.z, 0.5, second));
    cold.intensity =
      slash * (6 + 2 * Math.sin(t * 23)) +
      second * blue * 11 +
      seam.opacity * 34;
    burst.position.set(-0.25, 1.6, 0.52);
    burst.intensity = flare * 240 + gate(t, 9.74, 10.04, 10.62, 13.2) * 43;
    flashes.forEach((source, i) => {
      flashPositions[i].copy(source.position).applyMatrix4(scene.matrixWorld);
      flashColors[i].copy(source.color).multiplyScalar(source.intensity);
    });
    const u = clamp((t - 9.67) / 1.45),
      fade = 1 - smooth(12.05, 14.13, t);
    chips.visible = u > 0 && fade > 0;
    if (chips.visible) {
      chipSeed.forEach((s, i) => {
        const r = s.r * (0.3 + u * 1.2),
          jump = clamp(u / s.d);
        obj.position.set(
          Math.cos(s.a) * r,
          0.06 + (1 - jump) * s.y + Math.sin(jump * Math.PI) * s.h,
          Math.sin(s.a) * r * 0.81,
        );
        obj.rotation.set(s.spin + u * 2.6, s.a + u, s.spin * 0.52 + u);
        obj.scale.set(s.k * 2.1 * fade, s.k * 0.56 * fade, s.k * fade);
        obj.updateMatrix();
        chips.setMatrixAt(i, obj.matrix);
        chips.setColorAt(i, s.col);
      });
      chips.instanceMatrix.needsUpdate = true;
      chips.instanceColor.needsUpdate = true;
    }

    detail(t, camera);
    effects(t, camera);

  }
  const objects = {
    Bell: bell,
    Guardian: guardian,
    Duelist: duelist,
    LeftBell: halves[0],
    RightBell: halves[1],
    Fissures: fissures,
    ShotCamera: camera,
    FireLight: fire,
    GoldLight: gold,
    IceLight: cold,
    BlastLight: burst,
    ...Object.fromEntries(bell.children.map((o) => [o.name, o])),
  };
  parent.add(scene);
  return {draw,objects,scene};
}
