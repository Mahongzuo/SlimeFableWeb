import {waterSheet, crown, spray, bell, TAU} from './water-vfx';
import type {DirectionalLight} from 'three';
import type {Vec} from './types';
import type {ElementFlight} from './element-combat';
import {
  DUST_PALETTE, StreamTube, VfxKit, WATER_COLORS, rockGeo, shardGeo, stoneBoxGeo, streamProfile,
  type Rgb,
} from './vfx-kit';

/**
 * Bespoke normal-attack forms. Wind and Volt use the swept ribbons in slash-vfx.ts.
 *
 *   Water    "流"  water jets and sheets: jet -> breaking whip -> geyser -> plunging wave
 *   Fire     "炸"  eroding blasts : jab burst -> rolling triple blast -> flame pillar -> ring-of-fire nova
 *   Dark     "蚀"  rifts in space : single tear -> triple claw marks -> cross tear -> collapsing void shell
 *   Physical "重"  solid stone    : rock fist -> hook -> erupting pillar -> falling hammer block
 *
 * Everything is authored in the attacker's local frame: +Z forward, +Y up, origin at the slime's feet.
 */
export interface FormParticle {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  life: number;
  size: number;
  shape: number;
  grav: number;
  drag?: number;
  swirl?: number;
  spin?: number;
  flicker?: number;
  from: readonly [number, number, number];
  to: readonly [number, number, number];
}

type Step = (age: number, dt: number) => void;

interface FormInstance {
  tracking?:Vec;
  anchor: any;
  age: number;
  life: number;
  follow: number;
  steps: Step[];
  cy: number;
  sy: number;
  flight?: ElementFlight;
  flightFront?: readonly [number, number];
  flightPose?: number;
}

const rand = Math.random;
const sat = (x: number) => Math.min(1, Math.max(0, x));
const easeOut = (x: number, p = 3) => 1 - Math.pow(1 - sat(x), p);
const easeIn = (x: number, p = 2) => Math.pow(sat(x), p);
const backOut = (x: number) => {
  const y = sat(x) - 1;
  return 1 + 2.70158 * y * y * y + 1.70158 * y * y;
};

// Particle sprite shapes owned by slash-vfx.ts: 0 glow, 1 star, 2 droplet, 3 leaf, 4 ember, 5 volt, 6 void wisp, 7 rock chip.
const FIRE = {core: [1.0, 0.94, 0.58], main: [0.98, 0.36, 0.03], edge: [0.78, 0.07, 0.01], accent: [1.0, 0.76, 0.12]} as const;
const DARK = {core: [0.96, 0.78, 1.0], main: [0.38, 0.12, 0.68], accent: [0.98, 0.22, 0.68]} as const;
const ROCK = {core: [1.0, 0.99, 0.94], main: [0.92, 0.74, 0.36], edge: [0.56, 0.38, 0.14]} as const;

// Contact points in each existing form's local (height, forward) coordinates.
const flightFronts:Readonly<Partial<Record<number,readonly ((readonly [number,number])|undefined)[]>>>={
  0:[[.34,1.92]],
  2:[[.38,1.20],[.40,1.25]],
};

// Forward offset of the authored strike center from its local effect root.
const placedOffsets:Readonly<Partial<Record<number,readonly number[]>>>={
  0:[0,1.12,1.1,1.75],
  2:[0,0,1.15,0],
  4:[1.15,1.15,1.16,0],
};

export class AttackFormSystem {
  private kit: VfxKit;
  private list: FormInstance[] = [];
  private clock = 0;

  constructor(private T: any, private root: any, private emit: (p: FormParticle) => void, sun?: DirectionalLight, private detail=()=>1) {
    this.kit = new VfxKit(T, sun);
  }

  get active(): number {
    return this.list.length;
  }

  /** Plays the element's form for one combo step. Returns false for elements that use ribbons. */
  play(element: number, comboIndex: number, origin: Vec, forward: Vec, duration: number, mode?:{flight?:ElementFlight; fixed?:boolean; mirrorSweep?:boolean; tracking?:Vec}): boolean {
    if (element === 1 || element === 3 || element < 0 || element > 5) return false;
    const fl = Math.hypot(forward[0], forward[2]) || 1;
    const yaw = Math.atan2(forward[0] / fl, forward[2] / fl);
    const anchor = new this.T.Group();
    anchor.position.set(origin[0], origin[1], origin[2]);
    anchor.rotation.y = yaw;
    const inst: FormInstance = {anchor, age: 0, life: duration + 0.45, follow: duration, steps: [], cy: Math.cos(yaw), sy: Math.sin(yaw)};
    inst.tracking=mode?.tracking;
    const combo = ((comboIndex % 4) + 4) % 4;
    const front=flightFronts[element]?.[combo];
    if(mode?.flight&&front){
      inst.flight=mode.flight;
      inst.flightFront=front;
      inst.flightPose=element===0?duration*.45*.93:duration*.45*(combo===0?.72:1.15)+(combo===0?.02:.071);
      anchor.name=`element-flight-${element}-${combo}`;
      this.placeFlight(inst);
    }else if(mode?.fixed){
      const offset=placedOffsets[element]?.[combo]??0;
      inst.follow=-1;
      anchor.position.x-=inst.sy*offset;
      anchor.position.z-=inst.cy*offset;
      anchor.name=`element-placement-${element}-${combo}`;
    }
    if (element === 0) this.water(inst, combo, duration, mode?.mirrorSweep ? -1 : 1);
    else if (element === 2) this.fire(inst, combo, duration);
    else if (element === 4) this.dark(inst, combo, duration);
    else this.physical(inst, combo, duration);
    this.root.add(anchor);
    this.list.push(inst);
    for (const step of inst.steps) step(0, 0);
    return true;
  }

