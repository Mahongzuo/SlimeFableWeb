import * as T from 'three';
import type {Vec} from './types';
import type {VfxKit} from './vfx-kit';

// Water depth is estimated from the angle and the local thickness of the sheet.
// Highlights track the scene sun. Only grazing reflections and foam approach white.
export const SURF_FRAG = /* glsl */ `
uniform float uSurf, uCrest, uTimeScale, uRepeat, uAlpha, uBreak, uDetail;
void main() {
  vec3 V = normalize(vViewPos);
  vec3 N = normalize(vNormalV);
  if(dot(N,V)<0.) N=-N;
  float facing=clamp(dot(N,V),0.,1.);
  vec3 L=waterLightDir();
  float sun=uWaterSunPower;
  vec3 tint=waterLightTint();
  float sky=waterSkyRim(facing);
  if(uSurf>2.5){
    float bead=waterGlint(N,L,V,18.)+.75*smoothstep(.60,.93,N.y);
    vec3 col=mix(vec3(.014,.23,.61),vec3(.21,.84,1.),sky+.4*bead);
    gl_FragColor=vec4(col*tint+vec3(.95,1.26,1.37)*bead,uAlpha*(.68+.28*sky));
    return;
  }
  bool film=uSurf>1.5;
  bool jet=uSurf<.5;
  float t=uTime*uTimeScale;
  float along=jet?vUv.x:vUv.y;
  vec2 q=jet?vec2(vUv.y*4.,vUv.x*uRepeat):vec2(vUv.x*uRepeat,vUv.y*2.6);
  q.y-=t;
  q.x+=uSeed;
  float roll=kNoise(q*.89);
  q.x+=.87*roll;
  float fold=kNoise(q*vec2(3.2,1.35)+.5*roll);
  float grit=kNoise(q*vec2(8.,5.4)+fold*1.6);
  float threads=kNoise(q*vec2(15.,2.)+roll*3.);
  vec3 bend=vec3(fold-.5,roll-.5,grit-.5);
  vec3 perturbed=normalize(N+bend*(film?.12:.32));
  float rim=pow(1.-facing,2.7);
  float sparkle=waterGlint(perturbed,L,V,70.);
  float sheen=waterGlint(perturbed,L,V,12.);
  float skyBand=smoothstep(.38,.97,reflect(-V,perturbed).y);
  float ridge=abs(fold-.49+.18*(roll-.5));
  float caustic=1.-smoothstep(.018,.072+min(.13,fwidth(ridge)),ridge);
  float glint=pow(max(0.,dot(perturbed,normalize(vec3(-.48,.65,.58)))),24.);
  float turbulence=.50*fold+.28*roll+.22*grit;
  float tear=1.-smoothstep(turbulence-.045,turbulence+.04,uBreak);
  vec3 deep=vec3(.004,.048,.235), lagoon=vec3(.002,.39,.77), lip=vec3(.09,.94,1.15);
  vec3 froth=vec3(.8,1.14,1.23);
  vec3 col;
  float alpha;
  if(film){
    // A clear centre, curved meniscus, and narrow pairs of reflected highlights.
    float lower=smoothstep(.08,.91,-perturbed.y);
    float curl=smoothstep(.58,.74,turbulence)*lower;
    float band=1.-smoothstep(.015,.067,abs(facing-.36+.09*(fold-.5)));
    col=mix(deep,lagoon,.23+.55*lower+.22*roll);
    col=mix(col,lip,clamp(.58*band+.92*sky+.23*curl,0.,1.));
    col+=vec3(.13,.41,.47)*(caustic*lower+.6*skyBand);
    alpha=.07+.14*lower+.23*curl+.47*rim+.21*band+.16*skyBand;
  } else {
    float depth=clamp(.64*facing+.29*(1.-along)+.63*(.53-turbulence),0.,1.);
    float crest=smoothstep(uCrest,.97,along+.33*(roll-.5));
    float foam=smoothstep(.60,.76,turbulence*.57+crest*.42+.18*grit);
    float whitecaps=smoothstep(.58,.81,grit*.58+threads*.42)*smoothstep(.50,.91,along)*uDetail;
    float lace=smoothstep(.60,.82,threads)*(.26+.74*crest)*uDetail;
    float filaments=caustic*(.24+.67*grit)*uDetail;
    col=mix(lip,lagoon,smoothstep(.02,.54,depth));
    col=mix(col,deep,smoothstep(.48,.90,depth));
    col+=vec3(.04,.37,.43)*(filaments+lace+.63*skyBand);
    col=mix(col,waterSkyColor,sky*.68);
    col=mix(col,froth,clamp(foam+.82*whitecaps+.52*lace+.28*rim,0.,1.));
    alpha=.58+.2*depth+.13*rim+.2*foam;
    if(!jet){
      // The lip disintegrates first, leaving windows between torn tongues of foam.
      float gaps=smoothstep(.78,1.,along)*smoothstep(.47,.68,1.-turbulence);
      alpha*=(1.-gaps)*smoothstep(0.,.13,along);
    }
  }
  float light=.62+.23*sun+.29*max(0.,dot(perturbed,L))*sun;
  col*=light*tint;
  float spec=(sparkle+.21*sheen+glint*.82)*(.56+.44*uDetail);
  col+=vec3(1.45,1.65,1.8)*spec;
  alpha=uAlpha*tear*min(.98,alpha+.62*spec);
  if(alpha<.012) discard;
  gl_FragColor=vec4(col,alpha);
}
`;

