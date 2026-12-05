import * as THREE from 'three';
import {homeSurfaceMaterial} from './architecture-surfaces';
import {climateMaterial} from './climate-material';
import {gardenBambooGeometry} from './foliage/bamboo-ism';
import {WILLOW_SIZE} from './procgen/plants';
import {MOON_GATE, circleOutline, hexOutline, moonGateParts} from './procgen/jiangnan';
import {toGeometry, type BuiltMesh} from './procgen/mesh-builder';
import {buildWillowGeometry, createLeafCardMaterial, foliageContext} from './foliage/tree-ism';

/** A landscape asset built in code instead of loaded from a GLB. Same shape as a cached pack model. */
export interface GeneratedAsset {scene: THREE.Group; animations: never[]; size: [number, number, number]; minY: number}

const part = (name: string, mesh: BuiltMesh, surface: 'stone' | 'clay' | 'timber' | 'bark', color: number, mapping: 'box' | 'vertical' = 'box') => {
  const out = new THREE.Mesh(toGeometry(mesh), climateMaterial(homeSurfaceMaterial(surface, color, {mapping, vertexColors: true}), 'structure'));
  out.name = name;
  return out;
};

function willow(): GeneratedAsset {
  const {wood, leaves} = buildWillowGeometry(), scene = new THREE.Group();
  scene.name = 'generated-willow';
  // `branch` and `foliage` in a name keep the mesh out of the heightfield bake; the trunk collides as a prop box.
  const trunk = new THREE.Mesh(wood, climateMaterial(homeSurfaceMaterial('bark', 0x7d6a52, {mapping: 'vertical', vertexColors: true}), 'structure'));
  trunk.name = 'willow-branch-wood';
  const crown = new THREE.Mesh(leaves, createLeafCardMaterial(foliageContext(), 0.1));
  crown.name = 'willow-foliage';
  // Celadon foliage stays distinct from the pale walls even in direct sun.
  crown.material.color.setHex(0x94bc9b);
  crown.material.roughness=.94;
  crown.material.envMapIntensity=.45;
  scene.add(trunk, crown);
  return {scene, animations: [], size: [WILLOW_SIZE.width, WILLOW_SIZE.height, WILLOW_SIZE.width], minY: 0};
}

function bamboo(): GeneratedAsset {
  const scene=new THREE.Group(), {wood,foliage}=gardenBambooGeometry();
  const stems=new THREE.Mesh(wood,climateMaterial(new THREE.MeshStandardMaterial({
    color:0x647959,roughness:.68,
  }),'structure'));
  stems.name='bamboo-branch-wood';
  const leaves=new THREE.Mesh(foliage,createLeafCardMaterial(foliageContext(),.055,true));
  leaves.material.color.setHex(0xacbfa8);
  leaves.name='bamboo-foliage';
  scene.add(stems,leaves);
  return {scene,animations:[],size:[2.8,3.577,2.8],minY:0};
}

function moonGate(): GeneratedAsset {
  const g = MOON_GATE, scene = new THREE.Group(), parts = moonGateParts();
  scene.name = 'generated-moon-gate';
  // Plastered wall: one outline with the moon and both windows cut out. The cuts sit under the stone frames.
  const outline = new THREE.Shape([[-g.wallHalfWidth, -0.3], [g.wallHalfWidth, -0.3], [g.wallHalfWidth, g.wallTop], [-g.wallHalfWidth, g.wallTop]].map(([x, y]) => new THREE.Vector2(x, y)));
  const hole = (pts: [number, number][]) => outline.holes.push(new THREE.Path(pts.map(([x, y]) => new THREE.Vector2(x, y)).reverse()));
  hole(circleOutline(0, g.moon.y, g.moon.radius + g.moon.band * 0.5, 40));
  for (const s of [-1, 1]) hole(hexOutline(s * g.windows.x, g.windows.y, g.windows.halfWidth + g.windows.band * 0.5, g.windows.halfHeight + g.windows.band * 0.65));
  const wall = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, {depth: g.halfWall * 2, bevelEnabled: false}).translate(0, 0, -g.halfWall),
    climateMaterial(homeSurfaceMaterial('plaster', 0xece7dc, {mapping: 'box'}), 'structure'));
  wall.name = 'moon-gate-wall';
  scene.add(wall, part('moon-gate-stone', parts.stone, 'stone', 0xa9a79e), part('moon-gate-tiles', parts.tile, 'clay', 0x565b61), part('moon-gate-beam', parts.timber, 'timber', 0x70482f, 'vertical'));
  return {scene, animations: [], size: [g.width, g.height, g.depth], minY: 0};
}

/**
 * Generated replacements for pack models, keyed by asset id. Each keeps the footprint of the model it replaces,
 * so placement widths and the collision boxes in world/linqi/prop-structures.ts stay as they were.
 */
export function generatedAsset(id: string): GeneratedAsset | null {
  if (id === 'nature-bamboo') return bamboo();
  return id === 'nature-willow' ? willow() : id === 'build-moon-gate' ? moonGate() : null;
}
