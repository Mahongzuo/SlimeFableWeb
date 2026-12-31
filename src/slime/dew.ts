import type {MeshFrame,Vec} from './types';
import type {CollisionWorld} from './world';
import {elements} from './elements';
import {dewBubbleCount,dewMainCount,sampleDewBubble} from './dew-bubbles';

// Display-space colour stops, in the order used by elements, independent of HUD shortcuts.
// The scene and the final fragment are linear. Only the painted ramp is evaluated in sRGB.
export const dewPalette = {
 WATER:[0x42999a,0x70e7d4,0xc9f8f3],
 WIND:[0x519d76,0x98edbb,0xd9f9e9],
 FIRE:[0xcf613e,0xffbb78,0xffead5],
 VOLT:[0x8058c9,0xcaabff,0xefe6ff],
 DARK:[0x49435d,0xa49bc6,0xddd7f1],
 STONE:[0xbe902e,0xffe293,0xfff5d8],
} as const;

export function dewStops(element:number){
 return dewPalette[elements[element].tag as keyof typeof dewPalette];
}

/** Estimate a local floor tangent without averaging across a ledge. */
function floorTilt(world:CollisionWorld,x:number,y:number,z:number,dx:number,dz:number){
 const hi=world.support(x+dx,z+dz,y+.12),lo=world.support(x-dx,z-dz,y+.12);
 return hi!==null&&lo!==null&&Math.abs(hi-y)<.085&&Math.abs(lo-y)<.085?(hi-lo)/(.20):0;
}

export class DewOptics {
 private lastElement=-1;
 private prev:MeshFrame|null=null;
 constructor(T:any,private u:any,private world:CollisionWorld,sun:any){
  Object.assign(u,{
   uDew:{value:0},uDewCore:{value:new T.Vector3()},uDewFoot:{value:new T.Vector3()},uDewEdge:{value:new T.Vector3()},
   uDewSun:{value:sun?.color??new T.Color(0xffffff)},
   uDewFloor:{value:Array.from({length:6},()=>new T.Vector4())},
   uDewBubbles:{value:Array.from({length:dewBubbleCount},()=>new T.Vector4())},
   uDewLife:{value:Array.from({length:dewBubbleCount},()=>new T.Vector2())},
   uDewDrift:{value:new T.Vector3()},uDewSupport:{value:new T.Vector4(1,1,1,1)}
  });
 }
 private lastTime=-1;
 private lastCenter:Vec=[0,0,0];
 update(frame:MeshFrame,offset:Vec,element:number,time:number){
  const u=this.u;
  // The body may be idle or using the same worker mesh for several draws.
  // Keep the air moving on the game clock, independently of mesh updates.
  for(let i=0;i<dewMainCount;i++){
   sampleDewBubble(i,time,u.uDewBubbles.value[i],u.uDewLife.value[i]);
  }
  if(element!==this.lastElement){
   const colours=dewStops(element);
   [u.uDewCore,u.uDewFoot,u.uDewEdge].forEach(({value},i)=>{
    const c=colours[i];value.set(c>>16,(c>>8)&255,c&255).multiplyScalar(1/255)
   });
   this.lastElement=element;
  }
  const fresh=this.prev!==frame;
  for(let i=0;i<frame.clusterIds.length;i++){
   if(i){
    const start=dewMainCount+2*(i-1),clock=time+frame.clusterIds[i]*1.73;
    for(let k=0;k<2;k++)sampleDewBubble(k,clock,u.uDewBubbles.value[start+k],u.uDewLife.value[start+k]);
   }
   const box=frame.dewBounds?.[i];
   const center=u.uCenters.value[i],r=u.uRadii.value[i];
   if(box){
    center.set((box[0]+box[3])*.5,(box[1]+box[4])*.5,(box[2]+box[5])*.5);
    r.set((box[3]-box[0])*.5,(box[4]-box[1])*.5,(box[5]-box[2])*.5);
    if(!i){
     // The widest part of the cap is below the eyes. Track the bend at
     // mid-height so the portrait and the bubbles stay inside the moving gel.
     if(frame.wobble){
      center.x=frame.centers[0][0]+.48*frame.wobble.x;
      center.z=frame.centers[0][2]+.48*frame.wobble.z;
     }
     center.add(u.uOffset.value);
    }
   }
   if(fresh){
    const floor=frame.dewFloor?.[i],plane=u.uDewFloor.value[i];
    if(floor==null)plane.set(0,1,0,-1);
    else{
     const x=center.x-(i?0:offset[0]),z=center.z-(i?0:offset[2]);
     let sx=0,sz=0;
     if(i===0){
      sx=floorTilt(this.world,x,floor,z,.1,0);sz=floorTilt(this.world,x,floor,z,0,.1);
      // A ledge can support the centre but not the pool of light at the rim.
      const supported=(dx:number,dz:number)=>{
       const h=floor+dx*sx+dz*sz,g=this.world.support(x+dx,z+dz,h+.08,true);
       return Number(g!==null&&Math.abs(g-h)<.075);
      };
      const dx=.67*r.x,dz=.67*r.z;
      u.uDewSupport.value.set(supported(-dx,-dz),supported(dx,-dz),supported(-dx,dz),supported(dx,dz));
     }
     const len=Math.hypot(1,sx,sz);
     plane.set(-sx/len,1/len,-sz/len,Math.max(.001,(center.y-(i?0:offset[1])-floor)/len));
    }
   }
  }
  // A small bounded lag on internal bubbles only. Reflection draws cannot advance it twice.
  if(fresh && frame.centers[0]){
   const delta=time-this.lastTime,c=frame.centers[0],lag=u.uDewDrift.value;
   if(delta>.25||delta<0||frame.generation!==this.prev?.generation)lag.set(0,0,0);
   else if(delta>0){
    const follow=Math.exp(-delta*11);
    lag.set(lag.x+this.lastCenter[0]-c[0],lag.y+this.lastCenter[1]-c[1],lag.z+this.lastCenter[2]-c[2]).multiplyScalar(follow).clampLength(0,.085);
   }
   this.lastTime=time;this.lastCenter=[...c];this.prev=frame;
  }
 }
}

