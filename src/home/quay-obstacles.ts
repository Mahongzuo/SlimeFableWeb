import type { Box } from '../slime/types';
import { inland } from '../world/map';
import { BUILD_ITEMS, propCollisionParts } from './build-catalog';
import { planters, screens } from './garden-borders';
import { quayPavilion } from './layout';

/** Quay trees and bamboo. Width is the same target span used by the mesh. */
export const quayPlants = [
  ['nature-willow', -0.4, 25.5, 4.5],
  ['nature-bamboo', 0.7, 30.3, 2.2],
  ['nature-willow', 2.2, 11.3, 4.6],
  ['nature-willow', 24.8, 12.2, 5.0],
  ['nature-bamboo', 25.4, 17.2, 3.3],
  ['nature-bamboo', 25.4, 23.3, 3.6],
  ['nature-willow', 24.7, 28.8, 4.5],
  ['waterside-shore-stones', -9, 9.5, 2.1],
  ['waterside-reeds', -8.4, 9.1, 1.25],
] as const;

/** Collision shared by the quay meshes and the anchor placer. */
export function quayCollisionBoxes(): Box[] {
  const boxes: Box[] = [];
  screens.forEach(([x, z, yaw, length], wallIdx) => {
    const w = length + 0.16, d = 0.36;
    boxes.push({ name: `quay-wall-${wallIdx}`, min: [x - w / 2, 0, z - d / 2], max: [x + w / 2, 1.98, z + d / 2], yaw, camera: true });
  });
  planters.forEach(([x, z, width, depth], idx) => {
    boxes.push({ name: `quay-planter-${idx}-curb`, min: [x - width / 2, 0, z - depth / 2], max: [x + width / 2, 0.36, z + depth / 2], camera: false });
    boxes.push({
      name: `quay-planter-${idx}-soil`,
      min: [x - (width - 0.12) / 2, 0.36, z - (depth - 0.12) / 2],
      max: [x + (width - 0.12) / 2, 0.46, z + (depth - 0.12) / 2],
      camera: false,
    });
  });
  const pavDef = BUILD_ITEMS['pack-pavilion'];
  if (pavDef?.solid) {
    boxes.push(...propCollisionParts({
      id: 'quay-pavilion', itemId: 'pack-pavilion',
      x: quayPavilion.x, y: 0, z: quayPavilion.z, yaw: 0,
      scale: quayPavilion.width / Math.max(pavDef.width, pavDef.depth),
    }));
  }
  for (const [id, x, z, width] of quayPlants) {
    const def = BUILD_ITEMS[id];
    if (!def?.solid) continue;
    boxes.push(...propCollisionParts({
      id: 'quay-' + x + '-' + z, itemId: id,
      x, y: Math.max(-0.49, inland(x, z)), z, yaw: 0,
      scale: width / Math.max(def.width, def.depth),
    }));
  }
  return boxes;
}

/** Crowns and flower beds the crystal ring should not occupy. */
export function quayPlantPads(): { x: number; z: number; r: number }[] {
  const pads: { x: number; z: number; r: number }[] = [];
  for (const [id, x, z, width] of quayPlants) {
    if (!/willow|bamboo|ginkgo|wisteria/.test(id)) continue;
    pads.push({ x, z, r: width * (/bamboo/.test(id) ? 0.34 : 0.4) });
  }
  for (const [x, z, w, d] of planters) pads.push({ x, z, r: Math.hypot(w, d) / 2 });
  return pads;
}