export const TAU = Math.PI*2;
export const sat = (t:number) => Math.max(0,Math.min(1,t));
export const bell = (t:number) => Math.sin(Math.PI*sat(t));

/** An animated wave in material coordinates. v=0 is the rooted skirt, v=1 the curling lip. */
export function waterSheet(parent:T.Object3D, kit:VfxKit, name:string, detail:number, segments:number, repeat:number, flow:number) {
  const width = Math.ceil(segments*(detail<1?.70:1)), height = detail<1?7:11;
  const geo = new T.PlaneGeometry(1,1,width,height);
  const pos = geo.getAttribute('position') as T.BufferAttribute;
  pos.setUsage(T.DynamicDrawUsage);
  const mat=kit.surf('sheet',detail,repeat,flow);
  const mesh=new T.Mesh(geo,mat);
  mesh.name=name;
  mesh.layers.set(1);
  mesh.renderOrder=25;
  mesh.frustumCulled=false;
  parent.add(mesh);
  const out=new T.Vector3();
  function update(age:number,alpha:number,tear:number,point:(u:number,v:number,p:T.Vector3)=>void){
    mesh.visible=alpha>.01;
    if(!mesh.visible)return;
    mat.uniforms.uTime.value=age;
    mat.uniforms.uAlpha.value=alpha;
    mat.uniforms.uBreak.value=tear;
    for(let i=0;i<=width;i++)for(let j=0;j<=height;j++){
      point(i/width,1-j/height,out);
      pos.setXYZ(j*(width+1)+i,out.x,out.y,out.z);
    }
    pos.needsUpdate=true;
    geo.computeVertexNormals();
  }
  return {mesh,update};
}

type Sheet=ReturnType<typeof waterSheet>;

/** A hollow, irregular crown. Its rim rises faster than the foot, then folds back under gravity. */
export function crown(sheet:Sheet,at:Vec,radius:number,height:number,t:number,phase=0) {
  const rise=bell(Math.pow(sat(t),.68)), expansion=1-(1-sat(t))**2;
  sheet.update(t*.45, t<=0?0:1-sat((t-.55)/.45),.60*t*t,(u,v,p)=>{
    const a=u*TAU;
    const lobe=.5+.5*Math.cos(a*7+phase+1.3*Math.sin(a*4)+t*2);
    const spikes=lobe*lobe*(.76+.24*Math.sin(13*a+phase));
    const r=radius*(.18+.49*expansion+v*v*(.23+.16*spikes)*rise+.033*Math.sin(5*a+v*2));
    const y=height*rise*v*(.32+.14*Math.sin(a*3+phase)+spikes*v*v);
    p.set(at[0]+Math.cos(a)*r,at[1]+y,at[2]+Math.sin(a)*r);
  });
}

/** One GPU draw for the entire spray. Ballistic shapes stretch along velocity including on descent. */
export function spray(parent:T.Object3D,kit:VfxKit,detail:number,count:number,at:Vec,speed:number,up:number,forward=0,spread=.26) {
  const n=Math.ceil(count*detail);
  const geo=new T.SphereGeometry(1,8,5);
  const mat=kit.surf('bead',detail);
  const mesh=new T.InstancedMesh(geo,mat,n);
  mesh.layers.set(1);
  mesh.frustumCulled=false;
  mesh.renderOrder=27;
  mesh.visible=false;
  mesh.name='tidal-spray';
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  parent.add(mesh);
  const drops=Array.from({length:n},(_,i)=>{
    const a=TAU*(i+Math.random()*.8)/n, s=speed*(.38+.68*Math.random());
    const radial=spread*(.38+.62*Math.random());
    return {x:Math.cos(a)*radial,z:Math.sin(a)*radial,y:.12*Math.random(),
      vx:Math.cos(a)*s,vy:up*(.46+.62*Math.random()),vz:Math.sin(a)*s+forward,
      r:.018+.063*Math.random()**2, life:.54+.46*Math.random()};
  });
  const yAxis=new T.Vector3(0,1,0),dir=new T.Vector3(),tmp=new T.Object3D();
  return (age:number,life:number)=>{
    mesh.visible=age>=0&&age<life;
    if(!mesh.visible)return;
    let live=0;
    for(const d of drops){
      const t=age/(life*d.life);
      if(t>=1)continue;
      const y=at[1]+d.y+age*(d.vy-6.9*age);
      if(y<0)continue;
      dir.set(d.vx,d.vy-13.8*age,d.vz);
      const r=d.r*(.32+.68*sat(age/.055))*(1-sat((t-.54)/.46)**2);
      tmp.scale.set(r,r*(1+.19*dir.length()),r);
      tmp.position.set(at[0]+d.x+d.vx*age,y,at[2]+d.z+d.vz*age);
      tmp.quaternion.setFromUnitVectors(yAxis,dir.normalize());
      tmp.updateMatrix();
      mesh.setMatrixAt(live++,tmp.matrix);
    }
    mesh.count=live;
    mesh.instanceMatrix.needsUpdate=true;
  };
}
