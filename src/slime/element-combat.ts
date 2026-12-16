import type {CombatTarget, SwingAreaEvent} from './combat';
import {distance, firstBattleContact, type Vec} from './types';
import type {CollisionWorld} from './world';

export const rangedReach: Readonly<Partial<Record<number, number>>> = {0: 14, 2: 12, 4: 6};

interface PrimaryPlacement {distance:number; reach:number; radius:number}
const placements:Readonly<Partial<Record<number,readonly (PrimaryPlacement|undefined)[]>>>= {
  0:[undefined,{distance:4.5,reach:7,radius:1.4},{distance:4.75,reach:7,radius:1},{distance:5,reach:7,radius:1.75}],
  2:[undefined,undefined,{distance:4.5,reach:7,radius:.8},{distance:5,reach:7,radius:1.8}],
  4:[{distance:4,reach:6,radius:1.05},{distance:4,reach:6,radius:1.1},
     {distance:4.3,reach:6,radius:1.15},{distance:4.5,reach:6,radius:2}],
};

export function primaryPlacement(element:number,step:number){return placements[element]?.[step];}

export type AttackSource =
  | {kind:'basic'; batch:number; step:number; technique?:import('./resonance').Technique}
  | {kind:'skill'; batch:number; slot:'E'|'R'|'Q'; beat?:'pulse'|'finish'}
  | {kind:'clone'; batch:number};

export const targetCenter = (target: CombatTarget): Vec => [target.position[0], target.position[1]+.52, target.position[2]];

export function sweptTarget(from:Vec, to:Vec, radius:number, targets:readonly CombatTarget[], wallFraction=Infinity) {
  return firstBattleContact(from,to,radius,targets.filter(t=>t.health>0).map(t=>({id:t.id,center:targetCenter(t),radius:.52})),wallFraction);
}

/** Pick once per swing. A duel opponent or a manual lock can be turned towards even from behind. */
export function selectAttackTarget(world:CollisionWorld, origin:Vec, forward:Vec, range:number,
  targets:readonly CombatTarget[], preferred?:CombatTarget, allowBehind=false, previous?:CombatTarget) {
  const muzzle:Vec=[origin[0],origin[1]+.52,origin[2]];
  const facing=Math.hypot(forward[0],forward[2])||1;
  let chosen:CombatTarget|undefined;
  let best=Infinity;
  for(const target of targets){
    if(target.health<=0)continue;
    const center=targetCenter(target),reach=distance(muzzle,center);
    if(reach>range)continue;
    const dx=center[0]-origin[0],dz=center[2]-origin[2],flat=Math.hypot(dx,dz);
    const dot=flat<.01?1:(dx*forward[0]+dz*forward[2])/(flat*facing);
    if(dot<0&&target!==previous&&!(target===preferred&&allowBehind))continue;
    const score=target===preferred&&allowBehind?-3:target===previous?-2:1-dot+reach/range*.55-(target===preferred?.07:0);
    if(score>=best||world.cast(muzzle,center,.025))continue;
    chosen=target;best=score;
  }
  return chosen;
}

export function combatAim(world:CollisionWorld, origin:Vec, forward:Vec, range:number, targets:readonly CombatTarget[], ground=false, preferred?:CombatTarget, frontDistance=range):Vec {
  const chosen=selectAttackTarget(world,origin,forward,range,targets,preferred,!!preferred);
  return attackPoint(world,origin,forward,chosen,ground,frontDistance);
}

export function attackPoint(world:CollisionWorld,origin:Vec,forward:Vec,chosen:CombatTarget|undefined,ground:boolean,frontDistance:number,airY?:number):Vec {
  const muzzle:Vec=[origin[0],origin[1]+.52,origin[2]];
  const len=Math.hypot(forward[0],forward[2])||1;
  const aim:Vec=chosen?targetCenter(chosen):[origin[0]+forward[0]*frontDistance/len,muzzle[1],origin[2]+forward[2]*frontDistance/len];
  if(!ground)return aim;
  // A placed attack still stops at cover, but a free cast in flight has no ground to snap to.
  if(airY!==undefined)aim[1]=airY+.52;
  const cover=world.cast(muzzle,aim,.012);
  const t=cover?Math.max(0,cover.t-.025):1;
  const x=muzzle[0]+(aim[0]-muzzle[0])*t,z=muzzle[2]+(aim[2]-muzzle[2])*t;
  if(airY!==undefined)return [x,origin[1]+(airY-origin[1])*t+.05,z];
  const y=world.support(x,z,aim[1]+.35)??world.terrain(x,z)??origin[1];
  return [x,Math.max(y,world.fluid(x,z)??-Infinity)+.05,z];
}

export interface ElementFlight {
  position:Vec;
  forward:Vec;
  state:'flying'|'contact'|'spent'|'cancelled';
  travelled:number;
  floor?:number;
}

type SceneryContact=(from:Vec,to:Vec,radius:number,limit:number)=>{t:number;point:Vec}|undefined;

interface Bolt {
  flight:ElementFlight; remaining:number;
  event:SwingAreaEvent; source:AttackSource; damage:number; radius:number;
}

export class ElementBolts {
  private readonly pool:Bolt[] = [];
  constructor(private sceneryContact?:SceneryContact) {}

  launch(event:SwingAreaEvent, source:AttackSource, damage:number, end:Vec) {
    const range=rangedReach[event.element];
    if(!range||primaryPlacement(event.element,event.comboIndex)||this.pool.length>=16)return;
    const {origin,isFinisher,forward}=event;
    const position:Vec=[origin[0],origin[1]+.52,origin[2]];
    const reach=distance(position,end);
    const direction:Vec=reach<.01?[...forward]:[(end[0]-position[0])/reach,(end[1]-position[1])/reach,(end[2]-position[2])/reach];
    const flight:ElementFlight={position,forward:direction,state:'flying',travelled:0};
    this.pool.push({flight,event,source,damage,radius:isFinisher?.20:.11,remaining:Math.min(range,Math.max(.16,reach+.22))});
    return flight;
  }

  step(dt:number, world:CollisionWorld, targets:readonly CombatTarget[], hit:(event:SwingAreaEvent, source:AttackSource, damage:number, point:Vec, target?:CombatTarget)=>void) {
    for (let i=0;i<this.pool.length;) {
      const bolt=this.pool[i],flight=bolt.flight;
      const travel=Math.min(bolt.remaining,dt*(bolt.event.element===2?25:29));
      if (travel<=0) {i++;continue;}
      const from=flight.position;
      const to=from.map((p,axis)=>p+flight.forward[axis]*travel) as Vec;
      const wall=world.cast(from,to,bolt.radius);
      const contact=sweptTarget(from,to,bolt.radius,targets,wall?.t);
      const scenery=this.sceneryContact?.(from,to,bolt.radius,contact?.t??wall?.t??Infinity);
      const target=contact&&!scenery?targets.find(t=>t.id===contact.id):undefined;
      const point=scenery?.point??contact?.point??wall?.point;
      bolt.remaining-=travel;
      flight.position=point??to;
      flight.travelled+=distance(from,flight.position);
      if (point) {
        flight.state='contact';
        flight.floor=world.support(point[0],point[2],point[1]+.1)??world.terrain(point[0],point[2])??undefined;
        hit(bolt.event,bolt.source,bolt.damage,point,target);
      }else if(bolt.remaining<=1e-5)flight.state='spent';
      if(flight.state!=='flying')this.pool.splice(i,1);
      else i++;
    }
  }

  clear() {
    for(const bolt of this.pool)bolt.flight.state='cancelled';
    this.pool.length=0;
  }
}
