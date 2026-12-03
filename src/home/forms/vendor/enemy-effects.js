import * as T from "three";
import { waveRadius } from "./enemy-combat.js";
import { enemies } from "./enemy-skills.js";
const groundVertex = `
 varying vec2 st;
 void main(){ st=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }
`;
const groundFragment = `
 uniform vec3 color, rim, ink;
 uniform float kind, radius, inner, span, width, lengthZ, wave, clock, charge, hot, alpha, marks;
 uniform vec2 extent;
 varying vec2 st;
 float rect(vec2 p, vec2 b){vec2 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}
 void main(){
   vec2 p=(vec2(st.x,1.-st.y)-.5)*extent;
   float r=length(p), a=atan(p.x,p.y+.00001), sdf=r-radius;
   if(kind==1.) sdf=max(sdf,inner-r);
   if(kind==2.) sdf=rect(p,vec2(width,lengthZ)*.5);
   if(kind==3.) sdf=max(sdf,(abs(a)-span*.5)*r);
   if(kind==4.) sdf=abs(r-wave)-width;
   float aa=max(.013,fwidth(sdf)), inside=1.-smoothstep(-aa,aa,sdf);
   float lip=exp(-abs(sdf)*27.), outer=exp(-abs(sdf)*7.);
   float metric=kind==2.?p.y+lengthZ*.5:r;
   float ticks=kind==2.?cos(metric*12.):cos(a*marks);
   float etch=exp(-abs(sdf+.115)*45.)*(.38+.62*smoothstep(-.2,.2,ticks));
   float pulse=pow(.5+.5*cos(metric*8.-clock*7.),7.);
   float margin=exp(-abs(sdf+.30*(1.-charge))*24.);
   vec3 tint=mix(ink,color,.3+.26*pulse+.28*hot);
   tint=mix(tint,rim,clamp(lip+.7*etch+.45*margin*charge,0.,1.));
   float opacity=alpha*(inside*(.24+.11*pulse+.17*hot)+.78*lip+.36*etch+.20*outer+.18*margin*charge);
   if(opacity<.012)discard;
   gl_FragColor=vec4(tint,min(.98,opacity));
   #include <colorspace_fragment>
 }`;

const clamp=T.MathUtils.clamp;
const shapeIndex={disc:0,ring:1,lane:2,sector:3,wave:4,shot:2};
function makeField(h, theme, marks, plane) {
  const line=h.shape==="lane" || h.shape==="shot";
  const length=line?(h.length ?? h.speed*h.life):0;
  const width=h.width ?? (h.shape==="shot"?2*h.radius:0);
  const w=line?width+.65:h.radius*2+.65;
  const l=line?length+.65:w;
  const uniforms={};
  for (const [key,value] of Object.entries({color:new T.Color(theme.color),rim:new T.Color(theme.edge),
    ink:new T.Color(theme.core),kind:shapeIndex[h.shape],radius:h.radius || 0,inner:h.inner || 0,
    span:h.span || 0,width,lengthZ:length,wave:h.radius || 0,clock:0,charge:0,hot:0,alpha:1,
    extent:new T.Vector2(w,l),marks})) uniforms[key]={value};
  const field=new T.Mesh(plane,new T.ShaderMaterial({uniforms,vertexShader:groundVertex,fragmentShader:groundFragment,
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
  field.scale.set(w,l,1);
  field.rotation.x=-Math.PI/2;
  field.position.set(0,.052,line?length/2:0);
  field.renderOrder=4;
  return field;
}

// The warning follows the exact frozen combat footprint. All sculpture and
// afterimages have independent lifetimes in element-studies.
export function enemyEffects(scene,key){
  const active=new Map(),plane=new T.PlaneGeometry(1,1);
  // Keep the compiled warning shader resident between casts.
  const template=makeField({shape:"disc",radius:1},enemies[key],24,plane);
  template.scale.setScalar(.001);scene.add(template);
  function remove(h,f){scene.remove(f);f.geometry.dispose();f.material.dispose();active.delete(h);}
  return {
    update(s){
      template.visible=false;
      const live=new Set(s.challenge.hazards);
      for(const [h,f] of active)if(!live.has(h))remove(h,f);
      for(const h of live){
        if(h.age < -h.warning)continue;
        let f=active.get(h);
        if(!f){
          f=makeField(h,enemies[key],key==="guardian"?36:24,plane);
          const offset=f.position.z;
          f.position.set(h.x+h.sn*offset,.052,h.z+h.cs*offset);
          f.rotation.set(-Math.PI/2,h.yaw,0,"YXZ");
          // Local +Z points up after the quarter turn. Bend the warning once
          // at spawn, keeping its UV footprint identical to the damage test.
          f.geometry=new T.PlaneGeometry(1,1,Math.ceil(f.scale.x*2),Math.ceil(f.scale.y*2));
          const vertices=f.geometry.attributes.position;
          f.updateMatrix();
          const point=new T.Vector3();
          for(let i=0;i<vertices.count;i++){
            point.fromBufferAttribute(vertices,i).applyMatrix4(f.matrix);
            vertices.setZ(i,scene.userData.elevation(point.x,point.z)+.15);
          }
          scene.add(f);active.set(h,f);
        }
        const u=f.material.uniforms,a=h.age,fade=clamp(1-(a-(h.life||0))/.46,0,1);
        u.wave.value=h.shape==="wave"?waveRadius(h):0;
        u.clock.value=a;u.charge.value=clamp(1+a/h.warning,0,1);
        u.hot.value=a<0?0:Math.min(1,a*12+.22)*fade;
        u.alpha.value=fade*(a<0?.94:h.shape==="shot"?.09:.38);
      }
    },
    reset(){for(const [h,f] of active)remove(h,f);}
  };
}
