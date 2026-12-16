import {cardFragment,turfGLSL} from '../src/home/foliage/meadow-lod.js';

// The native volume owns the map mask, palette, shadows and disc transform.
// Replace the two sparse rings in place so their CPU culling still applies.
export function atlasGrass(patch) {
  patch("import { LIB }", "import {tuftAtlas} from '@atlas-meadow';\nimport { LIB }");
  patch('uCamDisc: { value:', 'uTuftAtlas:{value:tuftAtlas(THREE)}, uCamDisc: { value:');
  patch('attribute vec2 aCell;', 'varying vec3 vTuft; attribute vec2 aCell;');
  patch('float ang = r2*6.2831853 + aBlade.z*6.2831853;',`
  bool clumpCard=uSpacing>.5;
  float ang = r2*6.2831853 + (clumpCard?aBlade.w*1.5707963:aBlade.z*6.2831853);
  vTuft=clumpCard?vec3(aBlade.y*.5+.5,aBlade.x,floor(r1*8.)):vec3(-1.);`);
  patch('float gust = sin(uTime',`
  if(clumpCard){
    float up=abs(root.y-uViewPos.y)/max(.01,dist);
    float lift=1.-smoothstep(.27,.82,up);
    float footprint=clamp(1.85/projectionMatrix[1][1],.75,1.4);
    float retire=1.-smoothstep(61.,142.,dist*footprint);
    float weight=fade*mix(.18,1.,lift)*retire;
    float halfSpan=min(.68,uSpacing*.56)*(.87+.27*r2)*ws;
    tall=hs*(1.03+.82*r1)*weight;
    p=root;
    p.xz+=s*aBlade.y*halfSpan*min(1.,weight*2.)+f*(.38*tall*t);
    p.y+=tall*t-.042;
  }
  float gust = sin(uTime`);
  patch('blade.push(t, side, s, 0)', 'blade.push(t, side, s, b)');
  patch('ring(0.9, 95, 6, 2, [24, 33, 70, 92], 2)', 'ring(.72, 80, 2, 1, [21, 32, 52, 78], 2)');
  patch('ring(2.3, 250, 6, 1, [70, 92, 170, 245], 3)', 'ring(1.48, 145, 2, 1, [52, 78, 94, 142], 3)');
  patch('int b = int(vInfo.y + 0.5);','int b = int(vInfo.y + 0.5); vec3 tuftTint=tuftLight();');
  patch('varying vec4 vInfo;\nvoid main(){', 'varying vec4 vInfo;\n'+cardFragment+'\nvoid main(){');
  patch('vec3 N = normalize(vN);',`
  if(vTuft.z>=0.)alb=mix(alb,mix(root,tip,.61),.52)*tuftTint;
  vec3 N = normalize(vN);`);
  patch('float ao = 0.42 + 0.58*t;', 'float ao=vTuft.z>=0.?.80+.20*t:.42+.58*t;');
}

export function atlasTurf(patch){
  patch('import { GROUND }', "import { GRASS_BIOMES } from '@map/meta.js';\nimport { GROUND }");
  patch('uniform float uClipY;', 'uniform float uClipY; uniform vec4 uBreeze;\n'+turfGLSL);
  patch('acc.alb=stain(mix(acc.alb,grassSeason(acc.alb),gm),spellField(vDisc));',`
  // Each biome is compiled separately. Use its own dry, golden or green pigment.
  vec3 roots=vec3(\${GRASS_BIOMES[biome].root.map(n=>n.toFixed(4)).join(',')});
  vec3 tips=vec3(\${GRASS_BIOMES[biome].tip.map(n=>n.toFixed(4)).join(',')});
  float meadowWeight=smoothstep(.07,.54,gm)*(1.-steepRock)*smoothstep(.58,.94,N0.y)
      *smoothstep(.02,.75,h-wl)*(1.-uWeather.y);
  float wave=sin(uTime*1.7-dot(vDisc,vec2(.16,.11)));
  float dab=turfBrush(vDisc,wave,uBreeze.x,px);
  vec3 canopy=mix(roots,tips,.48+.28*macroB)*(.84+.28*macroA);
  // Mild spring/summer lift only on green swards. Keep dry savanna gold.
  float verdant=smoothstep(.02,.105,tips.g-tips.r);
  canopy*=mix(vec3(1.),vec3(.83,1.17,.90),verdant);
  acc.alb=mix(acc.alb,mix(acc.alb,canopy,.81)*dab,meadowWeight);
  acc.alb=stain(mix(acc.alb,grassSeason(acc.alb),gm),spellField(vDisc));`);
}
