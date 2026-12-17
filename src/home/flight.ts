import {fairy} from '../audio/fairy';
import * as T from 'three';
import type {Interactable} from '../zones/types';
import {gateArrivals} from './islands/cangque/portal';
import type {SlimeCharacter} from '../slime/character';
import {voyageMaps as maps,toWorld,type VoyageMap as SiteMap} from './islands/outer/maps';
import placement from './islands/cangque/placement.json';
import {FlightMotion,angleDelta,type AirPort} from './flight-motion';
import {FlightControls} from './flight-controls';
import {makeFloatplane} from './flight-model';

interface Port extends AirPort { island:boolean; map?:SiteMap }
interface FlightWorld {
  scene:T.Scene;camera:T.PerspectiveCamera;slime:SlimeCharacter;
  available:()=>boolean; berth:()=>{x:number;z:number}; ground:(x:number,z:number)=>number;
  water:(x:number,z:number)=>number; stream:(x:number,z:number)=>void;
  goAshore:(island:boolean,map?:SiteMap)=>void;
  defaultTarget?:()=>string|null;
}
export class HarborFlight {
  motion?:FlightMotion;
  readonly ports:Port[];
  readonly controls:FlightControls;
  readonly spots:Interactable[];
  private plane?:ReturnType<typeof makeFloatplane>;
  private survey=false;
  private viewBlend=0;
  private orbitYaw=0;private orbitPitch=0;
  private smoothYaw=0;private smoothPitch=0;
  private dock=0;
  private readoutTime=0;
  private savedFov=60;
  private firstView=true;
  private eye=new T.Vector3();private look=new T.Vector3();
  private goalEye=new T.Vector3();private goalLook=new T.Vector3();
  private seat=new T.Vector3();private up=new T.Vector3();
  constructor(private world:FlightWorld){
    this.ports=[{name:'凝露港',x:0,z:0,yaw:0,island:false},
      {name:'沧阙岛',x:60,z:placement.z+474,yaw:Math.PI,island:true},
      ...maps.map(map=>{
        const [x,,z]=toWorld(map,map.berth[0],0,map.berth[1]);
        return {name:map.name,x,z,yaw:Math.atan2(map.center[0]-x,map.center[1]-z),island:true,map};
      })];
    this.spots=this.ports.slice(1).map((port,i)=>({
      id:(port.map?.id??'cangque')+'-flight',
      position:port.map?toWorld(port.map,port.map.arrival[0],port.map.arrival[1],port.map.arrival[2]):gateArrivals.island,
      radius:1.65,prompt:()=>world.available()?{title:'登上潮燕号',sub:'按 F 或点按 · 驾驶水上飞机'}:null,
      act:()=>{if(world.available())this.board(i+1);},
    }));
    this.controls=new FlightControls(this.ports.map(p=>p.name),id=>this.action(id),(dx,dy,touch)=>{
      this.orbitYaw-=dx*(touch?.006:.0045);
      this.orbitPitch=T.MathUtils.clamp(this.orbitPitch+dy*(touch?.005:.0035),-1.45,1.4);
      this.controls.showCenter(true);
    });
  }
  private airframe(){
    if(!this.plane){this.plane=makeFloatplane();this.world.scene.add(this.plane.root);}
    return this.plane;
  }
  parkNear(x:number,z:number){
    if(this.motion)return;
    const port=this.ports.find((p,i)=>(i>0||p.z!==0)&&Math.hypot(x-p.x,z-p.z)<100);
    if(!port){if(this.plane)this.plane.root.visible=false;return;}
    const {root}=this.airframe();
    root.position.set(port.x,this.world.water(port.x,port.z)+1.04,port.z);
    root.rotation.set(0,port.yaw,0,'YXZ');root.visible=true;
  }
  private pickDefaultDestination(fromIndex:number){
    if(fromIndex>0)return 0;
    const tracked=this.world.defaultTarget?.();
    if(tracked){
      const match=this.ports.findIndex(p=>p.island&&(p.map?.id??'cangque')===tracked);
      if(match>0)return match;
    }
    return 1;
  }
  board(index=0){
    if(this.motion)return;
    const port=this.ports[index];
    if(index===0){const berth=this.world.berth();port.x=berth.x;port.z=berth.z-58;}
    this.dock=index;this.controls.destination.value=String(this.pickDefaultDestination(index));this.survey=false;this.viewBlend=0;
    this.orbitYaw=this.orbitPitch=this.smoothYaw=this.smoothPitch=0;
    fairy('start');this.motion=new FlightMotion(port,this.world.water(port.x,port.z));
    this.airframe().root.visible=true;this.firstView=true;this.savedFov=this.world.camera.fov;
    const s=this.world.slime;
    this.world.stream(port.x,port.z);s.teleport([port.x,this.motion.y+.84,port.z]);
    s.inputLock=true;s.keys.clear();s.submerged=s.swimming=false;s.setMenuPointer('flight',true);
    this.controls.show(true);this.prepare(0);this.camera(0);
  }
  private action(id:string){
    const f=this.motion;if(!f)return;
    if(id==='view'||id==='center'){
      if(id==='view')this.survey=!this.survey;
      // Return by the shorter arc even after several complete revolutions.
      this.smoothYaw=angleDelta(this.smoothYaw,0);this.orbitYaw=this.orbitPitch=0;
      this.controls.showCenter(false);
    }
    if(id==='launch'){const prev=f.phase;f.takeoff();if(f.phase!==prev)fairy('accelerate');}
    if(id==='land')f.toggleGuide();
    if(id==='shore'&&f.phase==='moored'){
      const port=this.ports[this.dock];this.stop();this.world.goAshore(port.island,port.map);
    }
    this.readoutTime=0;
  }
  prepare(dt:number){
    const f=this.motion;if(!f||!this.plane)return;
    const stopped=this.controls.help.open;
    const tick=stopped?0:Math.min(dt,.08),keys=this.controls.keys;
    const axis=(a:string,b:string)=>Number(keys.has(a))-Number(keys.has(b));
    const index=this.controls.destination.selectedIndex,port=this.ports[index];
    const previous=f.phase;
    if(tick>0){
      f.step(tick,{turn:axis('KeyA','KeyD'),climb:axis('KeyW','KeyS'),throttle:axis('KeyR','KeyF')},port,this.world.ground,this.world.water);
      if(previous!==f.phase){
        if(f.phase==='cruise')fairy('lift');
        if(f.phase==='approach')fairy('land');
        if(previous==='approach'&&f.phase==='moored'){this.dock=index;fairy('skid');}
      }
    }
    this.world.stream(f.x,f.z);
    const {root,propeller}=this.plane;
    root.position.set(f.x,f.y,f.z);root.rotation.set(-f.pitch,f.yaw,-f.bank,'YXZ');
    propeller.rotation.z=(propeller.rotation.z+tick*(6+f.speed*1.7))%(2*Math.PI);
    this.seat.set(0,.84,-.18);root.localToWorld(this.seat);this.up.set(0,1,0).applyQuaternion(root.quaternion);
    const slime=this.world.slime;
    slime.attachDeck([this.seat.x,this.seat.y,this.seat.z],[this.up.x,this.up.y,this.up.z]);
    slime.grounded=true;slime.forward=[Math.sin(f.yaw),0,Math.cos(f.yaw)];slime.velocity=[0,0,0];
    slime.yaw=f.yaw+Math.PI;
    if((this.readoutTime-=tick)<=0||previous!==f.phase){
      const label=f.phase==='moored'?this.ports[this.dock].name+' · 停泊':f.phase==='takeoff'?'水面起飞':f.phase==='approach'?'接水进港':f.guided?'引导进港':'巡航';
      const dx=port.x-f.x,dz=port.z-f.z,range=Math.hypot(dx,dz);
      const bearing=Math.round(angleDelta(Math.atan2(dx,dz),f.yaw)*180/Math.PI);
      const phaseHint=f.phase==='moored'?' · 空格起飞 / F·Enter 上岸':f.phase==='takeoff'?' · 爬升离水中':f.guided?' · 自动进港':'';
      this.controls.dial.textContent=label+'　'+Math.round(f.speed*3.6)+' km/h　海拔 '+Math.round(f.y)+' m'+phaseHint;
      this.controls.course.textContent='往'+port.name+' '+Math.round(range)+' m · '+(range<8?'到港':Math.abs(bearing)<6?'正前':(bearing>0?'左 ':'右 ')+Math.abs(bearing)+'°');
      this.controls.phase(f.phase,f.guided,this.survey);this.readoutTime=.14;
    }
  }
  camera(dt:number){
    const f=this.motion;if(!f)return;
    const cam=this.world.camera,snap=this.firstView;
    this.viewBlend=T.MathUtils.damp(this.viewBlend,this.survey?1:0,4,dt);
    const v=this.viewBlend,dx=Math.sin(f.yaw),dz=Math.cos(f.yaw);
    const portrait=cam.aspect<1?1.35:1;
    const arm=(13+f.speed*.032+v*5)*portrait;
    const height=(4.7+v*20)*portrait;
    const ahead=2.7+f.speed*.032;
    this.smoothYaw=T.MathUtils.damp(this.smoothYaw,this.orbitYaw,16,dt);
    this.smoothPitch=T.MathUtils.damp(this.smoothPitch,this.orbitPitch,16,dt);
    const centered=1-T.MathUtils.smoothstep(Math.abs(angleDelta(this.smoothYaw,0))+Math.abs(this.smoothPitch),0,.9);
    const azimuth=f.yaw+this.smoothYaw;
    const sideView=Math.abs(Math.sin(this.smoothYaw));
    const radius=Math.hypot(arm,height-.8)*(1-(.29+.24*sideView)*(1-centered)*(1-v));
    const elevation=T.MathUtils.clamp(Math.atan2(height-.8,arm)+this.smoothPitch,-.65,1.48);
    const distance=radius*Math.cos(elevation);
    this.goalEye.set(f.x-Math.sin(azimuth)*distance,f.y+.8+radius*Math.sin(elevation),f.z-Math.cos(azimuth)*distance);
    this.goalLook.set(f.x+dx*ahead*centered,f.y+.8+(-.3+f.pitch*2.5-v*5)*centered,f.z+dz*ahead*centered);
    const k=snap?1:1-Math.exp(-9*dt);
    this.eye.lerp(this.goalEye,k);this.look.lerp(this.goalLook,k);
    this.eye.y=Math.max(this.eye.y,this.world.ground(this.eye.x,this.eye.z)+.65,this.world.water(this.eye.x,this.eye.z)+.5);
    cam.position.copy(this.eye);cam.up.set(0,1,0);cam.lookAt(this.look);
    cam.rotateZ(f.bank*.11*(1-v));cam.updateMatrixWorld();
    const fov=56+Math.min(8,f.speed*.11);
    if(Math.abs(cam.fov-fov)>.1){cam.fov=fov;cam.updateProjectionMatrix();}
    this.firstView=false;
  }
  stop(){
    if(!this.motion)return;
    this.motion=undefined;this.plane!.root.visible=false;this.controls.show(false);
    const s=this.world.slime;s.releaseDeck();s.inputLock=false;s.keys.clear();s.setMenuPointer('flight',false);
    this.world.camera.fov=this.savedFov;this.world.camera.updateProjectionMatrix();
  }
  dispose(){this.stop();this.controls.dispose();this.plane?.dispose();}
}
