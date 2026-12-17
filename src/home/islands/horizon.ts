import * as T from 'three';
import {unzlibSync} from 'three/examples/jsm/libs/fflate.module.js';
import {refineRidges,shadeRidges} from './ridge-wash';
import baked from './horizon.generated.json';
import albedo from './horizon-albedo.generated.json';
import {snowFinish} from '../../world/snow/finish';
import {SEA_LEVEL} from '../layout';

export type HorizonId=keyof typeof baked;
const bytes=(data:string)=>Uint8Array.from(atob(data),c=>c.charCodeAt(0));
// Matched-camera detail renders capture self-shading lost when trees, façades and
// terrain become a single surface. A neutral factor preserves the captured hues.
const diffuseVisibility:Record<HorizonId,number>={cangque:.89,atlantis:.62,'four-harbors':.87};

function diffuseMap(id:HorizonId){
  const atlas=albedo[id],palette=bytes(atlas.palette),indices=unzlibSync(bytes(atlas.indices));
  const rgba=new Uint8Array(indices.length*4);
  for(let i=0;i<indices.length;i++){
    const p=indices[i]*3;
    rgba[i*4]=palette[p];rgba[i*4+1]=palette[p+1];rgba[i*4+2]=palette[p+2];rgba[i*4+3]=255;
  }
  const texture=new T.DataTexture(rgba,atlas.size,atlas.size);
  texture.colorSpace=T.SRGBColorSpace;texture.generateMipmaps=true;
  texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter;texture.needsUpdate=true;
  return texture;
}

// All three small meshes travel with the harbor bundle. The first harbor frame can draw
// the skyline even when the separate terrain/material requests have not started.
export function horizonGeometry(id:HorizonId){
  const raw=bytes(baked[id]);
  const [count,indices]=new Uint32Array(raw.buffer,0,2);
  const points=new Int16Array(raw.buffer,8,count*3);
  const indexOffset=8+points.byteLength;
  const index=new Uint16Array(raw.buffer,indexOffset,indices);
  const [minX,minZ,maxX,maxZ]=albedo[id].bounds;
  const uv=new Float32Array(count*2);
  for(let i=0;i<count;i++){
    uv[i*2]=(points[i*3]*.25-minX)/(maxX-minX);
    uv[i*2+1]=(points[i*3+2]*.25-minZ)/(maxZ-minZ);
  }
  const mesh=new T.BufferGeometry();
  mesh.setAttribute('position',new T.Float32BufferAttribute(Float32Array.from(points,p=>p*.25),3));
  mesh.setAttribute('uv',new T.BufferAttribute(uv,2));
  mesh.setIndex(new T.BufferAttribute(index,1));mesh.computeVertexNormals();mesh.computeBoundingSphere();
  return mesh;
}

// Offshore streaming sleeps while the player is on land. Keep quality
// changes independent of that update so the first harbour view uses its preset.
const skylines=new WeakMap<T.Scene,Set<IslandHorizon>>();
export function setHorizonQuality(scene:T.Scene,quality:number){
  skylines.get(scene)?.forEach(h=>h.setQuality(quality));
}

/** Two complementary screen-door masks leave one depth-writing surface per pixel. */
export class IslandHorizon {
  readonly mesh:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;
  readonly coverage={value:0};
  private coarse:T.BufferGeometry;
  private fine?:T.BufferGeometry;
  private lastTime=0;
  private bound=new WeakSet<T.Material>();
  constructor(private scene:T.Scene,id:HorizonId,x:number,z:number,yaw=0){
    const material=new T.MeshStandardMaterial({map:diffuseMap(id),roughness:.85,fog:false,envMapIntensity:id==='cangque'?.55:1});
    material.color.setScalar(diffuseVisibility[id]);
    snowFinish(material,false,'true','true');
    this.coarse=horizonGeometry(id);
    this.mesh=new T.Mesh(this.coarse,material);
    this.mesh.name=id+' · 常驻远景';this.mesh.position.set(x,SEA_LEVEL,z);this.mesh.rotation.y=yaw;
    if(!skylines.has(scene))skylines.set(scene,new Set());
    skylines.get(scene)!.add(this);
    this.mesh.layers.set(1);this.bind(material,true);scene.add(this.mesh);
  }
  bind(material:T.Material,proxy=false){
    if(this.bound.has(material))return;
    this.bound.add(material);
    const compile=material.onBeforeCompile, cache=material.customProgramCacheKey();
    material.customProgramCacheKey=()=>cache+(proxy?'/horizon':'/island-detail');
    material.onBeforeCompile=(shader,renderer)=>{
      compile.call(material,shader,renderer);
      if(proxy)shadeRidges(shader,this.coverage);
      shader.uniforms.islandDetail=this.coverage;
      const mask=proxy?'if(islandCoverageGrain < islandDetail) discard;':'if(islandCoverageGrain >= islandDetail) discard;';
      shader.fragmentShader='uniform float islandDetail;\n'+shader.fragmentShader.replace(/void\s+main\s*\(\s*(?:void)?\s*\)\s*\{/,entry=>entry+`
        float islandCoverageGrain=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
        ${mask}
      `);
    };
  }
  setQuality(quality:number){
    this.mesh.geometry=quality>=.5 ? (this.fine??=refineRidges(this.coarse)) : this.coarse;
  }
  update(inset:number,ready:boolean,now:number){
    const target=ready?T.MathUtils.smoothstep(inset,35,290):0;
    const change=Math.min(.10,Math.max(0,(now-this.lastTime)/1000))*1.6;
    this.lastTime=now;
    this.coverage.value+=T.MathUtils.clamp(target-this.coverage.value,-change,change);
    this.mesh.visible=this.coverage.value<1;
  }
  reset(){this.coverage.value=0;this.lastTime=0;this.mesh.visible=true;}
  dispose(){skylines.get(this.scene)?.delete(this);this.mesh.removeFromParent();this.coarse.dispose();this.fine?.dispose();this.mesh.material.map?.dispose();this.mesh.material.dispose();}
}
