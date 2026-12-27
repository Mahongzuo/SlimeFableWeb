import {MeshFrame,Vec} from './types';
import {CollisionWorld,flatWorld} from './world';
export interface Deposit {id:number;center:Vec;radius:number;contour:number[];element:number;strength:number}
// Non-indexed triangles repeat the same corners. Cache only exact XZ matches
// within this slot: floor, moving platforms and the world may change afterwards.
const cacheX=new Float32Array(4096),cacheZ=new Float32Array(4096),cacheY=new Float64Array(4096);
const heights=new Float64Array(3);
/** Fluid contact uses triangle intersections. Mobile footprints use grounded clusters only. */
export function extractContacts(frame:MeshFrame,element:number,controllerGrounded:boolean,world:CollisionWorld=flatWorld):Deposit[]{const result:Deposit[]=[];
 for(let slot=0;slot<frame.centers.length;slot++){const id=frame.clusterIds[slot];if(id===0&&(!frame.grounded||!controllerGrounded))continue;if(id!==0&&frame.shots.find(s=>s.id===id)?.phase!=='active')continue;const c=frame.centers[slot],floor=world.support(c[0],c[2],c[1]);if(floor===null)continue;if(frame.particleCount===0){
   const [rx,ry,rz]=frame.radii[slot];
   if(Math.abs(c[1]-floor)>ry+.065)continue;
   const radius=Math.max(rx,rz)*(id===0?.68+.32*frame.spread:.68);
   result.push({id,center:[c[0],floor,c[2]],radius,contour:Array(32).fill(radius),element,strength:.92});
   continue;
  }
  const p=frame.positions,contour=new Array(32).fill(0);let intersections=0;
  cacheX.fill(NaN);
  for(let i=0;i<frame.count;i+=3){
   if(frame.slots[i]!==slot)continue;
   for(let k=0;k<3;k++){
    const j=3*(i+k),x=p[j],z=p[j+2];
    const key=(Math.imul(x*8192,73856093)^Math.imul(z*8192,19349663))&4095;
    if(cacheX[key]!==x||cacheZ[key]!==z){
     cacheX[key]=x;cacheZ[key]=z;
     cacheY[key]=world.support(x,z,floor+.02)??-100;
    }
    heights[k]=p[j+1]-cacheY[key]-.002;
   }
   if(Math.min(heights[0],heights[1],heights[2])>0||Math.max(heights[0],heights[1],heights[2])<0)continue;
   for(let edge=0;edge<3;edge++){
    const next=(edge+1)%3,da=heights[edge],db=heights[next];
    if(da*db>0||Math.abs(da-db)<1e-7)continue;
    const a=3*(i+edge),b=3*(i+next),t=da/(da-db);
    const x=p[a]+(p[b]-p[a])*t,z=p[a+2]+(p[b+2]-p[a+2])*t;
    const localFloor=world.support(x,z,floor+.02);
    if(localFloor===null||Math.abs(localFloor-floor)>.22)continue;
    const dx=x-c[0],dz=z-c[2],bin=Math.floor((((Math.atan2(dz,dx)/(Math.PI*2))+1)%1)*32);
    contour[bin]=Math.max(contour[bin],Math.hypot(dx,dz));intersections++;
   }
  }
 if(intersections<6)continue;const raw=[...contour];for(let i=0;i<32;i++)if(!raw[i]){let before=1,after=1;while(before<32&&!raw[(i+32-before)%32])before++;while(after<32&&!raw[(i+after)%32])after++;contour[i]=(raw[(i+32-before)%32]*after+raw[(i+after)%32]*before)/(before+after)}for(let pass=0;pass<3;pass++){const before=[...contour];for(let i=0;i<32;i++)contour[i]=(before[(i+31)%32]+2*before[i]+before[(i+1)%32])*.25}result.push({id,center:[c[0],floor,c[2]],radius:Math.max(...contour),contour,element,strength:.92});
 }return result;}
