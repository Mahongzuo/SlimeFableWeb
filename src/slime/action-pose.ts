import {combos} from './elements';
import {idlePose,clamp,smooth,type Vec,type Pose} from './types';
import type {Resonance} from './resonance';

// Water, wind, fire, volt, dark and stone. Each launch, descent and recovery
// uses a different axis and rhythm while the physics capsule stays unchanged.
const aerial=[
 {rise:.46,coil:.34,drop:[.77,1.64,.79],splash:.46,twist:.16},
 {rise:.64,coil:1.1,drop:[.83,1.53,.86],splash:.36,twist:1.12},
 {rise:.31,coil:-.3,drop:[1.08,1.21,1.08],splash:.31,twist:-.23},
 {rise:.78,coil:-.64,drop:[.69,1.78,.72],splash:.39,twist:.46},
 {rise:.41,coil:.78,drop:[.91,1.28,.94],splash:.23,twist:-1.14},
 {rise:.54,coil:.25,drop:[1.26,1.31,1.22],splash:.41,twist:.08},
];
// Forward stretch, vertical lift, lateral spread, twist. Ordered by internal element ID.
const strokes=[
 [[.36,.04,-.12,.12],[.13,.02,.45,-.71],[.08,.66,.17,.35],[.36,-.29,.36,.14]],
 [[.49,-.12,-.23,.25],[.24,-.04,.44,-.86],[.15,.59,-.04,.58],[.42,-.24,.48,1.34]],
 [[-.15,.31,.17,-.11],[-.07,.19,.25,.27],[.07,.64,.05,-.22],[.41,-.21,.36,.34]],
 [[.53,-.16,-.26,.13],[.32,-.21,.26,-.54],[.11,.74,-.1,.42],[.37,.21,.4,-.86]],
 [[-.24,.28,-.08,.43],[.15,.09,.27,-.38],[-.18,.57,.22,.72],[.25,-.31,.38,-1.11]],
 [[.36,.12,.06,.22],[.24,.02,.34,-.6],[.14,.75,.13,.41],[.43,-.39,.44,.08]]
];
export function strikePose(el:number,index:number,time:number,beat:number,end:number,forward:Vec):Pose{
 const [reach,height,width,twist]=strokes[el][index];
 const wind=clamp(time/beat,0,1),after=clamp((time-beat)/Math.max(.08,end-beat),0,1);
 const load=Math.sin(Math.PI*wind)*(.55+.15*index);
 const snap=smooth((wind-.42)/.58)*(1-smooth(after));
 const recoil=Math.sin(after*Math.PI*2)*Math.sin(after*Math.PI);
 const weight=el===5?1.18:1;
 const lean=el===2||el===0&&index===0?-.16:.17;
 return {active:true,forward,stretch:[1+snap*reach-load*.14-recoil*.13,1+height*snap-.23*load+.16*recoil,1+width*snap+.15*load],
  flatten:load*.22*weight,pulse:index===3?snap*.44:.12*snap,lean:lean*(snap-load*.56),lift:Math.max(0,height)*.18*snap,
  twist:twist*(snap-.55*load-.28*recoil),light:.36*load+snap*(index===3?1:.7)};
}
export function bodyMotion(r:Resonance,base:Pose,el:number,forward:Vec,combo?:{element:number;index:number;age:number;direction:Vec}){
 if(r.hurt>0){
  const u=1-r.hurt/.27,k=Math.sin(Math.PI*Math.sqrt(u));
  return {...idlePose(),active:true,forward:r.hurtDir,dent:.19*k,twist:.36*Math.sin(6*u),lean:.09*k,flatten:.42*k,light:.5*k};
 }
 if(r.landing>0){
   const u=1-r.landing/.32,k=1-smooth(u*1.65),bounce=Math.sin(Math.PI*u);
   const {splash,twist}=aerial[r.action?.el??el];
   return {...idlePose(),active:true,forward,stretch:[1+splash*k,1-.3*k+.19*bounce,1+splash*k] as Vec,
    flatten:.42*k,pulse:.33*k,twist:-twist*bounce*.48,light:k};
 }
 const a=r.action;
 if(a){
  const profile=aerial[a.el];
  if(a.kind==='plunge')return {...idlePose(),active:true,forward:a.forward,stretch:[...profile.drop] as Vec,
    twist:profile.twist,light:.92,pulse:a.el===5?.55:.17};
  const p=strikePose(a.el,a.kind==='counter'?3:a.kind==='air1'?0:1,a.t,a.beat,a.duration,a.forward);
  const swing=Math.sin(Math.PI*a.t/a.duration);
  p.lift=(p.lift??0)+.24*profile.rise*swing;
  p.twist=(p.twist??0)+a.side*profile.coil*swing;
  if(a.kind==='counter')p.lean=(p.lean??0)+(a.el===2?-.36:.18)*swing;
  return p;
 }
 if(r.launch>0){
  const k=Math.sin(Math.PI*r.launch/.29);
  return {...idlePose(),active:true,forward,stretch:[1-.13*k,1+aerial[el].rise*k,1-.15*k] as Vec,twist:aerial[el].coil*k,lift:.13*k,light:.85*k};
 }
 if(combo){
  const c=combos[combo.element][combo.index];
  return strikePose(combo.element,combo.index,combo.age,c.hitStart,c.hitEnd+c.recovery,combo.direction);
 }
 return base;
}