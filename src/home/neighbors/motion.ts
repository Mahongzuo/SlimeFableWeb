import * as T from 'three';
import {makeSkin,type V} from './skin';
import {tool,portrait} from './props';
import type {Neighbor} from './roster';
const {sin,cos,PI}=Math;
const clamp=(n:number,a=0,b=1)=>Math.max(a,Math.min(b,n));
const direction=new T.Vector3(),elbow=new T.Vector3(),aim=new T.Vector3(),inverse=new T.Quaternion();
const armBase=[1,-1].map(s=>[new T.Vector3(s*.021,-.251,0).normalize(),new T.Vector3(s*.004,-.225,0).normalize()]);
// Two-link reach in chest space. Bend outward and down so hands can meet without crossed elbows.
function reach(b:T.Bone[],side:number,goal:T.Vector3){
  const j=side>0?3:6,base=armBase[side>0?0:1];
  direction.copy(goal);direction.x-=side*.205;direction.y-=1.26;
  const d=clamp(direction.length(),.08,.475),along=(.252**2-.225**2+d*d)/(2*d);
  direction.normalize();elbow.set(.66*side,-1,-.43);
  elbow.addScaledVector(direction,-elbow.dot(direction)).normalize().multiplyScalar(Math.sqrt(Math.max(0,.252**2-along**2))).addScaledVector(direction,along);
  b[j].quaternion.setFromUnitVectors(base[0],aim.copy(elbow).normalize());
  inverse.copy(b[j].quaternion).invert();
  b[j+1].quaternion.setFromUnitVectors(base[1],aim.copy(direction).multiplyScalar(d).sub(elbow).normalize().applyQuaternion(inverse));
  b[j+2].quaternion.copy(b[j].quaternion).multiply(b[j+1].quaternion).invert();
}
type Pose='tea'|'teaChair'|'work'|'greet'|'watch'|'clap'|'join'|'offer'|'talk'|'repair'|'return'|'brush'|'guide'|'listen'|'taste';
export function actorModel(p:Neighbor,fine:boolean,season:number){
  const {mesh,bones:b}=makeSkin(p,fine,season);
  const grip=new T.Group();grip.position.set(.012,-.061,0);b[8].add(grip);
  const off=new T.Group();off.position.set(-.012,-.061,0);b[5].add(off);
  const i=p.style,item=tool(p,fine,i,season);grip.add(item);
  const stick=i===8?tool(p,fine,26):null;if(stick)off.add(stick);
  const paper=p.id==='paint'?portrait():null;
  if(paper){grip.add(paper.mesh);paper.mesh.position.set(.185,.061,.068)}
  const left=new T.Vector3(.25,.84,.11),right=new T.Vector3(-.26,.88,.22);
  const target=new T.Vector3();
  let cushion=0,squat=0,strength=0,yaw=0,tilt=0,roll=0,tip=0,spin=0,side=0,bank=0;
  function state(){return {left,right,squat,strength,yaw,tilt,roll,tip,spin,side,bank}}
  function copyPose(read:typeof state){
    const v=read();left.copy(v.left);right.copy(v.right);
    ({squat,strength,yaw,tilt,roll,tip,spin,side,bank}=v);
  }
  function pose(dt:number,time:number,stride:number,moving:boolean,mode:Pose,look:number,elapsed:number,rain:boolean,hidden=false){
    const a=1-Math.exp(-dt*11),w=time*(1.37+(i%7)*.12)+i*2.43;
    const breath=sin(time*2.28+i),u=sin(w),v=cos(w*.63),gesture=.5+.5*sin(w*.49);
    const work=mode==='join'||mode==='offer'||mode==='return'||mode==='taste';
    const f=work?Math.sin(clamp(elapsed/2.5)*PI):.35+.24*v;
    const beat=Math.sin(elapsed*PI*2);
    let l:V=[.26,.857+.025*u,.15],r:V=[-.24,.99+.029*v,.257];
    let lean=.032+.02*breath,down=.07,drop=0,twist=.045*u,rx=0,ry=0,rz=0;
    const lift=.09*f+.022*u;
    switch(i){
      case 0:r=[-.107,1.21+lift,.29];l=[.092+.06*u,1.03+.052*v,.32];ry=.32*v;break;
      case 1:case 22:r=[-.32,1.285+lift,.29];down=-.12*f;rz=.2*u;break;
      case 2:case 4:case 13:r=[-.04,1.139+lift,.375];l=[.145,1.1+.06*u,.385];down=.25;rx=-.17+.12*u;break;
      case 3:r=[-.292,1.055+lift,.15];ry=.16*u;break;
      case 5:case 18:r=[-.055,1.14+.17*gesture,.308-.051*gesture];l=[.062,1.097+.16*gesture,.29];down=.18;break;
      case 6:r=[-.142,1.048+lift,.342];l=[.13+.086*v,1.166+lift+.072*u,.325];rx=1.45;ry=.6*u;down=.22-.32*f;break;
      case 7:r=[-.213,1.038+lift,.339];ry=w;rz=.29*v;down=.12-.22*gesture;break;
      case 8:r=[-.028,1.003,.307];l=[.09,1.22+.075*(work?-beat:u),.317];down=.1;twist=.08*u;
        if(stick){stick.rotation.x=2.95;stick.rotation.z=-.41;stick.position.y=.05}break;
      case 9:case 10:r=[-.249,1.126+lift,.328];rz=i===10?w*2:.34*v;down=-.1*gesture;break;
      case 11:case 23:r=[-.143,1.06+.061*v,.324];l=[.103,1.13+lift,.341];rx=.25*u;down=.28;break;
      case 12:r=[-.264,1.047+.052*v,.217];rx=.66+.35*u;lean=.081;break;
      case 14:r=[-.027,1.25+.204*gesture,.314];l=[.083,r[1],.294];down=-.19*gesture;twist=.24*v;break;
      case 15:r=[-.054,1.108+lift,.301];l=[.078,1.146+.022*u,.324];down=.31;break;
      case 16:case 19:r=[-.062+.041*u,1.018+.026*v,.33];l=[.092+.041*u,r[1],.333];rz=.12*u;down=.21;break;
      case 17:r=[-.102,1.174+lift,.377];rz=.18*v;down=.124;break;
      case 20:drop=mode==='listen'?0:gesture**2;lean+=.41*drop;down=.32*drop;r=[-.177,1.011-.123*drop,.35];l=[.206,.888,.215];rx=1.1+.44*u;rz=.28*u;break;
      case 21:r=[-.176,1.017+lift,.28];drop=.55*gesture;down=.242;break;
    }
    if(rain&&i!==3&&!work){r=[-.116,1.087,.258];l=[.092,1.197,.236];down=.25;lean=.116}
    if(mode==='brush'){l=[-.075+.13*u,1.324,.177];down=.24;twist=.28}
    if(mode==='repair'){down=.38;rx=1.5;l=[.02,1.074+.025*u,.343];r=[-.127,1.072,.316]}
    if(mode==='greet')l=[.402+.065*sin(time*9),1.466+.04*u,.235];
    if(mode==='talk'){
      down=.19+.047*u;twist=.04*v;
      if(i%4===0)l=[.275,1.063+.061*u,.29];
    }
    if(mode==='join'){
      // Each craft has a second, deliberate finishing gesture when a visitor joins.
      const turn=Math.sin(Math.min(1,elapsed/2.84)*PI);
      switch(i){
        case 0:ry+=elapsed*2;l=[.047,1+.18*turn,.37];break;
        case 1:case 22:r=[-.17,1.16+.34*turn,.259];rz=.28*sin(elapsed*6);break;
        case 3:ry=2.2*turn;r=[-.19,1.1+.193*turn,.293];break;
        case 4:case 13:r=[i===13?-.183:-.035,1.16,.397];rx=0;l=[.218,1.145+.034*u,.412];break;
        case 5:case 18:l=[.093,1.15,.41];r=[-.046,1.137,.451];break;
        case 7:rz=-.43*turn;ry=elapsed*3.6;r=[-.118,1.037+.115*turn,.388];break;
        case 9:case 10:case 21:r=[-.093,1.141+.127*turn,.38];ry=.85*turn;break;
        case 11:case 23:l=[.06+.21*turn,1.142,.325];r=[-.072-.128*turn,1.102,.354];break;
        case 12:rx=.75-.83*turn;lean=.11*(1-turn);break;
        case 15:r=[-.038,1.01,.391];l=[.046+turn*.079,1.103,.37];drop=.55*turn;break;
        case 16:case 19:r=[-.046+.081*sin(elapsed*9),1.048,.362];l=[r[0]+.128,r[1],r[2]];break;
        case 17:rz=.32*sin(7*elapsed)*Math.exp(-elapsed);l=[.163,1.088,.359];break;
      }
    }
    if(mode==='guide'){l=[.143,1.236,.469];down=-.12;twist=.04}
    if(mode==='watch'){down=-.54;lean=-.065;l=[.194,1.546,.232]}
    if(mode==='clap'){
      const gap=.057+.134*(.5+.5*cos(time*12));r=[-gap,1.192,.345];l=[gap,1.192,.345];down=-.21;
    }
    if(mode==='taste'&&i===17){r=[-.072,1.184+.046*u,.316];l=[.007,1.2+.041*v,.348];down=.31}
    if(mode==='return'){lean=.36;drop=.53;r=[-.106,.884,.245];l=[.091,.908,.288]}
    if(mode==='listen'){l=[.238,1.416,.108];down=.14;lean=.105;drop=i===21?.8:0;if(i===20){r=[-.31,.872,.176];rx=.65}}
    if(mode==='offer'||mode==='taste'&&i!==17){r=[-.043,1.128,.424];l=[.091,1.113,.389];lean=.133;down=.162;drop=0;rx*=.35}
    if(paper?.mesh.visible){r=[-.187,1.155,.39];l=[.222,1.151+.009*u,.404];lean=.015;down=.17;twist=.058*v}
    if(mode==='join'&&i===6){l=[.171,1.431,.333];down=-.37;lean=-.079}
    if(mode==='tea'||mode==='teaChair'){
      drop=1.2;lean=.1;down=.13;
      const y=mode==='tea'?.72:1;
      l=[.2,y,.26];r=[-.2,y+.02,.29];
    }
    cushion+=((mode==='tea'&&!moving?1:0)-cushion)*a;
    strength+=((moving?1:0)-strength)*a;
    const gait=sin(stride),walk=strength;
    if(moving){l=[.264,.837,.224*gait];r=[-.277,.935,-.061*gait+.187];lean=.065;down=.012;drop=0;twist=.119*gait}
    squat+=(drop-squat)*a;
    // A target crossing directly behind the head must not flip the neck.
    const glance=clamp(look,-.84,.84)*clamp((PI-Math.abs(look))/.85);
    yaw+=(glance+.061*v-yaw)*a;
    tilt+=(down+.026*breath+(mode==='talk'?.08*sin(time*7):0)-tilt)*a;
    roll+=(lean-roll)*a;side+=(twist-side)*a;
    b[0].position.y=.78-.264*squat-.293*cushion+.023*walk*(gait*gait-.52);
    b[0].position.z=-.119*squat;
    b[0].position.x=.019*cos(stride)*walk+.009*v;
    b[1].rotation.set(roll,side,.016*v);b[2].rotation.set(tilt,yaw,.032*sin(w*.72));
    b[17].rotation.set(-.86*squat-.072*walk*sin(stride-.68),.039*v,.022*u+.051*walk*gait);
    b[18].rotation.set(-.084*walk*sin(stride-.53),.031*v,.022*breath);
    const blink=(time+i*.716)%(3.31+i*.041);
    b[15].scale.y=1-.964*Math.max(0,1-Math.abs(blink-.14)/.102);
    b[16].scale.y=mode==='talk'||mode==='greet'||mode==='clap'?1.94+.83*sin(time*18):1+.18*breath;
    for(const s of [-1,1]){
      const j=s>0?9:12,knee=Math.max(0,-s*cos(stride))*.57*walk;
      // Fold the shins back along the cushion, leaving the knees above the floor.
      b[j].rotation.x=-s*gait*.375*walk-knee*.56-1.101*squat-.28*cushion;
      b[j+1].rotation.x=knee+1.74*squat+.85*cushion;
      b[j+2].rotation.x=-b[j].rotation.x-b[j+1].rotation.x+.19*knee;
    }
    left.lerp(target.set(...l),a);right.lerp(target.set(...r),a);
    reach(b,1,left);reach(b,-1,right);
    tip+=(rx-tip)*a;spin+=Math.atan2(sin(ry-spin),cos(ry-spin))*a;
    bank+=Math.atan2(sin(rz-bank),cos(rz-bank))*a;
    item.rotation.set(tip,spin,bank);item.visible=!hidden&&mode!=='clap'&&!(paper?.mesh.visible);
    if(stick)stick.visible=item.visible&&mode!=='greet';
  }
  return {mesh,bones:b,grip,off,pose,paper,item,fine,season,state,copyPose,dispose(){
    mesh.removeFromParent();mesh.geometry.dispose();mesh.skeleton.dispose();item.geometry.dispose();
    if(i===9)item.material.dispose();stick?.geometry.dispose();paper?.dispose();
  }};
}
export type ActorModel=ReturnType<typeof actorModel>;
export type {Pose};
