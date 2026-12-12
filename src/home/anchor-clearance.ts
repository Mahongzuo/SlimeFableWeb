import type { Box } from '../slime/types';
import { preserveHeight, preserveRects } from '../world/expansion';
import type { AnchorKind } from './anchors';
import { gardenPlantPads, gardenSolidProps } from './garden-regions';
import { plazaBoxes } from './layout';
import { houseColliders } from './ninglu-layout';
import { propCollisionParts } from './build-catalog';
import { quayCollisionBoxes, quayPlantPads } from './quay-obstacles';
import { makeBoardwalk } from './preserve-trails';

export interface PlantPad { x: number; z: number; r: number }

/** Reserve the outer lamp seats as well as the central plinth. */
export function crystalSize(kind: AnchorKind) {
  return kind === 'main' ? { r: 3.35, h: 6.65 } : { r: 1.65, h: 2.75 };
}

/** True when the crystal column intersects a solid box above the ground it stands on. */
export function crystalHitsBox(x: number, y: number, z: number, kind: AnchorKind, box: Box) {
  const { r, h } = crystalSize(kind);
  if (box.max[1] <= y + 0.16 || box.min[1] >= y + h) return false;
  const cx = (box.min[0] + box.max[0]) * 0.5;
  const cz = (box.min[2] + box.max[2]) * 0.5;
  let lx = x, lz = z;
  if (box.yaw) {
    const cos = Math.cos(box.yaw), sin = Math.sin(box.yaw);
    const dx = x - cx, dz = z - cz;
    lx = cx + dx * cos - dz * sin;
    lz = cz + dx * sin + dz * cos;
  }
  const qx = Math.max(box.min[0], Math.min(box.max[0], lx));
  const qz = Math.max(box.min[2], Math.min(box.max[2], lz));
  return (lx - qx) ** 2 + (lz - qz) ** 2 < r * r;
}

export function crystalHitsPad(x: number, z: number, kind: AnchorKind, pad: PlantPad) {
  return Math.hypot(x - pad.x, z - pad.z) < crystalSize(kind).r + pad.r;
}

export function crystalObstacle(x: number, y: number, z: number, kind: AnchorKind, boxes: Box[], pads: PlantPad[]) {
  const box = boxes.find(item => crystalHitsBox(x, y, z, kind, item));
  if (box) return box.name;
  return pads.some(pad => crystalHitsPad(x, z, kind, pad)) ? 'crown' : undefined;
}

function causewayX(center: number, z: number) {
  const t = (z - 142) * Math.PI / 20, dir = center < 0 ? -1 : 1;
  return center + dir * (3.85 * Math.sin(t) + 0.8 * Math.sin(2 * t));
}

function fenceBoxes(minX: number, maxX: number, minZ: number, maxZ: number): Box[] {
  const boxes: Box[] = [], center = (minX + maxX) / 2;
  for (const [from, to, side] of [[0.06, 0.34, -1], [0.56, 0.9, 1]] as const) {
    const count = Math.max(2, Math.round((maxZ - minZ) * (to - from) / 2.35));
    for (let i = 0; i <= count; i++) {
      const z = minZ + (maxZ - minZ) * (from + (to - from) * i / count);
      const slope = (causewayX(center, z + 0.1) - causewayX(center, z - 0.1)) / 0.2;
      const off = side * 2.02 / Math.hypot(1, slope);
      const x = causewayX(center, z) + off, zz = z - slope * off;
      const y = preserveHeight({ minX, maxX, minZ, maxZ, biome: 'trail' }, x, zz);
      boxes.push({ name: '木栏柱', min: [x - 0.12, y, zz - 0.12], max: [x + 0.12, y + 1.1, zz + 0.12], camera: true });
    }
  }
  return boxes;
}

/** Houses, quay walls, trunks and trail posts on the home island. */
export function homeAnchorObstacles(): { boxes: Box[]; pads: PlantPad[] } {
  const boxes: Box[] = [
    ...plazaBoxes(),
    ...houseColliders(),
    ...quayCollisionBoxes(),
    ...gardenSolidProps().flatMap(prop => propCollisionParts(prop)),
  ];
  for (const rect of preserveRects([])) {
    if (rect.biome === 'trail') boxes.push(...fenceBoxes(rect.minX, rect.maxX, rect.minZ, rect.maxZ));
    if (rect.biome === 'marsh' || rect.biome === 'bamboo') boxes.push(...makeBoardwalk(rect).boxes);
  }
  return { boxes, pads: [...gardenPlantPads(), ...quayPlantPads()] };
}
