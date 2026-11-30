import {Box3,BufferGeometry,Sphere,Vector3} from 'three';

/** Reuse the authored edges when separating the mirrorable canals from other water. */
export function splitIslandCanal(geometry:BufferGeometry,level:number,mixed:boolean){
 const positions=geometry.getAttribute('position'),materials=geometry.getAttribute('sourceMat'),index=geometry.index;
 if(!index)return {};
 // Atlantis's ordinary canals and indigo rings are in one model. Its river is a separate model.
 if(mixed&&!Array.from({length:materials.count},(_,i)=>materials.getY(i)).some(value=>value>0))return {};
 const flat:number[]=[],other:number[]=[];
 for(let i=0;i<index.count;i+=3){
  const triangle=[index.getX(i),index.getX(i+1),index.getX(i+2)];
  const canal=triangle.every(v=>Math.abs(positions.getY(v)-level)<.002&&(!mixed||materials.getY(v)<.002));
  (canal?flat:other).push(...triangle);
 }
 if(!flat.length)return {};
 if(!other.length)return {flat:geometry};
 const subset=(indices:number[])=>{
   const geo=new BufferGeometry(),bounds=new Box3(),v=new Vector3();
   for(const name of Object.keys(geometry.attributes))geo.setAttribute(name,geometry.getAttribute(name));
   geo.setIndex(indices);
   for(const i of indices)bounds.expandByPoint(v.fromBufferAttribute(positions,i));
   geo.boundingBox=bounds;geo.boundingSphere=bounds.getBoundingSphere(new Sphere());
   return geo;
 };
 return {flat:subset(flat),other:subset(other)};
}
