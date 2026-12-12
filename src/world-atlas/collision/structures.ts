import type { BufferGeometry, Matrix4, Material } from 'three';
import { inside, type Region } from '../core/catalog';

type Structure = {
  name: string;
  geometry: BufferGeometry;
  material: Material;
  matrix: Matrix4;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  solid: boolean;
};

const cell = (x: number) => Math.floor(x / 32);
// The remaining static sets are vegetation, crowds, animals, cloth and
// vehicles already managed by Traffic. Never bake camera-selected LOD runs.
const architecture = /^(?:quarter\d+_\d+|etoile\d+|rio\d+|v4\/\d+\/\d+\/\d+|(?:lane|flat|high)\d+|courtGate|gallery|baluster|screen|dou|streetSeat|parasol\d+|deckchair)$/;
const stone = /^(?:basalt[AB]|outcrop|mossrock|rock2?)$/;

export class Structures {
  private grid = new Map<string, Structure[]>();

  constructor(stage: any, region: Region) {
    const { world, T } = stage;
    const { c, s } = world.ctx[region.i];
    const rotation = Math.atan2(s, c);
    for (const [name, set] of world.sets) {
      const rock = stone.test(name);
      if (!rock && !architecture.test(name)) continue;
      const level = set.levels[0];
      const data = level?.run?.sorted;
      if (!data) continue;
      // Use the continuous, unjointed basalt and a lower polygon shell for
      // scatter rocks. Keep all faces of these shells, even at small scales.
      const geometry = rock && name !== 'outcrop' ? set.levels[1]?.geometry ?? level.geometry : level.geometry;
      for (let i = 0; i < data.length; i += 12) {
        const x = c * data[i] - s * data[i + 2], z = s * data[i] + c * data[i + 2];
        if (!inside(region, x, z)) continue;
        if (rock && data[i + 5] * (geometry.boundingBox.max.y - geometry.boundingBox.min.y) < .48) continue;
        const matrix = new T.Matrix4().makeRotationY(data[i + 3] - rotation);
        matrix.scale(new T.Vector3(data[i + 4], data[i + 5], data[i + 6]));
        matrix.setPosition(x, data[i + 1], z);
        this.add(name, geometry, level.material.color, matrix, rock);
      }
    }
    // Standalone static landmarks may sit under a translated local node.
    // Stop at the wedge: its animated offset and rotation belong to the camera.
    const root = world.wedges[region.i].group;
    root.traverse?.((m) => {
      if (!m.geometry?.index || !/^(dome|uluru|redeemer|Exosphere|parkedCar)$/.test(m.name)) return;
      const matrix = new T.Matrix4();
      for (let node = m; node !== root; node = node.parent) {
        if (node.matrixAutoUpdate) node.updateMatrix();
        matrix.premultiply(node.matrix);
      }
      this.add(m.name, m.geometry, m.material, matrix, m.name !== 'parkedCar');
    });
  }

  private add(name: string, geometry: BufferGeometry, material: Material, matrix: Matrix4, solid: boolean) {
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!.clone().applyMatrix4(matrix);
    const item = { name, geometry, material, matrix, minX:min.x, maxX:max.x, minZ:min.z, maxZ:max.z, solid };
    for (let i=cell(min.x); i<=cell(max.x); i++) for (let j=cell(min.z); j<=cell(max.z); j++) {
      const key = i + ',' + j;
      let list = this.grid.get(key);
      if (!list) this.grid.set(key, list = []);
      list.push(item);
    }
  }

  nearby(x: number, z: number, d: number) {
    const result = new Set<Structure>();
    for (let i=cell(x-d); i<=cell(x+d); i++) for (let j=cell(z-d); j<=cell(z+d); j++)
      for (const item of this.grid.get(i + ',' + j) ?? [])
        if (item.minX <= x+d && item.maxX >= x-d && item.minZ <= z+d && item.maxZ >= z-d)
          result.add(item);
    return result;
  }
}

// Only expand vertex positions within the streaming window. Do not clone
// normals, UVs, shader attributes or modify shared template geometry.
export function localPositions(item: Structure) {
  const p = item.geometry.attributes.position.array, e = item.matrix.elements;
  const out = new Float32Array(p.length);
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i], y = p[i+1], z = p[i+2];
    out[i]   = e[0]*x + e[4]*y + e[8]*z  + e[12];
    out[i+1] = e[1]*x + e[5]*y + e[9]*z  + e[13];
    out[i+2] = e[2]*x + e[6]*y + e[10]*z + e[14];
  }
  return out;
}
