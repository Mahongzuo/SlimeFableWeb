// This module also runs in the five standalone atlas bundles, each with its own Three.
const textures = new WeakMap();
export function tuftAtlas(T) {
  const cached = textures.get(T.DataTexture);
  if (cached) return cached;
  const pixels = tuftPixels();
  const tex = new T.DataTexture(pixels,512,256,T.RGBAFormat);
  tex.generateMipmaps = true;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  textures.set(T.DataTexture, tex);
  return tex;
}

// Eight banks of bent, tapered leaves. Red stores coverage, green the light
// caught on the edge, blue a flower mask. Leave a gutter for mip filtering.
export function tuftPixels() {
  const pixels = new Uint8Array(512*256*4);
  let state=134821;
  const random=()=>((state=Math.imul(state,1664525)+1013904223)>>>0)/4294967296;
  for(let kind=0;kind<8;kind++){
    const count=[25,31,29,36,41,44,30,36][kind];
    function dab(x,y,r,light,petal=0) {
      for(let row=Math.floor(y-r);row<=y+r;row++)for(let col=Math.floor(x-r);col<=x+r;col++){
        if(col<4||col>123||row<4||row>123||(col-x)**2+(row-y)**2>r*r)continue;
        const i=4*((kind%4)*128+col+512*((kind>>2)*128+row));
        pixels[i]=255;
        pixels[i+1]=light;
        pixels[i+2]=petal;
        pixels[i+3]=255;
      }
    }
    for(let j=0;j<count;j++){
      const x=2*random()-1, flower=kind>=6&&j>count-5;
      const h=flower?85+20*random():(55+59*random())*(1-(kind<2?.30:.54)*Math.abs(x)**2);
      const curl=(kind%2?11:-6)+x*(kind===2?8:19)+9*(random()-.5);
      const base=64+34*x, width=flower?1.4:3.1+random()*3.8,light=105+145*random();
      for(let y=0;y<=h;y++){
        const t=y/h;
        dab(base+curl*t*t,y+4,width*(1-.90*t*t),light);
      }
      if(flower)dab(base+curl,h+4,3.5,255,255);
    }
  }
  return pixels;
}

export const cardFragment = /* glsl */ `
uniform sampler2D uTuftAtlas;
varying vec3 vTuft;
vec3 tuftLight(){
  if(vTuft.z<0.)return vec3(1.);
  vec2 tile=vec2(mod(vTuft.z,4.),floor(vTuft.z*.25));
  vec2 st=(tile+.04+.92*clamp(vTuft.xy,0.,1.))/vec2(4.,2.);
  vec3 p=texture2D(uTuftAtlas,st).rgb;
  float edge=clamp(fwidth(p.r),.02,.36);
  if(p.r<.43-.19*edge)discard;
  return vec3(.79+.32*p.g/max(.35,p.r))+vec3(.64,.25,.08)*p.b;
}
`;

// Stable in world space. Fine variation is integrated out before it aliases.
export const turfGLSL = /* glsl */ `
float turfBrush(vec2 p,float wave,float wind,float footprint){
  float bank=sin(dot(p,vec2(.37,.15))+.89*sin(p.y*.38)) * cos(p.y*.51-p.x*.19);
  float clump=sin(dot(p,vec2(2.4,-1.8))+1.65*bank)*cos(p.y*3.7+.56*sin(p.x*4.1));
  float stroke=sin(p.x*18.+p.y*8.+clump*3.)*sin(p.y*13.-p.x*6.);
  return 1.+.105*bank+.094*clump*(1.-smoothstep(.24,.68,footprint))
    +.065*stroke*(1.-smoothstep(.045,.15,footprint))+.155*wave*wind;
}
`;
