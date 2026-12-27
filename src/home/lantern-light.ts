import * as T from 'three';
import type {Box} from '../slime/types';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {inland} from '../world/map';
import {portalSlots,plazaCenter} from './layout';
import {HOUSE} from './ninglu-layout';

// Each channel stores irradiance on a horizontal slice, two metres apart.
// Interpolate between slices on the receiving surface. No overlapping floor
// discs, moving light selection, or per-lamp loop in the fragment shader.
export const lamplight={value:0};
export const parkPosts=[[7,35],[17,41],[11,49],[-1,56],[7,65],[-3,77]] as const;
const waylights=[[.45,18.35],[-2,22.25],[6.1,26.6],[12.2,27.45]] as const;
type Lamp={x:number;y:number;z:number;power:number;reach:number;halo:number};
export function lamps(){
  const all:Lamp[]=[];
  const add=(x:number,y:number,z:number,power:number,reach:number,halo:number)=>all.push({x,y,z,power,reach,halo});
  const house=(x:number,y:number,z:number,power:number,reach:number,halo:number)=>
    add(HOUSE.x+x*HOUSE.scale,HOUSE.y+y*HOUSE.scale,HOUSE.z+z*HOUSE.scale,power,reach,halo);
  for(const side of [-1,1]){
    house(side*2.1,2.69,9.48,1.45,4.6,1.6);
    house(side*6,2.36,-.95,1.12,4.3,1.45);
  }
  for(const x of [-8,-4,0,4,8])house(x,5.7,-1.62,.82,3.7,1.32);
  for(const x of [-9.82,6.18])house(x,2.24,5.7,1.06,3.9,1.28);
  for(const x of [-7.8,7.8])house(x,1.45,3,.56,3.1,0);
  house(0,1.8,-3.7,.83,3.9,0);
  add(plazaCenter[0],1.68,plazaCenter[2],1.15,3.45,0);
  for(const [x,z] of parkPosts)add(x,inland(x,z)+3.45,z,2.45,7.1,2.05);
  for(const [x,z] of waylights)add(x,.88,z,1.04,3.6,1.28);
  for(const slot of portalSlots){
    const [x,,z]=slot.position,c=Math.cos(slot.yaw),s=Math.sin(slot.yaw);
    for(const side of [-1,1])add(x+side*1.44*c+.265*s,3.86,z-side*1.44*s+.265*c,.64,4.8,1.05);
  }
  return all;
}

const size=512,scale=size/128;
let atlas:T.DataTexture|undefined;
export function lampMap(){
  if(atlas)return atlas;
  const data=new Uint8Array(size*size*4);
  for(const l of lamps()){
    const u=(l.x+64)*scale-.5,v=(l.z+32)*scale-.5,r=l.reach*scale;
    for(let j=Math.max(0,Math.floor(v-r));j<=Math.min(size-1,v+r);j++)
      for(let i=Math.max(0,Math.floor(u-r));i<=Math.min(size-1,u+r);i++)
        for(let k=0;k<4;k++){
          const d2=(((i-u)**2+(j-v)**2)/scale**2+(k*2-l.y)**2)/l.reach**2;
          if(d2>=1)continue;
          const light=l.power*(1-d2)**2/(1+5*d2);
          const index=(j*size+i)*4+k;
          data[index]=Math.min(255,data[index]+Math.round(164*light));
        }
  }
  atlas=new T.DataTexture(data,size,size);
  atlas.magFilter=atlas.minFilter=T.LinearFilter;atlas.needsUpdate=true;
  return atlas;
}
export function lampUniforms(){return {uLampMap:{value:lampMap()},uLampLevel:lamplight};}
export const lampShader=`
uniform sampler2D uLampMap;
uniform float uLampLevel;
vec3 lanternIrradiance(vec3 p){
  if(uLampLevel<.001||p.y>9.||p.y< -1.)return vec3(0.);
  vec2 coord=(p.xz+vec2(64.,32.))/128.;
  vec4 bands=texture2D(uLampMap,coord);
  vec4 w=max(1.-abs(vec4(0.,1.,2.,3.)-clamp(p.y*.5,0.,3.)),0.);
  float light=dot(bands,w)*(1.-smoothstep(6.,9.,p.y))*smoothstep(-1.,-.12,p.y);
  return vec3(1.65,.72,.235)*light*uLampLevel;
}
`;

export function lightSurface(mat:T.MeshStandardMaterial){
  const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'-lantern';
  mat.onBeforeCompile=function(shader,renderer){
    compile.call(this,shader,renderer);
    Object.assign(shader.uniforms,lampUniforms());
    shader.vertexShader='varying vec3 vLampWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vec4 lampPoint=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        lampPoint=instanceMatrix*lampPoint;
      #endif
      vLampWorld=(modelMatrix*lampPoint).xyz;`);
    shader.fragmentShader=lampShader+'varying vec3 vLampWorld;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*lanternIrradiance(vLampWorld);
      #include <opaque_fragment>`);
  };
}

