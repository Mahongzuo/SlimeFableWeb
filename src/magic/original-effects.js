import * as THREE from 'three';
import {createAir} from './small-magic/air.js';
import {createBlast} from './small-magic/blast.js';
import {createHole} from './small-magic/hole.js';
import {createTwister} from './small-magic/twister.js';
import {createTime} from './small-magic/time.js';
import {createCleave} from './small-magic/cleave.js';
import {createFx} from './small-magic/fx.js';
import {createBeam} from './small-magic/beam.js';
import {createStrokes} from './small-magic/stroke.js';
import {createPaint} from './small-magic/paint.js';
import {createWalls} from './small-magic/wall.js';
import {createFlames} from './small-magic/flames.js';
import {pourSpell, fireballBurst, fireballTrail} from './small-magic/spells.js';
import {rng} from './small-magic/noise.js';

const UNIT = 5 / 34;
const HAND_UNIT = .55; // ordinary spell grains stay legible in a third-person view
const asHand = point => point.clone().divideScalar(HAND_UNIT);
const TAU = Math.PI * 2;
const noop = () => {};
const v = () => new THREE.Vector3();
const local = point => point.clone().divideScalar(UNIT);
const physical = point => point.clone().multiplyScalar(UNIT);

// Original procedural 32-glyph atlas from Small Magic's meadow/world.js.
function runeAtlas() {
    const COLS = 8, ROWS = 4, cv = document.createElement('canvas');
    cv.width = 512; cv.height = 256;
    const g = cv.getContext('2d'), RR = rng(77);
    g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round';
    for (let k = 0; k < COLS * ROWS; k++) {
      const ox = (k % COLS) * 64, oy = Math.floor(k / COLS) * 64, P = (c, r) => [ox + 20 + c * 12, oy + 10 + r * 11];
      g.lineWidth = 4.5;
      const line = (a, b) => { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); };
      const stave = Math.floor(RR() * 3);
      if (RR() < 0.85) line(P(stave, 0), P(stave, 4));
      const strokes = 2 + Math.floor(RR() * 2);
      for (let s = 0; s < strokes; s++) {
        const r0 = Math.floor(RR() * 4), c1 = (stave + 1 + Math.floor(RR() * 2)) % 3, r1 = Math.min(4, Math.max(0, r0 + (RR() < 0.5 ? 1 : -1) * (1 + Math.floor(RR() * 2))));
        line(P(stave, r0), P(c1, r1));
        if (RR() < 0.35) line(P(c1, r1), P(stave, Math.min(4, r1 + 1)));
      }
      if (RR() < 0.3) { const [x, y] = P(Math.floor(RR() * 3), Math.floor(RR() * 5)); g.beginPath(); g.arc(x, y, 3.2, 0, TAU); g.fill(); }
    }
    const atlas = new THREE.CanvasTexture(cv);
    atlas.colorSpace = THREE.NoColorSpace;
    atlas.generateMipmaps = false; atlas.minFilter = atlas.magFilter = THREE.LinearFilter;
  return atlas;
}
const diagonal = s => `mat4(${s},0.,0.,0.,0.,${s},0.,0.,0.,0.,${s},0.,0.,0.,0.,1.)`;

// Some original shaders raymarch in world coordinates, others place camera-facing
// cards in view coordinates. Convert all three spaces so both agree on metre size.
function adaptMaterial(material) {
  if (!material?.isShaderMaterial || material.userData.slimeMagicScale) return;
  const scale = diagonal(UNIT.toFixed(9)), inverse = diagonal((1 / UNIT).toFixed(9));
  const matrices = {
    modelMatrix: `(${inverse} * modelMatrix)`,
    modelViewMatrix: `(${inverse} * modelViewMatrix)`,
    projectionMatrix: `(projectionMatrix * ${scale})`,
    viewMatrix: `(${inverse} * viewMatrix * ${scale})`,
    cameraPosition: `(cameraPosition / ${UNIT.toFixed(9)})`,
  };
  for (const stage of ['vertexShader','fragmentShader']) {
    material[stage] = material[stage].replace(/\b(modelMatrix|modelViewMatrix|projectionMatrix|viewMatrix|cameraPosition)\b/g, token => matrices[token]);
  }
  material.userData.slimeMagicScale = true;
}

