import * as T from 'three';
import type {Box} from '../slime/types';
import {propStructures} from '../world/linqi/prop-structures';

// Preserves stream meshes in and out but keep one collision layout. Both GLBs
// are centred on their bounds and scaled by full height (including the twig).
const reefLedges=[
  // centre x/z, width, depth, top in model space
  [-.74,.09,1.15,.87,.54],[-.57,.54,.72,.36,.28],
  [.16,-.29,1.06,1,.415],[.45,.29,1.06,.78,.214],
  [.85,-.15,.63,.67,.375],[.94,.19,.75,.59,.305],
] as const;
export function preserveStoneBoxes(asset:'tidal-rocks'|'waterside-shore-stones',p:{x:number;y:number;z:number;yaw:number;height:number}):Box[]{
  const reef=asset==='tidal-rocks',scale=p.height/(reef ? .543 : .776);
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  const parts:readonly (readonly number[])[]=reef?reefLedges:propStructures[asset].parts.map(([x,z,w,d,,h])=>[x,z,w,d,h]);
  return parts.map(([dx,dz,w,d,h],i)=>{
    const x=p.x+(dx*c+dz*s)*scale,z=p.z+(dz*c-dx*s)*scale;
    const hx=w*scale/2,hz=d*scale/2;
    return {name:'preserve-'+asset+'-'+i,min:[x-hx,p.y-.06,z-hz],max:[x+hx,p.y+h*scale,z+hz],
      yaw:p.yaw,camera:false,climbable:false};
  });
}

/** Fit the finished instances, including baked vertex deformation and tilt.
 * Low cobbles are steps. Tall rocks have a narrower second tier at the crown. */
export function stoneBoxes(mesh:T.InstancedMesh,prefix:string):Box[]{
  const boxes:Box[]=[],positions=mesh.geometry.getAttribute('position');
  const matrix=new T.Matrix4(),rotation=new T.Matrix4(),point=new T.Vector3(),bounds=new T.Box3(),crown=new T.Box3();
  mesh.updateWorldMatrix(true,false);
  for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,matrix);
    matrix.premultiply(mesh.matrixWorld);
    const e=matrix.elements,x=e[12],y=e[13],z=e[14];
    const yaw=Math.atan2(-e[2],e[0]),c=Math.cos(yaw),s=Math.sin(yaw);
    matrix.setPosition(0,0,0).premultiply(rotation.makeRotationY(-yaw));
    bounds.makeEmpty();
    for(let k=0;k<positions.count;k++)bounds.expandByPoint(point.fromBufferAttribute(positions,k).applyMatrix4(matrix));
    const {min,max}=bounds,height=max.y-min.y;
    function part(b:T.Box3,bottom:number,top:number,suffix:string){
      const dx=(b.max.x+b.min.x)*.5,dz=(b.max.z+b.min.z)*.5;
      const cx=x+dx*c+dz*s,cz=z+dz*c-dx*s;
      const hx=(b.max.x-b.min.x)*.5+.01,hz=(b.max.z-b.min.z)*.5+.01;
      boxes.push({name:prefix+'-'+i+suffix,min:[cx-hx,y+bottom,cz-hz],max:[cx+hx,y+top+.01,cz+hz],
        yaw,camera:false,climbable:false});
    }
    if(height<.5){part(bounds,min.y,max.y,'');continue;}
    const shoulder=max.y-height*.22;
    part(bounds,min.y,shoulder,'');
    crown.makeEmpty();
    for(let k=0;k<positions.count;k++){
      point.fromBufferAttribute(positions,k).applyMatrix4(matrix);
      if(point.y>=shoulder-height*.04)crown.expandByPoint(point);
    }
    part(crown,shoulder,max.y,'-crown');
  }
  return boxes;
}
