import * as T from 'three';
import {SEA_LEVEL} from '../../layout';

// Local, world-anchored fans of droplets. Launch on the same incoming crest as the foam shader.
export class BreakerSpray{
  private readonly mesh:T.Points<T.BufferGeometry,T.ShaderMaterial>;
  private cell='';
  constructor(parent:T.Object3D){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array(3*64*256),3));
    geo.setAttribute('shoreDistance',new T.BufferAttribute(new Float32Array(64*256),1));
    const mat=new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{time:{value:0},light:{value:1},wind:{value:1}},
      vertexShader:`
        uniform float time,light,wind;
        attribute float shoreDistance;
        varying float opacity;
        float rand(float p){return fract(sin(p*17.397)*4153.317);}
        void main(){
          float i=float(gl_VertexID);
          vec2 p=position.xz;
          float group=.5+.5*sin(dot(p,vec2(.124,-.079))+.71*time+sin(dot(p,vec2(.23,.13))));
          float phase=shoreDistance*.71+time*1.86+1.28*group+.54;
          float age=fract(phase*.159155+.86-.07*rand(i))*3.38;
          float strength=(.58+.31*rand(floor(i/256.)+21.))*(.55+.45*group);
          float h=age*(wind*strength*(2.6+rand(i*3.)*5.5)-4.905*age);
          vec3 v=position+vec3((rand(i*4.)-.42)*2.6*age,h,(rand(i*7.)-.54)*2.2*age);
          vec4 mv=viewMatrix*vec4(v,1.);
          gl_Position=projectionMatrix*mv;
          gl_PointSize=clamp((12.+pow(rand(i*2.),4.)*97.)/max(1.,-mv.z),1.,15.);
          if(h<=0.)gl_Position=vec4(2.,2.,2.,1.);
          opacity=smoothstep(.0,.17,h)*(1.-smoothstep(65.,125.,-mv.z))*(.32+.42*rand(i+33.));
        }`,
      fragmentShader:`
        uniform float light;varying float opacity;
        void main(){
          vec2 p=gl_PointCoord*2.-1.;
          p.x*=1.6;
          float f=1.-smoothstep(.02,1.,dot(p,p));
          float mist=fract(sin(dot(floor(gl_PointCoord*17.),vec2(17.13,57.57)))*4231.);
          gl_FragColor=vec4(vec3(.82,.93,1.)*(.08+.92*light),opacity*f*(.26+.74*mist));
        }`,
    });
    this.mesh=new T.Points(geo,mat);
    this.mesh.frustumCulled=false;this.mesh.layers.mask=parent.layers.mask;this.mesh.renderOrder=3;parent.add(this.mesh);
  }
  sync(camera:T.Vector3,time:number,light:number,wind:number,margin:(x:number,z:number)=>number){
    const mesh=this.mesh,u=mesh.material.uniforms;
    u.time.value=time;u.light.value=light;u.wind.value=wind;
    mesh.visible=camera.y>SEA_LEVEL&&camera.y<105;
    if(!mesh.visible)return;
    const cx=Math.floor(camera.x/32)*32,cz=Math.floor(camera.z/32)*32,key=cx+','+cz;
    if(key===this.cell)return;
    this.cell=key;
    const {position:pos,shoreDistance}=mesh.geometry.attributes;
    let n=0;
    for(let a=cx-112;a<=cx+144&&n<64*256;a+=5)for(let b=cz-112;b<=cz+144&&n<64*256;b+=5){
      const x=a+1.76*Math.cos(b*8+a),z=b+2.6*Math.sin(a*8+b);
      const d=margin(x,z);
      if(d<-.28||d>2.2)continue;
      for(let j=0;j<256;j++){
        shoreDistance.setX(n,d);
        pos.setXYZ(n++,x+1.36*Math.sin(j*13)*Math.cos(j),SEA_LEVEL+.04,z+.88*Math.sin(j*32)*Math.cos(j*2));
      }
    }
    shoreDistance.needsUpdate=pos.needsUpdate=true;mesh.geometry.setDrawRange(0,n);
  }
  dispose(){this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose();}
}
