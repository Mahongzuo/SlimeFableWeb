import type {Shot} from './body-motion';
import {clamp,mix,smooth,type DewBounds,type FrameInput,type Vec} from './types';
import type {CollisionWorld} from './world';

/** The cap is a regularizer for the body's particle field, never its collision hull.
 * Distances are metres above the actual supporting surface, including on mobile. */
export interface DewCap {
  x:number;z:number;floor:number;rx:number;rz:number;height:number;weight:number;
}
export const DEW_HEIGHT=.40, DEW_RADIUS=.27;

function landingScale(age:number,speed:number,mini:boolean,ordinary=6.7){
  const t=age*(mini?1.3:1);
  // Broad minimum so the 30 Hz surface samples the same compression as 60 Hz.
  const press=smooth(t/.095)*(1-smooth((t-.128)/.086));
  const recover=smooth((t-.128)/.086)*(1-smooth((t-.214)/.108));
  const strength=mini?.68:clamp((speed-1.2)/(ordinary-1.2),0,1);
  return 1+strength*(.04*recover-.35*press);
}

export function dewCap(input:FrameInput,center:Vec,radii:Vec,floor:number|null,shot?:Shot,mobile=false,simTime=1):DewCap|undefined{
  if(!input.dew||floor===null)return;
  if(shot){
    if(shot.landedAtAge===undefined||shot.supportY===undefined)return;
    const t=shot.age-shot.landedAtAge;
    const scale=landingScale(t,0,true),r=shot.radius/Math.sqrt(scale);
    return {x:shot.center[0],z:shot.center[2],floor,rx:r,rz:r,height:shot.radius*1.48*scale,weight:smooth(t/.06)};
  }
  if(!input.grounded||input.cling||input.submerged||input.dewWater||input.ridePlane||input.waterNormal)return;
  const weight=(1-smooth(input.spread/.2))*(1-smooth(input.glideAmount??0))*smooth(input.shapeBlend??1);
  if(weight<=0)return;
  // Keep the dynamics of the measured PBF envelope. The radii are the optical
  // bounds of the *particles*, before dilation, bridge formation or skin fitting.
  const rawHeight=mobile?radii[1]*1.7:center[1]+radii[1]-floor;
  const normalHeight=mobile?.221*1.7:.303, normalRadius=mobile?.316:.224;
  const landing=input.dewLanding;
  const t=landing?.age??Infinity;
  const contact=landing?clamp((landing.speed-1.2)/3.8,0,1)*(1-smooth((t-.32)/.25)):0;
  // The planet chamber uses a lower launch velocity and samples the last
  // falling frame before the walker's impact, typically at 5.2 m/s.
  const scale=landing?landingScale(t,landing.speed,false,input.supportPatch?5.2:6.7):1;
  const pose=input.pose.active;
  // Arena observation can freeze the very first frame before the initial
  // lattice has settled. Ease in its measured offsets as the solver warms up.
  const free=(1-contact)*(mobile?1:smooth(simTime/.25));
  const crownFollow=mobile?0:Math.max(0,rawHeight-normalHeight)*contact*(1-smooth(t/.065))*(.84+.16*smooth(t/.03));
  const height=Math.max(.08,DEW_HEIGHT*scale+free*(rawHeight-normalHeight)*(pose?1:.55)+crownFollow);
  const r=DEW_RADIUS/Math.sqrt(scale);
  return {x:center[0],z:center[2],floor,
    rx:Math.max(.09,r+(radii[0]-normalRadius)*(pose?1:.55)*free),
    rz:Math.max(.09,r+(radii[2]-normalRadius)*(pose?1:.55)*free),
    height,weight:weight*(pose?.35:1)};
}

/** The anchored solver follows fast falls with a spring lag. Stretch only its
 * visible lower half toward imminent dry support, without moving the controller
 * or advancing the ground-contact event. Leave tilted and narrow edges alone. */
