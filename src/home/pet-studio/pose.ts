import {Object3D,Quaternion,Vector3} from 'three';
import type {RanchPose} from '../ranch-models';

const {sin,cos,PI,max,min}=Math;
const tau=2*PI;
const damp=(current:number,target:number,smoothing:number)=>current+(target-current)*smoothing;
const actionNames=['idle','walk','run','notice','sit','eat','swim','float','fly','happy','sleep','stretch','sniff'] as const;
export type PetAnimator={setPose:(pose:RanchPose,speed?:number)=>void;update:(dt:number)=>void;age?:(stage:number)=>void};
function layers(phase:number){
  const weights=Object.fromEntries(actionNames.map(key=>[key,key==='idle'?1:0])) as Record<RanchPose,number>;
  let pose:RanchPose='idle',time=phase*6,pace=0;
  return {
    weights,
    get time(){return time;},
    get pace(){return pace;},
    setPose(next:RanchPose,speed?:number){
      pose=next;
      pace=speed??(next==='run'?1.65:next==='walk'?.58:.75);
    },
    update(dt:number){
      time+=dt;
      const blend=dt===0?1:1-Math.exp(-(pose==='sleep'||pose==='sit'?4.6:12)*dt);
      for(const key of actionNames)weights[key]=damp(weights[key],Number(key===pose),blend);
    }
  };
}

