import {atlasGrass,atlasTurf,touchVertex,touchFragment} from './atlas-meadow.mjs';
import {atmosphereWeather} from '../src/world/weather/air.mjs';
// Kept outside the five read-only snapshots. G is shared by all shader variants.
const field = `
uniform sampler2D uAtlasField;
uniform vec4 uAtlasGrid;
vec2 spellField(vec2 disc) {
  vec2 r=uAtlasGrid.xy;
  vec2 uv=(vec2(dot(disc,vec2(r.x,-r.y)),dot(disc,r.yx))-uAtlasGrid.zw+0.5)/512.;
  if(any(lessThan(uv,vec2(0)))||any(greaterThanEqual(uv,vec2(1)))) return vec2(0);
  return texture(uAtlasField,uv).rg;
}
vec3 grassSeason(vec3 a){
  if(uFront.x<.5) return a*vec3(1.12,1.22,.98);
  if(uFront.x<1.5) return a*vec3(.88,1.08,.94);
  float v=dot(a,vec3(.26,.64,.1));
  return mix(a,v*(uFront.x<2.5?vec3(1.62,1.03,.38):vec3(1.27,1.12,.85)),.81);
}
vec3 stain(vec3 a,vec2 state){
  a=mix(a,vec3(.023,.015,.012),smoothstep(.0,.72,state.x));
  return mix(a,vec3(.54,.79,.94),smoothstep(.0,.8,state.y));
}`;
// The camera and the eight wedges both move. A triangle-inequality bound
// keeps a cached shortlist valid until their combined displacement exceeds 16 m.
// Preserve the original cell indices and order for draw signatures and plant slots.
export function selectCells(run,view,offset,near,far){
  const x=view.x,y=view.y,z=view.z;
  const dx=x-run.vx,dy=y-run.vy,dz=z-run.vz;
  const pad=16-Math.abs(offset-run.off);
  if(pad>=0 && dx*dx+dy*dy+dz*dz<=pad*pad && run.near===near && run.far===far)return;
  run.vx=x;run.vy=y;run.vz=z;run.off=offset;run.near=near;run.far=far;
  const ids=run.ids??=new Int32Array(run.cells.length);
  let n=0;
  for(let i=0;i<run.cells.length;i++){
    const c=run.cells[i],u=c.cx+c.dx*offset-x,v=c.cy-y,w=c.cz+c.dz*offset-z;
    const d=u*u+v*v+w*w,hi=far+c.r+16,lo=near-c.r-16;
    if(d<=hi*hi && (lo<=0||d>=lo*lo))ids[n++]=i;
  }
  run.limit=n;
}

