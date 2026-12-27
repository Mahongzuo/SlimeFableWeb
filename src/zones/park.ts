import {daisy,riverStone,cropBody,turned} from '../home/island-art';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {L, tx} from '../i18n/locale';
import {playCue} from '../audio/effects';
import {changeShells} from '../life/shell-wallet';
import {addHomeXp} from '../life/unlocks';
import {parkPosts} from '../home/lantern-light';
import {parkOutings, parkSeats} from './park-outings';
import {homeSurfaceMaterial, nativeBuildingMaterial} from '../home/architecture-surfaces';
import {gardenRoads, getNativeTreeSpots} from '../home/garden-regions';
import {createChunkedGrassISM} from '../home/foliage/grass-ism';
import {pathDistance, WINDMILL_STAIRS, windmillStep} from '../world/map';
import {signpost, trees} from './kit';
import type {Box} from '../slime/types';
import type {ZoneBuilder} from './types';
import {critterField} from './critter-field';
import {plazaLife} from './plaza-life';

/** Builds a rich hand-painted mushroom cap texture (spotted glazed dome top + radial cream gills underneath). */
function makeMushroomTextures(T: any, topHex: string, midHex: string, rimHex: string, spotHex: string) {
  if (typeof document === 'undefined') return {map: null, emissiveMap: null};
  const S = 512;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d')!;
  const ec = document.createElement('canvas'); ec.width = ec.height = S;
  const eg = ec.getContext('2d')!;
  eg.fillStyle = '#000000';
  eg.fillRect(0, 0, S, S);

  // Canvas y = 0 corresponds to UV v = 1 (cap apex), y = S corresponds to UV v = 0 (underside stem join).
  const splitY = Math.round(S * 0.63);
  const topGrad = g.createLinearGradient(0, 0, 0, splitY);
  topGrad.addColorStop(0.0, topHex);
  topGrad.addColorStop(0.58, midHex);
  topGrad.addColorStop(0.88, rimHex);
  topGrad.addColorStop(0.965, midHex);
  topGrad.addColorStop(1.0, '#f4e7cb');
  g.fillStyle = topGrad;
  g.fillRect(0, 0, S, splitY);

  // Soft storybook spots distributed organically across the cap dome (with wrap-around along X)
  let seed = topHex.charCodeAt(1) * 997 + midHex.charCodeAt(3) * 131;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 30; i++) {
    const sx = rand() * S;
    const sy = 32 + rand() * (splitY - 89);
    const rx = i < 13 ? 16 + rand() * 12 : 4 + rand() * 8;
    const ry = rx * (0.64 + rand() * 0.4);
    const tilt = (rand() - .5) * .8;
    for (const off of [-S, 0, S]) {
      const grad = g.createRadialGradient(sx + off, sy, rx * 0.12, sx + off, sy, rx);
      grad.addColorStop(0, spotHex);
      grad.addColorStop(0.78, spotHex);
      grad.addColorStop(1, 'rgba(255,248,232,0)');
      g.fillStyle = grad;
      g.beginPath();
      g.ellipse(sx + off, sy, rx, ry, tilt, 0, Math.PI * 2);
      g.fill();

      // Gentle fairy-tale nocturnal glow on cap spots
      const eGrad = eg.createRadialGradient(sx + off, sy, rx * 0.1, sx + off, sy, rx * 1.15);
      eGrad.addColorStop(0, 'rgba(255,244,210,0.85)');
      eGrad.addColorStop(1, 'rgba(0,0,0,0)');
      eg.fillStyle = eGrad;
      eg.beginPath();
      eg.ellipse(sx + off, sy, rx * 1.15, ry * 1.15, tilt, 0, Math.PI * 2);
      eg.fill();
    }
  }

  // Underside cream-amber radial gills (bottom 38% of UV height)
  const gillGrad = g.createLinearGradient(0, splitY, 0, S);
  gillGrad.addColorStop(0, '#f3e4c3');
  gillGrad.addColorStop(0.55, '#dfc89f');
  gillGrad.addColorStop(1, '#c3a87e');
  g.fillStyle = gillGrad;
  g.fillRect(0, splitY, S, S - splitY);
  const gillCount = 48;
  for (let i = 0; i < gillCount; i++) {
    const x = (i / gillCount) * S;
    g.fillStyle = i % 2 === 0 ? 'rgba(132,98,66,0.28)' : 'rgba(255,248,228,0.24)';
    g.beginPath(); g.moveTo(x, splitY);
    g.lineTo(x + S / gillCount * .42, splitY);
    g.lineTo(x + S / gillCount * .12, S);
    g.closePath(); g.fill();
  }
  // Subtle warm bioluminescent tint under the gills at night
  const egGill = eg.createLinearGradient(0, splitY, 0, S);
  egGill.addColorStop(0, 'rgba(240,215,160,0.28)');
  egGill.addColorStop(1, 'rgba(200,175,120,0.08)');
  eg.fillStyle = egGill;
  eg.fillRect(0, splitY, S, S - splitY);

  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = T.RepeatWrapping;
  map.wrapT = T.ClampToEdgeWrapping;
  const emissiveMap = new T.CanvasTexture(ec);
  emissiveMap.colorSpace = T.SRGBColorSpace;
  emissiveMap.wrapS = T.RepeatWrapping;
  emissiveMap.wrapT = T.ClampToEdgeWrapping;
  return {map, emissiveMap};
}

/**
 * Windmill playground; all moving decoration is excluded from the static bake.
 */
