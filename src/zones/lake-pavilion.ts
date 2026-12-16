import type {Box} from '../slime/types';
import {LAKE} from '../world/map';

/** A flat south face meets the stairs. All dimensions share the same profile. */
export function pavilionFooting(ground:(x:number,z:number)=>number){
  const x=LAKE.center[0],z=136,radius=2.35,apothem=radius*Math.sqrt(3)/2;
  const front=z-apothem,depth=.35,count=6,halfWidth=.86,start=front-count*depth;
  const edge=(line:number)=>[-halfWidth,0,halfWidth].map(dx=>ground(x+dx,line));
  const bottom=Math.min(...edge(start))-.25,top=Math.max(...edge(z+apothem))+.18;
  const rise=(top-Math.max(...edge(start)))/(count+1);
  const boxes:Box[]=[];
  // The baked hexagon supplies the perimeter. Keep the supporting box inside it.
  boxes.push({name:'lake-pavilion-plinth',min:[x-radius/2,bottom,front],max:[x+radius/2,top,z+apothem],camera:false});
  const steps=Array.from({length:count},(_,i)=>{
    const near=start+i*depth,far=start+(i+1)*depth,y=top-(count-i)*rise;
    boxes.push({name:'lake-pavilion-step-'+i,min:[x-halfWidth,bottom,near],max:[x+halfWidth,y,far],camera:false,climbable:false});
    return {near,far,y};
  });
  return {x,z,radius,front,bottom,top,halfWidth,steps,boxes};
}