// The shader rejects instances outside both fade bands by their centre.
// Retain an extra 4 m so the same upload can serve many adjacent frames.
// Wedge boundaries use the GPU path to avoid CPU/GPU differences in atan.
export function copyInstances(run,cell,offset,view,range,at){
  const a=run.sorted,b=run.out,start=cell.start*12,end=start+cell.n*12;
  const lo=Math.max(0,range.x-4),hi=range.w+4;
  const x=view.x-cell.dx*offset,z=view.z-cell.dz*offset;
  let begin=start;
  for(let i=start;i<end;i+=12){
    const px=a[i],pz=a[i+2],dx=px-x,dy=a[i+1]-view.y,dz=pz-z;
    const dist=dx*dx+dy*dy+dz*dz;
    if(dist>=lo*lo && dist<=hi*hi)continue;
    if(Math.abs(px*cell.dz-pz*cell.dx)+1>=(px*cell.dx+pz*cell.dz)*.41421356237)continue;
    if(i>begin){b.set(a.subarray(begin,i),at*12);at+=(i-begin)/12}
    begin=i+12;
  }
  if(end>begin){b.set(a.subarray(begin,end),at*12);at+=(end-begin)/12}
  return at;
}
export function adaptClimate(name,source,replace) {
  const patch=(a,b)=>{source=replace(source,a,b)};
  switch(name){
    case 'instances.js':
      source=selectCells.toString()+'\n'+copyInstances.toString()+'\n'+source;
      patch('for (let c = 0; c < R.cells.length; c++) {',`selectCells(R,view,offset,a,d);
      const keep=L.keep??90;
      for (let j=0;j<R.limit;j++) {
        const c=R.ids[j];`);
      patch('const dist = Math.hypot(view.x - x, view.y - C.cy, view.z - z);',`const dx=view.x-x,dy=view.y-C.cy,dz=view.z-z;
        const dist=dx*dx+dy*dy+dz*dz,hi=d+C.r,lo=a-C.r;`);
      patch('dist - C.r > d || dist + C.r < a','dist>hi*hi || (lo>0 && dist<lo*lo)');
      patch('dist - C.r > (L.keep ?? 90)','dist>(keep+C.r)*(keep+C.r)');
      patch('if (sig !== R.sig) {',`const range=L.material.color.defines?.LODFADE && (!L.shadow || L.material.depth?.defines?.LODFADE)
        && L.material.color.uniforms.uLod.value;
      // Street actors can be moved after culling by the interaction system.
      const filter=range && total>0 && L.geometry.index?.count>=180
        && !this.name.startsWith('p:') && !this.name.startsWith('v:');
      const moved=filter && (Math.abs(view.x-R.px)+Math.abs(view.y-R.py)+Math.abs(view.z-R.pz)+Math.abs(offset-R.po)>3);
      if (sig !== R.sig || moved) {
        R.px=view.x;R.py=view.y;R.pz=view.z;R.po=offset;`);
      patch('const C = R.cells[R.picked[k]];',`const C = R.cells[R.picked[k]];
          if(filter){at=copyInstances(R,C,offset,view,range,at);continue}`);
      break;
    case 'uniforms.js':
      patch('uNight: {value:0}',`uNight: {value:0},
        uSkyTier:{value:1},uFront:{value:new THREE.Vector4(1,0,0,0)}, uWeather:{value:new THREE.Vector4()},
        uBreeze:{value:new THREE.Vector4()}, uAtlasGrid:{value:new THREE.Vector4(1,0,1e7,1e7)},
        uTouchWindow:{value:new THREE.Vector4(0,0,0,0)},uTouchMap:{value:null},
        uAtlasField:{value:null},uOldSun:{value:null},uSunBlend:{value:1}`);
      patch('uNight:G.uNight','uTouchWindow:G.uTouchWindow,uTouchMap:G.uTouchMap,uSkyTier:G.uSkyTier,uFront:G.uFront,uWeather:G.uWeather,uAtlasField:G.uAtlasField,uAtlasGrid:G.uAtlasGrid,uBreeze:G.uBreeze,uOldSun:G.uOldSun,uSunBlend:G.uSunBlend,uNight:G.uNight');
      break;
    case 'terrain.js':
      // Two rotating targets. Reuse the previous occlusion while fading to the new one.
      patch('const S = 2048;', 'const S = 1024;');
      patch('const rt = new THREE.WebGLRenderTarget(S, S,','this.sunMaps??=[];this.sunSlot=1-(this.sunSlot??1); const rt = this.sunMaps[this.sunSlot]??= new THREE.WebGLRenderTarget(S, S,');
      patch('G.uSunHeight.value = this._bakeSun(renderer);','G.uOldSun.value = G.uSunHeight.value = this._bakeSun(renderer);');
      break;
    case 'glsl.js':
      patch('uniform float uNight;',`uniform float uNight;
${atmosphereWeather}
uniform float uSkyTier;
uniform vec4 uFront; // season, cloud, fog, rainbow
uniform vec4 uWeather; // rain, snow cover, wetness, signed twilight
float snowReceiver=0.;
`);
      patch('return mix(col,mix(vec3(.105',`col=mix(col,vec3(.35,.43,.54)*(1.-.48*h),uFront.y*.73);
  col+=abs(uWeather.w)*mix(vec3(.1,.21,.37),vec3(1.3,.32,.06),step(0.,uWeather.w))*pow(1.-min(1.,h),5.)*(.4+sunAz);
  return mix(col,mix(vec3(.105`);
      patch('vec3(.12,.18,.32)*(.68+.32*N.y)', 'vec3(.19,.255,.42)*(.78+.22*N.y)');
      patch('return c;\n}\n// aerial','return c*(1.-.33*uFront.y)*(1.-.6*uNight);\n}\n// aerial');
      patch('float T = exp(-optical);',`float bank=smoothstep(.48,.94,uFront.z);
  float pool=uSkyTier<.5?.65:mix(.36,1.,exp(-max(0.,P.y)*.075));
  if(uSkyTier>1.5&&bank>.002)pool*=fogBank(mix(cameraPosition,P,.72),uTime);
  float T=exp(-optical*(1.+uFront.z*uFront.z*24.+2.*uWeather.x)
    -max(0.,dist-5.)*pool*(.017*bank+.0018*uWeather.x));`);
      patch('uniform sampler2D uSunHeight;', 'uniform sampler2D uOldSun; uniform float uSunBlend; uniform sampler2D uSunHeight;');
      patch('return smoothstep(h - 3.5, h + 2.5, P.y);',`float shade=smoothstep(h-3.5,h+2.5,P.y);
  if(uSunBlend>=1.) return shade;
  float old=textureLod(uOldSun,uv,0.).r;
  return mix(smoothstep(old-3.5,old+2.5,P.y),shade,uSunBlend);`);
      patch('float NoL = max(dot(N, uSunDir), 0.0);',`float cap=smoothstep(.38,.92,N.y)*(1.-metal);
  float wet=uWeather.z*cap;
  albedo*=1.-wet*.25;
  rough=mix(rough,.19,wet*.81);
  albedo=mix(albedo,vec3(.81,.88,.97),snowReceiver*cap*uWeather.y*.93);
  rough=mix(rough,.88,snowReceiver*cap*uWeather.y);
  sh=mix(sh,1.,uFront.y*.48);
  if(uSkyTier>1.5&&uFront.y>.33)sh*=1.-.27*cloudDapple(P,uSunDir,uTime)*smoothstep(.33,.83,uFront.y);
  float NoL = max(dot(N, uSunDir), 0.0);`);
      break;
    case 'sky.js':
      patch('gl_FragColor = vec4(col, 1.0);',`vec2 q=rd.xz/(max(.04,rd.y)+.1);
  vec2 drift=q*1.23-vec2(.018,-.007)*uTime;
  float bands=skyPattern(drift);
  float billow=.68*skyPattern(drift*2.41+4.)+.32*skyPattern(drift*5.1+.012*uTime);
  float cloud=smoothstep(.31,.71,.67*bands+.33*billow+.41*uFront.y-.17);
  float gold=uSkyTier<0.?0.:pow(max(0.,dot(rd,uSunDir)),7.)*(1.-uNight);
  vec3 cloudColor=mix(vec3(.86,.92,1.)*(.63+.57*billow),vec3(.033,.052,.09),uNight);
  cloudColor*=1.-.51*uFront.y*cloud;
  col=mix(col,cloudColor,cloud*min(.96,.15+uFront.y)*smoothstep(-.01,.14,rd.y));
  col+=vec3(1.,.88,.64)*gold*(.08+cloud*(1.-cloud)*.95);
  if(uFront.w>.002)col+=rainArc(rd,uSunDir)*uFront.w*.74;
  gl_FragColor = vec4(col, 1.0);`);
      break;
    case 'water.js':
      patch('vec3 N = normalize(vec3(-g.x',`if(uWeather.x>.005){
    vec2 tile=D.xz*2.6;
    vec2 rel=fract(tile)-.5;
    float phase=fract(uTime*1.95+hash12(floor(tile)));
    float r=length(rel)-phase*.49;
    g+=uWeather.x*rel*sin(r*90.)*exp(-abs(r)*24.)*(1.-phase)*1.6;
  }
  vec3 N = normalize(vec3(-g.x`);
      break;
    case 'biomes.js':
      patch('float ao = nm.b;', 'N=normalize(mix(N,N0,uWeather.y*.96)); float ao = nm.b;');
      patch('float gm = texture(uGrassMask, st).r;',`snowReceiver=1.;
  float gm = texture(uGrassMask, st).r;
  acc.alb=stain(mix(acc.alb,grassSeason(acc.alb),gm),spellField(vDisc));`);
      atlasTurf(patch);
      break;
    case 'grass.js':
      atlasGrass(patch);
      patch('uniform float uTime;', 'uniform float uTime; uniform vec4 uBreeze;');
      patch('gust*0.095*t*t*tall*1.6','(gust*(.065+.16*uBreeze.x)+uBreeze.w*.82*(1.-smoothstep(0.,4.,distance(D,uBreeze.yz))))*t*t*tall');
      patch('vec3 V = normalize(cameraPosition - vW);',`alb=stain(grassSeason(alb),spellField(discFromWorld(vW).xz));
  vec3 V = normalize(cameraPosition - vW);`);
      break;
    case 'vegetation.js':
      patch('geometry, near, far, cell, shadow, size: sp.size,', 'geometry, near, far, cell, shadow, size: sp.size, vegetation:true,');
      break;
    case 'props.js':
      patch('vec3 glow = vec3(0.0);', 'vec3 glow = vec3(1.,.56,.19)*uNight*.85;');
      patch('vec3 col = shadeSurface(vW, Nb, V, s.alb', `// Only static architecture and paving use the native surface normal.
  if(id==4||id==5||id==14||id==15)snowReceiver=1.;
#ifndef INSTANCED
  if((id>=1&&id<=5)||(id>=7&&id<=10)||(id>=12&&id<=15)||id==17||id==18||id==19||id==23||id==35||id>=51)snowReceiver=1.;
#endif
  vec3 col = shadeSurface(vW, normalize(mix(Nb,N,uWeather.y*.72*snowReceiver)), V, s.alb`);
      patch('uniform vec4 uLod;',`uniform vec4 uLod;
#ifdef ATLAS_LEAF
uniform vec4 uBreeze;
${touchVertex}
varying vec3 vPlant;
#endif`);
      patch('float wind = vMat.w;',`float wind = vMat.w;
#ifdef ATLAS_LEAF
  float code=floor(iTint.w+.5);
  vPlant=vec3(floor(code/65536.),mod(floor(code/256.),256.)/255.,mod(code,256.)/255.);
  vec2 bend=plantBend(iPos.xz);
  float softPlant=step(4.5,vPlant.x);
  float freeTip=clamp(vObj.y,.0,1.)*min(1.,wind*3.);
  float flexible=1.-.86*vPlant.z;
  p.xz+=bend*freeTip*mix(.13,.48,softPlant)*flexible;
  p.y-=softPlant*min(.52,max(0.,p.y-iPos.y))*.74*flattenPlant()*flexible*freeTip;
  wind*=flexible;
  float gustPower=uBreeze.w*(1.-smoothstep(.3,4.5,distance(iPos.xz,uBreeze.yz)));
  p.xz+=vec2(.84,.54)*gustPower*wind*min(1.4,.23*max(0.,vObj.y));
  wind*=.64+1.2*uBreeze.x+2.*gustPower;
#endif`);
      break;
    case 'foliage.js': {
      patch('const defines = { INSTANCED: 1,','const defines = { ATLAS_LEAF:1, INSTANCED: 1,');
      const thinning=`
varying vec3 vPlant;
bool leafGone(vec2 uv){
  return uFront.x>2.5 && vPlant.x<2.5 && fract(sin(dot(floor(uv*70.),vec2(31.,71.)))*429.14)>.22;
}
`;
      patch('uniform sampler2D uLeaf;',touchFragment+thinning+'uniform sampler2D uLeaf;');
      patch('float ign(vec2 p)', 'uniform vec4 uFront;'+thinning+'float ign(vec2 p)');
      patch('if (alpha < 0.02)', 'if (leafGone(vUv)||alpha < 0.02)');
      patch('&& texture(uLeaf, vUv).a < 0.42','&& (leafGone(vUv)||texture(uLeaf, vUv).a < 0.42)');
      patch('gl_FragColor = vec4(applyFog(col, vW), alpha);',`if(id!=\${M.BARK}){
    float l=max(.005,dot(col,vec3(.3,.59,.11)));
    vec3 seasonal=col;
    if(uFront.x<.5) seasonal=vPlant.x==2.?vec3(1.49,.77,.99)*l:col*vec3(1.16,1.24,.94);
    else if(uFront.x<1.5) seasonal=vec3(.62,1.26,.46)*l;
    else if(uFront.x<2.5) seasonal=mix(vec3(2.04,.84,.09),vec3(2.46,.31,.07),vPlant.x==1.?1.:hash11(vSeed*53.)*.65)*l;
    else seasonal=vec3(1.12,.91,.73)*l;
    col=mix(col,seasonal,vPlant.x<2.5?.92:(vPlant.x==3.?.26:vPlant.x==4.?.09:.46));
  }
  col=mix(col,col*.07+vec3(.015,.01,.006),smoothstep(0.,.73,vPlant.y));
  col=mix(col,vec3(.5,.76,.95)*(.25+uSunColor*.22),smoothstep(0.,.87,vPlant.z));
  if(id!=\${M.BARK})col=plantLight(col,vW,min(1.,vMat.w*2.));
  gl_FragColor = vec4(applyFog(col, vW), alpha);`);
      break;
    }
  }
  if(name==='glsl.js')patch('vec3 skyColor(vec3 d){',field+'\nvec3 skyColor(vec3 d){');
  return source;
}