export const dewPaint=`
uniform float uDew;
uniform vec3 uDewCore,uDewEdge,uDewFoot,uDewSun,uDewDrift;
uniform vec4 uDewFloor[6];
uniform vec4 uDewSupport;
uniform vec4 uDewBubbles[${dewBubbleCount}];
uniform vec2 uDewLife[${dewBubbleCount}];

// A small ellipsoid embedded in the fluid. The ray and the bubble are expressed in
// deformed body coordinates so a squeezed drop and its inclusions share one motion.
float dewBubble(vec3 p,vec3 ray,int index){
 vec2 life=uDewLife[index];
 if(life.x<=.001)return 0.;
 vec4 bubble=uDewBubbles[index];
 float r=bubble.w;
 vec3 oc=bubble.xyz-p;
 float t=dot(oc,ray);
 vec3 d=ray*t-oc;
 d.y*=.84;
 vec2 disk=(mat3(viewMatrix)*d).xy/r;
 float a=length(d)/r;
 float feather=clamp(fwidth(a),.06,.58);
 float rim=1.-smoothstep(.035,.235+feather,abs(a-.83));
 float sparkle=1.-smoothstep(.08,.29+feather,length(disk-vec2(-.52,.46)));
 float crescent=.54*rim*clamp(.59-.48*disk.x+.41*disk.y,.17,1.);
 float film=crescent+.31*sparkle+.075*(1.-smoothstep(.37,1.03,a));
 if(life.y>0.){
   // An opening rim briefly catches the light, then fragments and fades.
   float rupture=smoothstep(.03,.57,life.y);
   float arcs=smoothstep(-.35,.28,sin(5.*atan(disk.y,disk.x+.0001)+float(index)));
   film=mix(film,.76*rim*arcs,rupture)+.21*rim*sin(3.14159*life.y);
 }
 return smoothstep(.02,.20,t)*life.x*film;
}

float dewSpot(vec2 uv,vec2 center,vec2 radii,vec2 axis){
 vec2 v=uv-center;
 return length(vec2(dot(v,axis),dot(v,vec2(-axis.y,axis.x)))/radii);
}
vec3 dewBody(vec3 local,vec3 r,vec3 N,vec3 V,vec2 uv,float depth,int slot,float flatness){
 vec3 p=local/r;
 vec3 U=vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x);
 vec3 W=vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y);
 vec2 q=vec2(dot(U,local)/length(U*r),dot(W,local)/length(W*r));
 vec3 vn=mat3(viewMatrix)*N;
 float facing=clamp(dot(N,V),0.,1.);
 float edge=1.-facing;
 float night=max(1.-clamp(uDaylight,0.,1.),smoothstep(.06,.71,uDewSun.b-uDewSun.r));
 vec3 core=uDewCore+vec3(-.11,-.012,.109)*night;
 vec3 foot=uDewFoot+vec3(-.13,-.015,.071)*night;
 vec3 pale=uDewEdge;
 vec3 top=core+vec3(.135,.068,.153);
 float lightSide=clamp(.57-.47*q.x,.08,1.);
 // Background colour comes through a weak, depth-tested lens. Reduce local contrast
 // before tinting, preserving the teal centre even when the grass is sunlit yellow.
 vec3 ray=refract(-V,N,1./1.333);
 vec2 offset=vn.xy*vec2(-uResolution.y/uResolution.x,.8)*(.021+.021*edge)*(1.-flatness*.82);
 vec2 sampleAt=uv+offset;
 vec3 bg=sampleBg(sampleAt,uv,depth);
 if(slot==0 && uQuality>.5){
  vec2 blur=vec2(2.9)/uResolution;
  bg=(bg+sampleBg(sampleAt+blur,uv,depth)+sampleBg(sampleAt-blur,uv,depth))*.33333;
 }
 float luma=dot(bg,vec3(.22,.67,.11));
 float grain=(sqrt(max(.0,luma))-.48)*(.185+.14*edge);
 // Soft broken colour inside the refracted layer, stable in body coordinates.
 vec3 vein=p*vec3(15.,12.,16.)+vec3(.24,.44,.31)*uTime;
 float mottle=dot(sin(vein+sin(vein.zxy*1.17)),cos(vein.yzx*.93))*.013;
 grain+=mottle;
 vec3 col=mix(core,top,smoothstep(.28,.84,q.y));
 col+=grain+clamp(bg-vec3(luma),vec3(-.22),vec3(.22))*.038;
 col+=vec3(.105,.081,.071)*lightSide*max(.0,-q.x-.1);
 col+=vec3(.114,.19,.136)*max(.0,q.x-.1)*smoothstep(.12,.68,-q.y+.34);
 col=mix(col,foot,.45*smoothstep(.22,.85,-q.y));
 // Local contact plane seen through the curved front wall. Keep the back arc,
 // pool of light and the fine bottom rim separate. No second surface is drawn.
 vec4 plane=uDewFloor[slot];
 if(plane.w>0. && flatness<.99){
   float h=max(0.,dot(plane.xyz,local)+plane.w);
   vec3 down=normalize(mix(-V,ray,.048));
   // Raised apparent rear edge from refraction, even at a grazing view.
   float inc=max(.263,-dot(plane.xyz,down));
   vec3 hit=local+down*h/inc;
   float dist=length(hit.xz/r.xz*vec2(.78,1.));
   float inside=1.-smoothstep(.80,1.02,dist);
   float arc=1.-smoothstep(.011,.137,abs(dist-.84));
   float side=clamp(.5+.5*q.x,0.,1.);
   float contact=(1.-flatness)*smoothstep(-.13,.024,dot(plane.xyz,V));
   if(slot==0){
    vec2 tile=smoothstep(vec2(-.65),vec2(.65),hit.xz/r.xz);
    vec2 support=mix(uDewSupport.xz,uDewSupport.yw,tile.x);
    contact*=mix(support.x,support.y,tile.y);
   }
   float near=1.-smoothstep(.0,1.18,h/max(r.y,.015));
   float pool=smoothstep(.26,.90,side)*inside;
   float deep=1.-smoothstep(.34,.70,dist);
   col=mix(col,foot,contact*(.30*near+.25*inside+.33*deep));
   col+=contact*(pale-col)*(.094*arc+.84*pool*pool);
   col+=contact*inside*(grain*.76+vec3(-.041,.017,.019));
   // The rear rim casts a narrow saturated band inside the pool. Above it
   // the rounded shoulder transmits the brighter light from the far side.
   float band=(1.-smoothstep(.08,.39,abs(dist-.56)))*smoothstep(-.58,-.02,q.x)*(1.-smoothstep(.40,.84,q.x));
   col-=contact*band*vec3(.112,.057,.061);
   float farLight=smoothstep(.32,.85,q.x)*(1.-smoothstep(.71,1.55,dist));
   col+=contact*farLight*(pale-col)*.46;
   float glints=sin(27.*p.x+2.*cos(vein.z))*sin(32.*p.y-2.*sin(vein.x));
   col+=contact*inside*(pale-col)*(.05*glints+.42*smoothstep(.94,1.10,glints+8.*mottle));
   col=mix(col,pale,contact*(1.-smoothstep(.0,.18,h/r.y))*.68);
 }
 // Discrete inclusions at different depths with a soft crescent and a small glint.
 vec3 R=normalize(mix(-V,ray,.24)/r);
 vec3 bubblePos=p-(slot==0?uDewDrift*.95:vec3(0.));
 int first=slot==0?0:${dewMainCount}+2*(slot-1);
 float bubbles=dewBubble(bubblePos,R,first)+dewBubble(bubblePos,R,first+1);
 if(slot==0 && flatness<.95){
   bubbles+=dewBubble(bubblePos,R,2)*.74;
   bubbles+=dewBubble(bubblePos,R,3)*.56;
   bubbles+=dewBubble(bubblePos,R,4)*.67;
   bubbles+=dewBubble(bubblePos,R,5)*.48;
   bubbles+=dewBubble(bubblePos,R,6)*.45;
   if(uQuality>.5){
    bubbles+=dewBubble(bubblePos,R,7)*.56;
    bubbles+=dewBubble(bubblePos,R,8)*.50;
    bubbles+=dewBubble(bubblePos,R,9)*.59;
    bubbles+=dewBubble(bubblePos,R,10)*.42;
   }
 }
 col=mix(col,pale,clamp(bubbles,0.,.74)*(1.-flatness));
 // Wide translucent shoulder followed by a narrow, brighter Fresnel contour.
 float shoulder=1.-smoothstep(.45,.65,facing+max(q.y,0.)*.07);
 col=mix(col,pale,shoulder*(.38+.18*lightSide));
 float edgeAA=clamp(fwidth(facing),.012,.16);
 float thin=1.-smoothstep(.254-edgeAA,.365+edgeAA,facing-.015*q.x-.014*max(.0,q.x)+max(q.y,0.)*.039);
 col=mix(col,mix(pale,vec3(1.,.958,.91),.64*lightSide),thin);
 // The elongated skylight follows the surface normal and the view-dependent dome.
 // A broad source keeps the catchlight legible when the sun moves behind the body.
 vec2 shine=mix(q,vn.xy,.18);
 vec2 axis=vec2(.622,.783);
 vec2 highlight=vec2(-.382,.49)+.035*(mat3(viewMatrix)*uSun).xy;
 float shape=dewSpot(shine,highlight,vec2(.262,.122),axis);
 float halo=1.-smoothstep(.70,2.20,shape);
 float spec=1.-smoothstep(.86,1.12,shape);
 float fleck=1.-smoothstep(.55,1.29,dewSpot(shine,vec2(-.593,.096),vec2(.104,.039),vec2(.32,.948)));
 fleck+=.53*(1.-smoothstep(.2,1.3,dewSpot(shine,vec2(-.625,-.081),vec2(.049,.021),vec2(.09,.996))));
 float small=1.-smoothstep(.35,1.3,dewSpot(shine,vec2(.39,.58),vec2(.081,.035),vec2(.77,-.638)));
 small+=1.-smoothstep(.13,1.34,dewSpot(shine,vec2(.543,.323),vec2(.065,.028),vec2(.61,-.792)));
 float glint=1.-smoothstep(.08,1.,dewSpot(shine,vec2(-.129,.72),vec2(.053,.023),axis));
 glint+=1.-smoothstep(.11,1.,dewSpot(shine,vec2(.373,.605),vec2(.028,.025),axis));
 glint+=1.-smoothstep(.14,1.,dewSpot(shine,vec2(-.60,.116),vec2(.063,.035),vec2(.235,.972)));
 col=mix(col,pale,(halo*.46+fleck*.84+small*.53)*(1.-flatness*.7));
 col=mix(col,vec3(1.,.98,.88),glint*.80*(1.-flatness));
 col=mix(col,vec3(.992,.994,.989),spec*(1.-flatness*.56));
 return sRGBTransferEOTF(vec4(clamp(col,.0,1.),1.)).rgb;
}
`;