  update(dt: number, followOrigin?: Vec) {
    this.clock += dt;
    if (this.list.length) this.kit.syncWaterLight();
    for (let i = this.list.length - 1; i >= 0; i--) {
      const inst = this.list[i];
      const previous=inst.age;
      inst.age+=dt;
      if(inst.flight?.state==='flying')inst.age=Math.min(inst.age,inst.flightPose!);
      if (inst.age >= inst.life||inst.flight?.state==='cancelled') {
        this.kit.release(inst.anchor);
        this.list.splice(i, 1);
        continue;
      }
      if(inst.flight)this.placeFlight(inst);
      else if (followOrigin && inst.age <= inst.follow){
        inst.anchor.position.set(followOrigin[0], followOrigin[1], followOrigin[2]);
        if(inst.tracking){
          inst.sy=inst.tracking[0];inst.cy=inst.tracking[2];
          inst.anchor.rotation.y=Math.atan2(inst.sy,inst.cy);
        }
      }
      for (const step of inst.steps) step(inst.age, inst.age-previous);
    }
  }

  reset() {
    for (const inst of this.list) this.kit.release(inst.anchor);
    this.list.length = 0;
  }

  dispose() {
    this.reset();
    this.kit.dispose();
  }

  // ---------------------------------------------------------------- shared building blocks

  private placeFlight(inst:FormInstance){
    const flight=inst.flight!,[height,front]=inst.flightFront!;
    const [x,y,z]=flight.position;
    const offset=flight.state==='flying'?Math.min(front,flight.travelled+.16):front;
    inst.anchor.position.set(x-inst.sy*offset,y-height,z-inst.cy*offset);
  }

  private mesh(inst: FormInstance, geo: any, mat: any, order = 25, parent?: any) {
    const m = new this.T.Mesh(geo, mat);
    m.layers.set(1);
    m.renderOrder = order;
    m.frustumCulled = false;
    (parent ?? inst.anchor).add(m);
    return m;
  }

  /** Emit a pooled sprite from local-space position and velocity. */
  private puff(inst: FormInstance, l: [number, number, number], v: [number, number, number], rest: Omit<FormParticle, 'x' | 'y' | 'z' | 'vx' | 'vy' | 'vz'>) {
    const a = inst.anchor.position;
    this.emit({
      x: a.x + l[0] * inst.cy + l[2] * inst.sy,
      y: a.y + l[1],
      z: a.z - l[0] * inst.sy + l[2] * inst.cy,
      vx: v[0] * inst.cy + v[2] * inst.sy,
      vy: v[1],
      vz: -v[0] * inst.sy + v[2] * inst.cy,
      ...rest,
    });
  }

  private decal(inst: FormInstance, mode: 0 | 1 | 2 | 3 | 4 | 5, radius: number, x: number, z: number, color: Rgb, dark: Rgb, t0: number, life: number, lift = 0.05) {
    const mat = this.kit.ground(mode, color, dark);
    const m = this.mesh(inst, this.kit.unit('disc'), mat, 22);
    m.position.set(x, lift, z);
    m.scale.set(radius, 1, radius);
    m.visible = false;
    inst.life = Math.max(inst.life, t0 + life + 0.02);
    inst.steps.push(age => {
      const t = (age - t0) / life;
      m.visible = t >= 0 && t < 1 && (!inst.flight || inst.flight.state==='contact' && inst.flight.floor!==undefined);
      if (!m.visible) return;
      if(inst.flight)m.position.y=inst.flight.floor!-inst.anchor.position.y+lift;
      mat.uniforms.uTime.value = this.clock;
      mat.uniforms.uProgress.value = mode === 0 || mode === 4 ? t : easeOut(t / 0.45, 2);
      mat.uniforms.uFade.value = mode === 0 || mode === 4 ? 1 : 1 - easeIn((t - 0.55) / 0.45, 1.5);
    });
  }

  /** Eroding noise blob: the base of every fire burst, and (repainted) of dust clouds. */
  private blast(inst: FormInstance, at: [number, number, number], R: number, t0: number, life: number, o: {palette?: readonly Rgb[]; hot?: number; rise?: number; alpha?: number; onStart?: () => void} = {}) {
    const mat = this.kit.fire({displace: 0.55, freq: 1.5, rise: 1.4, hot: o.hot ?? 0.42, palette: o.palette, alpha: o.alpha});
    const m = this.mesh(inst, this.kit.unit('blob'), mat, 25);
    m.visible = false;
    m.rotation.set(rand() * 6, rand() * 6, rand() * 6);
    inst.life = Math.max(inst.life, t0 + life + 0.02);
    let started = false;
    inst.steps.push(age => {
      const t = (age - t0) / life;
      m.visible = t >= 0 && t < 1;
      if (!m.visible) return;
      if (!started) { started = true; o.onStart?.(); }
      const s = R * (0.30 + 0.70 * backOut(t / 0.22)) * (1 + 0.28 * t);
      m.scale.setScalar(s);
      m.position.set(at[0], at[1] + R * (o.rise ?? 0.4) * t, at[2]);
      mat.uniforms.uTime.value = this.clock;
      mat.uniforms.uProgress.value = easeIn((t - 0.15) / 0.85, 1.35);
    });
  }

  // ---------------------------------------------------------------- 0 WATER

