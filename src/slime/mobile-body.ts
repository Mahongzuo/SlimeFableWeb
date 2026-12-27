import {BodyMotion} from './body-motion';
import {clamp, mix, smooth, type FrameInput, type MeshFrame, type Vec} from './types';

// Fixed, unindexed topology matches the planet contact, Atlas and echo renderers.
// Each ring stores its rest normal, bell profile and scalloped canopy lift.
function template(sides:number, bands:number) {
  const points:number[]=[];
  function point(i:number,j:number) {
    const a=i*2*Math.PI/sides,b=j*Math.PI/bands,y=Math.cos(b),r=Math.sin(b);
    points.push(r*Math.cos(a),y,r*Math.sin(a),1-.21*y, .11*Math.cos(6*a)*r*r);
  }
  for(let j=0;j<bands;j++)for(let i=0;i<sides;i++){
    if(j>0){point(i,j);point(i+1,j);point(i,j+1)}
    if(j<bands-1){point(i+1,j);point(i+1,j+1);point(i,j+1)}
  }
  return new Float32Array(points);
}
let templates:Float32Array[]|undefined;
export const MOBILE_VERTICES=3*(816+5*192);
export class MobileBody extends BodyMotion {
  // Same 816 triangles, with more samples around the visible silhouette.
  private readonly meshes=templates??=[template(34,13),template(12,9)];
  private readonly positions=new Float32Array(MOBILE_VERTICES*3);
  private readonly normals=new Float32Array(MOBILE_VERTICES*3);
  private readonly slots=new Float32Array(MOBILE_VERTICES);
  private generation=-1;
  private accumulator=0;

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
    const {positions,normals,slots}=this, centers:Vec[]=[],radii:Vec[]=[],clusterIds:number[]=[];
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
      const shot=this.shots[slot-1],mesh=this.meshes[shot?1:0];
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
      for(let i=0;i<mesh.length;i+=5){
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
        const k=count*3,inv=1/Math.sqrt(nx*nx+ny*ny+nz*nz);
        positions[k]=c[0]+dx;positions[k+1]=c[1]+dy;positions[k+2]=c[2]+dz;
        normals[k]=nx*inv;normals[k+1]=ny*inv;normals[k+2]=nz*inv;slots[count++]=slot;
      }
    }
    return {positions,normals,slots,count,centers,radii,clusterIds,shots:this.views(),impacts:this.takeImpacts(),
      simMs:stamp-start,meshMs:performance.now()-stamp,particleCount:0,generation:this.generation,
      overflow:false,spread,grounded,shapeBlend:input.shapeBlend};
  }
}
