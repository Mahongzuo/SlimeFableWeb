import * as T from 'three';
import type {Vec} from '../slime/types';

// Geometry and contact tests use the same footprint. The narrow bright edge
// stays visible over grass while the interior shows the time to impact.
export class Warning {
  readonly mesh:T.Mesh;
  constructor(at:Vec,public radius:number,public inner:number,public lane:number,angle:number,color:number,offset:number){
    this.mesh=new T.Mesh(new T.PlaneGeometry(2*radius,2*(lane||radius)),new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
      uniforms:{tint:{value:new T.Color(color)},progress:{value:0},hole:{value:inner/radius},line:{value:lane?1:0}},
      vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 v; uniform vec3 tint; uniform float progress,hole,line;
        void main(){
          float d=line>.5?max(abs(v.x),abs(v.y)):length(v);
          if(d>1.||d<hole)discard;
          float x=(d-hole)/(1.-hole);
          float edge=max(smoothstep(.935,.97,x),hole>0.?1.-smoothstep(.03,.065,x):0.);
          float front=(1.-smoothstep(.015,.052,abs(x-progress)))*progress;
          vec3 c=mix(tint,vec3(1.,.86,.68),progress*progress*.47);
          gl_FragColor=vec4(c,.075+.13*progress+.65*edge+.36*front);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }));
    this.mesh.position.fromArray(at);this.mesh.position.y+=.23+offset*.018;
    this.mesh.rotation.set(-Math.PI/2,angle,0,'YXZ');
    this.mesh.renderOrder=3;
  }
  contains(v:Vec){
    const x=v[0]-this.mesh.position.x,z=v[2]-this.mesh.position.z,a=this.mesh.rotation.y;
    if(this.lane)return Math.abs(x*Math.cos(a)-z*Math.sin(a))<=this.radius&&Math.abs(z*Math.cos(a)+x*Math.sin(a))<=this.lane;
    const d=Math.hypot(x,z);return d<=this.radius&&d>=this.inner;
  }
  dispose(){this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose()}
}