// Axes and pivot positions are authored in scripts/pet-studio/sculpt.py. Do not animate the
// group holding the HUD marker or the navigation origin. Every offset starts at bind pose.
export function poseCompanion(root:Object3D,slug:string,phase:number):PetAnimator {
  const part=(key:string)=>root.getObjectByName(key)!;
  const body=part('Buddy'),head=part('Crown'),tail=part('Tail'),muzzle=part('Muzzle'),tongue=part('Tongue');
  const eyes=[part('EyeL'),part('EyeR')],lids=part('Lids');
  const ears=[part('EarL'),part('EarR')],wings=[part('WingL'),part('WingR')];
  const bird=!!wings[0],cat=slug==='orange-tabby',dog=!!tongue,bunny=slug==='lop-eared-rabbit';
  const small=slug==='hamster'||slug==='guinea-pig',hedge=slug==='hedgehog',parrot=slug==='budgerigar';
  const duck=slug==='duckling'||slug==='pekin-duck';
  const feet=(bird?['FootL','FootR']:['ForeL','ForeR','HindL','HindR']).map((name,i)=>{
    const joint=part(name),paw=bird?part(i?'AnkleR':'AnkleL'):part(['PawL','PawR','HeelL','HeelR'][i]);
    return {joint,paw,origin:joint.position.clone(),toe:paw.position.clone()};
  });
  const bind=body.position.clone(),neck=head.position.clone(),a=layers(phase),w=a.weights;
  const span=bird?(parrot?1.25:1.05):cat||dog?1.40:small?1.04:1.2;
  const target=new Vector3(),ankle=new Vector3(),inverse=new Quaternion();
  let stride=phase,adult=0;
  return {
    age(value){adult=value;},
    setPose:a.setPose,
    update(dt){
      a.update(dt);
      const t=a.time,move=w.walk+w.run,wet=w.float+w.swim;
      const cycleLength=bird?.39:small||hedge?.34:.47;
      const period=cycleLength+(bunny?.48:.26)*w.run;
      stride=(stride+dt*min(4.8,a.pace/period)*move)%1;
      const cycle=tau*stride,rock=sin(cycle),bound=sin(PI*stride)**2;
      const breath=sin(t*(2.45-w.sleep*.83)),nose=sin(t*(small?16:10));
      const joy=w.happy,rest=w.sleep,wake=w.stretch,attention=w.notice;
      const play=joy*(.5+.5*sin(t*(dog?10:7)));
      const nibble=w.eat*(.5+.5*sin(t*(small?13:7)));
      const sit=w.sit+.75*rest,inspect=w.sniff*(.78+.22*nose);
      const hop=(bunny?move*bound*.148:0)+play*(bird?.068:bunny?.105:.032);
      const drop=rest*.075+sit*.033+w.eat*(bird?.051:.028);
      body.position.y=bind.y-drop+hop+.005*breath+move*.017*rock*rock+wet*.013*sin(t*2.5);
      body.rotation.x=-.16*sit+.14*wake+.10*inspect-.16*joy+.12*w.eat+move*(bunny?.13*sin(cycle+.4):.024*sin(2*cycle));
      body.rotation.z=(bird?.10:.044)*move*rock+.032*wet*sin(6*t)+.045*joy*sin(8*t);
      body.scale.set(1+.024*rest,1+.013*breath-rest*.11,1+.045*adult);
      head.scale.setScalar(1-adult*.105);
      head.position.copy(neck);
      head.position.y+=.009*breath-.03*inspect+.017*play+.016*move*sin(2*cycle-.62);
      head.position.z+=.031*wake+.017*inspect;
      head.rotation.x=.038*sin(t*2.1)-.12*attention+.33*inspect+.29*rest+.045*wake
        +w.eat*(bird?.46:.29)+.14*nibble-.106*joy+.038*move*sin(2*cycle+.7);
      head.rotation.y=(.115+.13*attention)*sin(t*1.36)+.26*inspect*cos(t*2.3)+rest*(parrot?1.56:.31)+joy*.16*sin(t*4);
      head.rotation.z=.044*cos(2*t)+attention*(parrot?.44:.30)*cos(t*2)+.17*joy*sin(t*5.6)+rest*.13;
      const blink=(t+phase*3.7)%3.65;
      const shut=max(rest,joy*.96,max(0,1-Math.abs(blink-.18)*10));
      for(let i=0;i<2;i++){
        const side=i===0?-1:1;
        eyes[i].visible=shut<.82;
        eyes[i].scale.y=max(.06,1-shut);
        if(ears[i]){
          const flick=max(0,sin(2.7*t+.86*side))**18;
          ears[i].rotation.z=side*((cat?.24:.14)*flick+.15*attention-.18*rest+.09*joy*sin(7*t));
          ears[i].rotation.x=(bunny||dog?.21:.062)*(move*sin(cycle-.62)+play*1.4)+.09*inspect;
        }
        if(bird){
          const flap=w.fly+joy*.64+attention*.21;
          wings[i].rotation.z=side*(flap*(.59+.58*sin(t*(parrot?19:14)))+.18*wake+.048*move*rock);
          wings[i].rotation.x=flap*-.45+.08*wet*sin(t*6+side);
        }
      }
      lids.visible=shut>=.82;lids.scale.setScalar(1);
      if(muzzle)muzzle.scale.setScalar(1+(small||bunny?.05:.024)*(w.eat+inspect+.15)*nose);
      if(tongue){tongue.scale.y=.75+.18*sin(t*7)+.19*joy-.63*rest;tongue.rotation.x=.24*sin(t*7);}
      if(tail){
        const wag=dog?.46+.53*joy:cat?.39:.19;
        tail.rotation.y=wag*sin(t*(dog?5.8+joy*6:2.7)+phase)*(1-rest*.88);
        tail.rotation.x=(cat?.17:.076)*sin(t*3.7)+.19*move*rock-.52*rest+.17*joy;
      }
      inverse.copy(body.quaternion).invert();
      for(let i=0;i<feet.length;i++){
        const {joint,paw,origin,toe}=feet[i];
        const front=i<2;
        const footPhase=bunny?(front?.28:.04):front===!!(i%2)?.5:0;
        const u=(stride+footPhase)%1,air=max(0,-sin(tau*u));
        // Linear contact stroke, ease the return only while the paw is lifted.
        const swing=u<.5?.25-u:-.25+.5*(.5-.5*cos(tau*(u-.5)));
        const push=swing*span*period*move;
        const swingAngle=-Math.asin(Math.min(.81,Math.max(-.81,push/-toe.y)));
        const paddle=sin(t*(4.5+min(4,a.pace))+i*PI+(front?0:PI));
        const beg=(small?w.eat:0)+(dog&&i===0?attention:0);
        const reach=front?wake:0;
        joint.position.copy(origin);
        joint.position.y+=drop*.72+air*move*.076+beg*.074+wet*.044;
        joint.position.z+=reach*.084+(front?.034:-.034)*sit;
        joint.rotation.x=swingAngle+.59*wet+(bird?.44:.58)*w.swim*paddle-.56*reach-.86*beg
          +(front?-.44:.63)*rest+(front?-.09:.7)*sit;
        paw.position.copy(toe);
        paw.rotation.x=-joint.rotation.x*.86+.27*air*move-.27*beg;
        // Solve the contact position back through the rolling chest and swinging leg.
        // This keeps the planted paw level and moving backwards at the travel speed.
        const plant=move*(bunny?1-bound:1);
        if(plant>.0001){
          target.copy(origin).add(toe);
          target.z=target.z*body.scale.z+push;
          target.y+=air*.078;
          target.add(bind).sub(body.position).applyQuaternion(inverse).divide(body.scale);
          ankle.copy(toe).applyQuaternion(joint.quaternion).add(joint.position);
          joint.position.addScaledVector(target.sub(ankle),plant);
          paw.rotation.x+=plant*(-.14*joint.rotation.x-body.rotation.x);
          paw.rotation.z=-plant*body.rotation.z;
        }else paw.rotation.z=0;
      }
    }
  };
}

