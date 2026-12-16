import {mobile,mobileBudget} from '../../game/mobile';
import type {Preset} from '../../game/graphics';
import {gridSize, seeds, Shelter, step, type Surface, weatherBudget} from './field';

const vertex = `
attribute vec4 seed;
uniform vec3 eye, sun;
uniform float clock, travel, wind, tier, farShare, intensity, heightPx, daylight, farFade;
uniform sampler2D shelter;
varying vec4 particle;
varying vec2 coord;
void main(){
  float id=seed.w;
  float rnd=fract(id*73.31);
  float phase=seed.y*6.283185+id*37.;
  float t=clock*(.66+.68*rnd);
  float farLayer=step(1.-farShare,id);
  float closeLayer=1.-step(tier<.5?.39:(tier<1.5?.29:.205),id);
  float radius=farLayer>.5?45.:(closeLayer>.5?5.6:(id<.53?10.:18.));
  vec3 span=vec3(radius*2.,radius*1.65,radius*2.);
  vec3 p=seed.xyz*span;
  float swing=sin(t*1.79+phase);
  float angle=phase;
  #ifdef RAIN
    float fall=clock*(13.+7.*rnd);
    p+=vec3(.075*fall,-fall,-.022*fall);
  #else
    p+=vec3(travel*(.65+.67*rnd),-t*1.17,-travel*.28);
    p.xz+=vec2(swing,cos(t*1.43+phase))*(.19+.31*seed.x);
    angle+=t*(1.1+1.6*seed.z);
    if(tier>1.5){
      // Low frequency gusts in world space with a smaller vortex in their wake.
      float gust=sin(dot(p.xz,vec2(.20,.17))+clock*.92);
      p.xz+=wind*gust*vec2(1.15,-.37);
      p.y+=gust*.22;
      if(tier>2.5)p.xz+=vec2(cos(angle),sin(angle))*.18*gust;
    }
  #endif
  vec3 rel=mod(p-eye+.5*span,span)-.5*span;
  float dist=length(rel);
  float a=(1.-smoothstep(.78,1.,dist/radius))*smoothstep(.55,1.55,dist);
  a*=smoothstep(0.,.16,.5-abs(rel.y)/span.y);
  a*=mix(smoothstep(2.,5.5,dist),1.,closeLayer);
  if(farLayer>.5)a*=smoothstep(11.,17.,dist)*farFade;
  vec3 world=eye+rel;
  float floorY=-10000.;
  float local=1.-smoothstep(11.,13.,max(abs(rel.x),abs(rel.z)));
  if(local>0.){
    vec2 cell=floor(world.xz/${step});
    floorY=texture2D(shelter,(mod(cell,${gridSize}.0)+.5)/${gridSize}.0).r;
    a*=mix(1.,smoothstep(.0,.14,world.y-floorY),local);
  }
  // Camera at origin in mesh space, sector rotation supplied by modelViewMatrix.
  vec4 v=modelViewMatrix*vec4(rel,1.);
  coord=position.xy*2.;
  float light=.5;
  float shape=0.;
  float scalePx=max(.65,heightPx/1080.);
  #ifdef RAIN
    vec3 axis=mat3(modelViewMatrix)*vec3(-.075,1.,.022);
    vec2 slope=axis.xy-axis.z*v.xy/min(-.1,v.z);
    vec2 dir=normalize(slope+vec2(.00001));
    float len=clamp((.15+.24*rnd)*heightPx*projectionMatrix[1][1]*.5/max(1.,-v.z),4.,heightPx*.063);
    vec2 px=dir*position.y*len+vec2(dir.y,-dir.x)*position.x*max(1.25,(1.5+rnd)*scalePx);
    a*=mix(.22,.62,rnd)*(1.-.32*farLayer);
  #else
    float tilt=cos(angle*.77);
    float face=.58+.42*abs(tilt);
    float size=mix(16.,7.,smoothstep(1.,5.5,dist));
    size=mix(size,3.6,smoothstep(5.5,18.,dist));
    size=mix(size,1.9,smoothstep(17.,44.,dist));
    size=max(2.55,size*scalePx*(.91+.39*seed.z));
    vec2 xy=position.xy*vec2(face,1.);
    vec2 px=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*xy*size;
    shape=step(.5,tier)*smoothstep(3.,8.,size);
    light=.5+.34*tilt+.16*sin(phase+t);
    if(tier>1.5){
      light+=.24*max(0.,dot(normalize(rel),sun));
      float lift=local*(1.-smoothstep(.18,1.,world.y-floorY))*wind;
      v.x+=lift*.43*swing;
      v.y+=lift*.19*abs(swing);
    }
    a*=.83+.17*abs(tilt);
  #endif
  v.xy+=px*2.*max(0.,-v.z)/(heightPx*projectionMatrix[1][1]);
  particle=vec4(a*intensity,light,shape,seed.x);
  gl_Position=a<.002?vec4(2.,2.,2.,1.):projectionMatrix*v;
}`;