export function dewDescent(input:FrameInput,world:CollisionWorld,center:Vec,lo:number,hi:number){
  if(input.grounded||input.supportPatch||input.velocity[1]>=-2||input.pose.active||input.cling||input.ridePlane||
     input.dewWater||input.submerged||input.waterNormal||input.spread>.01||(input.glideAmount??0)>.01)return;
  const [x,,z]=center,y=input.anchor[1],floor=world.support(x,z,y,true);
  if(floor===null||y-floor>=.6||floor>y)return;
  const water=world.fluid(x,z);if(water!==null&&water>floor)return;
  let stability=1;
  for(let k=0;k<4;k++){
    const offset=k%2?.19:-.19;
    const side=world.support(x+(k<2?offset:0),z+(k>=2?offset:0),y,true);
    if(side===null)return;
    stability=Math.min(stability,1-smooth(Math.abs(side-floor)/.08));
  }
  const lag=clamp(lo-y-.11,0,.17)*smooth((-input.velocity[1]-2)/4)*smooth(1-(y-floor)/.6)*stability;
  if(lag<.0001)return;
  const stretch=lag/Math.max(.25,hi-lo+.05);
  return {top:hi+.05,stretch,width:1/Math.sqrt(1+stretch)};
}

/** Relax the existing density toward a rounded cap with a low equator. Keep
 * unsupported overhangs, active poses and the fluid neck of each join intact. */
export function fitDewField(cap:DewCap,field:Float32Array,nx:number,ny:number,nz:number,origin:Vec,
  cell:number,dy:number,iso:number,joins:Shot[],support:(x:number,z:number)=>number|null){
  const {x:cx,z:cz,floor,rx,rz,height:h}=cap;
  const stride=nx*ny,top=ny-1,factor=.5*iso*Math.min(rx,rz,h*.77)/cell;
  const start=Math.max(1,Math.floor((floor-.08-origin[1])/dy)-1);
  for(let z=1;z<nz-1;z++){
    const wz=origin[2]+z*cell,v=(wz-cz)/rz;
    for(let x=1;x<nx-1;x++){
      const wx=origin[0]+x*cell,u=(wx-cx)/rx;
      const ground=support(wx,wz);
      if(ground===null||Math.abs(ground-floor)>.08)continue;
      const r2=u*u+v*v;
      for(let y=start;y<top;y++){
        const wy=origin[1]+y*dy,j=x+nx*y+stride*z;
        const a=(wy-floor)/h;
        const q=(a-.23)/(a<.23?.50:.77);
        const lip=1-smooth(a/.095);
        const target=clamp(iso+factor*(1-r2-q*q-.105*lip),0,iso*3);
        let amount=cap.weight*.96;
        for(const shot of joins){
          const d2=(wx-shot.center[0])**2+(wy-shot.center[1])**2+(wz-shot.center[2])**2;
          amount*=smooth((d2-.028)/.047);
        }
        // Interpolate the floor from both voxel samples. Discarding just the
        // lower one can bury a dense sole by most of a grid cell.
        const sole=iso*(1+(wy-ground+.004)/dy);
        field[j]=Math.min(mix(field[j],target,amount),Math.max(0,sole));
      }
    }
  }
}

export function measureDew(positions:Float32Array,slots:Float32Array,count:number,centers:Vec[],fused?:DewCap):DewBounds[]{
  const bounds=centers.map(():DewBounds=>[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity]);
  for(let i=0,j=0;i<count;i++,j+=3){
    const b=bounds[slots[i]],x=positions[j],y=positions[j+1],z=positions[j+2];
    if(x<b[0])b[0]=x;if(x>b[3])b[3]=x;
    if(y<b[1])b[1]=y;if(y>b[4])b[4]=y;
    if(z<b[2])b[2]=z;if(z>b[5])b[5]=z;
  }
  for(let i=0;i<bounds.length;i++)if(!Number.isFinite(bounds[i][0])){
    const [x,y,z]=centers[i];bounds[i]=[x,y,z,x,y,z];
  }
  if(fused){
    const {x,z,floor,rx,rz,height}=fused;
    bounds[0]=[x-rx,floor,z-rz,x+rx,floor+height,z+rz];
  }
  return bounds;
}
