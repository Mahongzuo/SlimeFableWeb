import * as THREE from 'three';

// Coordinates are in native harbour metres. Samples are at integer grid vertices.
export const fieldOrigin=[-192,-96] as const;
export const fieldSize=512;
const textures=new WeakMap<object,THREE.DataTexture>();
const islandUniforms=new WeakMap<object,ReturnType<typeof newIslandField>>();
function newFieldTexture(){
  const texture=new THREE.DataTexture(new Uint8Array(fieldSize*fieldSize*4),fieldSize,fieldSize);
  texture.minFilter=texture.magFilter=THREE.LinearFilter;
  texture.needsUpdate=true;
  return texture;
}
export function magicTexture(ctx:object) {
  let texture=textures.get(ctx);
  if(!texture){
    texture=newFieldTexture();textures.set(ctx,texture);
  }
  return texture;
}
export const magicFieldShader=`
uniform sampler2D uWildMagic;
vec4 magicField(vec2 xz){return texture2D(uWildMagic,(xz+vec2(192.5,96.5))/512.);}
`;
function newIslandField(){
  return {uWildMagic:{value:newFieldTexture()},uMagicOrigin:{value:new THREE.Vector2(1e8,1e8)}};
}
export function islandMagicUniforms(ctx:object){
  let uniforms=islandUniforms.get(ctx);
  if(!uniforms){uniforms=newIslandField();islandUniforms.set(ctx,uniforms);}
  return uniforms;
}
export const islandMagicFieldShader=`
uniform sampler2D uWildMagic;
uniform vec2 uMagicOrigin;
vec4 magicField(vec2 xz){
  vec2 uv=(xz-uMagicOrigin+.5)/512.;
  if(any(lessThan(uv,vec2(0.)))||any(greaterThanEqual(uv,vec2(1.))))return vec4(0.);
  return texture2D(uWildMagic,uv);
}
`;
export function fieldIndex(x:number,z:number,ox:number=fieldOrigin[0],oz:number=fieldOrigin[1]){
  const i=x-ox,j=z-oz;
  return i>=0&&i<fieldSize&&j>=0&&j<fieldSize?j*fieldSize+i:-1;
}

