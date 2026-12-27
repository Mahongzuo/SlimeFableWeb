import type { CollisionWorld } from '../../slime/world';
import type { Vec } from '../../slime/types';

/** Follow a short segment tread by tread. Retain the chosen side until the direct path opens. */
export function visitorStep(world: Pick<CollisionWorld,'support'|'moveCapsule'|'fluid'>,
  from: Vec, dx: number, dz: number, side = 0) {
  const length=Math.hypot(dx,dz);
  if(length<1e-6)return;
  const steps=Math.max(1,Math.ceil(length/.12));
  const attempt=(turn:number)=>{
    const c=turn ? .5 : 1, s=turn*Math.sqrt(.75);
    const ux=(dx*c-dz*s)/steps, uz=(dz*c+dx*s)/steps;
    let at=from;
    for(let i=0;i<steps;i++){
      const [x,,z]=world.moveCapsule(at,[ux,0,uz],.21,1.45).position;
      const y=world.support(x,z,at[1],true);
      if(y===null || Math.abs(y-at[1])>.32 || (world.fluid(x,z)??-Infinity)>y+.15 ||
        Math.hypot(x-at[0],z-at[2])>.16 || (x-at[0])*ux+(z-at[2])*uz<.2*(ux*ux+uz*uz))break;
      at=[x,y,z];
    }
    return at===from ? undefined : {at,side:turn};
  };
  return attempt(0) ?? attempt(side||1) ?? attempt(-(side||1));
}