export class OriginalEffects {
  constructor(actor, env, light) {
    this.actor = actor;
    this.env = env;
    this.root = new THREE.Group();
    this.root.name = 'small-magic-original-fx';
    this.root.scale.setScalar(UNIT);
    actor.ctx.scene.add(this.root);
    this.camera = actor.ctx.camera.clone();
    this.air = createAir();
    const atlas = runeAtlas();
    this.air.uniforms.tRunes.value = atlas;
    this.fx = createFx(this.air);
    this.root.add(this.fx.group);
    const ratio=HAND_UNIT/UNIT;
    this.handFx={rnd:this.fx.rnd,spawn:record=>{
      const o={...record};
      for(const key of ['x','y','z','vx','vy','vz','grav'])if(o[key]!==undefined)o[key]*=ratio;
      if(Array.isArray(o.size))o.size=o.size.map(n=>n*ratio);
      this.fx.spawn(o);
    }};
    this.beam = createBeam(this.air);
    this.root.add(this.beam.mesh);
    const sample = (x,z) => this.env?.sample(x*UNIT,z*UNIT);
    const ground = (x,z) => (actor.world.terrain(x*UNIT,z*UNIT) ?? actor.position[1]) / UNIT;
    this.world = {
      ground, atlas, trees: [], water: -1e5, start: {x:0,z:0},
      paint: null,
      state: {data:new Uint8Array(4),N:1,cell:1,x0:0,z0:0},
      grassAt: (x,z) => sample(x,z)?.water ? 0 : 1,
      wetAt: (x,z) => !!sample(x,z)?.water,
      frostAt: (x,z) => sample(x,z)?.frost ?? 0,
      aim: (eye,dir,reach) => {
        const start = physical(eye), end = start.clone().addScaledVector(dir,reach*UNIT);
        const hit = actor.world.cast(start.toArray(),end.toArray(),0);
        const point = hit ? local(v().fromArray(hit.point)) : eye.clone().addScaledVector(dir,reach);
        return {point,dist:point.distanceTo(eye),none:!hit};
      },
      mark:noop,
    };
    this.handWorld={...this.world,ground:(x,z)=>ground(x*ratio,z*ratio)/ratio};
    this.fire = {
      memory:{heat:new Float32Array(1),fuel:new Float32Array(1),reach:new Float32Array(1)},
      // Source sim sums heat over 1 m fuel cells. Our smaller funnel samples
      // the physical footprint on the harbour grid, including its edge.
      ignitionThreshold: .18,
      near:(x,z,r)=>{
        const radius=r*UNIT, cx=x*UNIT, cz=z*UNIT;
        let total=0;
        for(let ix=Math.floor(cx-radius-.5);ix<=Math.ceil(cx+radius+.5);ix++){
          for(let iz=Math.floor(cz-radius-.5);iz<=Math.ceil(cz+radius+.5);iz++){
            const dx=Math.max(0,Math.abs(ix-cx)-.5),dz=Math.max(0,Math.abs(iz-cz)-.5);
            if(dx*dx+dz*dz<=radius*radius)total+=this.env?.sample(ix,iz)?.fire??0;
          }
        }
        return total;
      },
      drain:()=>[],quench:(x,z)=>this.env?.sample(x*HAND_UNIT,z*HAND_UNIT)?.fire??0,
      ignite:noop,regrow:noop,scorch:noop,fan:noop,
    };
    const ctx = {air:this.air,world:this.world,fx:this.fx,fire:this.fire,scene:this.root,camera:this.camera};
    // The three mutually exclusive fields resample their floor every frame, in local spell units.
    // Keep that plane separate from the terrain used by hands, walls and other simultaneous casts.
    const fieldWorld = {...this.world,
      ground:(x,z)=>this.fieldY ?? ground(x,z),
      wetAt:(x,z)=>this.fieldY===undefined && this.world.wetAt(x,z),
      frostAt:(x,z)=>this.fieldY===undefined ? this.world.frostAt(x,z) : 0,
    };
    const fieldFire = {...this.fire,near:(x,z,r)=>this.fieldY===undefined ? this.fire.near(x,z,r) : 0};
    const fieldCtx = {...ctx,world:fieldWorld,fire:fieldFire};
    this.blast=createBlast(fieldCtx);
    this.hole=createHole(fieldCtx);
    this.twister=createTwister(fieldCtx);
    this.idleStates=[this.blast,this.hole,this.twister].map(effect=>effect.memory());
    this.clock=createTime({...ctx,blast:this.blast,hole:this.hole,twister:this.twister});
    this.cleave=createCleave(ctx);
    this.stroke=createStrokes(this.root,ground);
    this.flames=createFlames(this.air,96);
    this.root.add(this.flames.mesh);
    this.flames.mesh.visible=false;
    this.root.traverse(o=>adaptMaterial(o.material));
    this.screenState={active:false,point:v(),holeCenter:v(),cleave:null};
    this.light=light;
    this.root.visible=false;
    this.point=v();
    this.elapsed=0;
    this.ray=v();
    this.timeMode='idle';
    this.lastPour=-2;
    this.lastBolt=-2;
    this.fireballs=[];
    this.lastBodyFire=-2;
    this.lastTap=-2;
    this.activeElement=-1;
    this.stormLeft=0;
    this.wallId=0;
    this.syncCamera();
  }

