import * as T from 'three';
import {valleyWater} from '../../../zones/lake-water';
import type {Build} from './build';

export function basin(b:Build,x:number,y:number,z:number,scale:number,pulse:{value:number}){
  const center=new T.Vector3(x,y+.77*scale,z).add(b.root.position);
  const mesh=valleyWater(b.ctx,new T.CircleGeometry(7.68*scale,64),center.x,center.y,center.z,.08,.035,{
    calm:.84,minReflect:.42,absorb:[.97,.37,.24],shoreFoam:0,
    band:{colors:[0x387d79,0x195559,0x153a49,0x0c253d],stops:[.24,.68,1.7]},
  });
  mesh.position.copy(center).sub(b.root.position);
  mesh.userData.mirrorCadence=2;
  // A shallow decorative basin has no swimming volume.
  delete mesh.userData.containsWater;
  mesh.name='Tazza water';
  const mat=mesh.material;
  mat.uniforms.bowl={value:new T.Vector3(center.x,center.z,scale)};
  mat.uniforms.encore=pulse;
  mat.fragmentShader='uniform vec3 bowl;uniform float encore;\n'+mat.fragmentShader
    // Avoid isolated HDR fireflies when the sea owns the mirror plane.
    .replace('float jitter = wIgn(jitterSeed);','float jitter = .47;')
    .replace('refl = mix(refl, ssr.rgb, ssr.a);','refl = mix(refl, min(ssr.rgb,vec3(1.12)), ssr.a);')
    .replace('vec3 N = normalize(vec3(slope.x, 1.0, slope.y));',`
      vec2 xy=(vWorld.xz-bowl.xy)/bowl.z;
      float radius=max(.001,length(xy));
      float angle=atan(xy.y,xy.x);
      // Stream indices and azimuths match the two annular rows in waterworks.
      float hit=10.;vec2 radial=xy/radius;
      for(int j=22;j<54;j++){
        float a=float(j)*2.4;
        vec2 delta=xy-vec2(cos(a),sin(a))*(j>=41?2.6:5.18);
        float d=length(delta);
        if(d<hit){hit=d;radial=delta/max(d,.001);}
      }
      vec3 grain=texture2D(tFoam,xy*.42+vec2(t*.027,-t*.059)).rgb;
      float phase=hit*24.-t*10.+grain.r*1.77;
      float lip=7.68-radius;
      slope+=radial*(.12*sin(phase)+.048*sin(phase*1.47))*exp(-hit*1.25);
      slope+=.044*xy/radius*sin(18.*lip-t*6.)*exp(-max(0.,lip));
      slope+=.046*(grain.gb-.5);
      slope*=mix(1.,.53,smoothstep(10.,30.,dist));
      vec3 N=normalize(vec3(slope.x,1.,slope.y));`)
    .replace('vec3 col = mix(refr, refl, F);',`
      float night=1.-smoothstep(.02,.79,uDaylight);
      float gleam=pow(.5+.5*sin(radius*12.+grain.b*9.-t*2.+sin(angle*13.+t)),6.);
      vec3 bedTint=vec3(.011,.079,.084)*(.51+.74*grain.g+.39*gleam);
      vec3 col=mix(mix(refr,bedTint,.85*night),refl,clamp(F+.09*night,0.,.94));
      vec3 beam=normalize(vec3(-xy.x,2.,-xy.y));
      float shine=pow(max(0.,dot(R,beam)),34.);
      col+=vec3(1.,.52,.16)*night*shine*(.24+.83*grain.g);
      float bubbles=exp(-hit*hit*29.)*(.19+.71*grain.g);
      float rings=exp(-hit*1.9)*pow(.5+.5*sin(phase),5.);
      vec3 spray=mix(vec3(.24,.54,.69),vec3(.84,.94,1.),uDaylight);
      float dapple=pow(.5+.5*sin(xy.x*6.+grain.r*10.+sin(xy.y*9.+grain.g*7.-t)),7.);
      col+=vec3(.075,.32,.34)*uDaylight*(.19+.52*dapple)*(1.-smoothstep(8.,38.,dist));
      col+=spray*(bubbles+.26*rings+.12*exp(-abs(lip)*5.));
      col+=vec3(.07,.48,.72)*encore*(.36+.34*sin(phase));`);
  b.root.add(mesh);
}
