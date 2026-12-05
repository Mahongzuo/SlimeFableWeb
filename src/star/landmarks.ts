import * as T from 'three';
import type { PlanetPreset, RingSpec } from './catalog';
import type { PlanetLightUniforms } from './fx';
import { applyHomeSurface } from '../home/architecture-surfaces';
import { finishSurface } from './illustration';
import { applyPlanetSoftWrap } from './art';

function stdMat(color: number, roughness = 0.82, metalness = 0.04, extra: Partial<T.MeshStandardMaterialParameters> = {}, surface?:'stone'|'plaster'|'paint'|'timber') {
  const m = new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  if(surface){
    applyHomeSurface(m,surface,'face');
    m.userData.sharedMap=true;
  }
  applyPlanetSoftWrap(m);
  finishSurface(m,'building');
  return m;
}

function addMesh(
  parent: T.Object3D,
  geo: T.BufferGeometry,
  mat: T.Material,
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0,
) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

/**
 * Multi-band translucent planetary rings with Cassini-style radial structure and analytic planet shadow.
 * Visible both on the 30-planet Star Chart and arching overhead across the sky while walking on the surface.
 */
export function createPlanetRings(
  radius: number,
  spec: RingSpec,
  light: PlanetLightUniforms,
  mini: boolean,
): T.Mesh {
  const innerR = radius * spec.inner;
  const outerR = radius * spec.outer;
  const geo = new T.RingGeometry(innerR, outerR, mini ? 64 : 128, 1);
  // Remap UVs so u = radial fraction 0..1 and v = angle 0..1
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const r = Math.hypot(x, y);
    const radial = (r - innerR) / Math.max(0.001, outerR - innerR);
    const ang = (Math.atan2(y, x) + Math.PI) / (Math.PI * 2);
    uv.setXY(i, radial, ang);
  }
  geo.rotateX(-Math.PI / 2);

  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    uniforms: {
      uSunDir: light.uSunDir,
      uColorA: { value: new T.Color(spec.colorA) },
      uColorB: { value: new T.Color(spec.colorB) },
      uOpacity: { value: spec.opacity },
      uPlanetR: { value: radius },
      uTime: light.uTime,
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vRelW;
      varying float vScaleW;
      void main() {
        vUv = uv;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vRelW = w.xyz - modelMatrix[3].xyz;
        vScaleW = length(modelMatrix[0].xyz);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      precision highp float;
      varying vec2 vUv;
      varying vec3 vRelW;
      varying float vScaleW;
      uniform vec3 uSunDir, uColorA, uColorB;
      uniform float uOpacity, uPlanetR, uTime;
      void main() {
        float r = vUv.x;
        // Soft inner & outer fade
        float env = smoothstep(0.0, 0.08, r) * (1.0 - smoothstep(0.90, 1.0, r));
        // Multi-band concentric structure + Cassini division
        float fine = 0.55 + 0.45 * sin(r * 68.0) * 0.45 + 0.35 * sin(r * 23.0 + 1.1);
        float cassini = 1.0 - 0.82 * exp(-abs(r - .62) * abs(r - .62) / .0008);
        float encke = 1.0 - 0.55 * exp(-abs(r - .84) * abs(r - .84) / .00022);
        float silk = sin(r*163.0+sin(r*42.0))*(1.0-smoothstep(.004,.02,fwidth(r)));
        float band = clamp((.18+fine+.11*silk)*cassini*encke,.018,1.);
        vec3 col = mix(uColorB, uColorA, smoothstep(0.18, 0.82, 0.5 + 0.5 * sin(r * 15.0 + 0.4)));

        // Subtle icy dust shimmer
        float glint = 0.92 + 0.08 * sin(vUv.y * 90.0 + r * 40.0 + uTime * 0.4);
        col *= glint;

        // Analytic planet shadow across the antisolar side of the ring
        vec3 L = normalize(uSunDir);
        float along = dot(vRelW, L);
        float perp = length(vRelW - L * along);
        float shadow = along < 0.0 ? smoothstep(uPlanetR * vScaleW * 0.94, uPlanetR * vScaleW * 1.06, perp) : 1.0;
        col *= mix(0.24, 1.12, shadow);

        float alpha = env * band * uOpacity;
        if (alpha < 0.015) discard;
        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }`,
  });

  const mesh = new T.Mesh(geo, mat);
  mesh.name = '行星光环';
  mesh.rotation.set(spec.tiltX, 0, spec.tiltZ,'ZXY');
  mesh.renderOrder = 2;
  return mesh;
}

/**
 * 10 high-precision bespoke procedural monuments for cultural & Solar System planets.
 * All faces offset cleanly to prevent Z-fighting, grounded at local y = 0.
 */
export function createCustomMonument(
  id: string,
  planet: PlanetPreset,
  motions: ((t: number) => void)[],
): T.Group {
  const g = new T.Group();
  g.name = 'monument-' + id;

  if (id === 'torii') {
    const vermilion = stdMat(0xc93b2b, 0.68);
    const darkRoof = stdMat(0x2d3238, 0.78);
    const stone = stdMat(0x88847c, 0.92);
    const gold = stdMat(0xe5bd52, 0.45, 0.35);
    const paper = stdMat(0xfaf6ec, 0.85);
    // Granite plinths & main pillars
    for (const side of [-1, 1]) {
      addMesh(g, new T.CylinderGeometry(0.42, 0.52, 0.72, 16), stone, side * 2.1, 0.36, 0);
      addMesh(g, new T.CylinderGeometry(0.26, 0.31, 5.1, 18), vermilion, side * 2.02, 2.9, 0, 0, 0, side * 0.045);
      // Secondary side brace struts
      addMesh(g, new T.CylinderGeometry(0.11, 0.12, 1.5, 12), vermilion, side * 2.05, 1.4, 0.52, 0.35, 0, 0);
      addMesh(g, new T.CylinderGeometry(0.11, 0.12, 1.5, 12), vermilion, side * 2.05, 1.4, -0.52, -0.35, 0, 0);
    }
    // Lower tie beam (Nuki) + central strut + gilded plaque
    addMesh(g, new T.BoxGeometry(5.6, 0.32, 0.3), vermilion, 0, 4.15, 0);
    addMesh(g, new T.BoxGeometry(0.38, 0.92, 0.24), vermilion, 0, 4.75, 0);
    addMesh(g, new T.BoxGeometry(0.76, 0.92, 0.1), darkRoof, 0, 4.72, 0.16);
    addMesh(g, new T.BoxGeometry(0.62, 0.76, 0.04), gold, 0, 4.72, 0.22);
    // Upper lintel (Shimaki + curved Kasagi wings)
    addMesh(g, new T.BoxGeometry(5.8, 0.36, 0.46), vermilion, 0, 5.26, 0);
    addMesh(g, new T.BoxGeometry(5.4, 0.26, 0.66), darkRoof, 0, 5.56, 0);
    for (const side of [-1, 1]) {
      addMesh(g, new T.BoxGeometry(1.45, 0.24, 0.64), darkRoof, side * 3.18, 5.74, 0, 0, 0, side * 0.24);
      addMesh(g, new T.BoxGeometry(1.25, 0.24, 0.44), vermilion, side * 3.04, 5.44, 0, 0, 0, side * 0.22);
    }
    // Hanging zig-zag shide paper charms gently swaying
    const charms: T.Object3D[] = [];
    for (const x of [-1.05, 0, 1.05]) {
      const c = addMesh(g, new T.BoxGeometry(0.14, 0.56, 0.04), paper, x, 3.72, 0.17);
      charms.push(c);
    }
    motions.push((t) => {
      charms.forEach((c, i) => (c.rotation.z = 0.12 * Math.sin(t * 2.2 + i * 1.4)));
    });
    return g;
  }

  if (id === 'pyramid') {
    const sandA = stdMat(0xdfba78,.88,.04,{},'stone');
    const sandB = stdMat(0xd4a962,.9,.04,{},'stone');
    const gold = stdMat(0xffd666, 0.38, 0.48, { emissive: 0x6b4a10, emissiveIntensity: 0.25 });
    const dark = stdMat(0x4b3524, 0.94);
    // Stepped pyramid body (7 concentric frustum tiers with clean ledges, zero Z-fighting)
    const tiers = 7;
    for (let i = 0; i < tiers; i++) {
      const frac = i / tiers;
      const w = 10.4 * (1 - frac * 0.84);
      const h = 1.05;
      addMesh(g, new T.BoxGeometry(w, h, w), i % 2 ? sandA : sandB, 0, 0.525 + i * h, 0);
    }
    // Smooth gilded pyramidion capstone
    const cap = addMesh(g, new T.ConeGeometry(1.55, 1.85, 4), gold, 0, 7 * 1.05 + 0.92, 0, 0, Math.PI / 4, 0);
    cap.castShadow = true;
    // Recessed ceremonial gateway on front face
    addMesh(g, new T.BoxGeometry(2.6, 2.3, 1.2), sandA, 0, 1.15, 5.0);
    addMesh(g, new T.BoxGeometry(1.3, 1.65, 0.4), dark, 0, 0.83, 5.45);
    addMesh(g, new T.BoxGeometry(3.0, 0.36, 1.4), sandB, 0, 2.46, 5.05);
    // Flanking sandstone obelisks with gold tips
    for (const side of [-1, 1]) {
      addMesh(g, new T.BoxGeometry(0.95, 0.45, 0.95), sandB, side * 4.4, 0.225, 5.2);
      addMesh(g, new T.CylinderGeometry(0.24, 0.4, 3.8, 4), sandA, side * 4.4, 2.35, 5.2, 0, Math.PI / 4, 0);
      addMesh(g, new T.ConeGeometry(0.24, 0.55, 4), gold, side * 4.4, 4.52, 5.2, 0, Math.PI / 4, 0);
    }
    return g;
  }

  if (id === 'santorini-dome') {
    const white = stdMat(0xf8f6f0,.84,.04,{},'plaster');
    const plaster = stdMat(0xeae6dc,.88,.04,{},'plaster');
    const cobalt = stdMat(0x1f66c8, 0.52, 0.08);
    const cobaltDark = stdMat(0x184f9e, 0.58);
    const wood = stdMat(0x4a7ea8, 0.72);
    const gold = stdMat(0xf2c85b, 0.38, 0.45);
    // Stepped cycladic terrace base
    addMesh(g, new T.BoxGeometry(7.2, 0.7, 5.8), plaster, 0, 0.35, 0);
    // Main nave volume + side chapels
    addMesh(g, new T.BoxGeometry(5.2, 3.3, 4.4), white, 0, 2.35, 0);
    addMesh(g, new T.BoxGeometry(2.1, 2.4, 3.0), white, -3.2, 1.9, 0.4);
    addMesh(g, new T.BoxGeometry(1.9, 2.2, 2.8), white, 3.1, 1.8, -0.3);
    // Drum & iconic cobalt blue ribbed dome
    addMesh(g, new T.CylinderGeometry(1.75, 1.82, 1.15, 24), white, 0, 4.55, 0);
    const domeGeo = new T.SphereGeometry(1.82, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.54);
    addMesh(g, domeGeo, cobalt, 0, 5.05, 0);
    addMesh(g, new T.CylinderGeometry(0.14, 0.2, 0.42, 12), cobaltDark, 0, 6.95, 0);
    // Side mini blue dome
    addMesh(g, new T.CylinderGeometry(0.82, 0.86, 0.6, 18), white, -3.2, 3.4, 0.4);
    addMesh(g, new T.SphereGeometry(0.86, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.54), cobalt, -3.2, 3.65, 0.4);
    // Bell-gable front facade with 3 hanging brass bells
    addMesh(g, new T.BoxGeometry(3.2, 1.4, 0.36), white, 0, 4.4, 2.25);
    for (const bx of [-0.95, 0, 0.95]) {
      addMesh(g, new T.CylinderGeometry(0.28, 0.28, 0.44, 14), cobaltDark, bx, 4.4, 2.25, Math.PI / 2, 0, 0);
      addMesh(g, new T.ConeGeometry(0.15, 0.26, 12), gold, bx, 4.34, 2.25);
    }
    // Blue arched front door & side shutters (offset cleanly outside wall)
    addMesh(g, new T.BoxGeometry(1.1, 1.95, 0.14), wood, 0, 1.65, 2.24);
    for (const wx of [-1.7, 1.7]) addMesh(g, new T.BoxGeometry(0.68, 0.95, 0.12), wood, wx, 2.25, 2.24);
    return g;
  }

  if (id === 'colosseum-arch') {
    const marble = stdMat(0xede5d4, 0.84);
    const warmStone = stdMat(0xd9ccb2, 0.9);
    // 3-step stylobate terrace
    addMesh(g, new T.BoxGeometry(8.2, 0.34, 5.2), warmStone, 0, 0.17, 0);
    addMesh(g, new T.BoxGeometry(7.6, 0.32, 4.6), marble, 0, 0.5, 0);
    addMesh(g, new T.BoxGeometry(7.0, 0.3, 4.0), warmStone, 0, 0.81, 0);
    // 6 Doric columns
    for (const cx of [-2.85, -1.71, -0.57, 0.57, 1.71, 2.85]) {
      for (const cz of [-1.35, 1.35]) {
        addMesh(g, new T.BoxGeometry(0.56, 0.24, 0.56), warmStone, cx, 1.08, cz);
        addMesh(g, new T.CylinderGeometry(0.21, 0.26, 3.6, 12), marble, cx, 3.0, cz);
        addMesh(g, new T.BoxGeometry(0.58, 0.22, 0.58), warmStone, cx, 4.91, cz);
      }
    }
    // Entablature & carved triangular pediment
    addMesh(g, new T.BoxGeometry(7.1, 0.58, 3.85), marble, 0, 5.31, 0);
    addMesh(g, new T.BoxGeometry(7.5, 0.26, 4.2), warmStone, 0, 5.73, 0);
    const ped = addMesh(g, new T.CylinderGeometry(2.15, 2.15, 7.3, 3), marble, 0, 6.45, 0, 0, 0, Math.PI / 2);
    ped.scale.set(0.45, 1, 1.02);
    return g;
  }

  if (id === 'giant-mushroom') {
    const stalkMat = stdMat(0xefe2d4, 0.86);
    const capCol = planet.flora.canopyColors[0] ?? 0xb45cf5;
    const spotCol = planet.flora.canopyColors[1] ?? 0x5ef8e4;
    const capMat = stdMat(capCol, 0.72, 0.04, { emissive: capCol, emissiveIntensity: 0.22 });
    const gillMat = new T.MeshStandardMaterial({
      color: spotCol,
      emissive: spotCol,
      emissiveIntensity: 0.75,
      roughness: 0.55,
    });
    finishSurface(gillMat,'cap');
    const spotMat = new T.MeshStandardMaterial({
      color: spotCol,
      emissive: spotCol,
      emissiveIntensity: 0.9,
      roughness: 0.45,
    });
    // Tapered organic main stalk + 2 companion baby mushrooms
    addMesh(g, new T.CylinderGeometry(0.68, 1.28, 4.9, 18), stalkMat, 0, 2.45, 0);
    addMesh(g, new T.TorusGeometry(0.88, 0.16, 10, 24), stalkMat, 0, 3.6, 0, Math.PI / 2, 0, 0);
    // Glowing gill underside disc + plush umbrella cap
    addMesh(g, new T.CylinderGeometry(3.45, 0.72, 0.45, 24), gillMat, 0, 4.78, 0);
    const cap = addMesh(g, new T.SphereGeometry(3.65, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.54), capMat, 0, 4.76, 0);
    cap.scale.set(1, 0.62, 1);
    // Luminous spots over the cap
    for (let i = 0; i < 11; i++) {
      const a = i * 2.399;
      const elev = 0.25 + (i % 4) * 0.18;
      const rad = 3.55 * Math.cos(elev);
      const y = 4.76 + 3.55 * 0.62 * Math.sin(elev);
      addMesh(g, new T.SphereGeometry(0.28 + (i % 3) * 0.11, 10, 8), spotMat, Math.cos(a) * rad, y, Math.sin(a) * rad);
    }
    // Two glowing side baby mushrooms
    for (const [bx, bz, bh, br] of [
      [-1.95, 1.25, 1.8, 1.25],
      [1.75, -1.1, 1.45, 1.05],
    ]) {
      addMesh(g, new T.CylinderGeometry(0.24, 0.42, bh, 12), stalkMat, bx, bh * 0.5, bz);
      const c = addMesh(g, new T.SphereGeometry(br, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.54), capMat, bx, bh, bz);
      c.scale.set(1, 0.62, 1);
    }
    // Orbiting spore ring
    const ringGroup = new T.Group();
    ringGroup.position.y = 4.2;
    g.add(ringGroup);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const sp = addMesh(ringGroup, new T.SphereGeometry(0.11, 8, 6), spotMat, Math.cos(a) * 3.8, Math.sin(i * 2) * 0.45, Math.sin(a) * 3.8);
      sp.castShadow = false;
    }
    motions.push((t) => {
      ringGroup.rotation.y = t * 0.28;
      ringGroup.position.y = 4.2 + 0.22 * Math.sin(t * 1.4);
    });
    return g;
  }

  if (id === 'crystal-monolith') {
    const cA = planet.flora.canopyColors[0] ?? 0x8ef2ff;
    const cB = planet.flora.canopyColors[1] ?? 0xd8a8ff;
    const baseMat = stdMat(planet.terrain.clay, 0.9);
    const cryA = new T.MeshStandardMaterial({
      color: cA,
      emissive: cA,
      emissiveIntensity: 0.42,
      roughness: 0.22,
      metalness: 0.12,
    });
    const cryB = new T.MeshStandardMaterial({
      color: cB,
      emissive: cB,
      emissiveIntensity: 0.36,
      roughness: 0.25,
      metalness: 0.12,
    });
    addMesh(g, new T.CylinderGeometry(2.5, 3.1, 0.72, 7), baseMat, 0, 0.36, 0);
    const spires: [number, number, number, number, number, number][] = [
      [0, 3.8, 0, 0.95, 7.2, 0],
      [-1.35, 2.5, 0.75, 0.62, 4.8, 0.22],
      [1.4, 2.2, 0.65, 0.56, 4.2, -0.24],
      [-0.85, 2.0, -1.25, 0.52, 3.8, 0.18],
      [1.05, 1.75, -1.05, 0.48, 3.4, -0.2],
    ];
    spires.forEach(([x, y, z, rad, h, tilt], idx) => {
      const m = addMesh(g, new T.CylinderGeometry(rad * 0.14, rad, h, 6), idx % 2 ? cryB : cryA, x, y, z, tilt * 0.6, idx * 0.7, tilt);
      m.castShadow = true;
    });
    const orbit = new T.Group();
    orbit.position.y = 5.4;
    g.add(orbit);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      addMesh(orbit, new T.OctahedronGeometry(0.32, 0), i % 2 ? cryA : cryB, Math.cos(a) * 2.4, Math.sin(i * 1.8) * 0.5, Math.sin(a) * 2.4);
    }
    motions.push((t) => {
      orbit.rotation.y = t * 0.52;
      orbit.position.y = 5.4 + 0.35 * Math.sin(t * 1.7);
    });
    return g;
  }

  if (id === 'volcano-spire') {
    const obsidian = stdMat(0x2e252a, 0.82, 0.14);
    const basalt = stdMat(0x46383a, 0.88, 0.08);
    const lavaMat = new T.MeshStandardMaterial({
      color: 0xffa62b,
      emissive: 0xff5a14,
      emissiveIntensity: 1.55,
      roughness: 0.4,
    });
    // Hexagonal basalt column arch
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const dist = 2.0 + (i % 2) * 0.65;
      const h = 3.2 + (i % 3) * 1.55;
      addMesh(g, new T.CylinderGeometry(0.55, 0.68, h, 6), i % 2 ? obsidian : basalt, Math.cos(a) * dist, h * 0.5, Math.sin(a) * dist);
    }
    // Glowing volcanic caldera throat
    addMesh(g, new T.CylinderGeometry(1.55, 1.9, 1.2, 16), lavaMat, 0, 0.6, 0);
    // Arching obsidian ribs over the magma core
    for (const ang of [0, Math.PI * 0.66, Math.PI * 1.33]) {
      const arch = addMesh(g, new T.TorusGeometry(2.6, 0.34, 8, 20, Math.PI), obsidian, 0, 3.2, 0, 0, ang, 0);
      arch.castShadow = true;
    }
    // Rising glowing ember puffs
    const puffs: T.Mesh[] = [];
    const puffMat = new T.MeshBasicMaterial({ color: 0xffbe55, transparent: true, opacity: 0.72, depthWrite: false });
    for (let i = 0; i < 7; i++) {
      const p = addMesh(g, new T.SphereGeometry(0.32, 10, 8), puffMat, Math.sin(i * 2.1) * 0.8, 1.5 + i * 0.8, Math.cos(i * 1.7) * 0.8);
      p.castShadow = p.receiveShadow = false;
      puffs.push(p);
    }
    motions.push((t) => {
      puffs.forEach((p, i) => {
        const cyc = (t * 0.75 + i * 0.9) % 5.6;
        p.position.y = 1.2 + cyc;
        p.scale.setScalar(0.5 + cyc * 0.16);
      });
    });
    return g;
  }

  if (id === 'space-beacon') {
    const stone = stdMat(0xd8ccb6, 0.86);
    const brass = stdMat(0xe5bd62, 0.36, 0.58);
    const teal = stdMat(0x3a8ea0, 0.58, 0.16);
    const coreMat = new T.MeshStandardMaterial({
      color: 0xfff0b2,
      emissive: 0xffc65c,
      emissiveIntensity: 1.2,
      roughness: 0.3,
    });
    // Stepped observatory plinth
    addMesh(g, new T.CylinderGeometry(2.4, 2.85, 0.62, 16), stone, 0, 0.31, 0);
    addMesh(g, new T.CylinderGeometry(1.75, 2.05, 0.52, 16), teal, 0, 0.88, 0);
    addMesh(g, new T.CylinderGeometry(0.42, 0.65, 2.35, 16), stone, 0, 2.3, 0);
    // Triple rotating brass armillary rings + luminous star core
    const outer = addMesh(g, new T.TorusGeometry(2.15, 0.11, 12, 48), brass, 0, 4.9, 0);
    const mid = addMesh(g, new T.TorusGeometry(1.68, 0.09, 12, 42), brass, 0, 4.9, 0, 0.7, 0.4, 0);
    const inner = addMesh(g, new T.TorusGeometry(1.18, 0.08, 10, 36), brass, 0, 4.9, 0, -0.5, 0.9, 0);
    const core = addMesh(g, new T.SphereGeometry(0.46, 18, 14), coreMat, 0, 4.9, 0);
    core.castShadow = false;
    motions.push((t) => {
      outer.rotation.y = t * 0.25;
      mid.rotation.x = 0.7 + t * 0.45;
      mid.rotation.z = t * 0.2;
      inner.rotation.y = -t * 0.68;
    });
    return g;
  }

  if (id === 'coral-arch') {
    const coralA = stdMat(0xff7d6b, 0.78);
    const coralB = stdMat(0xffa45c, 0.8);
    const coralC = stdMat(0xf56ca8, 0.78);
    const shell = stdMat(0xfae8e0, 0.62, 0.12);
    const pearlMat = new T.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xaef8f0,
      emissiveIntensity: 0.75,
      roughness: 0.2,
      metalness: 0.1,
    });
    // Natural coral reef arch
    const arch = addMesh(g, new T.TorusGeometry(3.0, 0.56, 12, 28, Math.PI), coralA, 0, 0.35, 0);
    arch.scale.set(1, 1.15, 0.85);
    // Branching coral fans around arch feet
    for (const [cx, cz, mat, s] of [
      [-3.1, 0.5, coralB, 1.1],
      [3.1, -0.4, coralC, 1.0],
      [-2.3, -1.1, coralC, 0.85],
      [2.4, 1.0, coralB, 0.9],
    ] as const) {
      for (let b = 0; b < 4; b++) {
        const ang = (b - 1.5) * 0.42;
        addMesh(g, new T.CylinderGeometry(0.14 * s, 0.26 * s, 1.6 * s, 10), mat, cx + Math.sin(ang) * 0.45, 0.75 * s, cz, 0, b * 0.8, ang);
      }
    }
    // Giant open pearlescent clamshell with glowing levitating pearl
    const botShell = addMesh(g, new T.SphereGeometry(1.15, 18, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), shell, 0, 0.65, 0.2);
    botShell.scale.set(1.2, 0.55, 1.0);
    const topShell = addMesh(g, new T.SphereGeometry(1.15, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), shell, 0, 0.82, -0.55, -0.92, 0, 0);
    topShell.scale.set(1.2, 0.55, 1.0);
    const pearl = addMesh(g, new T.SphereGeometry(0.42, 16, 14), pearlMat, 0, 1.05, 0.15);
    motions.push((t) => {
      pearl.position.y = 1.12 + 0.14 * Math.sin(t * 2.0);
    });
    return g;
  }

  // Default / 'ice-palace': Translucent crystalline frost dome palace
  const frost = new T.MeshStandardMaterial({
    color: 0xcff4ff,
    emissive: 0x3b8cc4,
    emissiveIntensity: 0.28,
    roughness: 0.26,
    metalness: 0.12,
  });
  const snowStone = stdMat(0xe8f6ff, 0.84);
  const coreLight = new T.MeshStandardMaterial({
    color: 0xfff2c2,
    emissive: 0xffc864,
    emissiveIntensity: 1.15,
    roughness: 0.3,
  });
  addMesh(g, new T.CylinderGeometry(3.4, 3.85, 0.65, 8), snowStone, 0, 0.325, 0);
  addMesh(g, new T.CylinderGeometry(2.6, 2.9, 0.45, 8), frost, 0, 0.875, 0);
  // 6 crystalline ice pillars around perimeter
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addMesh(g, new T.CylinderGeometry(0.22, 0.3, 3.6, 6), snowStone, Math.cos(a) * 2.35, 2.85, Math.sin(a) * 2.35);
    addMesh(g, new T.ConeGeometry(0.32, 1.25, 6), frost, Math.cos(a) * 2.35, 5.25, Math.sin(a) * 2.35);
  }
  // Ribbed frost dome + tall spire finial + warm floating lantern core
  const dome = addMesh(g, new T.SphereGeometry(2.45, 8, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), frost, 0, 4.35, 0);
  dome.scale.set(1, 1.18, 1);
  addMesh(g, new T.ConeGeometry(0.42, 2.1, 6), frost, 0, 7.9, 0);
  const lantern = addMesh(g, new T.OctahedronGeometry(0.55, 0), coreLight, 0, 2.6, 0);
  motions.push((t) => {
    lantern.rotation.y = t * 0.6;
    lantern.position.y = 2.6 + 0.18 * Math.sin(t * 2.1);
  });
  return g;
}

/**
 * Ultra-fast lightweight silhouette landmark placed on the 30 mini Star-Chart globes
 * so every planet reads distinctly in orbit without fetching dozens of village GLBs.
 */
export function createMiniChartAccent(p: PlanetPreset): T.Group | null {
  const g = new T.Group();
  const s = p.radius * 0.11;
  switch (p.chartHero) {
    case 'pyramid': {
      addMesh(g, new T.ConeGeometry(s * 1.1, s * 1.45, 4), stdMat(0xe6be74, 0.85), 0, s * 0.7, 0, 0, Math.PI / 4, 0);
      addMesh(g, new T.ConeGeometry(s * 0.6, s * 0.85, 4), stdMat(0xd9a85a, 0.85), s * 1.25, s * 0.4, s * 0.6, 0, Math.PI / 4, 0);
      return g;
    }
    case 'pagoda': {
      const red = stdMat(0xb63d30, 0.78);
      const roof = stdMat(0x3a5d58, 0.82);
      for (let i = 0; i < 3; i++) {
        const w = s * (0.9 - i * 0.2);
        addMesh(g, new T.BoxGeometry(w * 0.62, s * 0.42, w * 0.62), red, 0, s * (0.25 + i * 0.56), 0);
        addMesh(g, new T.ConeGeometry(w, s * 0.28, 4), roof, 0, s * (0.56 + i * 0.56), 0, 0, Math.PI / 4, 0);
      }
      return g;
    }
    case 'torii': {
      const red = stdMat(0xd64030, 0.72);
      addMesh(g, new T.CylinderGeometry(s * 0.1, s * 0.12, s * 1.3, 8), red, -s * 0.48, s * 0.65, 0);
      addMesh(g, new T.CylinderGeometry(s * 0.1, s * 0.12, s * 1.3, 8), red, s * 0.48, s * 0.65, 0);
      addMesh(g, new T.BoxGeometry(s * 1.55, s * 0.18, s * 0.22), red, 0, s * 1.3, 0);
      return g;
    }
    case 'santorini': {
      addMesh(g, new T.BoxGeometry(s * 1.2, s * 0.9, s * 1.0), stdMat(0xf8f6f0, 0.85), 0, s * 0.45, 0);
      addMesh(g, new T.SphereGeometry(s * 0.55, 14, 10), stdMat(0x1f66c8, 0.55), 0, s * 1.05, 0);
      return g;
    }
    case 'volcano': {
      addMesh(g, new T.ConeGeometry(s * 1.1, s * 1.4, 8), stdMat(0x3b2c2e, 0.9), 0, s * 0.68, 0);
      addMesh(g, new T.SphereGeometry(s * 0.36, 10, 8), new T.MeshBasicMaterial({ color: 0xff922e }), 0, s * 1.3, 0);
      return g;
    }
    case 'mushroom': {
      const cap = p.flora.canopyColors[0] ?? 0xb45cf5;
      addMesh(g, new T.CylinderGeometry(s * 0.22, s * 0.34, s * 1.0, 10), stdMat(0xefe2d4, 0.85), 0, s * 0.5, 0);
      const m = addMesh(g, new T.SphereGeometry(s * 0.85, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), stdMat(cap, 0.7, 0, { emissive: cap, emissiveIntensity: 0.3 }), 0, s * 0.95, 0);
      m.scale.set(1, 0.65, 1);
      return g;
    }
    case 'lighthouse': {
      addMesh(g, new T.CylinderGeometry(s * 0.22, s * 0.38, s * 1.6, 12), stdMat(0xf4eee0, 0.82), 0, s * 0.8, 0);
      addMesh(g, new T.CylinderGeometry(s * 0.29, s * 0.33, s * 0.38, 12), stdMat(0xc4483a, 0.8), 0, s * 0.88, 0);
      addMesh(g, new T.SphereGeometry(s * 0.24, 10, 8), new T.MeshBasicMaterial({ color: 0xffe894 }), 0, s * 1.72, 0);
      return g;
    }
    case 'crystal':
    case 'ice-palace': {
      const col = p.flora.canopyColors[0] ?? 0x9cf0ff;
      const mat = stdMat(col, 0.3, 0.1, { emissive: col, emissiveIntensity: 0.35 });
      addMesh(g, new T.ConeGeometry(s * 0.42, s * 1.65, 6), mat, 0, s * 0.8, 0);
      addMesh(g, new T.ConeGeometry(s * 0.28, s * 1.1, 6), mat, s * 0.45, s * 0.52, s * 0.25, 0, 0, -0.22);
      return g;
    }
    case 'coral': {
      addMesh(g, new T.TorusGeometry(s * 0.78, s * 0.18, 8, 16, Math.PI), stdMat(0xff7e6b, 0.78), 0, 0, 0);
      addMesh(g, new T.SphereGeometry(s * 0.24, 10, 8), new T.MeshBasicMaterial({ color: 0xffffff }), 0, s * 0.24, 0);
      return g;
    }
    case 'beacon':
    case 'ringed': {
      const brass = stdMat(0xebd07a, 0.4, 0.5);
      addMesh(g, new T.CylinderGeometry(s * 0.16, s * 0.3, s * 0.8, 10), stdMat(0xdcd0b8, 0.86), 0, s * 0.4, 0);
      addMesh(g, new T.TorusGeometry(s * 0.55, s * 0.06, 8, 22), brass, 0, s * 1.15, 0);
      return g;
    }
    case 'chapel':
    case 'villa':
    case 'greenhouse': {
      const wall = p.chartHero === 'greenhouse' ? stdMat(0xd4f4f0, 0.35) : stdMat(0xe8d8b8, 0.85);
      const roof = p.chartHero === 'chapel' ? stdMat(0x526478, 0.85) : stdMat(0xc46b48, 0.82);
      addMesh(g, new T.BoxGeometry(s * 1.0, s * 0.8, s * 0.85), wall, 0, s * 0.4, 0);
      addMesh(g, new T.ConeGeometry(s * 0.82, s * 0.72, 4), roof, 0, s * 1.15, 0, 0, Math.PI / 4, 0);
      return g;
    }
    case 'mesa':
    case 'karst':
    case 'peak':
    case 'travertine': {
      const col = p.terrain.peakColor ?? p.terrain.grassLight;
      addMesh(g, new T.CylinderGeometry(p.chartHero === 'mesa' ? s * 0.75 : s * 0.18, s * 0.95, s * 1.35, 7), stdMat(col, 0.9), 0, s * 0.65, 0);
      return g;
    }
    default:
      return null;
  }
}
