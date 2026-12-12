import type {SkillHost} from './skill-forms';
import type {Vec} from './types';

// UV.x travels from the torn wake to the point. UV.y runs across the bevel.
// Output is straight alpha, so the sword and skill passes can share the ink coverage.
export const JADE_FLOW = /* glsl */ `
vec4 jadeFlow(vec2 uv, float clock, float dissolve, float detail, float wake) {
  float u = uv.x, v = uv.y;
  float w = jadeNoise(vec2(u*3.2-clock, v*2.6));
  float strand = jadeNoise(vec2(u*6.0-clock*2.0, v*31.0+w*2.5));
  float vein = jadeNoise(vec2(u*10.0-clock*3.0, v*72.0+w*6.0));
  float field = v + (w-.48)*.24 + (strand-.55)*.48 + (vein-.45)*.26*detail;
  float cut = .1 + .54*pow(max(0.,1.0-u),2.0) + .09*wake + dissolve;
  float aa = clamp(fwidth(v)*.78,.008,.15);
  float mask = smoothstep(cut-aa,cut+.08+aa,field);
  float edge = 1.0-smoothstep(.97-aa,1.0+aa,v);
  float spine = smoothstep(.856-aa,.917+aa,v);
  float facet = smoothstep(.50,.86,v+.13*(strand-.5));
  float flick = smoothstep(.62,.91,vein)*detail;
  vec3 ink = vec3(.002,.062,.087);
  vec3 col = mix(ink,vec3(.005,.44,.39),facet);
  col = mix(col,vec3(.19,1.14,.86),smoothstep(.66,.92,field)*.45);
  col = mix(col,vec3(.78,1.52,1.36),spine);
  col += vec3(.40,1.18,.92)*flick*(.28+facet*.55);
  float rib = smoothstep(.72,.88,strand)*smoothstep(.18,.45,v);
  col += vec3(.08,.68,.52)*rib*detail;
  float opacity = (.54+.21*facet+.24*spine+.2*flick) * mask;
  opacity += .24*smoothstep(.68,.96,strand)*detail*smoothstep(.04,.5,v)*(1.0-mask);
  opacity *= edge*smoothstep(.0,.18,u)*smoothstep(0.,.04,1.-u);
  return vec4(col, min(.97,opacity));
}
`;

const tau = 2 * Math.PI;
const sat = (t:number) => Math.min(1,Math.max(0,t));
const bell = (u:number) => Math.sin(Math.PI*u);

// A curved sheet with independent cross sections. Each effect owns its geometry.
function sheet(h:SkillHost, along:number, across:number, point:(u:number,v:number)=>Vec) {
  const T=h.T, geo=new T.BufferGeometry();
  const xyz:number[]=[], uv:number[]=[], indices:number[]=[];
  for(let i=0;i<=along;i++) for(let j=0;j<=across;j++){
    const u=i/along,v=j/across, a=i*(across+1)+j, b=a+across+1;
    xyz.push(...point(u,v)); uv.push(u,v);
    if(i<along && j<across) indices.push(a,b,a+1,b,b+1,a+1);
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);
  return geo;
}

export function windDash(h:SkillHost,start:Vec,end:Vec) {
  const dx=end[0]-start[0],dy=end[1]-start[1],dz=end[2]-start[2];
  const length=Math.hypot(dx,dz), scale=sat(length/1.6);
  const group=new h.T.Group();
  group.position.fromArray(start);
  group.rotation.y=Math.atan2(dx,dz);
  h.root.add(group);
  const {detail,flash}=h.windStyle();
  // All longitudinal coordinates stay on the actual travelled segment, including the exit fans.
  const pressure=h.kit.jade(detail);
  const foot=h.mesh(sheet(h,48,2,(u,v)=>{
    const r=(.43+.17*v)*(.95+.05*Math.cos(3*tau*u));
    return [r*Math.cos(tau*u),.07+.065*v,r*Math.sin(tau*u)];
  }),pressure,23,group);
  foot.name='gale-foot';
  if(length<=.035){
    h.fx(.18,t=>{
      foot.scale.setScalar(.35+.24*t);
      pressure.uniforms.uAlpha.value=1-t;
    },()=>h.kit.release(group));
    return;
  }
  const wake=h.kit.jade(detail,1), fan=h.kit.jade(detail);
  for(let i=0;i<(detail===1?5:3);i++){
    const phase=[.16,2.87,1.37,3.94,5.68][i];
    const m=h.mesh(sheet(h,32,4,(u,v)=>{
      const a=phase+.59*Math.sin(u*3.7+i*.38)+(.78+.88*bell(u))*(v-.5);
      const r=scale*(.95-.65*u+.15*bell(u))*(1-.21*v+.06*Math.sin(7*u+i));
      return [Math.cos(a)*r,.48+dy*u+Math.sin(a)*r*.73,length*u];
    }),wake,24,group);
    m.name='gale-slipstream';
  }
  for(const sign of [-1,1]){
    const m=h.mesh(sheet(h,32,4,(u,v)=>{
      const radius=scale*(1.29*u+.35*bell(u)*v);
      const z=length-Math.min(length,1.2)*(.03+.70*u*u+.24*(1-v)*bell(u));
      return [sign*radius,.38+dy*z/length+scale*(.45*u+.45*v*bell(u)),z];
    }),fan,26,group);
    m.name='gale-exit';
  }
  const count=Math.round(48*scale*detail);
  for(let i=0;i<count;i++){
    const u=Math.random(),side=(Math.random()-.5)*.98*scale;
    h.emit({x:start[0]+dx*u-dz/length*side,y:start[1]+.3+dy*u+Math.random()*.52,z:start[2]+dz*u+dx/length*side,
      vx:-dx*.57-dz*side,vy:.35+Math.random()*1.7,vz:-dz*.57+dx*side,
      life:.18+Math.random()*.29,size:.06+Math.random()*.09,element:1,shape:i%5?6:1,drag:3,spin:14,intensity:flash});
  }
  h.fx(.5,(t,_,age)=>{
    const r=(.72-.32*sat(t/.09)+1.72*(1-(1-sat((t-.09)/.52))**3))*(.5+.5*scale)*flash;
    foot.scale.set(r,1,r);
    pressure.uniforms.uAlpha.value=1-sat(t/.56);
    wake.uniforms.uAlpha.value=1-t*t;
    wake.uniforms.uDissolve.value=Math.max(0,t-.13)*1.45;
    fan.uniforms.uAlpha.value=sat(t*12)*(1-sat((t-.24)/.58));
    fan.uniforms.uDissolve.value=t*.58;
    for(const m of [pressure,wake,fan]) m.uniforms.uTime.value=age*3.6;
  },()=>h.kit.release(group));
}

