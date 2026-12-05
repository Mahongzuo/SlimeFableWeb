import {DEG, RNG, TAU, clamp, rUnit, sstep, vcross, vnorm, type Vec3} from './math';
import {MeshBuilder, type BuiltMesh, type TubePoint} from './mesh-builder';

/** Material ids written by the plant generators. */
export const PLANT_MAT = {BARK: 0, LEAF: 1, WITHE: 2} as const;

/**
 * Crown of a Home broadleaf tree, in the local frame of the shared trunk (base at y = 0, top at y = 3.05).
 * Angles in degrees, lengths in metres at instance scale 1.
 */
export interface TreeSpecies {
  /** Height on the trunk where the first and last boughs leave it. */
  fork: [number, number];
  boughs: number; spread: number; len: number; twigs: number;
  /** Random bend per segment, and how much twigs turn upward. */
  gnarl: number; lift: number;
  /** Leaf cards per twig end, their half-size, and the radius they scatter in. */
  cards: number; size: number; clump: number;
}

export const HOME_SPECIES = {
  /** 香樟：圆整饱满的伞形树冠。 */
  camphor: {fork: [2.15, 2.95], boughs: 6, spread: 52, len: 1.9, twigs: 4, gnarl: 0.55, lift: 0.16, cards: 6, size: 0.47, clump: 0.52},
  /** 银杏：枝条上举，树冠偏窄偏高。 */
  ginkgo: {fork: [2.0, 2.95], boughs: 6, spread: 36, len: 1.9, twigs: 4, gnarl: 0.35, lift: 0.3, cards: 6, size: 0.45, clump: 0.48},
  /** 枫：枝条平展，树冠宽而分层。 */
  maple: {fork: [2.2, 2.9], boughs: 5, spread: 66, len: 2.05, twigs: 5, gnarl: 0.7, lift: 0.1, cards: 6, size: 0.48, clump: 0.54},
} satisfies Record<string, TreeSpecies>;
export type HomeSpeciesId = keyof typeof HOME_SPECIES;

export interface HomeTree {
  /** Boughs and twigs (bark). */
  branches: BuiltMesh;
  /** Leaf cards, ordered so any leading share of the index buffer still covers every twig end. */
  leaves: BuiltMesh;
  /** Twig ends the leaf clusters sit on. */
  tips: Vec3[];
}

/** The shared trunk leans slightly; boughs start on its centre line. Mirrors `buildGnarledTrunkGeometry`. */
const trunkAxis = (y: number): Vec3 => { const t = y / 3.05; return [Math.sin(t * Math.PI) * 0.065, y, Math.cos(t * Math.PI * 0.8) * 0.042 * t]; };

/**
 * Skeleton tree: boughs fork from the trunk, twigs fork from the boughs, leaf clusters sit at the twig ends.
 * The same seed always yields the same tree.
 */