  private water(inst: FormInstance, combo: number, dur: number, sweepSide: number) {
    const hit=dur*.45, detail=this.detail(), root=inst.anchor;
    const stream=(name:string, segments:number, radius:number, bulb:number)=>{
      const tube=new StreamTube(this.T,segments,detail===1?12:8);
      const mat=this.kit.surf('jet',detail,5,5.6);
      this.mesh(inst,tube.geo,mat).name=name;
      const profile=streamProfile(radius,bulb);
      return (age:number,tail:number,head:number,path:(s:number,out:number[])=>void)=>{
        mat.uniforms.uTime.value=this.clock;
        const strength=sat((head-tail)/.23);
        mat.uniforms.uAlpha.value=strength;
        tube.update(tail,head,path,u=>profile(u)*strength*(1+.09*Math.sin(u*21-age*32)));
      };
    };
    const mist=(at:Vec,count:number,power:number)=>{
      for(let i=0;i<Math.ceil(count*detail);i++){
        const a=TAU*Math.random(),speed=power*(.3+.8*Math.random());
        this.puff(inst,at,[Math.cos(a)*speed,1+rand()*power,Math.sin(a)*speed],{
          life:.22+rand()*.3,size:.55+rand()*.65,shape:2,grav:-11,drag:.9,
          from:WATER_COLORS.foam,to:WATER_COLORS.mid,
        });
      }
    };

    if(combo===0){
      // Keep the pressure front locked to the swept contact, even for very short flights.
      const jet=stream('tidal-jet',32,.158,.68);
      const skirt=waterSheet(root,this.kit,'jet-wake',detail,30,5,4);
      const impact:Vec=[0,.34,1.92];
      const splash=spray(root,this.kit,detail,21,impact,2.1,2.7,-.8);
      inst.life=hit+.47;
      let burst=false;
      inst.steps.push(age=>{
        const flight=inst.flight;
        const span=flight?Math.min(1.92,flight.travelled+.16):1.92;
        const head=flight?1:Math.max(.02,easeOut(age/hit));
        const tail=Math.min(head-.005,easeOut((age-hit)/.16,2));
        const nose=flight?.state==='flying'?span:1.92;
        const len=Math.min(1.84,span);
        jet(age,tail,head,(s,o)=>{
          o[0]=.045*Math.sin(9*s-this.clock*17)*(1-s);
          o[1]=.34+.055*Math.sin(s*8+this.clock*12)*(1-s);
          o[2]=nose-len*(1-s);
        });
        skirt.update(this.clock,.9*sat((head-tail)*2),.23,(u,v,p)=>{
          const s=tail+(head-tail)*(.15+.77*v),a=u*TAU+.82*s;
          const r=(.23+.12*(1-v)+.045*Math.cos(4*a+v*6))*(.5+.5*v);
          p.set(Math.cos(a)*r,.34+Math.sin(a)*r,nose-len*(1-s)-Math.min(.16,len*.14)*bell(v)*Math.sin(a*3));
        });
        if(flight&&flight.state!=='contact')return;
        if(!burst&&age>=hit){burst=true;mist(impact,14,2.3);}
        splash(age-hit,.44);
      });
    }else if(combo===1){
      // The lip and its trailing skirt follow the same local arc on alternating sides.
      const whip=stream('tidal-whip',37,.124,.58);
      const wave=waterSheet(root,this.kit,'whip-breaker',detail,46,9,3.6);
      const sweep=hit*1.3;
      const sprayEnd=spray(root,this.kit,detail,18,[sweepSide*1.28,.66,.36],1.45,2.6);
      inst.life=sweep+.46;
      let acc=0;
      inst.steps.push((age,dt)=>{
        const head=Math.max(.02,easeOut(age/sweep,2.2));
        const tail=Math.min(head-.005,Math.max(0,head-.73,easeIn((age-sweep)/.37,1.4)));
        const height=(s:number)=>.56+.16*Math.sin(s*7-age*10)+.21*s;
        const angle=(s:number)=>(-82+164*s)*Math.PI/180;
        whip(age,tail,head,(s,o)=>{
          const a=angle(s);
          o[0]=Math.sin(a)*1.42*sweepSide;
          o[1]=height(s);
          o[2]=.10+Math.cos(a)*1.36;
        });
        wave.update(age,sat((head-tail)*3),.42*sat((age-sweep)/.32),(u,v,p)=>{
          const s=tail+(head-tail)*u,a=angle(s);
          const r=1.4-.41*(1-v)+.14*Math.sin(v*3.7);
          const edge=height(s)+.13*Math.sin(21*s+age*17)+.065*Math.cos(38*s);
          p.set(sweepSide*Math.sin(a)*r,.06+edge*v*Math.pow(bell(u),.42),.1+Math.cos(a)*r*.95);
        });
        if(age<sweep){
          acc+=dt*94*detail;
          const a=angle(head);
          while(acc>=1){
            acc--;
            this.puff(inst,[Math.sin(a)*1.42*sweepSide,height(head),.1+Math.cos(a)*1.36],
              [sweepSide*Math.cos(a)*2,rand()*2.3,-Math.sin(a)*2],
              {life:.24+rand()*.25,size:1,shape:2,grav:-10,drag:.7,from:WATER_COLORS.foam,to:WATER_COLORS.mid});
          }
        }
        sprayEnd(age-sweep,.43);
      });
    }else if(combo===2){
      const z=1.1, tip:Vec=[0,1.66,z];
      const jet=stream('spring-core',26,.275,.24);
      const plume=waterSheet(root,this.kit,'spring-plume',detail,60,12,4.8);
      const foot=waterSheet(root,this.kit,'spring-crown',detail,54,10,2.4);
      const sprayTop=spray(root,this.kit,detail,39,tip,2.3,2.75,0,.6);
      this.decal(inst,0,1.12,0,z,WATER_COLORS.foam,WATER_COLORS.mid,hit*.4,.56);
      inst.life=hit+.65;
      let erupted=false;
      inst.steps.push(age=>{
        const t=(age-hit)/.5, rise=easeOut(age/hit,2.6), collapse=easeIn(t,1.42);
        const height=rise*(1-collapse);
        jet(age,0,Math.max(.016,height),(s,o)=>{
          o[0]=.055*Math.sin(8*s+age*9);o[1]=.03+1.85*s;o[2]=z+.075*Math.sin(6*s);
        });
        plume.update(age,sat(height*4),.48*collapse,(u,v,p)=>{
          const a=TAU*u+.86*v+age*1.9;
          const crest=.5+.5*Math.sin(a*5+1.5*Math.sin(a*3)+age*4);
          const r=.23+.17*(1-v)**3+.075*Math.cos(a*5-v*3)+v**4*(.29+.41*crest+collapse*.45);
          const y=(1.82+.52*crest+.14*Math.sin(9*a))*v-.36*v**7;
          p.set(r*Math.cos(a),.025+y*height,z+r*Math.sin(a));
        });
        crown(foot,[0,.022,z],1.01,.8,age/.48);
        if(!erupted&&age>=hit){erupted=true;mist(tip,22,2.1);}
        sprayTop(age-hit,.62);
      });
    }else{
      // Three uneven lobes share a single crest. The top rolls over before the front lands.
      const z=1.75,at:Vec=[0,.07,z];
      const breaker=waterSheet(root,this.kit,'plunging-wave',detail,60,12,3.3);
      const splash=waterSheet(root,this.kit,'crash-crown',detail,74,16,3.8);
      const drops=spray(root,this.kit,detail,54,at,3.1,5.55,0,.85);
      const lip=stream('crash-lip',48,.107,.12);
      const tip=new this.T.Vector3();
      this.decal(inst,0,1.84,0,z,WATER_COLORS.foam,WATER_COLORS.mid,hit,.55);
      inst.life=hit+.71;
      let landed=false;
      inst.steps.push(age=>{
        const t=age/hit, fold=easeIn((t-.53)/.53,1.7);
        const swell=easeOut(t/.65,2.4), fall=easeIn((t-.79)/1.03,1.3);
        const face=(u:number,v:number,p:{set:(x:number,y:number,z:number)=>void})=>{
          const w=2*u-1, arch=Math.pow(bell(u),.38);
          const lobe=Math.cos(17*u+age*6+1.2*Math.sin(7*u));
          const spray=.12*Math.sin(36*u+age*11)+.08*Math.cos(55*u);
          const top=1.72+.38*lobe+spray;
          const x=w*(.44+.49*swell+.59*v)+v*v*(.10*lobe+.12*Math.sin(9*u));
          const roll=fold*(1+.12*lobe)+.14*spray;
          const y=.04+arch*swell*top*(1-fall)*Math.max(0,1.25*v-.29*v**4-.96*roll*v**5);
          const front=z-1.46+1.11*v*v+roll*(.38*v+.44*fall)-.41*w*w
            +(.16*lobe+spray)*v**3+.14*Math.sin(9*u+4*v)*v;
          p.set(x,y,front);
        };
        breaker.update(age,sat((1-fall)*3),.5*fall,face);
        lip(age,0,1-fall,(s,o)=>{face(s,.98,tip);tip.toArray(o);});
        const elapsed=age-hit;
        if(!landed&&elapsed>=0){landed=true;mist(at,32,3.2);}
        crown(splash,at,1.96,1.25,elapsed/.52,1.7);
        drops(elapsed,.68);
      });
    }
  }

