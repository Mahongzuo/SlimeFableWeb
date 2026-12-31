import {BodyMotion} from './body-motion';
import {dewCap,measureDew,type DewCap} from './dew-body';
import {clamp, mix, smooth, type FrameInput, type MeshFrame, type Vec} from './types';

// Fixed, unindexed topology matches the planet contact, Atlas and echo renderers.
// Each ring stores its rest normal, bell profile and scalloped canopy lift.
function template(sides:number, bands:number) {
  const points:number[]=[];
  const rays=new Float32Array(2*sides);
  for(let k=0;k<sides;k++){
    rays[2*k]=Math.cos(k*2*Math.PI/sides);rays[2*k+1]=Math.sin(k*2*Math.PI/sides);
  }
  function point(i:number,j:number) {
    const a=i*2*Math.PI/sides,b=j*Math.PI/bands,y=Math.cos(b),r=Math.sin(b);
    points.push(r*Math.cos(a),y,r*Math.sin(a),1-.21*y, .11*Math.cos(6*a)*r*r);
    // Sample the same low-equator cap as the PBF field. The last ring rolls
    // under the lip; the pole closes the sole without a second mesh.
    const u=j/(bands-3),h=j<=bands-3?.23+.77*Math.cos(u*Math.PI*.5):j===bands-2?.085:0;
    const axis=h>=.23?.77:.5,q=(h-.23)/axis;
    const radial=j===bands?0:j===bands-1?.836:Math.sqrt(Math.max(0,1-q*q));
    points.push(radial*Math.cos(a),h,radial*Math.sin(a),j===bands?-2:j===bands-1?-3:q/axis,i%sides,radial);
  }
  for(let j=0;j<bands;j++)for(let i=0;i<sides;i++){
    if(j>0){point(i,j);point(i+1,j);point(i,j+1)}
    if(j<bands-1){point(i+1,j);point(i+1,j+1);point(i,j+1)}
  }
  return {vertices:new Float32Array(points),rays};
}
let templates:ReturnType<typeof template>[]|undefined;
export const MOBILE_VERTICES=3*(816+5*192);
export class MobileBody extends BodyMotion {
  // Same 816 triangles, with more samples around the visible silhouette.
  private readonly meshes=templates??=[template(34,13),template(12,9)];
  private readonly positions=new Float32Array(MOBILE_VERTICES*3);
  private readonly normals=new Float32Array(MOBILE_VERTICES*3);
  private readonly slots=new Float32Array(MOBILE_VERTICES);
  private generation=-1;
  private accumulator=0;
  private rimY=new Float32Array(34);
  private rimStart=new Float32Array(34);
  private rimGradient=new Float32Array(68);

  // One support sample per azimuth, reused by every ring and duplicated corner.
  // A ledge needs a few extra samples to locate the last supported radius.
  private fitSupport(cap:DewCap,rays:Float32Array,fx:number,fz:number){
    const count=rays.length/2,{x,z,floor,rx,rz}=cap;
    let uneven=false;
    for(let k=0;k<count;k++){
      const u=rays[2*k]*rx,t=rays[2*k+1]*rz,dx=u*fz+t*fx,dz=-u*fx+t*fz;
      const y=this.world.support(x+dx,z+dz,floor+.05,true);
      let start=0,delta=0;
      if(y===null||y<floor-.08){
        let end=1;
        for(let j=0;j<4;j++){
          const r=(start+end)*.5,g=this.world.support(x+dx*r,z+dz*r,floor+.05,true);
          if(g===null||g<floor-.08)end=r;else start=r;
        }
        start=end;
        delta=-Math.min(.2,Math.hypot(dx,dz)*.64);
      }else if(y<floor+.08)delta=y-floor;
      this.rimStart[k]=start;this.rimY[k]=delta;
      if(Math.abs(delta)>.0001)uneven=true;
    }
    if(uneven)for(let k=0;k<count;k++){
      const a=(k+count-1)%count,b=(k+1)%count;
      const dr=this.rimY[k],du=rays[2*k],dv=rays[2*k+1];
      const tangent=(this.rimY[b]*(1-this.rimStart[b])-this.rimY[a]*(1-this.rimStart[a]))*count/(4*Math.PI);
      this.rimGradient[2*k]=(dr*du-tangent*dv)/rx;
      this.rimGradient[2*k+1]=(dr*dv+tangent*du)/rz;
    }
    return uneven;
  }