export function homeTree(seed: number, P: TreeSpecies): HomeTree {
  const wood = new MeshBuilder(1024), leaf = new MeshBuilder(2048), rs = RNG(seed), tips: Vec3[] = [];
  const limb = (p: Vec3, d: Vec3, len: number, rad: number, lvl: 1 | 2) => {
    const n = lvl === 1 ? 3 : 2, pts: TubePoint[] = [[p[0], p[1], p[2], rad]];
    let q = p, dir = d;
    for (let i = 1; i <= n; i++) {
      dir = vnorm([dir[0] + (rs() - 0.5) * P.gnarl, dir[1] + (rs() - 0.5) * P.gnarl * 0.5 + (lvl === 2 ? P.lift : 0.04), dir[2] + (rs() - 0.5) * P.gnarl]);
      q = [q[0] + dir[0] * len / n, q[1] + dir[1] * len / n, q[2] + dir[2] * len / n];
      pts.push([q[0], q[1], q[2], rad * (1 - 0.55 * i / n)]);
    }
    wood.mat = PLANT_MAT.BARK; wood.ao = lvl === 1 ? 0.82 : 0.62;
    wood.tube(pts, lvl === 1 ? 6 : 3, true);
    return {q, pts};
  };
  const a0 = rs() * TAU;
  for (let b = 0; b < P.boughs; b++) {
    const a = a0 + (b + rs() * 0.5) / P.boughs * TAU, sp = P.spread * (0.75 + 0.5 * rs()) * DEG;
    const d = vnorm([Math.sin(sp) * Math.cos(a), Math.cos(sp), Math.sin(sp) * Math.sin(a)]);
    // Start just inside the trunk so the joint is hidden by the bark.
    const base = trunkAxis(P.fork[0] + (P.fork[1] - P.fork[0]) * ((b * 0.618 + 0.3) % 1));
    const bo = limb(base, d, P.len * (0.8 + 0.4 * rs()), 0.085, 1);
    for (let k = 0; k < P.twigs; k++) {
      const from = bo.pts[1 + (k % 3)], ta = rs() * TAU;
      const td = vnorm([d[0] * 0.5 + Math.cos(ta) * 0.8, 0.3 + rs() * 0.5, d[2] * 0.5 + Math.sin(ta) * 0.8]);
      const tw = limb([from[0], from[1], from[2]], td, P.len * 0.5 * (0.7 + 0.6 * rs()), 0.032, 2);
      tips.push(tw.q, [tw.pts[1][0], tw.pts[1][1], tw.pts[1][2]]);
    }
    tips.push(bo.q);
  }
  const ctr: Vec3 = [0, 0, 0];
  for (const t of tips) { ctr[0] += t[0] / tips.length; ctr[1] += t[1] / tips.length; ctr[2] += t[2] / tips.length; }
  let R = 0;
  for (const t of tips) R = Math.max(R, Math.hypot(t[0] - ctr[0], t[1] - ctr[1], t[2] - ctr[2]));
  R += P.clump;

  // One card: faces out of the crown, shaded with the crown's normal and darker inside, so the crown reads as a volume.
  const card = (rng: () => number, c: Vec3, scatter: number, size: number) => {
    const d = rUnit(rng), k = scatter * Math.pow(rng(), 0.4), p: Vec3 = [c[0] + d[0] * k, c[1] + d[1] * k * 0.8, c[2] + d[2] * k];
    const N = vnorm([p[0] - ctr[0], p[1] - ctr[1] + 0.35 * R, p[2] - ctr[2]]), j = rUnit(rng);
    const cn = vnorm([N[0] + j[0] * 0.8, N[1] + j[1] * 0.8, N[2] + j[2] * 0.8]);
    const rt = vnorm(vcross([0.01, 1, 0.02], cn)), up = vcross(cn, rt), s = size * (0.75 + 0.5 * rng());
    const dist = Math.hypot(p[0] - ctr[0], p[1] - ctr[1], p[2] - ctr[2]) / R;
    leaf.mat = PLANT_MAT.LEAF; leaf.ec = (rng() * 255) | 0;
    leaf.card(p, [rt[0] * s, rt[1] * s, rt[2] * s], [up[0] * s, up[1] * s, up[2] * s], N, clamp(0.54 + 0.5 * sstep(0.15, 1, dist), 0, 1));
  };
  // Two steep crossed sprays where the boughs leave the trunk: the trunk top is always inside foliage.
  const fork = trunkAxis((P.fork[0] + P.fork[1]) / 2 - 0.08);
  for (const yaw of [0.4, 0.4 + Math.PI / 2]) {
    const c = Math.cos(yaw), s = Math.sin(yaw), h = 0.6;
    leaf.mat = PLANT_MAT.LEAF; leaf.ec = 128;
    leaf.card(fork, [c * h, 0, s * h], [-s * h * 0.5, h * 0.87, c * h * 0.5], [-s * 0.6, 0.8, c * 0.6], 0.78);
  }
  // Round-robin over the twig ends. Each end has its own seed, so drawing fewer indices thins every cluster evenly.
  const rngs = tips.map((_, ti) => RNG(seed * 7919 + ti * 131 + 17));
  for (let c = 0; c < P.cards; c++) tips.forEach((t, ti) => card(rngs[ti], t, P.clump, P.size));
  return {branches: wood.build(), leaves: leaf.build(true), tips};
}

/** Footprint of the weeping willow in metres: it replaces a model of this size, whose trunk collision is kept. */
export const WILLOW_SIZE = {width: 4.5, height: 5.17, trunk: [-0.1, 0.036] as [number, number]};

