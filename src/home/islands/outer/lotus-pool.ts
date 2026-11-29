import type {FluidVolume} from '../../../slime/world';
import {SEA_LEVEL} from '../../layout';

// waterRing in the Atlantis source sweeps 96 sides around the lotus drum.
// The island yaw is an integer number of these sides.
export const lotusLevel=SEA_LEVEL+39.95;
const sides=96,inner=21,outer=43.5,step=2*Math.PI/sides;
function halfWidth(radius:number,z:number){
  if(Math.abs(z)>=radius)return 0;
  const angle=Math.asin(z/radius),a=Math.floor(angle/step)*step;
  const mix=(z/radius-Math.sin(a))/(Math.sin(a+step)-Math.sin(a));
  return radius*(Math.cos(a)*(1-mix)+Math.cos(a+step)*mix);
}
export function inLotusPool(x:number,z:number){
  return Math.abs(z)<outer&&Math.abs(x)<=halfWidth(outer,z)
    &&(Math.abs(z)>inner||Math.abs(x)>halfWidth(inner,z));
}
export function lotusVolumes(cx:number,cz:number):FluidVolume[]{
  const levels=new Set<number>();
  for(const radius of [inner,outer])for(let i=-sides/4;i<=sides/4;i++)levels.add(radius*Math.sin(step*i));
  const rows=[...levels].sort((a,b)=>a-b),volumes:FluidVolume[]=[];
  for(let j=1;j<rows.length;j++){
    const a=rows[j-1],b=rows[j],left=halfWidth(outer,a),right=halfWidth(outer,b);
    const add=(x0:number,x1:number,X0:number,X1:number)=>volumes.push({
      min:[cx+Math.min(x0,x1),cz+a],max:[cx+Math.max(X0,X1),cz+b],
      edges:[cx+x0,cx+x1,cx+X0,cx+X1],level:lotusLevel,
    });
    if(a>=inner||b<=-inner)add(-left,-right,left,right);
    else{
      const holeA=halfWidth(inner,a),holeB=halfWidth(inner,b);
      add(-left,-right,-holeA,-holeB);add(holeA,holeB,left,right);
    }
  }
  return volumes;
}
