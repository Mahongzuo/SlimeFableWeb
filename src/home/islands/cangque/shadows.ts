import {mobile} from '../../../game/mobile';
import * as T from 'three';
import {data,bytes,modelGeometry} from './graphics';

/** Source-style city / shelf / mountain maps. Static casters do not depend on visual streaming. */
export class IslandShadows {
  private scene=new T.Scene();
  private camera=new T.OrthographicCamera();
  private direction=new T.Vector3(Infinity,0,0);
  private geometries:T.BufferGeometry[]=[];
  private instances:T.InstancedMesh[]=[];
  private targets:T.WebGLRenderTarget[]=[];
  private matrices=[new T.Matrix4(),new T.Matrix4(),new T.Matrix4()];
  private renders=0;
  private sizes:number[]=[];
  private ready=false;
  private depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});
  readonly uniforms={
    cqShadow0:{value:null as T.Texture|null},cqShadow1:{value:null as T.Texture|null},cqShadow2:{value:null as T.Texture|null},
    cqShadowMatrices:{value:this.matrices},cqShadowTexels:{value:new T.Vector3()},cqShadowsReady:{value:0},
  };
  private cityQuality=0;
  setQuality(quality:number){this.cityQuality=quality;}
  async load(terrain:T.BufferGeometry|null,crownDepth:T.MeshDepthMaterial,signal:AbortSignal,
    source?:{batches:()=>Promise<Record<string,{kind:number;cells:number[][]}>>;geometry:(id:number)=>Promise<T.BufferGeometry>;yaw:number}){
    const batches=source?await source.batches():await data<Record<string,{kind:number;cells:number[][]}>>('shadow-casters',signal);
    const meshes=await Promise.all(Object.entries(batches).map(async ([id,row])=>({
      row,geometry:source?(await source.geometry(+id)).clone():modelGeometry(await bytes((row.kind===1?'lod':'m')+id,signal),row.kind),
    })));
    if(signal.aborted){for(const m of meshes)m.geometry.dispose();return;}
    if(terrain){const ground=new T.Mesh(terrain.clone(),this.depth);this.geometries.push(ground.geometry);this.scene.add(ground);}
    if(source)this.scene.rotation.y=source.yaw;
    const dummy=new T.Object3D();
    for(const {row,geometry} of meshes){
      this.geometries.push(geometry);
      for(const rows of row.cells){
        const mesh=new T.InstancedMesh(geometry,row.kind===1?crownDepth:this.depth,rows.length/9);
        for(let i=0;i<rows.length;i+=9){
          dummy.position.fromArray(rows,i);dummy.quaternion.fromArray(rows,i+4);
          dummy.scale.set(rows[i+3],rows[i+3]*rows[i+8],rows[i+3]);dummy.updateMatrix();mesh.setMatrixAt(i/9,dummy.matrix);
        }
        mesh.computeBoundingSphere();this.instances.push(mesh);this.scene.add(mesh);
      }
    }
    this.scene.updateMatrixWorld(true);this.ready=true;
  }
  update(renderer:T.WebGLRenderer,sun:T.DirectionalLight){
    if(!this.ready)return;
    const direction=sun.position.clone().sub(sun.target.position).normalize();
    const size=mobile?512:Math.min(renderer.capabilities.maxTextureSize,sun.shadow.mapSize.x<2048?1024:sun.shadow.mapSize.x>=4096?4096:this.cityQuality>=.65?3072:2048);
    if(this.sizes[0]!==size){
      this.targets.forEach(t=>t.dispose());
      this.sizes=[size,Math.min(size,2048),Math.min(size,1024)];
      this.targets=this.sizes.map(n=>new T.WebGLRenderTarget(n,n,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:true}));
      this.uniforms.cqShadowTexels.value.set(...this.sizes.map(n=>1/n) as [number,number,number]);
      this.direction.set(Infinity,0,0);
    }
    // A stationary sun and a walking camera reuse all three maps, including on low quality.
    if(direction.distanceToSquared(this.direction)<.000009)return;
    const target=renderer.getRenderTarget(),auto=renderer.autoClear,clear=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha();
    const shadows=renderer.shadowMap.enabled;
    try{
      renderer.shadowMap.enabled=false;renderer.autoClear=true;renderer.setClearColor(0xffffff,1);
      for(let i=0;i<3;i++){
        const radius=[480,1400,6800][i],depth=[1800,5200,18000][i],c=this.camera;
        Object.assign(c,{left:-radius,right:radius,top:radius,bottom:-radius,near:1,far:depth});
        c.position.copy(direction).multiplyScalar(depth*.5);c.lookAt(0,0,0);c.updateMatrixWorld();c.updateProjectionMatrix();
        this.matrices[i].multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);
        renderer.setRenderTarget(this.targets[i]);renderer.render(this.scene,c);this.renders++;
      }
      this.uniforms.cqShadow0.value=this.targets[0].texture;this.uniforms.cqShadow1.value=this.targets[1].texture;
      this.uniforms.cqShadow2.value=this.targets[2].texture;this.uniforms.cqShadowsReady.value=1;this.direction.copy(direction);
    }finally{
      renderer.setRenderTarget(target);renderer.setClearColor(clear,alpha);renderer.autoClear=auto;renderer.shadowMap.enabled=shadows;
    }
  }
  inspect(){return {ready:this.ready,renders:this.renders,sizes:this.sizes,casters:this.instances.length,direction:this.direction.toArray()};}
  dispose(){this.ready=false;this.uniforms.cqShadowsReady.value=0;this.targets.forEach(t=>t.dispose());this.geometries.forEach(g=>g.dispose());this.instances.forEach(m=>m.dispose());this.depth.dispose();this.scene.clear();}
}

