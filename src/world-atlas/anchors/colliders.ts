import type { Box } from '../../slime/types';

export interface AnchorColliderSpec {
  x: number;
  y: number;
  z: number;
  kind: 'main' | 'beacon';
  approach?: number;
  name?: string;
}

export interface AnchorObstacleCircle {
  x: number;
  y: number;
  z: number;
  radius: number;
}

/**
 * Local-space collider primitives matching sculpture.ts + courts.ts.
 * Model local +Z faces the arrival/landing direction (`approach`), rotated by
 * `rotY = Math.PI / 2 - approach` in crystal.ts.
 *
 * `courts.ts` extrudes a U-shaped masonry court spanning angle `a` from `-end`
 * to `Math.PI + end` (`localX = r * cos(a)`, `localZ = -r * sin(a)`), which
 * wraps around the back AND extends forward into two front arms on both sides
 * of the open arrival corridor (`localZ > 0`).
 */
function rotateXZ(lx: number, lz: number, rotY: number): [number, number] {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  return [lx * c + lz * s, -lx * s + lz * c];
}

function makeBox(
  name: string,
  cx: number,
  cy: number,
  cz: number,
  hx: number,
  hy: number,
  hz: number,
  yaw?: number,
): Box {
  return {
    name,
    min: [cx - hx, cy - hy, cz - hz],
    max: [cx + hx, cy + hy, cz + hz],
    ...(yaw !== undefined ? { yaw } : {}),
    camera: true,
    climbable: false,
    stepUp: false,
    walkable: false,
  };
}

/**
 * Build world-space collision boxes for one teleport beacon (main or small beacon).
 * Uses oriented boxes (`yaw`) along the full U-shaped court arc (`-end .. PI + end`),
 * central plinth/core, porcelain wings, and twin lantern columns, with `stepUp: false`
 * so the slime cannot clip into low court edges on flat ground or slopes while keeping
 * the front landing corridor (`+Z` local, at 4.0m main / 2.3m beacon) completely clear.
 */