  frame(input:FrameInput):MeshFrame {
    const start=performance.now();
    if(input.generation!==this.generation){
      this.reset(input.anchor);this.generation=input.generation;this.accumulator=0;
    }
    if(input.deckAttached){
      for(let k=0;k<3;k++)this.center[k]+=input.anchor[k]-this.foot[k];
      this.foot=[...input.anchor];
    }
    for(const c of input.commands)if(c.type==='launch'&&c.target)this.launch(c.target,input.forward,c.cannon);
    this.accumulator=Math.min(this.accumulator+input.dt,4/60);
    while(this.accumulator>=1/60){this.advance(1/60,input);this.accumulator-=1/60}
    const stamp=performance.now();
    const {positions,normals,slots}=this, centers:Vec[]=[],radii:Vec[]=[],clusterIds:number[]=[],dewFloor:(number|null)[]=[];
    const {pose,velocity,anchor,forward,cling,grounded,spread}=input;
    const speed=clamp(Math.hypot(velocity[0],velocity[2])/4.2,0,1);
    const dome=smooth(input.shapeBlend??1)*(cling?0:grounded?1:.18)*(1-spread);
    const f=pose.active?pose.forward:forward;
    const horizontal=Math.hypot(f[0],f[2]);
    const fx=horizontal>1e-5?f[0]/horizontal:0,fz=horizontal>1e-5?f[2]/horizontal:-1;
    const jump=input.jumpStretch??0, bounce=Math.sin(Math.PI*(input.airBounce??0));
    const impact=clamp(input.impact,0,.55);
    const stride=Math.sin(this.time*12)*speed,breath=.025*Math.sin(this.time*3)+.04*stride;
    const up=input.ridePlane?.normal??input.waterNormal;
    const tiltX=up?up[0]/Math.max(.4,up[1]):0, tiltZ=up?up[2]/Math.max(.4,up[1]):0;
    const wave=up&&!input.ridePlane?clamp((input.waterWaveVelY??0)*.08,-.09,.09):0;
    const stretch=1+.38*jump-.22*bounce-impact+breath-wave;
    let count=0;
    for(let slot=0;slot<=this.shots.length;slot++){
      const shot=this.shots[slot-1],{vertices:mesh,rays}=this.meshes[shot?1:0];
      const glide=smooth((shot?shot.glideAmount:input.glideAmount)??0);
      const anim=pose.active&&!shot, bell=shot?0:dome;
      // The split visual shrinks without changing its interaction radius.
      const split=shot?.phase==='separating'?smooth(shot.phaseAge/.22):shot?.phase==='merging'?1-smooth(shot.phaseAge/1.8):1;
      const r=shot?shot.radius*Math.max(.03,split):mix(.27+.046*bell,1.30,spread);
      const width=r*(shot?1:1-.14*jump+.16*bounce+.38*impact-.4*breath+.42*wave+(anim?pose.pulse*.20:0))*(1+glide*.85);
      const side=Math.max(.002,width*(anim?pose.stretch[2]:1)),front=Math.max(.002,width*(anim?pose.stretch[0]:1));
      const height=shot?r*(1-.52*glide):mix((.266-.045*bell)*stretch*(anim?pose.stretch[1]*(1-.6*pose.flatten):1),.037,spread)*(cling?1.15:1)*(1-.48*glide);
      const h=Math.max(.004,height);
      const lean=shot?0:(speed*.045+(anim?(pose.lean??0)*.5:0))*(1-spread);
      const lift=anim?(pose.lift??0)*.5:0;
      const c:Vec=shot?[...shot.center]:[anchor[0],anchor[1]+h*(1-.30*bell)+lift,anchor[2]];
      if(shot?.grounded)c[1]+=.35*r;
      if(cling&&!shot){
        const {point,normal:n}=cling,d=(c[0]-point[0])*n[0]+(c[2]-point[2])*n[2];
        c[0]+=n[0]*(width*.5-d);c[2]+=n[2]*(width*.5-d);
      }
      centers.push(c);radii.push([side,h,front]);clusterIds.push(shot?.id??0);
      const floor=shot?shot.supportY??null:grounded&&!input.submerged&&!input.dewWater&&!input.waterNormal&&!cling?anchor[1]:null;
      const cap=input.dew?dewCap(input,c,radii[slot],floor,shot,true):undefined;
      const uneven=cap&&!input.supportPatch&&this.fitSupport(cap,rays,fx,fz);
      if(input.dew)dewFloor.push(floor);
      for(let i=0;i<mesh.length;i+=11){
        const x=mesh[i],y=mesh[i+1],z=mesh[i+2],skirt=mix(1,mesh[i+3],bell);
        const across=x*side*skirt+(shot?0:.018*stride*(1+y)),along=z*front*skirt+lean*y;
        let dx=across*fz+along*fx,dz=-across*fx+along*fz;
        let nx=x*fz/side+z*fx/front,nz=-x*fx/side+z*fz/front,ny=(y+.21*bell*(1-y*y))/h;
        let dy=h*(Math.max(-1+.30*bell,y)+glide*(.65*(y*y-1)+mesh[i+4]))+lift*y;
        if(!shot){
          if(cling){
            const n=cling.normal,d=.5*(dx*n[0]+dz*n[2]),dot=nx*n[0]+nz*n[2];
            dx-=n[0]*d;dz-=n[2]*d;nx+=n[0]*dot;nz+=n[2]*dot;
          }
          dy-=dx*tiltX+dz*tiltZ;nx+=ny*tiltX;nz+=ny*tiltZ;
        }
        if(cap){
          const w=cap.weight,u=mesh[i+5],v=mesh[i+6],t=mesh[i+7];
          const depth=t*cap.rz+lean*v,span=u*cap.rx;
          let offset=0,sx=u/cap.rx,sz=t/cap.rz,sy=(mesh[i+8]-sz*lean)/cap.height;
          const ray=mesh[i+9],radius=mesh[i+10];
          if(uneven&&radius>this.rimStart[ray]){
            offset=(radius-this.rimStart[ray])*this.rimY[ray];
            sy/=1-offset/cap.height;
            sx-=this.rimGradient[2*ray]*sy*(1-v);
            sz-=this.rimGradient[2*ray+1]*sy*(1-v);
          }
          dx=mix(dx,span*fz+depth*fx,w);dz=mix(dz,-span*fx+depth*fz,w);
          dy=mix(dy,cap.floor-c[1]+v*cap.height+offset*(1-v),w);
          nx=mix(nx,sx*fz+sz*fx,w);nz=mix(nz,-sx*fx+sz*fz,w);
          ny=mix(ny,sy,w);
        }
        const k=count*3,inv=1/Math.sqrt(nx*nx+ny*ny+nz*nz);
        positions[k]=c[0]+dx;positions[k+1]=c[1]+dy;positions[k+2]=c[2]+dz;
        normals[k]=nx*inv;normals[k+1]=ny*inv;normals[k+2]=nz*inv;slots[count++]=slot;
      }
    }
    const wobble=this.wobble.deform(positions,normals,slots,count,centers[0],anchor[1]);
    const visual=input.dew?{dewBounds:measureDew(positions,slots,count,centers),dewFloor}:undefined;
    return {positions,normals,slots,count,centers,radii,clusterIds,shots:this.views(),impacts:this.takeImpacts(),wobble,...visual,
      simMs:stamp-start,meshMs:performance.now()-stamp,particleCount:0,generation:this.generation,
      overflow:false,spread,grounded,shapeBlend:input.shapeBlend};
  }
}