export const park: ZoneBuilder = z => {
  const {T} = z, root = new T.Group();
  // Batch repeated parts by geometry/material, including benches, masonry and ladders.
  type Part = [number, number, number, number, number, number, number?, number?, number?];
  const batch = (name: string, geometry: any, color: number, parts: Part[], parent = root) => {
    const m = new T.InstancedMesh(geometry, nativeBuildingMaterial(z, name, color), parts.length), dummy = new T.Object3D(), shade = new T.Color();
    m.name = name;
    parts.forEach(([x, y, zz, sx, sy, sz, rx = 0, rz = 0, ry = 0], i) => {
      dummy.position.set(x, y, zz); dummy.scale.set(sx, sy, sz); dummy.rotation.set(rx, ry, rz);
      dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
      m.setColorAt(i, shade.setScalar(.95 + z.rand() * .1));
    });
    m.castShadow = m.receiveShadow = true; parent.add(m); return m;
  };
  const box = new T.BoxGeometry(1, 1, 1);
  root.add(signpost(z, 16, 34, Math.PI, '风车公园'));

  const towerY = z.ground(20, 64);
  const mushroomSites = [[-18, 40, .65], [-18, 49, .9], [-12, 44, 1.15], [-6, 48, 1.4], [-3, 55, .8]];
  const sightseeingLaunchSpeed = 23.5 * Math.sqrt(3);
  const capProfile = (r: number) => {
    const pts = [[0,-.105],[.28,-.14],[.47,-.151],[.64,-.158],[.79,-.153],
      [.91,-.132],[.977,-.093],[1,-.03],[.991,.025]]
      .map(([radius,y]) => new T.Vector2(r * radius, y));
    for (let i = 1; i <= 14; i++) {
      const angle = (1 - i / 14) * Math.PI * .49;
      pts.push(new T.Vector2(Math.max(.001, Math.sin(angle) * r), Math.cos(angle) * r * .40));
    }
    const geo = new T.LatheGeometry(pts, 56);
    const positions = geo.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
      const weight = (Math.hypot(x, z) / r) ** 3;
      const around = Math.atan2(x, z);
      const scallop = .012 * Math.cos(around * 9) + .008 * Math.sin(around * 3);
      positions.setXYZ(i, x * (1 + scallop * weight), y + scallop * weight, z * (1 + scallop * weight));
    }
    geo.computeVertexNormals();
    return geo;
  };
  // Curved mushroom stem with gently flared base and delicate annulus collar (bottom-to-top Y increasing!)
  const stemProfile = () => {
    const pts = [
      new T.Vector2(0.001, 0.0),
      new T.Vector2(0.62, 0.0), new T.Vector2(0.62, .10), new T.Vector2(.56,.20),
      new T.Vector2(0.48, 0.34), new T.Vector2(0.39, 0.54), new T.Vector2(.39,.65),
      new T.Vector2(.46,.72), new T.Vector2(.49,.77), new T.Vector2(.46,.81),
      new T.Vector2(.38,.85), new T.Vector2(.36,.97), new T.Vector2(.38,1.07),
    ];
    const geo = new T.LatheGeometry(pts, 32);
    const p = geo.attributes.position, colors: number[] = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), angle = Math.atan2(x,z);
      const fiber = .035 * Math.sin(angle * 12 + 1.7 * y);
      const shade = .70 + .28 * Math.min(1,y * 2.1) + fiber;
      p.setXYZ(i, x * (1 + fiber) + .085 * Math.sin(y * Math.PI), y, z * (1 + fiber));
      colors.push(shade, shade * (.84 + .16 * y), shade * (.76 + .22 * y));
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(colors,3));
    geo.computeVertexNormals();
    return geo;
  };
  const sharedCapGeo = capProfile(1.38);
  const sharedStemGeo = stemProfile();
  const capPalettes: [string, string, string, string][] = [
    ['#e56c58', '#d45142', '#a8342a', '#fff6e2'], // coral fairy red
    ['#f0bc58', '#dfa03c', '#b47422', '#fff9e6'], // honey amber gold
    ['#5db9b0', '#3f9b95', '#2a7272', '#ecfff9'], // celadon seafoam
    ['#86c466', '#62a44c', '#3d7936', '#f7ffe8'], // meadow moss green
    ['#b388d4', '#8d64b8', '#63418c', '#faf0ff'], // twilight lavender
  ];
  const stems: Part[] = [];
  const mushrooms = mushroomSites.map(([x, zz, h], i) => {
    const y = z.ground(x, zz), radius = 1.38;
    stems.push([x, y - .14, zz, .92, h + .14, .92]);
    const [topHex, midHex, rimHex, spotHex] = capPalettes[i % capPalettes.length];
    const tex = makeMushroomTextures(T, topHex, midHex, rimHex, spotHex);
    const capMat = z.toon(0xffffff, {
      noCache: true,
      roughness: 0.68,
      metalness: 0.02,
      ...(tex.map ? {map: tex.map} : {}),
    });
    if (tex.emissiveMap) {
      capMat.emissive = new T.Color(0xffe9be);
      capMat.emissiveMap = tex.emissiveMap;
      capMat.emissiveIntensity = 0.16;
      capMat.needsUpdate = true;
    }
    const cap = new T.Mesh(sharedCapGeo, capMat);
    cap.name = `bounce-mushroom-cap-${i}`;
    cap.position.set(x, y + h, zz);
    cap.castShadow = cap.receiveShadow = true;
    root.add(cap);
    return {x, z: zz, top: y + h + radius * 0.40, radius, cap, pulse: 0};
  });
  const stemBatch = batch('mushroom-stems', sharedStemGeo, 0xf6e6c8, stems);
  stemBatch.material = stemBatch.material.clone();
  stemBatch.material.vertexColors = true;

  // A solid ramp and closely spaced climbable ladder rungs.
  const zoneBoxes: Box[] = [];
  const sy = z.ground(19, 44), slideParts: Part[] = [[19, sy + 2, 44, 2, .2, 1.5], [18.3, sy + 1, 44, .15, 2, .15], [19.7, sy + 1, 44, .15, 2, .15]];
  for (let i = 0; i < 8; i++) slideParts.push([19, sy + .15 + i * .25, 43.3, 1.4, .12, .24]);
  const slideMesh = batch('slide-ladder-platform', box, 0xe4bc76, slideParts);
  slideMesh.userData.skipHeightBake = true;
  zoneBoxes.push(
    {name: 'park-slide-deck', min: [18, sy + 1.9, 43.25], max: [20, sy + 2.1, 44.75], camera: false,
      ladder:{x:19,z:43.18,out:-1,halfWidth:.62,bottom:z.ground(19,42.92),top:sy+2.1,landingZ:43.68}},
    {name: 'park-slide-post-l', min: [18.22, sy, 43.92], max: [18.38, sy + 2, 44.08], camera: true},
    {name: 'park-slide-post-r', min: [19.62, sy, 43.92], max: [19.78, sy + 2, 44.08], camera: true},
  );
  for (let i = 0; i < 8; i++) {
    const ry = sy + .15 + i * .25;
    zoneBoxes.push({name: `park-slide-rung-${i}`, min: [18.3, ry - .06, 43.18], max: [19.7, ry + .06, 43.42], camera: false});
  }
  const endY = z.ground(19, 49) + .12, drop = sy + 2 - endY, slope = Math.atan2(drop, 4.3);
  batch('slide-walkable-ramp', box, 0x82a296, [[19, (sy + 2 + endY) / 2, 46.85, 1.5, .16, Math.hypot(4.3, drop), slope]]);

  // Relocated handcrafted timber swing set on open meadow lawn (-9.5, 70.0), well clear of the stone path!
  // Entire assembly sets skipHeightBake=true so the overhead beam NEVER creates a 2.5D solid airwall over the seat.
  const swingX = -9.5, swingZ = 70.0, swingY = z.ground(swingX, swingZ);
  const swingGroup = new T.Group();
  swingGroup.name = 'park-swing-set';
  swingGroup.userData.skipHeightBake = true;
  root.add(swingGroup);

  const swingTimberMat = homeSurfaceMaterial('timber', 0x9c714c);
  const swingDarkMat = homeSurfaceMaterial('timber', 0x694b32);
  const swingStoneMat = homeSurfaceMaterial('stone', 0xa8aca2);
  const swingIronMat = z.toon(0x465258);
  const swingRopeMat = z.toon(0xe6d3a3);
  const swingSeatMat = homeSurfaceMaterial('paint', 0xdc8266);
  const swingTrimMat = homeSurfaceMaterial('paint', 0xf4dfba);

  const addSwingPart = (geo: any, mat: any, px: number, py: number, pz: number, rx = 0, ry = 0, rz = 0, parent = swingGroup) => {
    const m = new T.Mesh(geo, mat);
    m.position.set(px, py, pz);
    m.rotation.set(rx, ry, rz);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // Stone footings, tapered A-frame timber legs, cross-braces, decorative ridge beam & iron shackles
  const legGeo = new T.CylinderGeometry(0.085, 0.115, 3.55, 10);
  const footingGeo = new T.CylinderGeometry(0.18, 0.24, 0.28, 8);
  const braceGeo = new T.CylinderGeometry(0.06, 0.06, 1.85, 8);
  for (const dx of [-2.05, 2.05]) {
    for (const side of [-1, 1]) {
      const fz = swingZ + side * 1.12;
      const fy = z.ground(swingX + dx, fz);
      addSwingPart(footingGeo, swingStoneMat, swingX + dx, fy + 0.12, fz);
      addSwingPart(legGeo, swingTimberMat, swingX + dx, swingY + 1.62, swingZ + side * 0.58, side * 0.32);
    }
    // Side A-frame cross-brace + iron collar cap at apex
    addSwingPart(braceGeo, swingDarkMat, swingX + dx, swingY + 1.35, swingZ, Math.PI / 2);
    addSwingPart(new T.BoxGeometry(0.26, 0.26, 0.34), swingIronMat, swingX + dx, swingY + 3.22, swingZ);
  }
  // Sturdy rounded overhead top beam with carved finials
  addSwingPart(new T.CylinderGeometry(0.125, 0.125, 4.95, 12), swingTimberMat, swingX, swingY + 3.22, swingZ, 0, 0, Math.PI / 2);
  for (const endX of [-2.52, 2.52]) {
    addSwingPart(new T.SphereGeometry(0.145, 12, 10), swingDarkMat, swingX + endX, swingY + 3.22, swingZ);
  }
  for (const rx of [-0.72, 0.72]) {
    addSwingPart(new T.TorusGeometry(0.14, 0.028, 8, 16), swingIronMat, swingX + rx, swingY + 3.22, swingZ, 0, Math.PI / 2, 0);
  }

  // Animated pendulum pivot hanging from top beam (swings interactively when slime hops on!)
  const swingPivot = new T.Group();
  swingPivot.name = 'park-swing-pivot';
  swingPivot.position.set(swingX, swingY + 3.22, swingZ);
  swingGroup.add(swingPivot);

  const ropeLen = 2.38;
  const ropeGeo = new T.CylinderGeometry(0.026, 0.026, ropeLen, 8);
  const knotGeo = new T.TorusGeometry(0.042, 0.016, 6, 12);
  for (const rx of [-0.72, 0.72]) {
    addSwingPart(ropeGeo, swingRopeMat, rx, -ropeLen * 0.5, 0, 0, 0, 0, swingPivot);
    addSwingPart(knotGeo, swingIronMat, rx, -ropeLen + 0.06, 0, Math.PI / 2, 0, 0, swingPivot);
    addSwingPart(knotGeo, swingRopeMat, rx, -ropeLen - 0.04, 0, Math.PI / 2, 0, 0, swingPivot);
  }
  // Contoured wooden plank seat with chamfered edge trim & underside support battens
  addSwingPart(new T.BoxGeometry(1.66, 0.11, 0.66), swingSeatMat, 0, -ropeLen, 0, 0, 0, 0, swingPivot);
  addSwingPart(new T.BoxGeometry(1.72, 0.045, 0.72), swingTrimMat, 0, -ropeLen + 0.045, 0, 0, 0, 0, swingPivot);
  for (const bx of [-0.62, 0.62]) {
    addSwingPart(new T.BoxGeometry(0.12, 0.08, 0.58), swingDarkMat, bx, -ropeLen - 0.08, 0, 0, 0, 0, swingPivot);
  }

  // Clean open-air 3D OBB colliders: side legs + overhead beam + walkable seat (zero airwall inside!)
  for (const dx of [-2.05, 2.05]) {
    for (const side of [-1, 1]) {
      zoneBoxes.push({
        name: `park-swing-leg-${dx > 0 ? 'r' : 'l'}-${side > 0 ? 'f' : 'b'}`,
        min: [swingX + dx - 0.13, swingY, swingZ + side * 0.85 - 0.14],
        max: [swingX + dx + 0.13, swingY + 3.2, swingZ + side * 0.85 + 0.14],
        camera: true,
      });
    }
  }
  const pivotY = swingY + 3.22;
  const seatRadius = ropeLen - 0.0675; // distance from top beam pivot to top surface of seat plank
  const swingSeatBox: Box = {
    name: 'park-swing-seat',
    min: [swingX - 0.84, pivotY - seatRadius - 0.18, swingZ - 0.38],
    max: [swingX + 0.84, pivotY - seatRadius, swingZ + 0.38],
    camera: false,
  };
  zoneBoxes.push(
    {name: 'park-swing-beam', min: [swingX - 2.45, swingY + 3.08, swingZ - 0.15], max: [swingX + 2.45, swingY + 3.36, swingZ + 0.15], camera: true},
    swingSeatBox,
  );

  const lampParts: Part[] = [];
  // Preserve the scenery seed after replacing the original bench instances.
  for(let i=0;i<32;i++)z.rand();
  for (const [x, zz] of parkPosts) {
    const y = z.ground(x, zz); lampParts.push([x, y + 1.7, zz, .1, 3.4, .1]);
  }
  batch('park-lampposts', turned([[0,-.5],[2.05,-.5],[2.05,-.47],[1.72,-.46],[1.55,-.38],[1.03,-.35],[.83,.34],[1.35,.356],[1.35,.377],[.94,.39],[.94,.47],[1.65,.48],[1.65,.5],[0,.5]],18), 0x667d78, lampParts);
  // The lit heads share one batch with the courtyard lanterns. Preserve
  // the seeded sequence used by the remaining park props.
  for(let i=0;i<parkPosts.length;i++)z.rand();
  const bricks: Part[] = [], flowers: Part[] = [];
  for (const [x, zz] of [[-3, 38], [13, 72]]) {
    for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, bx = x + Math.cos(a) * 1.7, bz = zz + Math.sin(a) * 1.7; bricks.push([bx, z.ground(bx, bz) + .18, bz, .618, .36, .33,0,0,Math.PI/2-a]); }
    for (let i = 0; i < 24; i++) { const a = z.rand() * Math.PI * 2, r = Math.sqrt(z.rand()) * 1.3, fx = x + Math.cos(a) * r, fz = zz + Math.sin(a) * r; flowers.push([fx, z.ground(fx, fz), fz, 1, 1.10+.25*Math.sin(5*i), 1,0,0,a]); }
  }
  batch('flowerbed-brick-border', new RoundedBoxGeometry(1,1,1,2,.09), 0xc98d78, bricks).name = 'garden-brick-border';
  const blooms = batch('park-flowers', daisy().rotateX(.22).translate(0,.5,0), 0xffffff, flowers), tint = new T.Color();
  blooms.material=z.toon(0xffffff,{vertexColors:true,side:T.DoubleSide,noCache:true});
  const foliage=new T.InstancedMesh(cropBody('flower'),z.toon(0x428444,{vertexColors:true,side:T.DoubleSide,noCache:true}),flowers.length);
  // Match the flower density filter on every graphics preset.
  foliage.name='park-flower-stems-fx';foliage.userData.skipHeightBake=true;
  foliage.instanceMatrix.copy(blooms.instanceMatrix);root.add(foliage);
  flowers.forEach((_, i) => blooms.setColorAt(i, tint.setHex([0xf05372, 0xffae32, 0x9664dc][i % 3])));
  // Repeated furniture shares one colour-per-instance batch per surface and shape.
  type Detail = {part: Part; color: number};
  const timber: Detail[] = [], round: Detail[] = [], soft: Detail[] = [], fruit: Detail[] = [], hoops: Detail[] = [];
  const fountainStone: Detail[] = [], fountainMetal: Detail[] = [];
  const P = z.ctx.P, wood = 0x99734f, bamboo = 0xc3a36d, tile = 0x596d70;
  const add = (list: Detail[], color: number, ...part: Part) => list.push({part, color});
  const stone = (x: number, y: number, zz: number, sx: number, sy: number, sz: number) => add(timber, P.concrete, x, y, zz, sx, sy, sz);
  // Grounded stone terrace foundation + plank landing and railings seated solidly on the flat windmill plateau.
  stone(20, towerY - .26, 62.6, 4.9, .62, 4.4);
  for (let i = 0; i < 12; i++) add(timber, wood, 17.8 + i * .4, towerY + .10, 61.4, .38, .18, 2.2);
  for (const x of [17.8, 22.2]) for (const zz of [60.5, 61.4, 62.3]) {
    const bottom = Math.min(z.ground(x, zz), towerY - .15);
    add(timber, wood, x, (bottom + towerY + 1.1) / 2, zz, .18, towerY + 1.1 - bottom, .18);
    stone(x, towerY + .06, zz, .38, .12, .38);
  }
  for (const x of [17.8, 22.2]) for (const h of [.6, 1.05]) add(timber, wood, x, towerY + h, 61.4, .16, .16, 2);
  for (const x of [18.4, 21.6]) for (const h of [.6, 1.05]) add(timber, wood, x, towerY + h, 60.5, 1.2, .16, .16);

  for (let i = 0; i < WINDMILL_STAIRS.count; i++) {
    const {z: zz, top, depth} = windmillStep(i);
    for (const dx of [-.48, .48]) {
      const x = WINDMILL_STAIRS.x + dx;
      const thickness = Math.max(.36, top - z.ground(x, zz - depth / 2) + .12);
      stone(x, top - thickness / 2, zz, .94, thickness, depth - .004);
    }
  }
  // Patchwork rubber tiles sit flush on open meadow grass under the slide and relocated swing set.
  const playAreas = [[19, 46, 6, 8], [swingX, swingZ, 5, 5]];
  for (const [cx, cz, width, depth] of playAreas) for (let ix = 0; ix < width; ix++) for (let iz = 0; iz < depth; iz++) {
    const x = cx + ix - width / 2 + .5, zz = cz + iz - depth / 2 + .5;
    add(soft, [0xb97762, 0x7eaaa0, 0xd2b578][(Math.floor(ix / 2) + Math.floor(iz / 2)) % 3], x, z.ground(x, zz) + .025, zz, .98, .05, .98);
  }
  for (const [x, zz] of parkSeats) {
    const bx = x + 1.85, by = z.ground(bx, zz), dx = x - 1.85, dy = z.ground(dx, zz);
    stone(bx, by + .1, zz, .85, .2, .85);
    add(round, tile, bx, by + .55, zz, .32, .85, .32);
    add(round, wood, bx, by + 1, zz, .38, .12, .38);
    add(soft, 0x303b38, bx, by + .85, zz - .325, .3, .14, .02);
    for (let k = 0; k < 10; k++) {
      const a = k * Math.PI / 5;
      add(timber, wood, bx + Math.sin(a) * .33, by + .52, zz + Math.cos(a) * .33, .09, .65, .09);
    }
    // These five pieces use explicit boxes in place of a single baked height column.
    const fountainPart = (name: string, centerY: number, offsetZ: number, width: number, height: number, depth: number) => {
      zoneBoxes.push({name: `park-drinking-fountain-${x}-${zz}-${name}`,
        min:[dx-width/2, dy+centerY-height/2, zz+offsetZ-depth/2],
        max:[dx+width/2, dy+centerY+height/2, zz+offsetZ+depth/2], camera:true, climbable:false});
    };
    const stonePart = (name: string, h: number, width: number, height: number, depth: number) => {
      add(fountainStone, P.concrete, dx, dy+h, zz, width, height, depth);
      fountainPart(name, h, 0, width, height, depth);
    };
    const roundPart = (name: string, color: number, h: number, zOffset: number, rx: number, length: number, rz: number, horizontal=false) => {
      add(fountainMetal, color, dx, dy+h, zz+zOffset, rx, length, rz, horizontal ? Math.PI/2 : 0);
      fountainPart(name, h, zOffset, 2*rx, horizontal ? 2*rz : length, horizontal ? length : 2*rz);
    };
    stonePart('pedestal', .45, .45, .9, .45);
    stonePart('rim', .94, .75, .18, .65);
    roundPart('basin', 0x536b69, 1.04, 0, .26, .04, .21);
    roundPart('tap', P.concrete, 1.15, .2, .035, .35, .035);
    roundPart('spout', P.concrete, 1.3, .1, .035, .22, .035, true);
  }
  for (const [x, zz] of [[7, 35], [17, 41], [11, 49], [-1, 56], [7, 65], [-3, 77]]) stone(x, z.ground(x, zz) + .1, zz, .55, .2, .55);
  // Picnic clusters: woven bamboo baskets, handles, cups and checked cloths.
  const picnicSites = [[-23, 56], [-16, 73], [2, 43], [24, 70], [2, 60], [-23, 34]];
  for (const [x, zz] of picnicSites) {
    for (let ix = 0; ix < 6; ix++) for (let iz = 0; iz < 5; iz++) {
      const px = x + ix * .35, pz = zz + iz * .35;
      add(soft, (ix + iz) % 2 ? 0xe5d8b7 : 0x9cafa1, px, z.ground(px, pz) + .035, pz, .35, .04, .35);
    }
    const y = z.ground(x, zz);
    add(round, bamboo, x, y + .25, zz, .3, .45, .25);
    for (let k = 0; k < 5; k++) add(hoops, wood, x, y + .08 + k * .085, zz, .29, .25, .29, Math.PI / 2);
    add(hoops, bamboo, x, y + .54, zz, .28, .3, .28);
    for (const dx of [.7, 1]) add(round, 0xe8dfc8, x + dx, z.ground(x + dx, zz + .5) + .13, zz + .5, .09, .2, .09);
  }
  const outings = parkOutings(z, root, zoneBoxes, picnicSites);
  // Distributed ground dressing gives the peripheral lawns a lived-in foreground.
  for (let iz = 0; iz < 15; iz++) for (let ix = 0; ix < 19; ix++) {
    const x = -28 + ix * 3 + z.rand(), zz = 32 + iz * 3 + z.rand();
    if (pathDistance(x, zz) < 2.6 || Math.hypot(x - 20, zz - 64) < 4) continue;
    for (let k = 0; k < 3; k++) {
      const px = x + k * .14, pz = zz + Math.sin(k) * .2;
      add(fruit, k === 0 ? P.gravel : 0xb6a276, px, z.ground(px, pz) + .035, pz, .08 + z.rand() * .06, .04, .07);
    }
  }
  const details = (name: string, geometry: any, items: Detail[]) => {
    const m = batch(name, geometry, 0xffffff, items.map(d => d.part)), color = new T.Color();
    items.forEach((d, i) => m.setColorAt(i, color.setHex(d.color).multiplyScalar(.95 + z.rand() * .1)));
    return m;
  };
  details('park-fountain-stone', box, fountainStone).userData.skipHeightBake = true;
  details('park-fountain-metal', new T.CylinderGeometry(1, 1, 1, 24), fountainMetal).userData.skipHeightBake = true;
  details('park-solid-wood-stone', box, timber.filter(d => d.color !== P.concrete && d.color !== tile));
  details('park-stairs-stone', box, timber.filter(d => d.color === P.concrete));
  details('park-solid-bamboo-metal', new T.CylinderGeometry(1, 1, 1, 24), round);
  details('park-cloth-fx', box, soft);
  details('park-pebbles-fx', riverStone(1), fruit);
  details('park-basket-handles-wheels', new T.TorusGeometry(1, .1, 8, 24), hoops);
  // The former stalls consumed two tint samples for each of 116 parts.
  for(let i=0;i<232;i++)z.rand();
  const spots: [number, number, number][] = [];
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * Math.PI * 2, r = 19 + z.rand() * 4, x = Math.cos(a) * r * 1.3, zz = 55 + Math.sin(a) * r;
    if ((x<1 || x>15 || zz>43) && pathDistance(x, zz) > 3 && x > -29 && x < 29 && Math.hypot(x - 20, zz - 64) > 5 && mushroomSites.every(p => Math.hypot(x - p[0], zz - p[1]) > 3)) spots.push([x, zz, .8 + z.rand() * .5]);
  }
  const parkNativeTrees = getNativeTreeSpots('park');
  root.add(trees(z, spots, [0x5db84d, 0x78cb54, 0x4aa85c]));
  root.add(createChunkedGrassISM(z, 5000, {min: [-30, 30], max: [31, 80]}, (x, zz) => !!gardenRoads.typeAt(x, zz) || pathDistance(x, zz) < 2.45
    || playAreas.some(([cx, cz, w, d]) => Math.abs(x - cx) < w / 2 + .32 && Math.abs(zz - cz) < d / 2 + .32)
    || (Math.abs(x - 20) < 1.35 && zz > 53 && zz < 63)
    || Math.hypot(x + 18.5, zz - 65.0) < 2.65
    || spots.some(([tx, tz, ts]) => Math.hypot(x - tx, zz - tz) < Math.max(0.80, ts * 0.58 + 0.38))
    || parkNativeTrees.some(([tx, tz, r]) => Math.hypot(x - tx, zz - tz) < r)
    || mushroomSites.some(([mx, mz]) => Math.hypot(x - mx, zz - mz) < 1.05)
    || picnicSites.some(([px, pz]) => x > px - .35 && x < px + 2.1 && zz > pz - .35 && zz < pz + 1.9),
    undefined, {flowerSites: [[5.6,34], [15.6,34]]}));
  const homes: [number, number][] = [[-10, 45], [8, 50], [-18, 66], [24, 44], [-4, 72], [14, 72]];
  const updateCritters = critterField(z, root, 'park', homes);
  let swingAngle = 0, swingVel = 0, ridingSwing = false, swingRideTime = 0, swingStarted = false, lastBoxAngle = 0;
  let seatLocalX = 0, dismountCooldown = 0, moveHoldTime = 0, moveReleasedSinceMount = false;
  const sharedSwing:import('../home/people/swing').CompanionSwing={
    rider:null,seat:[swingX,pivotY-seatRadius,swingZ],angle:0,reach:true,
    pump:()=>{if(sharedSwing.rider && sharedSwing.reach)swingVel=Math.max(-1.65,swingVel-.65);},
    reset:()=>{ridingSwing=false;swingRideTime=0;swingStarted=false;dismountCooldown=.8;sharedSwing.rider=null;}
  };
  z.ctx.companionSwing=sharedSwing;
  const life = plazaLife(z, root, [4.2, 36.8], [19.5, 33.5], zoneBoxes);

  // 3 Aerial wind-chime rings arcing ahead of the swing for pump-and-launch gliding play!
  const swingRingsGroup = new T.Group();
  swingRingsGroup.name = 'park-swing-rings-fx';
  root.add(swingRingsGroup);
  const ringGeo = new T.TorusGeometry(1.18, 0.085, 8, 28);
  const swingRingSpecs: [number, number, number][] = [
    [swingX, swingY + 3.8, swingZ - 6.0],
    [swingX, swingY + 5.6, swingZ - 11.2],
    [swingX, swingY + 7.2, swingZ - 16.5],
  ];
  const swingRings = swingRingSpecs.map(([rx, ry, rz], idx) => {
    const mat = new T.MeshStandardMaterial({
      color: idx === 2 ? 0xffd25a : 0x72e8cf,
      emissive: idx === 2 ? 0xffa826 : 0x2ec4b6,
      emissiveIntensity: 0.65,
      roughness: 0.28,
    });
    const m = new T.Mesh(ringGeo, mat);
    m.position.set(rx, ry, rz);
    m.userData.walkThrough = true;
    swingRingsGroup.add(m);
    return {x: rx, y: ry, z: rz, mesh: m, mat, hit: false, cool: 0};
  });
  let swingFlightActive = 0, swingRingsCleared = 0;

  // Bounce mushroom chain state (slam / C-squash boosts higher, chaining 3+ unique mushrooms pays rewards)
  let mushroomChain = 0, lastMushroom = -1, groundResetTimer = 0;

  return {root, boxes: zoneBoxes, update: (t, dt, player) => {
    outings(t, dt, player);
    life(t, dt, player);
    updateCritters(t, dt, player);
    const step = Math.max(0, dt);
    const sdt = Math.min(step, 0.05);
    if (dismountCooldown > 0) dismountCooldown = Math.max(0, dismountCooldown - sdt);
    const [x, y, zz] = player.position;
    const prevSeatZ = swingZ - seatRadius * Math.sin(swingAngle);
    const prevSeatTopY = pivotY - seatRadius * Math.cos(swingAngle);
    const activeMove = !!player.hasMoveInput;
    const activeJump = player.velocity[1] > 1.2;
    const activeDash = !!player.isDashing;
    const dayKey = z.dayKey?.() ?? new Date().toISOString().slice(0, 10);

    if (!ridingSwing) {
      const canMount = sharedSwing.rider!=='partner' && dismountCooldown <= 0 && !player.clinging && !activeJump && !activeDash
        && Math.abs(x - swingX) < 0.84
        && Math.abs(zz - prevSeatZ) < 0.46
        && y >= prevSeatTopY - 0.24 && y <= prevSeatTopY + 0.28;
      if (canMount || sharedSwing.rider==='player') {
        ridingSwing = true;
        seatLocalX = Math.max(-0.52, Math.min(0.52, x - swingX));
        swingRideTime = 0;
        swingStarted = false;
        moveHoldTime = 0;
        moveReleasedSinceMount = !activeMove;
        player.mood('Happy', 0.6);
        player.toast(tx(L('荡起秋千！经过最低点时按住 C 蓄力越荡越高，最高点按空格弹射穿风铃环！', 'Swing mounted! Hold C near the bottom to pump higher, press Space at the peak to launch through the chime rings!')), 3600);
      }
    } else {
      let wantDismount = activeJump || activeDash || player.clinging;
      if (!wantDismount) {
        if (activeMove) {
          moveHoldTime += sdt;
          if (moveReleasedSinceMount || moveHoldTime >= 0.22) wantDismount = true;
        } else {
          moveReleasedSinceMount = true;
          moveHoldTime = 0;
        }
      }
      if (wantDismount && sharedSwing.rider!=='player') {
        ridingSwing = false;
        dismountCooldown = 0.45;
        swingRideTime = 0;
        swingStarted = false;
        player.clearRide?.();
        if (activeJump && Math.abs(swingVel) > 0.35) {
          const ampBoost = 1 + Math.min(0.65, Math.abs(swingAngle) * 0.6);
          const tangZ = -swingVel * seatRadius * Math.cos(swingAngle) * 1.45 * ampBoost;
          const tangY = Math.abs(swingVel) * seatRadius * Math.sin(Math.abs(swingAngle)) * 0.72;
          player.launch([player.velocity[0], Math.max(player.velocity[1], 8.2 * ampBoost) + tangY, player.velocity[2] + tangZ]);
          swingFlightActive = 8.0;
          swingRingsCleared = 0;
          for (const r of swingRings) r.hit = false;
          player.mood('Happy', 1.2);
        }
      }
    }

    if (ridingSwing && sharedSwing.rider!=='player') {
      swingRideTime += sdt;
      const omega2 = 9.8 / ropeLen;
      if (swingRideTime < 1.0) {
        const acc = -omega2 * Math.sin(swingAngle) - 5.0 * swingVel;
        swingVel += acc * sdt;
        swingAngle = Math.max(-1.22, Math.min(1.22, swingAngle + swingVel * sdt));
      } else {
        if (!swingStarted) {
          swingStarted = true;
          if (Math.abs(swingVel) < 0.6) swingVel = -1.35;
          player.mood('Happy', 1.0);
        }
        // Player holds C (spread) through bottom arc to actively pump higher (up to 70 deg),
        // while keeping a gentle baseline sway (~24 deg) when relaxing hands-free!
        const pumping = player.spread > 0.35;
        const nearBottom = Math.abs(swingAngle) < 0.55;
        const energy = 0.5 * swingVel * swingVel + omega2 * (1 - Math.cos(swingAngle));
        const baseEnergy = omega2 * (1 - Math.cos(0.42));
        const drive = pumping
          ? (nearBottom ? 3.25 : 0.95) * Math.tanh(swingVel * 3.0 || -1)
          : (energy < baseEnergy ? 1.15 : -0.32) * Math.tanh(swingVel * 2.4);
        const acc = -omega2 * Math.sin(swingAngle) - 0.11 * swingVel + drive;
        swingVel += acc * sdt;
        swingAngle = Math.max(-1.22, Math.min(1.22, swingAngle + swingVel * sdt));
      }
    } else if(sharedSwing.rider){
      swingVel+=(-(9.8/ropeLen)*Math.sin(swingAngle)-.21*swingVel)*sdt;
      swingAngle=Math.max(-1.22,Math.min(1.22,swingAngle+swingVel*sdt));
    } else {
      const breeze = Math.sin(t * 1.35) * 0.04;
      const acc = -(9.8 / ropeLen) * Math.sin(swingAngle) - 0.85 * swingVel + breeze;
      swingVel += acc * sdt;
      swingAngle = Math.max(-1.22, Math.min(1.22, swingAngle + swingVel * sdt));
    }

    // Update aerial swing chime rings
    if (swingFlightActive > 0) {
      swingFlightActive = Math.max(0, swingFlightActive - sdt);
      if (player.grounded && swingFlightActive < 7.6) swingFlightActive = 0;
    }
    for (let i = 0; i < swingRings.length; i++) {
      const r = swingRings[i];
      r.cool = Math.max(0, r.cool - sdt);
      r.mesh.rotation.z = t * (0.9 + i * 0.25);
      r.mesh.scale.setScalar(r.cool > 0 ? 1.28 : 1 + Math.sin(t * 2.2 + i) * 0.04);
      r.mat.emissiveIntensity = r.hit ? 1.45 : 0.65;
      if (r.cool <= 0 && !r.hit && Math.hypot(x - r.x, y + 0.3 - r.y, zz - r.z) < 1.65) {
        r.hit = true; r.cool = 2.0;
        swingRingsCleared++;
        playCue('shell');
        player.mood('Happy', 1.4);
        const dailyKey = 'park-swing-rings-' + dayKey;
        const cap = z.life.records[dailyKey] ?? 0;
        const reward = swingRingsCleared === 3 ? 10 : swingRingsCleared === 2 ? 6 : 4;
        let bonusNote = '';
        if (cap < 6) {
          z.life.records[dailyKey] = cap + 1;
          changeShells(z.life, reward, 'earn', 'sport');
          addHomeXp(z.life, 6);
          bonusNote = ` +${reward}🐚`;
        }
        z.life.records['park-swing-best'] = Math.max(z.life.records['park-swing-best'] ?? 0, swingRingsCleared);
        z.save();
        player.toast(tx(L(
          `🎐 穿过第 ${swingRingsCleared}/3 道风铃环！${swingRingsCleared === 3 ? '完美飞跃！' : ''}${bonusNote}`,
          `🎐 Chime Ring ${swingRingsCleared}/3 cleared!${swingRingsCleared === 3 ? ' Perfect flight!' : ''}${bonusNote}`,
        )), 2600);
      }
    }

    const nextSeatZ = swingZ - seatRadius * Math.sin(swingAngle);
    const nextSeatTopY = pivotY - seatRadius * Math.cos(swingAngle);
    sharedSwing.seat=[swingX,nextSeatTopY,nextSeatZ];sharedSwing.angle=swingAngle;sharedSwing.reach=swingAngle>=-.13&&swingVel<.55;
    const seatNormal: [number, number, number] = [0, Math.cos(swingAngle), Math.sin(swingAngle)];
    swingPivot.rotation.x = swingAngle;
    swingSeatBox.min[1] = nextSeatTopY - 0.18;
    swingSeatBox.max[1] = nextSeatTopY;
    swingSeatBox.min[2] = nextSeatZ - 0.38;
    swingSeatBox.max[2] = nextSeatZ + 0.38;
    if (Math.abs(swingAngle - lastBoxAngle) > 0.0015) {
      lastBoxAngle = swingAngle;
      player.refreshBoxes?.();
    }
    if (ridingSwing) {
      const seatPos: [number, number, number] = [swingX + seatLocalX, nextSeatTopY, nextSeatZ];
      const plane = {point: [swingX, nextSeatTopY, nextSeatZ] as [number, number, number], normal: seatNormal};
      if (player.seatAt) player.seatAt(seatPos, plane);
      else player.carry?.([seatPos[0] - x, nextSeatTopY - prevSeatTopY, nextSeatZ - prevSeatZ], nextSeatTopY);
    }

    // Track mushroom bounce chain reset when walking on ground
    if (player.grounded && mushrooms.every(m => Math.hypot(x - m.x, zz - m.z) > m.radius + 0.45)) {
      groundResetTimer += sdt;
      if (groundResetTimer > 0.25) { mushroomChain = 0; lastMushroom = -1; }
    } else {
      groundResetTimer = 0;
    }

    for (let i = 0; i < mushrooms.length; i++) {
      const m = mushrooms[i];
      m.pulse = Math.max(0, m.pulse - step);
      if (m.pulse === 0 && y >= m.top - .35 && y <= m.top + .55 && Math.hypot(x - m.x, zz - m.z) <= m.radius + .15 && player.velocity[1] <= .8) {
        const superSlam = player.spread > 0.25 || player.velocity[1] < -6.5;
        const speedMul = superSlam ? 1.28 : 1.0;
        player.launch([player.velocity[0] * 1.12, sightseeingLaunchSpeed * speedMul, player.velocity[2] * 1.12]);
        player.mood('Happy', 1.4); m.pulse = .30;
        if (i !== lastMushroom) {
          mushroomChain++;
          lastMushroom = i;
          if (mushroomChain >= 2) {
            playCue('shell');
            z.life.records['park-bounce-best'] = Math.max(z.life.records['park-bounce-best'] ?? 0, mushroomChain);
            let rewardMsg = '';
            if (mushroomChain === 3 || mushroomChain === 5) {
              const bKey = 'park-bounce-daily-' + dayKey;
              const bCount = z.life.records[bKey] ?? 0;
              if (bCount < 3) {
                const gain = mushroomChain >= 5 ? 10 : 5;
                z.life.records[bKey] = bCount + 1;
                changeShells(z.life, gain, 'earn', 'sport');
                addHomeXp(z.life, 6);
                rewardMsg = ` +${gain}🐚`;
              }
            }
            z.save();
            player.toast(tx(L(
              `🍄 ${superSlam ? '软体蓄压超级弹跳 · ' : ''}蘑菇连跳 ${mushroomChain}×！${rewardMsg}`,
              `🍄 ${superSlam ? 'Squash Super-Bounce · ' : ''}Mushroom Chain ${mushroomChain}×!${rewardMsg}`,
            )), 2200);
          } else if (superSlam) {
            player.toast(tx(L('🍄 软体蓄压超级弹射！空中可连跳其他蘑菇', '🍄 Squash Super-Bounce! Chain onto another mushroom!')), 2000);
          }
        }
      }
      const squash = Math.sin(Math.PI * m.pulse / .30);
      m.cap.scale.set(1 + .18 * squash, 1 - .42 * squash, 1 + .18 * squash);
    }
  }};
};
