import { prepareStream } from './render/stream-warmup';
import * as T from 'three';
import { coralGeometry, plantGeometry, reefMaterial } from './reef-art';
import { voyageNoise } from '../life/voyage';
import { SEA_LEVEL } from './layout';
import { MarineModels } from './marine-models';
import type { Box } from '../slime/types';

const tau = Math.PI * 2;
type Batch = { mesh: T.InstancedMesh; size: number; crown: T.Vector3; foot: T.Vector3[] };
type Bed = (x: number, z: number) => number | undefined;

/** Seat every low footprint sample on the rendered seabed, including after tilting. */
export function seatReefRock(matrix: T.Matrix4, foot: readonly T.Vector3[], bed: Bed) {
  const m = matrix.elements;
  let ground = m[13];
  for (const p of foot) {
    const x = m[12] + m[0] * p.x + m[4] * p.y + m[8] * p.z,
      z = m[14] + m[2] * p.x + m[6] * p.y + m[10] * p.z;
    const floor = bed(x, z);
    if (floor === undefined || !Number.isFinite(floor)) return false;
    ground = Math.min(ground, floor - (m[1] * p.x + m[5] * p.y + m[9] * p.z));
  }
  m[13] = ground - 0.015;
  return foot.length > 0;
}

export class ReefGarden {
  readonly root = new T.Group();
  boxes: Box[] = [];
  private clock = { value: 0 };
  private batches: Batch[] = [];
  private resources = new Set<{ dispose(): void }>();
  private key = '';
  private started = false;
  private closed = false;
  constructor(private models: MarineModels) {
    this.root.name = 'water-pro-seabed';
  }

  private add(name: string, geo: T.BufferGeometry, mat: T.Material, capacity: number) {
    const mesh = new T.InstancedMesh(geo, mat, capacity);
    mesh.count = 0;
    mesh.name = name;
    mesh.layers.set(1);
    mesh.receiveShadow = true;
    mesh.castShadow = this.batches.length < 7 || name.startsWith('coral');
    if (this.batches.length >= 7) mesh.userData.walkThrough = true;
    this.resources.add(geo);
    this.resources.add(mesh);
    this.root.add(mesh);
    const foot: T.Vector3[] = [],
      crown = new T.Vector3();
    if (this.batches.length < 7) {
      const pos = geo.getAttribute('position');
      geo.computeBoundingBox();
      const upper = geo.boundingBox!.max.y * 0.28;
      // Keep the lowest contact in each part of the footprint to bound streaming cost.
      const contacts = new Map<string, T.Vector3>();
      for (let j = 0; j < pos.count; j++) {
        const p = new T.Vector3().fromBufferAttribute(pos, j);
        if (p.y > crown.y) crown.copy(p);
        if (p.y > upper) continue;
        const key = Math.floor(6 * p.x) + ',' + Math.floor(6 * p.z),
          previous = contacts.get(key);
        if (!previous || p.y < previous.y) contacts.set(key, p);
      }
      foot.push(...contacts.values());
    }
    this.batches.push({ mesh, size: 0, foot, crown });
  }

