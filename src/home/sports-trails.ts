// Centre lines are in world metres. One full meander fits an expansion tile, so
// both ends meet the crossroad of a previously purchased tile at z = 58.
const smooth=(a:number,b:number,x:number)=>{
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return t*t*(3-2*t);
};
export function eastTrailZ(x:number) {
  if(x<31)return 52 + 6*smooth(20,31,x) - 1.2*Math.sin(Math.PI*smooth(4,24,x));
  const t=(x-31)*Math.PI/20;
  return 58+2.85*Math.sin(t)-.60*Math.sin(2*t);
}
function wear(distance:number,width:number){return 1-smooth(width-.35,width+.58,distance);}
export function eastTrailWear(x:number,z:number) {
  const slope=(eastTrailZ(x+.08)-eastTrailZ(x-.08))/.16;
  return wear(Math.abs(z-eastTrailZ(x))/Math.hypot(1,slope),1.27+.10*Math.sin(x*.41))*smooth(3,7,x);
}
export function sportsTrailWear(origin:number,x:number,z:number) {
  const u=x-origin;
  let result=eastTrailWear(x,z)*(1-smooth(39,41,u));
  if(u<18||u>41||z<51||z>118)return result;
  // The aisle between fenced courts narrows to 2.5 m at the basketball stand.
  const spine=39+.46*Math.sin((z-58.5)*.17);
  result=Math.max(result,wear(Math.hypot(x-origin-spine,Math.max(53-z,0,z-116)),.85));
  const cross=(height:number,bend:number)=>{
    const t=Math.min(1,Math.max(0,(u-20)/19));
    return wear(Math.hypot(Math.max(20-u,0,u-39),z-height-bend*Math.sin(Math.PI*2*t)),.96);
  };
  for(const [height,bend] of [[53.6,.55],[62.6,-.65],[90.4,.72],[114.9,-.52]])result=Math.max(result,cross(height,bend));
  return Math.max(result,wear(Math.hypot(u-20,Math.max(53.6-z,0,z-62.6)),.98));
}