  // ---------------------------------------------------------------- 2 FIRE

  private sparks(inst: FormInstance, at: [number, number, number], count: number, speed: number, bias: [number, number, number] = [0, 0, 0]) {
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2, e = (rand() - 0.3) * 1.3;
      const k = speed * (0.4 + rand() * 0.9);
      const v: [number, number, number] = [Math.cos(a) * Math.cos(e) * k + bias[0], Math.sin(e) * k + 1 + bias[1], Math.sin(a) * Math.cos(e) * k + bias[2]];
      if (i % 3 === 0) this.puff(inst, at, v, {life: 0.2 + rand() * 0.22, size: 0.6 + rand() * 0.5, shape: 1, grav: -3, drag: 2.6, from: FIRE.core, to: FIRE.accent});
      else this.puff(inst, at, [v[0] * 0.5, v[1] * 0.6 + 0.8, v[2] * 0.5], {life: 0.45 + rand() * 0.45, size: 0.9 + rand() * 0.8, shape: 4, grav: 3.2, drag: 2.2, flicker: 1, from: FIRE.core, to: FIRE.edge});
    }
  }

  /** Open flame cone whose apex sits at `from`; `up` flips it into a ground-rooted pillar. */
  private flame(inst: FormInstance, from: [number, number, number], len: number, rad: number, t0: number, life: number, up = false) {
    const mat = up
      ? this.kit.fire({displace: 0.34, freq: 2.0, rise: 4.0, hot: 0.50, taper: -0.55, flowDir: [0, -1, 0]})
      : this.kit.fire({displace: 0.30, freq: 2.2, rise: 3.6, hot: 0.52, taper: 0.55, flowDir: [0, 1, 0]});
    const m = this.mesh(inst, this.kit.unit('cone'), mat, 24);
    if (up) m.rotation.x = Math.PI;
    else m.rotation.x = Math.PI * 0.5;
    m.visible = false;
    inst.life = Math.max(inst.life, t0 + life + 0.02);
    inst.steps.push(age => {
      const t = (age - t0) / life;
      m.visible = t >= 0 && t < 1;
      if (!m.visible) return;
      const grow = Math.max(0.05, easeOut(t / 0.3, 2.4));
      m.scale.set(rad * (0.7 + 0.3 * grow), len * grow, rad * (0.7 + 0.3 * grow));
      // The pillar's mouth stays on the ground: the flipped cone hangs from its apex.
      if (up) m.position.set(from[0], from[1] + len * grow, from[2]);
      else m.position.set(from[0], from[1], from[2]);
      mat.uniforms.uTime.value = this.clock;
      mat.uniforms.uProgress.value = easeIn((t - 0.35) / 0.65, 1.3);
    });
  }

  private fire(inst: FormInstance, combo: number, dur: number) {
    const T = this.T;
    const hit = dur * 0.45;
    if (combo === 0) {
      // 爆拳: a short flame lance ends in a compact detonation.
      this.flame(inst, [0, 0.36, 0.3], 1.0, 0.30, hit * 0.3, 0.28);
      const at: [number, number, number] = [0, 0.38, 1.2];
      this.blast(inst, at, 0.42, hit * 0.8, 0.42, {onStart: () => this.sparks(inst, at, 12, 3.4, [0, 0, 2])});
    } else if (combo === 1) {
      // 连爆: three detonations roll across the front one after another.
      for (let i = 0; i < 3; i++) {
        const th = (-50 + 50 * i) * Math.PI / 180;
        const at: [number, number, number] = [Math.sin(th) * 1.2, 0.40, 0.05 + Math.cos(th) * 1.2];
        this.blast(inst, at, i === 1 ? 0.40 : 0.33, hit * (0.5 + 0.32 * i), 0.38, {onStart: () => this.sparks(inst, at, 8, 3.0)});
      }
    } else if (combo === 2) {
      // 升焰: a flame pillar tears upward from under the target.
      const z0 = 1.15;
      this.flame(inst, [0, 0, z0], 2.2, 0.42, hit * 0.55, 0.46, true);
      const at: [number, number, number] = [0, 0.30, z0];
      this.blast(inst, at, 0.36, hit * 0.55, 0.36, {rise: 1.4, onStart: () => this.sparks(inst, at, 14, 2.2, [0, 4, 0])});
    } else {
      // 焰爆: a ring of fire rolls outward while spouts erupt around the slime, which stays visible in the eye.
      const t0 = hit * 0.7;
      this.decal(inst, 1, 2.0, 0, 0, [2.4, 0.95, 0.16], [0.05, 0.02, 0.015], t0, 0.75);
      const ringMat = this.kit.fire({displace: 0.30, freq: 2.4, rise: 2.2, hot: 0.55});
      const ring = this.mesh(inst, new T.TorusGeometry(1, 0.2, 10, 44).rotateX(Math.PI / 2), ringMat, 24);
      ring.position.y = 0.24;
      ring.visible = false;
      const ringLife = 0.44;
      inst.life = Math.max(inst.life, t0 + ringLife + 0.02);
      let burst = false;
      inst.steps.push(age => {
        const t = (age - t0) / ringLife;
        ring.visible = t >= 0 && t < 1;
        if (!ring.visible) return;
        const s = 0.35 + 1.4 * easeOut(t, 2.4);
        ring.scale.set(s, 1 + 0.6 * (1 - t), s);
        ringMat.uniforms.uTime.value = this.clock;
        ringMat.uniforms.uProgress.value = easeIn((t - 0.3) / 0.7, 1.4);
        if (!burst) {
          burst = true;
          this.sparks(inst, [0, 0.3, 0], 26, 4.2, [0, 2.5, 0]);
        }
      });
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2 + 0.3;
        this.flame(inst, [Math.cos(a) * 1.3, 0, Math.sin(a) * 1.3], 1.25 + (k % 3) * 0.2, 0.27, t0 + 0.05 + (k % 4) * 0.018, 0.42, true);
      }
    }
  }

  // ---------------------------------------------------------------- 4 DARK

  /**
   * A tear in space: two crossed quads sharing the slit axis so it holds up from any camera pitch.
   * `gape` scales how far it opens; `yaw` turns a standing rift to face along a radius.
   */
  private rift(inst: FormInstance, at: [number, number, number], len: number, roll: number, t0: number, life: number, gape = 1, yaw = 0) {
    const T = this.T;
    const mat = this.kit.rift();
    const holder = new T.Group();
    holder.position.set(at[0], at[1], at[2]);
    holder.rotation.order = 'YZX';
    holder.rotation.set(0, yaw, roll);
    inst.anchor.add(holder);
    const a = this.mesh(inst, this.kit.unit('plane'), mat, 25, holder);
    a.scale.set(len, len * 0.5, 1);
    const b = this.mesh(inst, this.kit.unit('plane'), mat, 25, holder);
    b.rotation.x = Math.PI * 0.5;
    b.scale.set(len, len * 0.5, 1);
    holder.visible = false;
    inst.life = Math.max(inst.life, t0 + life + 0.02);
    let torn = false;
    inst.steps.push(age => {
      const t = (age - t0) / life;
      holder.visible = t >= 0 && t < 1;
      if (!holder.visible) return;
      const u = mat.uniforms;
      u.uTime.value = this.clock;
      u.uDraw.value = easeOut(t / 0.16, 2) * 1.04;
      u.uOpen.value = gape * (t < 0.16 ? 0 : t < 0.42 ? backOut((t - 0.16) / 0.26) : 1 - easeIn((t - 0.62) / 0.38, 2));
      u.uFade.value = t > 0.86 ? 1 - (t - 0.86) / 0.14 : 1;
      if (!torn && t >= 0.16) {
        torn = true;
        const cr = Math.cos(roll), sr = Math.sin(roll), cyw = Math.cos(yaw), syw = Math.sin(yaw);
        for (let i = 0; i < 10; i++) {
          // Along the slit axis, expressed in the attacker's frame.
          const s = (rand() - 0.5) * len * 0.9;
          const p: [number, number, number] = [at[0] + cr * cyw * s, at[1] + sr * s, at[2] - cr * syw * s];
          if (i % 3 === 0) {
            const dir = s < 0 ? -1 : 1;
            this.puff(inst, p, [cr * cyw * dir * 3.5, sr * dir * 3.5, -cr * syw * dir * 3.5], {life: 0.22 + rand() * 0.2, size: 0.6 + rand() * 0.5, shape: 1, grav: 0, drag: 3, from: DARK.core, to: DARK.accent});
          } else {
            const a2 = rand() * Math.PI * 2, r = 0.5 + rand() * 0.5;
            const q: [number, number, number] = [p[0] + Math.cos(a2) * r, p[1] + Math.sin(a2) * r * 0.7, p[2] + (rand() - 0.5) * 0.5];
            this.puff(inst, q, [(p[0] - q[0]) * 2.6, (p[1] - q[1]) * 2.6, (p[2] - q[2]) * 2.6], {life: 0.45 + rand() * 0.3, size: 0.9 + rand() * 0.7, shape: 6, grav: 0.2, drag: 0.8, from: DARK.accent, to: DARK.main});
          }
        }
      }
    });
  }

  private dark(inst: FormInstance, combo: number, dur: number) {
    const hit = dur * 0.45;
    if (combo === 0) {
      // 一线裂: space is cut once, hangs open, and seals.
      this.rift(inst, [0, 0.42, 1.15], 2.1, 0.17, hit * 0.3, 0.55);
    } else if (combo === 1) {
      // 爪痕: three parallel tears, like a claw dragged through the air.
      const roll = -0.9;
      for (let i = 0; i < 3; i++) {
        const off = (i - 1) * 0.25;
        this.rift(inst, [-Math.sin(roll) * off, 0.5 + Math.cos(roll) * off, 1.15], i === 1 ? 1.95 : 1.6, roll, hit * 0.25 + i * 0.035, 0.5, 0.5);
      }
    } else if (combo === 2) {
      // 十字裂: two tears cross and open together.
      this.rift(inst, [0, 0.62, 1.15], 2.3, 0.785, hit * 0.25, 0.58, 0.8);
      this.rift(inst, [0, 0.62, 1.17], 2.3, -0.785, hit * 0.25 + 0.06, 0.58, 0.8);
    } else {
      // 蚀界: a hollow void shell swells around the slime and collapses; rifts stand up along its rim.
      const t0 = hit * 0.5, life = 0.62;
      this.decal(inst, 2, 2.3, 0, 0, [2.0, 0.55, 2.2], [0.02, 0.006, 0.05], t0, 0.8);
      const shellMat = this.kit.voidShell({center: 0.10, pow: 1.5});
      const shell = this.mesh(inst, this.kit.unit('sphere'), shellMat, 24);
      shell.position.y = 0.35;
      const flashMat = this.kit.flash([1.9, 0.7, 2.3], 0);
      const flash = this.mesh(inst, this.kit.unit('sphere'), flashMat, 26);
      flash.position.y = 0.35;
      shell.visible = false;
      inst.life = Math.max(inst.life, t0 + life + 0.02);
      let pulled = false;
      inst.steps.push(age => {
        const t = (age - t0) / life;
        shell.visible = t >= 0 && t < 1;
        flash.visible = shell.visible;
        if (!shell.visible) return;
        const collapse = easeIn((t - 0.72) / 0.22, 2.4);
        shell.scale.setScalar(Math.max(0.03, (0.3 + 1.65 * easeOut(t / 0.34, 2.6)) * (1 - collapse)));
        shellMat.uniforms.uTime.value = this.clock;
        shellMat.uniforms.uAlpha.value = Math.min(1, t / 0.08);
        const pop = sat((t - 0.90) / 0.10);
        flashMat.uniforms.uAlpha.value = t > 0.90 ? (1 - pop) * 1.2 : 0;
        flash.scale.setScalar(0.25 + pop * 1.1);
        if (!pulled) {
          pulled = true;
          for (let i = 0; i < 30; i++) {
            const a = (i / 30) * Math.PI * 2, r = 2.1 + rand() * 0.6;
            this.puff(inst, [Math.cos(a) * r, 0.2 + rand() * 0.7, Math.sin(a) * r], [-Math.cos(a) * 3.6 - Math.sin(a) * 1.5, 0.3, -Math.sin(a) * 3.6 + Math.cos(a) * 1.5], {
              life: 0.5 + rand() * 0.25, size: 1.0 + rand() * 0.7, shape: i % 3 === 0 ? 1 : 6, grav: 0.2, drag: 0.9, from: DARK.accent, to: DARK.main,
            });
          }
        }
      });
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + 0.26;
        this.rift(inst, [Math.sin(a) * 1.5, 0.75, Math.cos(a) * 1.5], 1.35, Math.PI * 0.5, t0 + 0.06 + k * 0.022, 0.5, 0.5, a);
      }
    }
  }

  // ---------------------------------------------------------------- 5 PHYSICAL

  /** Stone gauntlet facing +Z: palm block, four knuckles, a thumb and two forearm boulders. */
  private fist(inst: FormInstance, size: number, mat: any) {
    const T = this.T;
    const g = new T.Group();
    inst.anchor.add(g);
    this.mesh(inst, stoneBoxGeo(T, size, size * 0.82, size * 0.95, 3), mat, 20, g);
    for (let k = 0; k < 4; k++) {
      const kn = this.mesh(inst, stoneBoxGeo(T, size * 0.25, size * 0.30, size * 0.36, 5 + k, 0.2), mat, 20, g);
      kn.position.set((k - 1.5) * size * 0.25, size * 0.17, size * 0.50);
    }
    const thumb = this.mesh(inst, stoneBoxGeo(T, size * 0.28, size * 0.30, size * 0.5, 11), mat, 20, g);
    thumb.position.set(size * 0.52, -size * 0.10, size * 0.16);
    const arm1 = this.mesh(inst, rockGeo(T, size * 0.38, 7), mat, 20, g);
    arm1.position.z = -size * 0.78;
    const arm2 = this.mesh(inst, rockGeo(T, size * 0.28, 9), mat, 20, g);
    arm2.position.z = -size * 1.32;
    // Speed lines trail behind the knuckles and stretch with velocity.
    const lineMat = this.kit.flash([1.7, 1.45, 0.95], 0, 0.4);
    const lineGeo = new T.BoxGeometry(0.016, 0.016, 1).translate(0, 0, -0.5);
    const lines: any[] = [];
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      const l = this.mesh(inst, lineGeo, lineMat, 26, g);
      l.position.set(Math.cos(a) * size * 0.62, Math.sin(a) * size * 0.5, -size * 0.2);
      lines.push(l);
    }
    const setSpeed = (v: number) => {
      lineMat.uniforms.uAlpha.value = sat(v / 9) * 0.9;
      for (const l of lines) l.scale.z = 0.2 + Math.min(1.4, v * 0.1);
    };
    return {g, setSpeed};
  }

  /** Vertical air-pressure ring left hanging where a heavy blow stops dead. */
  private pressure(inst: FormInstance, at: [number, number, number], R: number, t0: number, yaw = 0) {
    const mat = this.kit.flash([1.6, 1.4, 1.0], 0, 0.5);
    const m = this.mesh(inst, this.kit.unit('torus'), mat, 26);
    m.position.set(at[0], at[1], at[2]);
    m.rotation.y = yaw;
    m.visible = false;
    const life = 0.24;
    inst.life = Math.max(inst.life, t0 + life + 0.02);
    inst.steps.push(age => {
      const t = (age - t0) / life;
      m.visible = t >= 0 && t < 1;
      if (!m.visible) return;
      m.scale.setScalar(R * (0.2 + 0.8 * easeOut(t, 3)));
      mat.uniforms.uAlpha.value = (1 - t) * 0.9;
    });
  }

  private chips(inst: FormInstance, at: [number, number, number], count: number, speed: number, up = 3) {
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const k = speed * (0.4 + rand() * 0.8);
      if (i % 4 === 0) this.puff(inst, at, [Math.cos(a) * k * 1.4, 0.5 + rand(), Math.sin(a) * k * 1.4], {life: 0.16 + rand() * 0.12, size: 0.9, shape: 1, grav: 0, drag: 6, from: ROCK.core, to: ROCK.main});
      else this.puff(inst, at, [Math.cos(a) * k, up * (0.5 + rand() * 0.8), Math.sin(a) * k], {life: 0.5 + rand() * 0.3, size: 0.7 + rand() * 0.8, shape: 7, grav: -13, drag: 0.6, spin: 9, from: ROCK.main, to: ROCK.edge});
    }
  }

  private dust(inst: FormInstance, at: [number, number, number], R: number, t0: number, life = 0.5) {
    this.blast(inst, at, R, t0, life, {palette: DUST_PALETTE, hot: 0.30, rise: 0.7, alpha: 0.85});
  }

  private physical(inst: FormInstance, combo: number, dur: number) {
    const T = this.T;
    const hit = dur * 0.45;
    const gold: Rgb = [2.2, 1.5, 0.4];
    const soil: Rgb = [0.07, 0.05, 0.035];

    if (combo === 0) {
      // 岩拳: a stone fist cocks back, slams out and stops dead on a ring of displaced air.
      inst.life = hit + 0.42;
      const mat = this.kit.rock({glow: 0.5});
      const {g, setSpeed} = this.fist(inst, 0.60, mat);
      let prevZ = 0.42, struck = false;
      this.pressure(inst, [0, 0.46, 1.70], 1.0, hit);
      this.dust(inst, [0, 0.42, 1.68], 0.30, hit, 0.4);
      inst.steps.push((age, dt) => {
        const wind = hit * 0.28;
        const z = age < wind ? 0.42 - 0.16 * easeOut(age / wind, 2) : 0.26 + 1.09 * easeOut((age - wind) / (hit - wind), 4);
        g.position.set(0, 0.46, z);
        setSpeed(dt > 0 ? Math.abs(z - prevZ) / dt : 0);
        prevZ = z;
        const out = easeIn((age - hit - 0.10) / 0.28, 1.4);
        mat.uniforms.uDissolve.value = out * 1.05;
        g.scale.setScalar(age < 0.05 ? 0.4 + 12 * age : 1);
        if (!struck && age >= hit) {
          struck = true;
          this.chips(inst, [0, 0.46, 1.68], 12, 2.8, 2.2);
        }
      });
    } else if (combo === 1) {
      // 横扫: the fist comes round in a heavy hook.
      inst.life = hit + 0.48;
      const mat = this.kit.rock({glow: 0.5});
      const {g, setSpeed} = this.fist(inst, 0.62, mat);
      const R = 1.25;
      let prev = 85, struck = false;
      const end = hit * 1.15;
      inst.steps.push((age, dt) => {
        const wind = hit * 0.3;
        const k = age < wind ? 0 : easeOut((age - wind) / (end - wind), 2.6);
        const deg = 85 - 140 * k + (age < wind ? 8 * easeOut(age / wind, 2) : 0);
        const th = deg * Math.PI / 180;
        g.position.set(Math.sin(th) * R, 0.46, 0.10 + Math.cos(th) * R * 0.92);
        g.rotation.y = Math.atan2(-Math.cos(th), Math.sin(th));
        setSpeed(dt > 0 ? Math.abs(deg - prev) * Math.PI / 180 * R / dt : 0);
        prev = deg;
        mat.uniforms.uDissolve.value = easeIn((age - end - 0.08) / 0.28, 1.4) * 1.05;
        g.scale.setScalar(age < 0.05 ? 0.4 + 12 * age : 1);
        if (!struck && age >= end) {
          struck = true;
          const p: [number, number, number] = [Math.sin(th) * R, 0.46, 0.10 + Math.cos(th) * R * 0.92];
          this.chips(inst, p, 12, 2.6, 2.2);
        }
      });
      const thEnd = -55 * Math.PI / 180;
      this.dust(inst, [Math.sin(thEnd) * R * 1.15, 0.36, 0.10 + Math.cos(thEnd) * R * 1.05], 0.28, end, 0.42);
    } else if (combo === 2) {
      // 上挑: a stone column erupts from the ground, leaning into the target.
      inst.life = hit + 0.58;
      const z0 = 1.15;
      const mat = this.kit.rock({glow: 0.75});
      const holder = new T.Group();
      holder.position.set(0, 0, z0);
      inst.anchor.add(holder);
      const main = this.mesh(inst, shardGeo(T, 0.34, 1.9, 6, 4, 0.7), mat, 20, holder);
      main.rotation.x = 0.24;
      const sides: any[] = [];
      for (let k = 0; k < 3; k++) {
        const a = k * 2.1 + 0.6;
        const s = this.mesh(inst, shardGeo(T, 0.16, 0.7 + k * 0.16, 5, 13 + k), mat, 20, holder);
        s.position.set(Math.cos(a) * 0.36, 0, Math.sin(a) * 0.30);
        s.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
        sides.push(s);
      }
      this.decal(inst, 3, 0.95, 0, z0, gold, soil, hit * 0.35, 0.7);
      this.dust(inst, [0, 0.2, z0], 0.36, hit * 0.4, 0.5);
      let struck = false;
      inst.steps.push(age => {
        const rise = backOut((age - hit * 0.35) / (hit * 0.65));
        main.scale.set(1, Math.max(0.02, age < hit * 0.35 ? 0.02 : rise), 1);
        for (let k = 0; k < sides.length; k++) sides[k].scale.setScalar(Math.max(0.02, backOut((age - hit * 0.45 - k * 0.02) / (hit * 0.5))));
        mat.uniforms.uDissolve.value = easeIn((age - hit - 0.22) / 0.34, 1.3) * 1.05;
        if (!struck && age >= hit * 0.6) {
          struck = true;
          this.chips(inst, [0, 0.3, z0], 14, 2.2, 5);
        }
      });
    } else {
      // 砸地: a hammer block drops out of the air and buckles the ground into a ring of upturned slabs.
      inst.life = hit + 0.72;
      const z0 = 1.3;
      const mat = this.kit.rock({glow: 0.6});
      const shardMat = this.kit.rock({glow: 0.85});
      const block = this.mesh(inst, stoneBoxGeo(T, 0.95, 0.80, 0.95, 21, 0.14, 0.15), mat, 20);
      const band = this.mesh(inst, stoneBoxGeo(T, 1.04, 0.2, 1.04, 23, 0.06, 0.1), shardMat, 20, block);
      band.position.y = -0.16;
      const fall = hit * 0.2;
      const shards: {m: any; delay: number}[] = [];
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2 + 0.2;
        const m = this.mesh(inst, shardGeo(T, 0.20 + (k % 3) * 0.04, 0.62 + (k % 3) * 0.2, 5, 30 + k, 0.4), shardMat, 20);
        m.position.set(Math.cos(a) * 0.98, 0, z0 + Math.sin(a) * 0.98);
        m.rotation.set(Math.sin(a) * 0.5, a, -Math.cos(a) * 0.5);
        m.scale.setScalar(0.02);
        shards.push({m, delay: (k % 4) * 0.015});
      }
      this.decal(inst, 3, 2.0, 0, z0, gold, soil, hit, 0.7);
      this.decal(inst, 4, 2.6, 0, z0, [0.85, 0.76, 0.60], [0.5, 0.45, 0.36], hit, 0.45, 0.07);
      this.dust(inst, [0.55, 0.2, z0 + 0.2], 0.38, hit, 0.55);
      this.dust(inst, [-0.5, 0.2, z0 - 0.3], 0.34, hit + 0.03, 0.55);
      let struck = false;
      inst.steps.push(age => {
        const drop = easeIn((age - fall) / (hit - fall), 2.2);
        const squash = age >= hit ? Math.exp(-(age - hit) * 14) * 0.22 : 0;
        block.position.set(0, 2.6 - 2.2 * drop - squash * 0.3, z0);
        block.scale.set((1 + squash * 0.6) * Math.min(1, 0.3 + age * 9), (1 - squash) * Math.min(1, 0.3 + age * 9), (1 + squash * 0.6) * Math.min(1, 0.3 + age * 9));
        block.rotation.y = 0.3 + (1 - drop) * 0.5;
        mat.uniforms.uDissolve.value = easeIn((age - hit - 0.20) / 0.34, 1.3) * 1.05;
        shardMat.uniforms.uDissolve.value = easeIn((age - hit - 0.36) / 0.34, 1.3) * 1.05;
        for (const s of shards) s.m.scale.setScalar(Math.max(0.02, backOut((age - hit - s.delay) / 0.13)));
        if (!struck && age >= hit) {
          struck = true;
          this.chips(inst, [0, 0.15, z0], 24, 3.6, 4.5);
        }
      });
    }
  }
}