// Capybara has 5 baked clips. Layer relaxation, sniffing, chewing and social gestures
// onto its existing skeleton instead of stretching the mesh or changing its texture.
export function capybaraDetails(root:Object3D,base:PetAnimator,phase:number):PetAnimator{
  const a=layers(phase),w=a.weights;
  const joints=['021','019','033','035','026','031','013','018','025','030','012','017','024','029','011','016']
    .map(n=>root.getObjectByName('Bone_'+n)!);
  if(joints.some(j=>!j))return base;
  const originals=joints.map(j=>j.quaternion.clone()),y=root.position.y;
  return {
    setPose(p,speed){base.setPose(p,speed);a.setPose(p,speed);},
    update(dt){
      for(let i=0;i<joints.length;i++)joints[i].quaternion.copy(originals[i]);
      base.update(dt);a.update(dt);
      for(let i=0;i<joints.length;i++)originals[i].copy(joints[i].quaternion);
      const t=a.time,relax=w.sit*.65+w.sleep,joy=w.happy;
      joints[0].rotateX(w.eat*(.44+.09*sin(t*7))+w.sniff*(.24+.056*sin(t*11))+.28*w.sleep-.13*joy+.18*w.stretch);
      joints[1].rotateZ(.10*joy*sin(t*5)+.12*w.sniff*cos(t*2.4)+.086*w.sleep);
      joints[1].rotateX(.055*w.eat*sin(t*9)-.08*w.stretch);
      for(let i=0;i<2;i++)joints[i+2].rotateZ((i?1:-1)*(.24*max(0,sin(t*3+i))**14+.34*joy*sin(8*t)));
      for(let i=0;i<4;i++){
        // The elbows fold towards the tail and the knees towards the nose.
        const bend=i<2?.82*relax-.39*w.stretch:-.43*relax;
        joints[4+i].rotateX(bend);
        joints[8+i].rotateX(-1.91*bend);
        joints[12+i].rotateX(.91*bend);
      }
      root.position.y=y+root.scale.y*(.026*joy*(1+sin(t*7))-.153*relax+.023*w.run*Math.abs(sin(t*12)));
    }
  };
}