/**
 * Weeping willow: a leaning trunk forks into boughs that arch over and trail curtains of withes.
 * Withe cards hang from their top edge (material WITHE); the same seed always yields the same tree.
 */
export function homeWillow(seed: number): {wood: BuiltMesh; leaves: BuiltMesh} {
  const wood = new MeshBuilder(1024), leaf = new MeshBuilder(1024), rs = RNG(seed);
  const [tx, tz] = WILLOW_SIZE.trunk, forkY = 2.55, ctr: Vec3 = [tx, 3.3, tz];
  const lean: Vec3 = [(rs() - 0.5) * 0.3, 0, (rs() - 0.5) * 0.3];
  const trunkAt = (y: number): Vec3 => { const t = y / forkY; return [tx + lean[0] * t * t + Math.sin(t * 3.1) * 0.05, y, tz + lean[2] * t * t]; };
  const trunk: TubePoint[] = [];
  for (let i = 0; i <= 6; i++) { const y = -0.25 + (forkY + 0.4) * i / 6, p = trunkAt(Math.max(0, y)); trunk.push([p[0], y, p[2], 0.27 - 0.13 * i / 6 + 0.07 * Math.pow(1 - i / 6, 4)]); }
  wood.mat = PLANT_MAT.BARK; wood.ao = 0.9; wood.tube(trunk, 8, true);

  // Each hanging spray follows a bent, twisting strip. Its shoulder bows
  // out from the branch, then gravity pulls the narrower ends down.
  const withe = (top: Vec3, length: number, outer: number) => {
    const out = vnorm([top[0]-ctr[0],0,top[2]-ctr[2]]);
    const yaw=rs()*TAU, width=.32+.13*rs(), reach=.18+.32*rs();
    leaf.mat=PLANT_MAT.WITHE;
    leaf.ec=Math.floor(rs()*255);
    const strips=rs()<.5 ? 2 : 1;
    for(let k=0;k<strips;k++){
      const phase=yaw+k*1.68;
      for(let j=0;j<=5;j++){
        const t=j/5, bow=reach*(1-Math.exp(-4*t))+.07*Math.sin(phase+5*t)*t;
        const drift=.19*t*t*Math.cos(phase)+.065*Math.sin(t*5+phase)*t;
        const angle=phase+.66*t*Math.sin(phase+1);
        const span=width*(.65+.44*Math.sin(Math.PI*t)-.21*t);
        const y=top[1]+.06-length*(k ? .82:1)*t;
        for(const side of [-1,1]){
          leaf.ea=side<0?0:255;leaf.eb=Math.round(255*t);
          leaf.v(top[0]+out[0]*bow-out[2]*drift+side*span*Math.cos(angle),
            y+side*.065*Math.sin(phase+3*t),
            top[2]+out[2]*bow+out[0]*drift+side*span*Math.sin(angle),
            out[0]+side*.27*Math.cos(angle),.64-.39*t,out[2]+side*.27*Math.sin(angle),
            clamp(.46+.43*outer+.10*t,0,1));
        }
        if(j){const n=leaf.nv-4;leaf.tri(n,n+2,n+1);leaf.tri(n+1,n+2,n+3);}
      }
    }
  };
  // A limb that rises, arches over at 62% of its length and droops; withes hang from its outer part.
  const limb = (from: Vec3, angle: number, reach: number, rise: number, rad: number, sides: number, withes: number, twigs: number) => {
    const n = 7, pts: TubePoint[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, r = reach * Math.pow(t, 0.85), k = (t - 0.62) / 0.62, a = angle + (rs() - 0.5) * 0.16 * t;
      pts.push([from[0] + Math.cos(a) * r, from[1] + rise * (1 - k * k) * (i ? 1 : 0) + (i ? (rs() - 0.5) * 0.08 : 0), from[2] + Math.sin(a) * r, rad * (1 - 0.82 * t) + 0.012]);
    }
    wood.mat = PLANT_MAT.BARK; wood.ao = sides > 4 ? 0.8 : 0.62; wood.tube(pts, sides, true);
    const at = (t: number): Vec3 => { const f = t * n, i = Math.min(n - 1, Math.floor(f)), u = f - i, p = pts[i], q = pts[i + 1]; return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u]; };
    for (let w = 0; w < withes; w++) {
      const t = 0.3 + 0.7 * (w + rs() * 0.8) / withes, top = at(Math.min(1, t));
      withe(top, Math.max(0.5, Math.min(top[1] - 1.25, (1.35 + 1.66 * rs()) * (0.49 + 0.51 * t))), t);
    }
    // Round the shoulder of each bough with overlapping broad sprays.
    // The pendant cards start inside these crowns. Both atlas tiles share
    // one draw and the original trunk footprint.
    for (let i = 0; i < 9; i++) {
      const t = .26 + .57 * ((i * .382) % 1), p = at(t);
      const a = angle + i * 2.39996, x = Math.cos(a), z = Math.sin(a);
      const size = (twigs ? .66 : .43) * (1 + .13 * Math.sin(i * 4));
      const center:Vec3 = [p[0]+x*size*.34,p[1]+size*(.12+.18*Math.cos(i)),p[2]+z*size*.34];
      const normal = vnorm([x*.65+.32*Math.cos(angle),.82,z*.65+.32*Math.sin(angle)]);
      leaf.mat = PLANT_MAT.LEAF;
      leaf.card(center,[-z*size,0,x*size],[-x*size*.4,size*.79,-z*size*.4],normal,.78+.12*Math.sin(i));
    }
    // sprays lying along the limb cover it from above
    for (const t of [0.34, 0.52, 0.7, 0.86]) {
      const p = at(t), q = at(t + 0.1), tan = vnorm([q[0] - p[0], q[1] - p[1], q[2] - p[2]]), side = vnorm(vcross([0, 1, 0], tan)), h = 0.5 + 0.2 * rs();
      leaf.mat = PLANT_MAT.LEAF; leaf.ec = (rs() * 255) | 0;
      leaf.card([p[0] + tan[0] * h * 0.6, p[1] + 0.14, p[2] + tan[2] * h * 0.6], [side[0] * 0.42, side[1] * 0.42 + (rs() - 0.5) * 0.2, side[2] * 0.42], [-tan[0] * h, -tan[1] * h + 0.12, -tan[2] * h], [tan[0] * 0.5, 0.86, tan[2] * 0.5], 0.95);
    }
    for (let k = 0; k < twigs; k++) limb(at(0.42 + 0.26 * k), angle + (k % 2 ? 1 : -1) * (0.55 + 0.3 * rs()), reach * 0.5, rise * 0.22, rad * 0.4, 3, 4, 0);
  };
  const boughs = 5, a0 = rs() * TAU;
  for (let b = 0; b < boughs; b++) {
    const from = trunkAt(forkY - 0.5 * ((b * 0.618) % 1));
    limb(from, a0 + (b + 0.5 * rs()) / boughs * TAU, 1.55 + 0.3 * rs(), 1.85 + 0.4 * rs(), 0.12, 5, 9, 2);
  }
  // crown top: a short upright limb so the fork is not bare from above
  limb(trunkAt(forkY), a0 + 1, 0.5, 2.1, 0.1, 5, 5, 0);
  // Fit the footprint of the model it replaces: squeeze the spread about the trunk and the height from the ground.
  const out = {wood: wood.build(), leaves: leaf.build(true)}, views = [out.wood, out.leaves].map(m => ({m, f: new Float32Array(m.vb)}));
  let far = 0, top = 0;
  for (const {m, f} of views) for (let i = 0; i < m.nv; i++) { far = Math.max(far, Math.abs(f[i * 5]), Math.abs(f[i * 5 + 2])); top = Math.max(top, f[i * 5 + 1]); }
  const sx = Math.min(1, (WILLOW_SIZE.width / 2 - 0.03) / far), sy = Math.min(1, (WILLOW_SIZE.height - 0.03) / top);
  for (const {m, f} of views) for (let i = 0; i < m.nv; i++) {
    f[i * 5] = tx + (f[i * 5] - tx) * sx; f[i * 5 + 2] = tz + (f[i * 5 + 2] - tz) * sx;
    if (f[i * 5 + 1] > 0) f[i * 5 + 1] *= sy;
  }
  return out;
}
