import * as T from 'three';
import {SEA_LEVEL} from '../../layout';
import type {Box,Vec} from '../../../slime/types';
import {snowFinish} from '../../../world/snow/finish';

export const deck=10.12;
const up=new T.Vector3(0,1,0);
const pi=Math.PI;

// Strips share their long edges, with a curved valance cut into each end.
function canvasStrip(){
  const positions:number[]=[],indices:number[]=[];
  const sections=8;
  for(let i=0;i<=sections;i++){
    const t=i/sections,x=t-.5;
    const hem=-.12-.22*Math.sin(t*pi);
    const points=[[-1.8,hem],[-1.8,0],[-1.15,.18],[-.52,.5],[0,.85],[.52,.5],[1.15,.18],[1.8,0],[1.8,hem]];
    const n=points.length;
    points.forEach(([z,y],j)=>{
      positions.push(x,y,z);
      const a=i*n+j;
      if(i&&j)indices.push(a-n-1,a-n,a,a-n-1,a,a-1);
    });
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setIndex(indices);g.computeVertexNormals();return g;
}

// A shared irregular crown with lance-shaped leaves breaking up the silhouette.
function canopy(){
  const core=new T.IcosahedronGeometry(.48,1);
  const points:number[]=[],colors:number[]=[],normals:number[]=[];
  const v=new T.Vector3();
  function add(p:T.Vector3,shade:number){
    points.push(p.x,p.y,p.z);
    colors.push(shade,shade,shade);
    const n=p.clone().normalize();
    normals.push(n.x,n.y,n.z);
  }
  for(let i=0;i<core.attributes.position.count;i++){
    v.fromBufferAttribute(core.attributes.position,i);
    v.multiplyScalar(1+.14*Math.cos(v.x*14+v.z*6)*Math.sin(v.y*12));
    add(v,.76+v.y*.57);
  }
  core.dispose();
  for(let i=0;i<52;i++){
    const a=i*2.4,h=i/26-.98,r=Math.sqrt(1-h*h);
    const direction=new T.Vector3(r*Math.sin(a),h,r*Math.cos(a));
    const root=direction.clone().multiplyScalar(.38);
    const tip=direction.clone().multiplyScalar(.63+.055*Math.sin(i)).addScaledVector(up,.09);
    const mid=root.clone().lerp(tip,.53);
    const side=new T.Vector3(Math.cos(a),0,-Math.sin(a)).multiplyScalar(.075);
    side.applyAxisAngle(direction,i*1.83);
    const left=mid.clone().sub(side),right=mid.clone().add(side),s=1.16+.32*h+.31*Math.cos(i*3.6);
    add(root,.55);add(left,s);add(tip,s*1.27);
    add(root,.55);add(tip,s*1.27);add(right,s);
  }
  const g=new T.BufferGeometry();
  for(const [name,data] of Object.entries({position:points,color:colors,normal:normals}))
    g.setAttribute(name,new T.Float32BufferAttribute(data,3));
  return g;
}
function shapes(){
  return {
    canopy:canopy(),
    canvas:canvasStrip(),
    box:new T.BoxGeometry(),
    post:new T.CylinderGeometry(1,1,1,12),
    vase:new T.CylinderGeometry(1,.72,1,10),
    hip:new T.CylinderGeometry(.38,1,1,8,1,false,pi/8),
    spire:new T.ConeGeometry(1,1,8,1,false,pi/8),
    ball:new T.SphereGeometry(.5,7,4),
    foliage:new T.DodecahedronGeometry(.5),
    gore:new T.CylinderGeometry(.045,1,1,1,1,true,0,pi/6),
    arch:new T.TorusGeometry(1,.10,6,20,pi),
    lamp:new T.SphereGeometry(.5,8,6),
    flag:new T.ConeGeometry(.5,1,3,1,false,pi/2),
  };
}
type Shape=keyof ReturnType<typeof shapes>;
type Piece={matrix:T.Matrix4;color:T.Color};

// One draw per primitive, including fruit, roof trim and the strands of lights.
// Each shop is authored facing +Z. Its collider follows the same local frame.
export class MarketKit{
  readonly boxes:Box[]=[];
  readonly lamps:Vec[]=[];
  readonly root=new T.Group();
  private lights=new T.MeshBasicMaterial({side:T.DoubleSide});
  private night={value:0};
  private solid=new T.MeshStandardMaterial({roughness:.78,side:T.DoubleSide});
  private leaves=snowFinish(new T.MeshStandardMaterial({roughness:.85,vertexColors:true,side:T.DoubleSide}));
  private batches=new Map<Shape,Piece[]>();
  private frame=new T.Matrix4();
  private yaw=0;
  private item=new T.Object3D();
  constructor(private cx:number,private cz:number){
    this.root.name='east-quay-market';
    this.root.position.y=deck;
    this.solid.customProgramCacheKey=()=>'quay-lanterns';
    this.solid.onBeforeCompile=shader=>{
      shader.uniforms.quayNight=this.night;
      shader.vertexShader='varying vec3 quayPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\nquayPoint=(instanceMatrix*vec4(transformed,1.)).xyz;');
      shader.fragmentShader='varying vec3 quayPoint;uniform float quayNight;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 p=quayPoint-vec3(407.,0.,13.);
        float tower=1.-smoothstep(2.8,3.6,length(p.xz));
        float dial=tower*(1.-smoothstep(1.1,1.37,abs(p.y-6.26)));
        float light=.075+.16*exp(-.35*pow(abs(p.y-2.28),2.))+.13*tower+.54*dial;
        float facing=.74+.26*inverseTransformDirection(normal,viewMatrix).y;
        outgoingLight+=quayNight*light*facing*diffuseColor.rgb*vec3(1.,.65,.32);
        #include <opaque_fragment>`);
    };
    snowFinish(this.solid);
  }
  setDaylight(day:number){
    const night=1-T.MathUtils.smoothstep(day,.06,.53);
    this.night.value=night;
    this.lights.color.setScalar(1+night*.87);
    this.leaves.emissive.setRGB(.005*night,.009*night,.004*night);
    return night;
  }
  place(x:number,z:number,yaw=0){
    this.yaw=yaw;
    this.frame.makeRotationY(yaw).setPosition(x,0,z);
  }
  hit(x:number,z:number,w:number,d:number,h:number,base=0){
    const p=new T.Vector3(x,0,z).applyMatrix4(this.frame);
    const X=this.cx+p.x,Z=this.cz+p.z,y=SEA_LEVEL+deck+base;
    this.boxes.push({name:'east-quay-market',min:[X-w/2,y,Z-d/2],max:[X+w/2,y+h,Z+d/2],yaw:this.yaw});
  }
  part(kind:Shape,c:number,x:number,y:number,z:number,w:number,h=w,d=w,yaw=0,rx=0,rz=0){
    this.item.position.set(x,y,z);
    this.item.scale.set(w,h,d);
    this.item.rotation.set(rx,yaw,rz,'YXZ');
    if(kind==='lamp'){
      const p=this.item.position.clone().applyMatrix4(this.frame);
      this.lamps.push([p.x,p.y,p.z]);
    }
    this.push(kind,c);
  }
  private push(kind:Shape,c:number){
    this.item.updateMatrix();
    if(!this.batches.has(kind))this.batches.set(kind,[]);
    this.batches.get(kind)!.push({matrix:this.item.matrix.clone().premultiply(this.frame),color:new T.Color(c)});
  }
  beam(c:number,from:Vec,to:Vec,r:number){
    const d=new T.Vector3(...to).sub(new T.Vector3(...from));
    this.item.position.set(...from).addScaledVector(d,.5);
    this.item.scale.set(r,d.length(),r);
    this.item.quaternion.setFromUnitVectors(up,d.normalize());
    this.push('post',c);
  }
  finish(){
    const geometry=shapes();
    for(const kind of Object.keys(geometry) as Shape[]){
      const parts=this.batches.get(kind);
      if(!parts){geometry[kind].dispose();continue;}
      const glow=kind==='lamp';
      const mesh=new T.InstancedMesh(geometry[kind],glow?this.lights:kind==='canopy'?this.leaves:this.solid,parts.length);
      parts.forEach(({matrix,color},i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color);});
      mesh.name='quay-'+kind;mesh.layers.set(1);
      mesh.castShadow=mesh.receiveShadow=!glow;
      mesh.computeBoundingSphere();
      this.root.add(mesh);
    }
    this.batches.clear();
  }
  dispose(){
    this.root.removeFromParent();
    for(const mesh of this.root.children as T.InstancedMesh[]){
      mesh.dispose();mesh.geometry.dispose();
    }
    this.solid.dispose();this.leaves.dispose();this.lights.dispose();this.root.clear();
  }
}