  private async load() {
    const asset = await this.models.load('rocks');
    if (this.closed) return;
    asset.scene.updateMatrixWorld(true);
    asset.scene.traverse((node) => {
      if (!(node instanceof T.Mesh)) return;
      const geo = node.geometry.clone().applyMatrix4(node.matrixWorld);
      geo.computeBoundingBox();
      const b = geo.boundingBox!,
        size = b.getSize(new T.Vector3()),
        mid = b.getCenter(new T.Vector3());
      const unit = 1 / Math.max(size.x, size.z);
      geo.translate(-mid.x, -b.min.y, -mid.z).scale(unit, unit, unit);
      const mat = reefMaterial('stone', this.clock, node.material as T.MeshStandardMaterial);
      this.resources.add(mat);
      this.add(node.name, geo, mat, 256);
    });
    const weed = reefMaterial('leaf', this.clock),
      coral = reefMaterial('coral');
    this.resources.add(weed);
    this.resources.add(coral);
    for (let i = 0; i < 4; i++) this.add('seaweed-' + i, plantGeometry(i), weed, 256);
    for (let i = 0; i < 4; i++) this.add('coral-' + i, coralGeometry(i), coral, 160);
    for (let i = 0; i < 4; i++) this.add('seaweed-far-' + i, plantGeometry(i, true), weed, 256);
    for (let i = 0; i < 4; i++) this.add('coral-far-' + i, coralGeometry(i, true), coral, 160);
    this.root.visible = false;
    prepareStream(this.root, () => {
      this.root.visible = true;
    });
    this.invalidate();
  }
  invalidate() {
    this.key = '';
  }
  update(t: number, x: number, y: number, z: number, seed: number, density: number, bed: Bed) {
    this.clock.value = t;
    if (!this.started) {
      this.started = true;
      void this.load().catch((e) => {
        console.warn('Ocean reef:', e);
      });
    }
    if (!this.batches.length) return;
    const cell = 12,
      gx = Math.floor(x / cell),
      gz = Math.floor(z / cell),
      level = Math.floor(y / 16);
    const key = [gx, gz, level, seed, density].join('/');
    if (key === this.key) return;
    this.key = key;
    const boxes: Box[] = [];
    for (const b of this.batches) b.size = 0;
    const obj = new T.Object3D();
    const crown = new T.Vector3();
    // A sample is placed in only one batch. Grouped satellites use the same
    // streaming seed, but never change rock transforms or their collision boxes.
    const put = (index: number) => {
      const group = this.batches[index];
      if (group.size < group.mesh.instanceMatrix.count) group.mesh.setMatrixAt(group.size++, obj.matrix);
    };
    const yawFrame = new T.Matrix4(),
      inverseYaw = new T.Matrix4(),
      bounds = new T.Box3(),
      center = new T.Vector3(),
      extent = new T.Vector3();
    for (let a = gx - 3; a <= gx + 3; a++)
      for (let b = gz - 3; b <= gz + 3; b++) {
        const salt = Math.imul(a, 7919) ^ Math.imul(b, 104729);
        const n = (k: number) => voyageNoise(seed, salt, k);
        const cx = (a + 0.15 + 0.7 * n(0)) * cell,
          cz = (b + 0.15 + 0.7 * n(1)) * cell;
        for (let j = 0; j < 9; j++) {
          const k = 10 + j * 11;
          if (n(k) > 0.27 + density * 0.73) continue;
          const px = cx + (n(k + 1) - 0.5) * 9,
            pz = cz + (n(k + 2) - 0.5) * 9;
          const floor = bed(px, pz),
            east = bed(px + 0.5, pz),
            south = bed(px, pz + 0.5);
          if (floor === undefined || east === undefined || south === undefined) continue;
          const depth = SEA_LEVEL - floor;
          if (depth < 0.75 || Math.abs(floor - level * 16) > 85) continue;
          const rock = j < 4,
            coral = j >= 7;
          if (!rock && (depth > (coral ? 27 : 35) || n(7) < (coral ? 0.48 : 0.18))) continue;
          const slopeX = east - floor,
            slopeZ = south - floor;
          if (!Number.isFinite(slopeX + slopeZ) || Math.hypot(slopeX, slopeZ) > 0.55) continue;
          const ring = Math.max(Math.abs(a - gx), Math.abs(b - gz));
          const local = ring <= 1;
          const style = Math.floor(n(k + 3) * 4);
          const id = rock ? Math.floor(n(k + 3) * 7) : coral ? 11 + style : 7 + style;
          const batch = this.batches[id];
          if (batch.size >= batch.mesh.instanceMatrix.count) continue;
          const scale = Math.min(
            depth * (id === 8 ? 0.46 : 0.63),
            rock ? 0.55 + 2.4 * n(k + 5) ** 2 : 0.32 + 1.2 * n(k + 5),
          );
          obj.position.set(px, floor - (rock ? 0.1 : 0.045) * scale, pz);
          obj.rotation.set(
            Math.atan(2 * slopeZ) * -0.55,
            n(k + 6) * Math.PI * 2,
            Math.atan(2 * slopeX) * 0.55,
            'ZXY',
          );
          obj.scale.setScalar(scale);
          obj.updateMatrix();
          if (rock) {
            if (!seatReefRock(obj.matrix, batch.foot, bed)) continue;
            const yaw = obj.rotation.y;
            yawFrame.copy(obj.matrix).setPosition(0, 0, 0).premultiply(inverseYaw.makeRotationY(-yaw));
            bounds.copy(batch.mesh.geometry.boundingBox!).applyMatrix4(yawFrame);
            bounds.getSize(extent).multiplyScalar(0.41);
            bounds.getCenter(center).applyMatrix4(inverseYaw.makeRotationY(yaw));
            const xx = px + center.x,
              zz = pz + center.z,
              base = obj.matrix.elements[13];
            boxes.push({
              name: 'seabed-reef-rock',
              yaw,
              min: [xx - extent.x, base + bounds.min.y, zz - extent.z],
              max: [xx + extent.x, base + bounds.max.y - 0.075 * scale, zz + extent.z],
              camera: false,
              climbable: false,
              stepUp: false,
            });
          }
          put(!rock && !local ? id + 8 : id);
          if (ring > 2 || depth > 34) continue;
          if (rock && scale > 1.1 && n(k + 7) < 0.58 * density && depth < 25) {
            // Use a real summit from the normalised model, transformed with tilt.
            crown.copy(batch.crown).applyMatrix4(obj.matrix);
            const size = Math.min(0.41 * scale, (SEA_LEVEL - crown.y) * 0.64);
            if (size > 0.22) {
              obj.position.copy(crown);
              obj.position.y -= 0.074 * size;
              obj.rotation.set(0, tau * n(k + 8), 0);
              obj.scale.setScalar(size);
              obj.updateMatrix();
              put((n(k + 9) < 0.55 ? 12 : 14) + (local ? 0 : 8));
            }
          }
          // Rosettes break up the edge of colonies. Independently seat each
          // holdfast on the actual slope and reject sites outside the water.
          const count = rock ? 3 : coral ? 6 : 3;
          for (let l = 0; l < count; l++) {
            const u = 600 + j * 40 + l * 7;
            if (n(u) > 0.25 + 0.75 * density) continue;
            const angle = n(k + 8) * tau + l * 2.4;
            const radius = scale * ((rock ? 0.46 : 0.35) + 0.57 * n(u + 1));
            const xx = px + Math.cos(angle) * radius,
              zz = pz + Math.sin(angle) * radius;
            const h = bed(xx, zz);
            if (
              h === undefined ||
              !Number.isFinite(h) ||
              Math.abs(h - floor) > radius * 0.71 ||
              h > SEA_LEVEL - 0.65
            )
              continue;
            const accent = coral && l === 0;
            const size = Math.min((SEA_LEVEL - h) * 0.46, (0.36 + 0.57 * n(u + 2)) * Math.min(1.22, scale));
            const which = accent
              ? 11 + ((style + 1 + Math.floor(n(u + 3) * 3)) % 4)
              : n(u + 4) < 0.48
                ? 9
                : n(u + 5) < 0.45
                  ? 10
                  : 7;
            obj.position.set(xx, h - size * 0.04, zz);
            obj.rotation.set(-Math.atan(2 * slopeZ) * 0.61, angle, Math.atan(2 * slopeX) * 0.61, 'ZXY');
            obj.scale.setScalar(size);
            obj.updateMatrix();
            put(!local || size < 0.73 ? which + 8 : which);
          }
        }
      }
    this.boxes = boxes;
    for (const b of this.batches) {
      b.mesh.count = b.size;
      b.mesh.visible = b.size > 0;
      b.mesh.instanceMatrix.needsUpdate = true;
      b.mesh.computeBoundingSphere();
    }
  }
  dispose() {
    this.closed = true;
    this.boxes = [];
    this.root.removeFromParent();
    for (const r of this.resources) r.dispose();
    this.resources.clear();
  }
}
