import * as T from 'three';

// One linear, mipmapped sample supplies mineral colour, roughness and physical height.
let mineral: T.Texture | undefined;
export function stoneGrain() {
  if (!mineral) {
    mineral = new T.TextureLoader().load(new URL('textures/stone-grain.png', document.baseURI).href);
    mineral.wrapS = mineral.wrapT = T.RepeatWrapping;
    mineral.anisotropy = 4;
  }
  return mineral;
}

export const surfaceRelief = `
uniform sampler2D stoneGrain;
vec3 mineralAt(vec2 metres) { return texture2D(stoneGrain, metres / 1.4).rgb; }

// Signed surface gradient of a height field in metres, expressed in view space.
vec3 normalFromHeight(vec3 n, vec3 viewPosition, float height) {
  vec3 dx=dFdx(viewPosition), dy=dFdy(viewPosition);
  vec3 rx=cross(dy,n), ry=cross(n,dx);
  float det=dot(dx,rx);
  vec3 gradient=(rx*dFdx(height)+ry*dFdy(height))*sign(det)/max(abs(det),1.e-9);
  return normalize(n-gradient);
}

// Distance inside the nearest bevel in metres. Alternate courses stagger by half a slab.
float slabFace(vec2 p, vec2 size, float bevel) {
  vec2 q=p/size;
  q.x+=.5*mod(floor(q.y),2.);
  vec2 edge=(.5-abs(fract(q)-.5))*size;
  float d=min(edge.x,edge.y);
  return smoothstep(.003,bevel,d);
}
`;
