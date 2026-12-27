import {cardFragment,turfGLSL} from '../src/home/foliage/meadow-lod.js';

// Disc-space roots are invariant under wedge animation. The contact texture and
// persistent magic map have different lifetimes but share the same rotation.
export const touchVertex = `
uniform sampler2D uTouchMap;
uniform vec4 uTouchWindow,uAtlasGrid;
varying vec2 vTouch;
vec2 localRoot(vec2 d){
  return vec2(dot(d,vec2(uAtlasGrid.x,-uAtlasGrid.y)),dot(d,uAtlasGrid.yx));
}
vec2 plantBend(vec2 d){
  vTouch=vec2(0.);
  vec2 uv=(localRoot(d)-uTouchWindow.xy)*uTouchWindow.z;
  if(uTouchWindow.w==0.||any(lessThan(uv,vec2(0.)))||any(greaterThanEqual(uv,vec2(1.))))return vec2(0.);
  vec4 q=textureLod(uTouchMap,uv,0.);
  if(q.a<.004)return vec2(0.);
  float code=floor(q.b*255.+.5), el=mod(code,8.);
  vec2 dir=(q.rg*255.-128.)/126.;
  dir=vec2(dot(dir,uAtlasGrid.xy),dot(dir,vec2(-uAtlasGrid.y,uAtlasGrid.x)));
  vTouch=vec2(code,q.a);
  if(el==3.)dir+=.62*vec2(cos(54.*uTime+d.x),sin(67.*uTime+d.y));
  if(el==2.)dir.x+=sin(16.*uTime+d.x*6.)*.21;
  return dir*q.a*(el==1.?1.42:el==4.?1.16:1.);
}
float flattenPlant(){
  float el=mod(vTouch.x,8.);
  return vTouch.y*(el==5.?.89:vTouch.x>=8.?.22:el==4.?.34:.65);
}
`;
export const touchFragment = `
varying vec2 vTouch;
vec3 plantLight(vec3 col,vec3 world,float leaf){
  if(vTouch.y<=.001)return col;
  float el=mod(vTouch.x,8.), force=vTouch.y*leaf;
  float power=vTouch.x>=8.?1.:.38;
  float flicker=sin(9.*world.x+6.*world.z+uTime*7.);
  if(el==0.)return col*(1.-.25*force)+vec3(.065,.20,.30)*force*power*(.7+.3*flicker);
  if(el==1.)return col+vec3(.034,.17,.105)*power*force;
  if(el==2.)return col+vec3(.72,.15,.018)*power*force*(.75+.25*flicker);
  if(el==3.){
    float arc=abs(sin(world.y*14.+world.x*4.+flicker+sin(world.z*19.+uTime*26.)));
    return col+vec3(.44,.32,1.)*power*force*(.24+1.6*(1.-smoothstep(.04,.24,arc)));
  }
  if(el==4.)return col*(1.-.48*force)+vec3(.095,.019,.16)*power*force;
  return col*(1.-.17*force);
}
`;

// Four children switch to one parent at the same world-space threshold.
// Use horizontal distance for both the CPU annulus and its GPU handoff.
const transition=`
float handoff(vec2 cell,float spacing,vec2 band){
  float d=length((cell+.5)*spacing-uCamDisc);
  float width=(band.y-band.x)*.17;
  float cut=mix(band.x+width,band.y-width,h12(cell+83.25));
  return smoothstep(cut-width,cut+width,d);
}
`;