/** The gameplay path owns the centre. Sample it after terrain following, never extrapolate it. */
export function jadeRotor(h:SkillHost,holder:any,dir:Vec,k:number) {
  const {detail,flash}=h.windStyle();
  const rotor=new h.T.Group();
  holder.add(rotor);
  const edge=h.kit.jade(detail), mist=h.kit.jade(detail,1), pulse=h.kit.jade(detail);
  for(const sign of [-1,1]){
    const m=h.mesh(sheet(h,40,5,(u,v)=>{
      const a=(u-.5)*3.12+.72*(1-v)*bell(u);
      const r=.20+1.24*u+.39*bell(u)-(.84-.14*u)*bell(u)*(1-v);
      return [sign*Math.sin(a)*r,.17*bell(u)*(2*v-1)+.13*(u-.5),sign*Math.cos(a)*r];
    }),edge,26,rotor);
    m.name='gale-scythe';
  }
  const ring=h.mesh(sheet(h,48,2,(u,v)=>{
    const r=.8+.22*v;
    return [Math.cos(tau*u)*r,.09*v,Math.sin(tau*u)*r];
  }),pulse,24,holder);
  ring.visible=false;
  const segments=12;
  const geo=sheet(h,segments,1,()=>[0,0,0]);
  const tail=h.mesh(geo,mist,23);
  tail.name='gale-wake';
  const pos=geo.attributes.position;
  pos.setUsage(h.T.DynamicDrawUsage);
  const history=new Float32Array((segments+1)*4);
  let samples=0, last=-1;
  function update(t:number,dt:number) {
    const p=holder.position;
    if(t-last>=1/100){
      history.copyWithin(4,0,segments*4);
      history[0]=p.x;history[1]=p.y;history[2]=p.z;history[3]=t;
      samples=Math.min(segments+1,samples+1);
      last=t;
    }
    const turn=sat(1-Math.abs(t-.45)*14);
    const close=sat((t-.92)/.08);
    const size=sat(.29+t*8)*(1-.22*turn)*(1-close*close);
    rotor.scale.setScalar(size);
    rotor.rotation.y+=(k===-1?-1:1)*dt*(15+9*turn);
    rotor.rotation.x=.13*Math.cos(t*tau*2+k);
    edge.uniforms.uTime.value=t*3.3;
    edge.uniforms.uDissolve.value=close*.78;
    edge.uniforms.uAlpha.value=1-close;
    edge.uniforms.uLight.value=flash*(.36+.94*turn);
    const burst=sat((t-.42)/.16);
    ring.visible=burst>0&&burst<1;
    ring.scale.setScalar((.54+1.15*burst)*flash);
    pulse.uniforms.uAlpha.value=bell(burst)*.85;
    pulse.uniforms.uTime.value=t*3;
    // Sample by elapsed time rather than frame count. Reverse without dragging the old wake along.
    for(let i=0;i<=segments;i++){
      const u=i/segments, age=(1-u)*.13;
      const stamp=Math.max(t-age,t>=.5?.5:0);
      let j=0;
      while(j+1<samples && history[j*4+3]>stamp) j++;
      const b=j*4,a=Math.max(0,b-4);
      const mix=sat((history[a+3]-stamp)/Math.max(.0001,history[a+3]-history[b+3]));
      const x=history[a]+(history[b]-history[a])*mix;
      const y=history[a+1]+(history[b+1]-history[a+1])*mix;
      const z=history[a+2]+(history[b+2]-history[a+2])*mix;
      const w=(.12+.61*u)*size;
      for(let side=0;side<2;side++){
        const d=(2*side-1)*w;
        pos.setXYZ(i*2+side,x-dir[2]*d,y+(.46*k+.22)*d+.10*bell(u),z+dir[0]*d);
      }
    }
    pos.needsUpdate=true;
    mist.uniforms.uTime.value=t*4;
    mist.uniforms.uAlpha.value=.67*(1-close)*(1-sat((t-.34)*11)+sat((t-.5)*14));
    tail.visible=samples>1 && mist.uniforms.uAlpha.value>.01;
  }
  return {update,dispose:()=>h.kit.release(tail)};
}