export function anchorCollisionBoxes(spec: AnchorColliderSpec): Box[] {
  const main = spec.kind === 'main';
  const scale = main ? 1 : 0.41;
  const rotY = Math.PI / 2 - (spec.approach ?? 0);
  const tag = spec.name ?? (main ? 'anchor-main' : 'anchor-beacon');
  const boxes: Box[] = [];

  // 1. Central stepped travertine plinth (radius 1.84 * scale) + soft-body visual margin (~0.18m)
  const plinthHalf = 1.66 * scale + 0.16;
  const plinthBottom = spec.y - 0.6;
  const plinthTop = spec.y + Math.max(0.68 * scale, 0.58);
  const plinthCy = (plinthBottom + plinthTop) * 0.5;
  const plinthHy = (plinthTop - plinthBottom) * 0.5;
  boxes.push(makeBox(tag + ':plinthA', spec.x, plinthCy, spec.z, plinthHalf, plinthHy, plinthHalf, rotY));
  boxes.push(makeBox(tag + ':plinthB', spec.x, plinthCy, spec.z, plinthHalf, plinthHy, plinthHalf, rotY + Math.PI / 4));

  // 2. Central enamel pedestal + crystal heart column (tall enough to block jumps)
  const coreHalf = 1.08 * scale + 0.12;
  const coreTop = (main ? 4.4 : 4.2) * scale;
  boxes.push(makeBox(tag + ':core', spec.x, spec.y + coreTop * 0.5, spec.z, coreHalf, coreTop * 0.5, coreHalf, rotY));

  // 3. Porcelain wing flanks (local x = ±1.45, z = 0)
  for (const side of [-1, 1]) {
    const [wx, wz] = rotateXZ(side * 1.45 * scale, 0, rotY);
    const wh = 0.45 * scale + 0.12;
    const h = 3.2 * scale;
    boxes.push(makeBox(tag + ':wing', spec.x + wx, spec.y + 0.55 * scale + h * 0.5, spec.z + wz, wh, h * 0.5, wh, rotY));
  }

  // 4. Twin side crystal lantern columns (local x = ±(main ? 2.5 : 2.91), z = -(main ? 0.74 : 0.67))
  const colLX = (main ? 2.5 : 2.91) * scale;
  const colLZ = -(main ? 0.74 : 0.67) * scale;
  const colHalf = (main ? 0.58 : 0.64) * scale + 0.16;
  const colHeight = (main ? 3.4 : 3.0) * scale;
  for (const side of [-1, 1]) {
    const [cx, cz] = rotateXZ(side * colLX, colLZ, rotY);
    boxes.push(
      makeBox(
        tag + ':pillar',
        spec.x + cx,
        spec.y + colHeight * 0.5 - 0.25,
        spec.z + cz,
        colHalf,
        colHeight * 0.5 + 0.25,
        colHalf,
        rotY,
      ),
    );
  }

  // 5. Full U-shaped masonry court arc from -end to PI + end (includes both front arms!)
  // The slime's soft-body visual radius (~0.44m) extends ~0.22m beyond its 0.22m physics capsule,
  // so pad the outer rim and both front tips by ~0.20m so the visible jelly meets the stone cleanly.
  const end = main ? 0.91 : 0.62;
  const tipPad = main ? 0.08 : 0.16;
  const innerR = Math.max(0.5, 1.88 * scale - 0.12);
  const outerR = (main ? 3.18 : 3.59) * scale + (main ? 0.18 : 0.21);
  const midR = (innerR + outerR) * 0.5;
  const radialHalf = (outerR - innerR) * 0.5;
  const segments = main ? 13 : 11;
  const aStart = -end - tipPad;
  const aEnd = Math.PI + end + tipPad;
  const step = (aEnd - aStart) / segments;
  const chordHalf = midR * Math.sin(step * 0.5) + 0.06;
  const courtBottom = spec.y - 0.6;
  const courtTop = spec.y + (main ? 0.74 : 0.64);
  const courtCy = (courtBottom + courtTop) * 0.5;
  const courtHy = (courtTop - courtBottom) * 0.5;

  for (let i = 0; i < segments; i++) {
    const a = aStart + (i + 0.5) * step;
    // In courts.ts (Shape rotated by -PI/2 around X): localX = r*cos(a), localZ = -r*sin(a)
    const lx = Math.cos(a) * midR;
    const lz = -Math.sin(a) * midR;
    const [wx, wz] = rotateXZ(lx, lz, rotY);
    // Outward radial unit vector in local XZ is (cos(a), -sin(a)) -> rotate to world XZ
    const [ux, uz] = rotateXZ(Math.cos(a), -Math.sin(a), rotY);
    // World.moveCapsule uses lx = ox*cos(yaw) - oz*sin(yaw), so local +X aligns with (ux, uz) at yaw = atan2(-uz, ux)
    const yaw = Math.atan2(-uz, ux);
    boxes.push(makeBox(tag + ':court' + i, spec.x + wx, courtCy, spec.z + wz, radialHalf, courtHy, chordHalf, yaw));
  }

  return boxes;
}

/**
 * 2D circular obstacle footprints for NPC & pedestrian path avoidance.
 * Covers the central plinth, twin lantern pillars, rear court, and both front U-arm tips.
 */
export function anchorObstacleCircles(spec: AnchorColliderSpec): AnchorObstacleCircle[] {
  const main = spec.kind === 'main';
  const scale = main ? 1 : 0.41;
  const rotY = Math.PI / 2 - (spec.approach ?? 0);
  const end = main ? 0.91 : 0.62;
  const midR = ((1.88 + (main ? 3.18 : 3.59)) * 0.5) * scale;
  const out: AnchorObstacleCircle[] = [
    { x: spec.x, y: spec.y, z: spec.z, radius: (main ? 2.05 : 1.05) * scale + (main ? 0 : 0.15) },
  ];
  const colLX = (main ? 2.5 : 2.91) * scale;
  const colLZ = -(main ? 0.74 : 0.67) * scale;
  for (const side of [-1, 1]) {
    const [cx, cz] = rotateXZ(side * colLX, colLZ, rotY);
    out.push({ x: spec.x + cx, y: spec.y, z: spec.z + cz, radius: main ? 0.95 : 0.55 });
  }
  // Both front U-arm tips & rear arc
  for (const a of [-end * 0.75, Math.PI * 0.5, Math.PI + end * 0.75]) {
    const [ax, az] = rotateXZ(Math.cos(a) * midR, -Math.sin(a) * midR, rotY);
    out.push({ x: spec.x + ax, y: spec.y, z: spec.z + az, radius: main ? 1.0 : 0.52 });
  }
  return out;
}