  syncCamera() {
    const source=this.actor.ctx.camera, camera=this.camera;
    camera.position.copy(source.position).divideScalar(UNIT);
    camera.quaternion.copy(source.quaternion);
    camera.fov=source.fov;
    camera.aspect=source.aspect;
    camera.near=source.near/UNIT;
    camera.far=source.far/UNIT;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  start(element,point,airborne=false) {
    this.root.visible=true;
    this.syncCamera();
    this.point.copy(point);
    this.activeElement=element;
    const at=local(point);
    this.fieldY=airborne ? at.y : undefined;
    if(element===0)this.time('frozen');
    if(element===1)this.twister.begin(at);
    if(element===2)this.blast.begin(at);
    if(element===3){this.stormLeft=5;this.nextStrike=this.elapsed;}
    if(element===4)this.hole.begin(at,this.camera.position);
    if(element===5){
      this.cleave.clear();
      this.cleave.hold(false,this.camera.position,this.ray);
      this.cleave.hold(true,this.camera.position,this.ray);
      this.cleave.hold(false,this.camera.position,this.ray);
    }
  }
  release() {
    if(this.activeElement===1)this.twister.release();
    if(this.activeElement===4)this.hole.release();
  }
  steer(point,dt,airborne=false) {
    this.point.copy(point);
    this.fieldY=airborne ? point.y/UNIT : undefined;
    if(this.twister.phase!=='idle')this.twister.steer(local(point),dt);
  }
  time(mode) {
    this.timeMode=mode;
    this.clock.external(mode,local(v().fromArray(this.actor.position)));
  }
  cut(phase,x,y) {
    if(phase==='cancel'){this.cleave.clear();return;}
    this.syncCamera();
    this.ray.set(x,y,0.5).unproject(this.camera).sub(this.camera.position).normalize();
    this.cleave.aimRay(this.ray);
    this.cleave.hold(true,this.camera.position,this.ray);
    if(phase==='end')this.cleave.hold(false,this.camera.position,this.ray);
  }
  channel(element,tip,point,dt) {
    this.root.visible=true;
    const a=local(tip),b=local(point), span=a.distanceTo(b);
    if(span<0.05)return;
    const dir=b.clone().sub(a).normalize();
    if(element===0||element===1){
      const frost=element===0;
      if(this.elapsed-this.lastPour>0.15)this.pourAge=0;
      this.pourAge=(this.pourAge??0)+dt;
      this.lastPour=this.elapsed;
      const start=asHand(tip),end=asHand(point),distance=start.distanceTo(end);
      pourSpell({key:frost?'frost':'growth'},this.air.uniforms,this.handFx,start,end,dir,dt,this.pourAge,this.handWorld,this.fire,{dist:distance},v(),this.fx.rnd,noop,distance);
      this.beam.set(a,b,frost?0:7*(distance/15)**2/8*HAND_UNIT/UNIT,0.09,(frost?.5:.36)*HAND_UNIT/UNIT,
        frost?[0.16,0.5,1]:[0.25,0.85,0.15],frost?[0.75,0.95,1]:[1,0.9,0.4],1.2);
    } else if(element===2){
      this.lastBodyFire=this.elapsed;
      this.flames.begin();
      const feet=local(v().fromArray(this.actor.position));
      for(let i=0;i<8;i++){
        const angle=i*TAU/8;
        this.flames.add(feet.x+Math.cos(angle)*1.35,feet.y+0.8,feet.z+Math.sin(angle)*1.35,0.8,0.8,2.8,i*1.73);
      }
      this.flames.end(this.camera.position);
      this.flames.mesh.visible=true;
      const emit=this.fx.rnd;
      const n=230*dt;
      for(let i=0;i<Math.floor(n)+(Math.random()<n%1?1:0);i++){
        const speed=28+Math.random()*12;
        this.fx.spawn({kind:0,x:a.x+emit(.4),y:a.y+emit(.4),z:a.z+emit(.4),
          vx:dir.x*speed+emit(2),vy:dir.y*speed+emit(1.8),vz:dir.z*speed+emit(2),
          life:Math.min(1,span/speed),size:[.65,2.3],colour:[1,1,1]});
      }
    } else if(element===3 && this.elapsed-this.lastBolt>=0.29){
      this.lastBolt=this.elapsed;
      this.stroke.bolt(a,b,[1.3,.55,2.4]);
      this.stroke.earth(b,[.9,.5,1.8],{far:6,many:5});
    }
  }
  minor(def,tip,point,airborne=false) {
    this.root.visible=true;
    if(def.element===3 && def.slot==='E'){
      const b=local(point), a=b.clone().add(new THREE.Vector3(0,22,0));
      this.stroke.bolt(a,b,[1.3,.55,2.4]);this.stroke.earth(b,[1,.55,2],{far:6,airborne});
    }
    if(def.element===5&&def.slot==='R'){
      if(!this.world.paint)this.world.paint=createPaint(this.air);
      if(!this.walls) this.walls=createWalls({scene:this.root,world:this.world,fx:this.fx,camera:this.camera,rules:()=>({wide:8,tall:6,hp:60,lasts:2})});
      const b=local(point);
      this.walls.raise({id:++this.wallId,who:0,x:b.x,z:b.z,airY:airborne?b.y:undefined,yaw:Math.atan2(point.x-tip.x,point.z-tip.z)});
    }
    if(def.element===2&&def.slot==='E'){
      this.fireballs.push({start:asHand(tip),end:asHand(point),t:0,life:Math.max(.12,tip.distanceTo(point)/15)});
    }
  }
  update(dt) {
    if(!this.root.visible)return;
    this.syncCamera();
    this.elapsed+=dt;
    const eye=this.camera.position, stopped=this.timeMode!=='idle', step=stopped?0:dt;
    this.air.uniforms.uNow.value+=step;
    if(this.blast.phase==='gather'&&this.blast.gather(step))this.blast.fire();
    this.blast.update(step,step,eye);
    if(this.hole.phase==='open')this.hole.hold(step);
    this.hole.update(step,step,eye);
    this.twister.update(step,step,eye);
    this.clock.resize(this.actor.ctx.renderer.domElement.height);
    this.clock.before(dt,true);
    this.cleave.update(step);
    this.walls?.update(step);
    if(this.stormLeft && this.elapsed>=this.nextStrike){
      this.nextStrike=this.elapsed+.30;
      this.stormLeft--;
      const angle=this.stormLeft*2.4, r=this.stormLeft?12:0;
      const b=local(this.point).add(new THREE.Vector3(Math.cos(angle)*r,0,Math.sin(angle)*r));
      const a=b.clone().add(new THREE.Vector3(Math.sin(angle)*3,28+this.stormLeft*2,0));
      this.stroke.bolt(a,b,[1.3,.55,2.4]);
      this.stroke.earth(b,[.9,.6,2],{far:this.stormLeft?5:18,many:this.stormLeft?4:12,airborne:this.fieldY!==undefined});
      this.lastTap=this.elapsed;
    }
    this.stroke.update(step);
    this.updateFireballs(step);
    this.fx.update(this.timeMode==='rewind'?-dt:step);
    this.flames.mesh.visible=this.elapsed-this.lastBodyFire<.10;
    this.beam.mesh.visible=this.elapsed-this.lastPour<.10;
    this.updateScreen();
  }
  updateFireballs(dt){
    for(let i=this.fireballs.length-1;i>=0;i--){
      const bolt=this.fireballs[i];bolt.t+=dt;
      const t=Math.min(1,bolt.t/bolt.life),p=bolt.start.clone().lerp(bolt.end,t);
      p.y+=4*t*(1-t);
      fireballTrail(this.handFx,{p,v:bolt.end.clone().sub(bolt.start).divideScalar(bolt.life),big:.85,life:bolt.t},dt);
      if(t>=1){fireballBurst(this.handFx,p,.85,this.world.wetAt(p.x*HAND_UNIT/UNIT,p.z*HAND_UNIT/UNIT));this.fireballs.splice(i,1);}
    }
  }
  updateScreen(){
    const h=this.hole,b=this.blast,w=this.twister,t=this.clock,c=this.cleave,s=this.screenState;
    const nearStorm=Math.max(0,1-(this.elapsed-this.lastTap)/.10);
    const main=h.busy?h:b.phase!=='idle'?b:w.busy?w:t;
    const point=main===h?h.centre:main===b?b.centre:main===w?w.base:t.centre;
    Object.assign(s,{
      active:!!(h.busy||b.phase!=='idle'||w.busy||t.on>.004||c.busy||c.post.haze>.002||nearStorm),
      doom:Math.max(h.dark,b.dark,w.dark,t.dark*.72),doomTint:main===h?[.45,.29,.62,.13]:main===b?[.75,.20,.10,.12]:main===w?[.40,.46,.55,.32]:t.tint,
      white:Math.max(h.white,b.white,w.white,t.white*.52,nearStorm*.28),ink:b.ink||t.ink,
      blaze:b.blaze,shockRadius:(main.shockR??0)*UNIT,shockPower:main.shockP??0,
      holeRadius:h.radius*UNIT,holePower:h.power,holeBlur:h.blur,rewind:t.streak,wave:t.on>.005?t.wave:9,
      cleave:{...c.post,C:physical(c.post.C),D:(c.post.D??0)*UNIT,camera:this.actor.ctx.camera},
    });
    s.point.copy(c.busy||c.post.haze>.002?this.point:nearStorm&&!h.busy&&b.phase==='idle'&&!w.busy?this.point:physical(point));
    s.holeCenter.copy(h.centre).multiplyScalar(UNIT);
    const lamp=[b.light,w.light,h.light].reduce((a,k)=>k.power>a.power?k:a);
    this.light.intensity=lamp.power>.01?lamp.power*3:0;
    if(this.light.intensity){
      this.light.position.set(lamp.x,lamp.y,lamp.z).multiplyScalar(UNIT);
      this.light.distance=lamp.r*UNIT;this.light.color.setRGB(...lamp.c);
    }
  }
  cancel(){
    this.fieldY=undefined;
    for(const [i,effect] of [this.blast,this.hole,this.twister].entries()){
      effect.recall(this.idleStates[i]);effect.light.power=0;
    }
    this.clock.clear();this.timeMode='idle';this.cleave.clear();
    this.walls?.clear();this.fx.clear();this.stroke.clear();
    this.stormLeft=0;this.fireballs.length=0;this.lastPour=this.lastBodyFire=this.lastTap=-2;
    this.beam.mesh.visible=false;this.flames.mesh.visible=false;
    this.air.uniforms.uWind.value.z=.55;this.activeElement=-1;
    this.screenState.active=false;this.root.visible=false;this.light.intensity=0;
  }
  dispose(){
    this.root.removeFromParent();
    const materials=new Set(),geometries=new Set(),textures=new Set();
    this.root.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)materials.add(o.material);});
    for(const mat of materials){if(mat.map)textures.add(mat.map);mat.dispose();}
    for(const geo of geometries)geo.dispose();
    for(const tex of textures)tex.dispose();
    if(this.world.paint)for(const material of Object.values(this.world.paint))material?.dispose?.();
    this.air.uniforms.tRunes.value.dispose();this.air.parts.tex.dispose();
  }
}