const emitters=new Set<T.MeshStandardMaterial>();
export function silk(color=0xffcd79){
  const m=new T.MeshStandardMaterial({color,roughness:.72,emissive:0xff9c39,emissiveIntensity:.12});
  emitters.add(m);m.addEventListener('dispose',()=>emitters.delete(m));
  return m;
}

function eachLantern(ground:(x:number,z:number)=>number,lantern:(x:number,y:number,z:number,s:number,post:boolean)=>void){
  for(const [x,z] of waylights)lantern(x,ground(x,z)-.025,z,1,true);
  for(const [x,z] of parkPosts)lantern(x,ground(x,z)+3.45-.905*1.67,z,1.67,false);
}

export function gardenLanternBoxes(ground:(x:number,z:number)=>number){
  const boxes:Box[]=[];
  eachLantern(ground,(x,y,z,s,post)=>{
    const part=(name:string,r:number,lo:number,hi:number)=>boxes.push({
      name:'garden-lantern-'+name,min:[x-r*s,y+lo*s,z-r*s],max:[x+r*s,y+hi*s,z+r*s],camera:false,climbable:false});
    // Park poles are already baked into the height field. Keep the halo passable.
    if(post){
      part('foot',.22,-.06,.17);
      part('post',.15,.16,.66);
    }
    part('paper',.205,.66,1.06);
    part('roof',.28,1.06,1.368);
  });
  return boxes;
}

export function gardenLanterns(ground:(x:number,z:number)=>number){
  const root=new T.Group();root.name='garden-lanterns';root.userData.skipHeightBake=true;
  const slate=new T.MeshStandardMaterial({color:0x42575a,roughness:.87});
  const brass=new T.MeshStandardMaterial({color:0xaf8850,roughness:.61});
  lightSurface(slate);lightSurface(brass);
  // Batch all fixed fittings by material. Reuse the park poles and add
  // a capped hexagonal lantern head to each one.
  const paper=silk();
  const batches=new Map<T.Material,T.BufferGeometry[]>();
  function piece(mat:T.Material,geo:T.BufferGeometry,x:number,y:number,z:number){
    if(!batches.has(mat))batches.set(mat,[]);
    batches.get(mat)!.push(geo.translate(x,y,z));
  }
  function lantern(x:number,y:number,z:number,s:number,post:boolean){
    const ring=(a:number,b:number,start:number,h:number,mat:T.Material)=>
      piece(mat,new T.CylinderGeometry(a*s,b*s,h*s,6),x,y+(start+h/2)*s,z);
    if(post){
      ring(.15,.22,0,.17,slate);ring(.098,.13,.17,.49,slate);
    }
    ring(.22,.15,.66,.09,slate);ring(.171,.171,.75,.31,paper);
    ring(.29,.22,1.06,.043,brass);ring(.055,.29,1.103,.17,slate);
    ring(.018,.059,1.273,.095,brass);
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3;
      piece(slate,new T.CylinderGeometry(.015*s,.015*s,.31*s,5),
        x+.17*s*Math.sin(a),y+.905*s,z+.17*s*Math.cos(a));
    }
  }
  eachLantern(ground,lantern);
  for(const [material,parts] of batches){
    const mesh=new T.Mesh(mergeGeometries(parts),material);
    mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
    for(const g of parts)g.dispose();
  }
  // A single depth-tested billboard batch keeps the halo behind nearby
  // walls and trees. The solid lanterns themselves supply the bright core.
  const glow=new T.ShaderMaterial({
    uniforms:{uLampLevel:lamplight},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec2 vGlow;
      void main(){
        vGlow=uv*2.-1.;
        vec4 center=modelViewMatrix*instanceMatrix[3];
        center.xy+=position.xy*length(instanceMatrix[0].xyz);
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader:`
      varying vec2 vGlow;
      uniform float uLampLevel;
      void main(){
        float fade=pow(max(0.,1.-length(vGlow)),3.);
        gl_FragColor=vec4(1.,.41,.082,.62*fade*uLampLevel);
      }`
  });
  const sources=lamps().filter(l=>l.halo>0);
  const halos=new T.InstancedMesh(new T.PlaneGeometry(),glow,sources.length);
  halos.name='lantern-halos';root.add(halos);
  sources.forEach((l,i)=>halos.setMatrixAt(i,new T.Matrix4().makeScale(l.halo,l.halo,1).setPosition(l.x,l.y,l.z)));
  root.traverse(o=>{o.userData.walkThrough=true;o.layers.set(1);});
  return {root,update(day:number){
    lamplight.value=1-T.MathUtils.smoothstep(day,.025,.42);
    halos.visible=lamplight.value>.001;
    for(const m of emitters)m.emissiveIntensity=.12+3.4*lamplight.value;
  }};
}