export const islandShadowShader=`
uniform sampler2D cqShadow0,cqShadow1,cqShadow2;
uniform mat4 cqShadowMatrices[3];
uniform vec3 cqShadowTexels;
uniform float cqShadowsReady;
float cqCompare(sampler2D tex,vec2 uv,float z){return step(z,unpackRGBAToDepth(texture2D(tex,uv)));}
float cqBilinear(sampler2D tex,vec2 uv,float z,float texel){
  vec2 p=uv/texel-.5,f=fract(p),a=(floor(p)+.5)*texel;
  return mix(mix(cqCompare(tex,a,z),cqCompare(tex,a+vec2(texel,0.),z),f.x),
    mix(cqCompare(tex,a+vec2(0.,texel),z),cqCompare(tex,a+texel,z),f.x),f.y);
}
float cqTap(sampler2D tex,vec3 q,float texel){
  #ifdef SITE_COMPACT_SHADOW
  return cqBilinear(tex,q.xy,q.z,texel);
  #else
  float sum=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)sum+=cqBilinear(tex,q.xy+vec2(float(x),float(y))*texel*1.65,q.z,texel);
  return sum/9.;
  #endif
}
float cqMapEdge(vec3 q){return max(max(abs(q.x*2.-1.),abs(q.y*2.-1.)),abs(q.z*2.-1.));}
float cqFarShadow(vec3 p,vec3 n){
  vec3 q0=(cqShadowMatrices[0]*vec4(p+n*(.12*2048.*cqShadowTexels.x),1.)).xyz*.5+.5;
  float e0=cqMapEdge(q0);
  if(e0<.88)return cqTap(cqShadow0,q0,cqShadowTexels.x);
  vec3 q1=(cqShadowMatrices[1]*vec4(p+n*(.65*2048.*cqShadowTexels.y),1.)).xyz*.5+.5;
  float e1=cqMapEdge(q1),far=1.;
  if(e1<.88)far=cqTap(cqShadow1,q1,cqShadowTexels.y);
  else{
    vec3 q2=(cqShadowMatrices[2]*vec4(p+n*4.,1.)).xyz*.5+.5;
    far=cqMapEdge(q2)<.99?cqTap(cqShadow2,q2,cqShadowTexels.z):1.;
    if(e1<.98)far=mix(cqTap(cqShadow1,q1,cqShadowTexels.y),far,smoothstep(.88,.98,e1));
  }
  if(e0<.98)far=mix(cqTap(cqShadow0,q0,cqShadowTexels.x),far,smoothstep(.88,.98,e0));
  return far;
}
float cqResolveShadow(float nearShadow,vec4 nearCoord,vec3 p,vec3 n){
  if(cqShadowsReady<.5)return nearShadow;
  vec3 q=nearCoord.xyz/nearCoord.w;
  float edge=cqMapEdge(q);
  // Never fade to unshadowed light: blend into the next complete map, as in the source.
  float far=mix(1.,cqFarShadow(p,n),.86);
  return mix(nearShadow,far,smoothstep(.78,.96,edge));
}
`;

export function patchIslandShadows(shader:T.WebGLProgramParametersWithUniforms,shadows:IslandShadows,compact=false){
  Object.assign(shader.uniforms,shadows.uniforms);
  // Insert after packing, whose decoder the cached depth maps share with the near map.
  shader.fragmentShader=shader.fragmentShader.replace('#include <packing>','#include <packing>\n'+(compact?'#define SITE_COMPACT_SHADOW\n':'')+islandShadowShader);
  const chunk=T.ShaderChunk.lights_fragment_begin;
  const call='getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] )';
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',chunk.replace(call,
    `cqResolveShadow(${call},vDirectionalShadowCoord[ i ],cqPosition,inverseTransformDirection(geometryNormal,viewMatrix))`));
}