const fragment = `
varying vec4 particle;
varying vec2 coord;
uniform float daylight, hdr, tier;
void main(){
  float alpha=particle.x;
  vec3 color;
  #ifdef RAIN
    alpha*=(1.-smoothstep(.04,1.,abs(coord.x)))*(1.-smoothstep(.05,1.,abs(coord.y)));
    color=mix(vec3(.36,.56,.81),vec3(.81,.93,1.04),particle.w);
    color*=mix(.38,1.16,daylight);
  #else
    float r=length(coord);
    if(particle.z>.01){
      float phi=atan(coord.y,coord.x+.00001);
      float petals=mix(cos(phi*5.+particle.w*9.),cos(phi*6.),step(.43,particle.w));
      r*=1.+particle.z*(.155*petals+.083*sin(phi*3.+particle.w*42.));
    }
    alpha*=1.-smoothstep(.64,1.,r);
    // The shaded lip stays legible against bright snow. The sunlit core survives HDR resolve.
    float core=1.-smoothstep(.31,.78,r-coord.y*.19);
    vec3 rim=vec3(.095,.21,.36);
    vec3 ice=mix(vec3(.74,.87,1.),vec3(1.,.98,.91),particle.y);
    color=mix(rim,ice*mix(1.26,2.05,particle.y),core);
    color*=mix(vec3(.36,.42,.52)*mix(1.,1.15,hdr),vec3(1.),daylight);
  #endif
  if(alpha<.007)discard;
  gl_FragColor=vec4(color,alpha);
}`;

// The atlas owns a separate Three runtime. Allocate in the renderer's realm.
export function precipitation(T:any,scene:any,home:boolean,surface:Surface){
  const cache=new Shelter();
  const tex=new T.DataTexture(cache.data,gridSize,gridSize,T.RedFormat,T.FloatType);
  tex.minFilter=tex.magFilter=T.NearestFilter;
  const u={
    eye:{value:new T.Vector3()},sun:{value:new T.Vector3()},clock:{value:0},travel:{value:0},
    daylight:{value:1},wind:{value:0},tier:{value:1},farShare:{value:0},farFade:{value:1},
    heightPx:{value:720},shelter:{value:tex},hdr:{value:home?1:0},
  };
  const batch=(rain:boolean)=>{
    const g=new T.InstancedBufferGeometry();
    g.copy(new T.PlaneGeometry(1,1));
    g.setAttribute('seed',new T.InstancedBufferAttribute(seeds(rain?4000:8000),4));
    const m=new T.Mesh(g,new T.ShaderMaterial({
      uniforms:{...u,intensity:{value:0}},defines:rain?{RAIN:1}:{},
      transparent:true,depthWrite:false,vertexShader:vertex,fragmentShader:fragment,
    }));
    m.name=rain?'weather-rain':'weather-snow';
    m.visible=false;m.frustumCulled=false;m.renderOrder=50;
    if(home)m.layers.set(3);
    scene.add(m);
    return m;
  };
  const snow=batch(false),rain=batch(true);
  let active=false,region:unknown;
  function draw(m:any,count:number,amount:number,camera:any,sector:any){
    m.visible=amount>.012;
    if(!m.visible)return;
    m.position.copy(camera.position);
    if(sector)m.quaternion.copy(sector.quaternion);
    else m.quaternion.identity();
    m.updateMatrixWorld(true);
    m.material.uniforms.intensity.value=Math.min(1,amount*2.6);
    m.geometry.instanceCount=Math.ceil(count*Math.sqrt(amount)*(mobile?(mobileBudget.pressure?.26:.46):1));
  }
  return {
    update(camera:any,eye:any,sector:any,height:number,preset:Preset,dt:number,wind:number,day:number,sun:any,
      flakes:number,drops:number,blocked:boolean,pressure=0){
      const spec=weatherBudget[preset];
      u.clock.value+=Math.min(dt,.1);
      u.farFade.value+=((pressure>0?0:1)-u.farFade.value)*Math.min(dt*5,1);
      u.travel.value+=Math.min(dt,.1)*wind*1.7;
      draw(snow,spec.snow,blocked?0:flakes,camera,sector);
      draw(rain,spec.rain,blocked?0:drops,camera,sector);
      if(!snow.visible&&!rain.visible){active=false;return}
      u.eye.value.copy(eye);u.sun.value.copy(sun);
      u.wind.value=wind;u.daylight.value=day;u.tier.value=spec.tier;u.farShare.value=spec.far;
      u.heightPx.value=Math.max(1,height);
      if(cache.update(eye.x,eye.z,u.clock.value,surface,!active||region!==sector))tex.needsUpdate=true;
      active=true;region=sector;
    },
    dispose(){
      for(const m of [snow,rain]){m.removeFromParent();m.geometry.dispose();m.material.dispose()}
      tex.dispose();
    }
  };
}