// The native volume owns the map mask, palette, shadows and disc transform.
// Replace the two sparse rings in place so their CPU culling still applies.
export function atlasGrass(patch) {
  patch("import { LIB }", "import {tuftAtlas} from '@atlas-meadow';\nimport { LIB }");
  patch('uCamDisc: { value:', 'uTuftAtlas:{value:tuftAtlas(THREE)}, uCamDisc: { value:');
  patch('attribute vec2 aCell;',touchVertex+'\nuniform sampler2D uAtlasField; varying vec3 vTuft; attribute vec2 aCell;');
  patch('void main(){',transition+'void main(){');
  // A camera-centred ring is submitted in full. Cull only whole tufts and
  // allow four metres in every view-space direction for gusts and impacts.
  patch('float dist = distance(uViewPos, root);',`
  vec3 viewRoot=(viewMatrix*vec4(root,1.)).xyz;
  vec2 projection=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
  if(any(greaterThan((abs(viewRoot.xy)-4.)*projection,vec2(4.-viewRoot.z)))){
    gl_Position=vec4(2.,2.,2.,1.);return;
  }
  float dist = distance(uViewPos, root);`);
  patch('float fade = smoothstep(uRange.x, uRange.y, dist)*(1.0 - smoothstep(uRange.z, uRange.w, dist));',`
  float entry=uRange.x<0.?1.:handoff(cell,uSpacing,uRange.xy);
  bool terminal=uRange.w>100.||uRange.w==46.;
  float exitWeight=terminal?smoothstep(uRange.z,uRange.w,dist):
    handoff(floor(cell*.5),uSpacing*2.,uRange.zw);
  float fade=entry*(1.-exitWeight)*(1.-smoothstep(uRange.w*.64,uRange.w,abs(uViewPos.y-y)));`);
  patch('r3 > amount*1.15','amount<=0. || r3 > amount*1.15');
  patch('mix(0.35, 1.0, min(fade*1.4, 1.0))','1.11*sqrt(fade)');
  patch('0.045*ws*(1.0 - t*0.85)','(uSpacing>.4?.078:.066)*ws*pow(max(.001,1.-t),.72)*sqrt(fade)');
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
    float weight=sqrt(fade)*mix(.32,1.,lift)*retire;
    // Four curved blades per mobile cell instead of seven. Match their silhouette.
    float halfSpan=min(.44,uSpacing*(uRange.w==46.?.315:.398))*(.87+.27*r2)*ws;
    tall=hs*(.90+.39*r1)*weight*(uRange.w==46.?.89:1.);
    p=root;
    p.xz+=s*aBlade.y*halfSpan*sqrt(fade)+f*(.38*tall*t);
    p.y+=tall*t-.042;
  }
  float gust = sin(uTime`);
  patch('blade.push(t, side, s, 0)', 'blade.push(t, side, s, b)');
  // As on the island, end a tapered blade with a single centred tip.
  // Crossed cards need all four corners for the silhouette texture.
  patch('for (const side of [-1, 1])', 'for (const side of (segs>1 && i===segs ? [0] : [-1, 1]))');
  patch('idx.push(a, a + 1, a + 3, a, a + 3, a + 2);',`
      if(segs>1 && i===segs-1)idx.push(a,a+1,a+2);
      else idx.push(a, a + 1, a + 3, a, a + 3, a + 2);`);
  patch('ring(0.34, 34, 7, 3, [-2, -1, 24, 33], 1)', 'ring(.34, 33, 7, 3, [-2,-1,21,32], 1)');
  patch('ring(0.9, 95, 6, 2, [24, 33, 70, 92], 2)', 'ring(.68, 80, 2, 1, [21,32,52,78], 2)');
  patch('ring(2.3, 250, 6, 1, [70, 92, 170, 245], 3)', 'ring(1.36, 145, 2, 1, [52,78,94,142], 3)');
  patch('vW = p;',`
  vec2 bend=plantBend(D);
  vec2 fieldUV=(localRoot(D)-uAtlasGrid.zw+.5)/512.;
  vec2 state=vec2(0.);
  if(all(greaterThanEqual(fieldUV,vec2(0.)))&&all(lessThan(fieldUV,vec2(1.))))
    state=textureLod(uAtlasField,fieldUV,0.).rg;
  float rigid=1.-.86*state.g;
  p.xz+=bend*t*t*tall*rigid;
  p.xz-=vec2(.82,.57)*gust*(.065+.16*uBreeze.x)*t*t*tall*(1.-rigid);
  p.y=root.y-.03+(p.y-root.y+.03)*(1.-flattenPlant()*rigid)*(1.-state.r*.89);
  vW = p;`);
  patch('int b = int(vInfo.y + 0.5);','int b = int(vInfo.y + 0.5); vec3 tuftTint=tuftLight();');
  patch('varying vec4 vInfo;\nvoid main(){', 'varying vec4 vInfo;\n'+cardFragment+'\nvoid main(){');
  patch('vec3 N = normalize(vN);',`
  if(vTuft.z>=0.)alb=mix(alb,mix(root,tip,.61),.52)*tuftTint;
  else alb=mix(alb,mix(root,tip,.59),.35*(1.-t));
  vec3 N = normalize(vN);`);
  patch('float ao = 0.42 + 0.58*t;', 'float ao=vTuft.z>=0.?.69+.31*t:.58+.42*t;');
  patch('uniform sampler2D uTuftAtlas;',touchFragment+'uniform sampler2D uTuftAtlas;');
  patch('col += alb*lampLight(vW, N);','col += alb*lampLight(vW, N); col=plantLight(col,vW,t);');
}

export function atlasTurf(patch){
  patch('import { GROUND }', "import { GRASS_BIOMES } from '@map/meta.js';\nimport { GROUND }");
  patch('uniform float uClipY;', 'uniform float uClipY; uniform vec4 uBreeze;\n'+turfGLSL);
  // High frequency grass relief can tilt individual pixels almost sideways.
  // Keep the brush colour and real shadow, soften normals only on meadow soil.
  patch('float ao = nm.b;', `N=normalize(mix(N,N0,.84*smoothstep(.12,.65,gm)*smoothstep(.60,.94,N0.y)));
  float ao = nm.b;`);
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
