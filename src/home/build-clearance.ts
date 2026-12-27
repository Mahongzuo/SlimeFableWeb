import * as THREE from 'three';
import {quayPlants} from './quay-obstacles';
import {BUILD_ITEMS} from './build-catalog';

export interface Trunk {x:number; z:number; radius:number}

// These trees are instanced into the walkable scene, not stored as player props.
// Read each grove once, using the actual seeded positions and per-tree scale.
export function nativeTrunks(scene:THREE.Scene):Trunk[] {
  const trunks:Trunk[]=[];
  const matrix=new THREE.Matrix4(), pos=new THREE.Vector3(), scale=new THREE.Vector3();
  for(const root of scene.children){
    if(!root.name.startsWith('zone-'))continue;
    root.updateWorldMatrix(true,true);
    root.traverse(node=>{
      if(node.userData.trunkRadius){
        pos.setFromMatrixPosition(node.matrixWorld);
        trunks.push({x:pos.x,z:pos.z,radius:node.userData.trunkRadius});
      }
      const mesh=node as THREE.InstancedMesh;
      if(!mesh.isInstancedMesh)return;
      // Root flare of tree-ism.ts and trunk radii of the forest batches.
      const radius=trunkRadii.get(mesh.name);
      if(!radius)return;
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,matrix);
        matrix.premultiply(mesh.matrixWorld);
        pos.setFromMatrixPosition(matrix);
        scale.setFromMatrixScale(matrix);
        trunks.push({x:pos.x,z:pos.z,radius:radius*Math.max(scale.x,scale.z)+.12});
      }
    });
  }
  for(const [id,x,z,width] of quayPlants){
    if(BUILD_ITEMS[id]?.tags.includes('tree'))trunks.push({x,z,radius:width*(id==='nature-bamboo'?.36:.24)});
  }
  return trunks;
}

const trunkRadii=new Map([
  ['tree-trunks',.49],['pine-trunks',.28],['treehouse-trunk',.95],
  ['meadow-oak-bark',.51],['meadow-poplar-bark',.29],
]);

export function hitsTrunk(t:Trunk,x:number,z:number,hx:number,hz:number,c:number,s:number){
  const dx=t.x-x,dz=t.z-z;
  const ax=Math.max(0,Math.abs(dx*c-dz*s)-hx),az=Math.max(0,Math.abs(dx*s+dz*c)-hz);
  return ax*ax+az*az<t.radius*t.radius;
}

type Surface=(x:number,z:number)=>number|null;

/** Include the perimeter, centre lines and interior, even on narrow or rotated lots.
 * Fluid volumes extend onto dry banks. Only exposed water counts. */
export function crossesWater(ground:Surface,fluid:Surface,x:number,z:number,width:number,depth:number,yaw:number,bottom=-Infinity){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  // Two half-spans, each sampled at the terrain brush grid spacing (0.4 m).
  const n=Math.max(1,Math.ceil(width/.8)),m=Math.max(1,Math.ceil(depth/.8));
  for(let i=-n;i<=n;i++)for(let j=-m;j<=m;j++){
    const a=width*i/(2*n),b=depth*j/(2*m);
    const px=x+c*a+s*b,pz=z-s*a+c*b,water=fluid(px,pz);
    if(water===null||water<bottom)continue;
    const floor=ground(px,pz);
    if(floor===null||floor<water-.01)return true;
  }
  return false;
}
