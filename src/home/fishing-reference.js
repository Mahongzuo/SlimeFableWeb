import {Group,Vector3,MathUtils} from 'three';
import {buildOtter} from './otter-atelier';

export class OtterCompanion {
  constructor(parent, events) {
    this.group = new Group();
    this.group.name = 'Dewdrop otter';
    this.events = events;
    this.position = new Vector3();
    this.pose = buildOtter(this.group);
    this.pose(0,0,0);
    this.wave = [];
    this.heading = this.elapsed = this.nextRipple = this.toast = 0;
    parent.add(this.group);
  }
  setPositionImmediate(x,z,heading) {
    this.position.set(x,-.024,z);
    this.group.position.copy(this.position);
    this.group.rotation.set(0,heading,0,'YXZ');
    this.heading = heading;
    this.toast = 0;
    this.wave.length = 0;
  }
  celebrateCatch() { this.toast=3; this.nextRipple=0; }
  consumeWaveImpulses() {return this.wave.splice(0);}
  update(delta,_time,anchor,angle,_speed,water) {
    if (!(delta>0)) return;
    const dt=Math.min(.09,delta);
    this.elapsed+=dt;
    const t=this.elapsed;
    const jump=this.toast>0?Math.sin(Math.PI*this.toast/3)**2:0;
    this.toast=Math.max(0,this.toast-dt);
    const x=anchor.x-this.position.x+.24*Math.sin(.9*t);
    const z=anchor.z-this.position.z+.19*Math.cos(1.26*t);
    const dist=Math.hypot(x,z);
    const gain=Math.min(1-Math.exp(-dt*1.45),dt*1.9/Math.max(.01,dist));
    this.position.x+=gain*x;
    this.position.z+=gain*z;
    this.position.y=-.035+.022*Math.sin(t*3.66)+.035*jump;
    this.group.position.copy(this.position);
    const yaw=angle+.11*Math.sin(1.42*t);
    const arc=yaw-this.heading;
    this.heading+=Math.atan2(Math.sin(arc),Math.cos(arc))*(1-Math.exp(-4*dt));
    this.group.rotation.set(MathUtils.clamp(-water.slopeZ,-.18,.18)+.08*jump+.04*Math.cos(t*3.66),
      this.heading+.18*jump*Math.sin(t*5),MathUtils.clamp(water.slopeX,-.2,.2)+.10*Math.sin(2.6*t),'YXZ');
    this.pose(t,Math.min(1,dist),jump);
    this.nextRipple-=dt;
    if(this.nextRipple<=0){
      this.nextRipple=this.toast>0?.28:dist>.55?.5:1.3;
      const point={x:this.position.x,z:this.position.z};
      this.wave.push(point);
      this.events.emit('ripple',point);
    }
  }
  dispose() {
    this.group.removeFromParent();
    const materials=new Set();
    this.group.traverse(o=>{if(o.isMesh){o.geometry.dispose();materials.add(o.material)}});
    for(const m of materials)m.dispose();
    this.wave.length=0;
  }
}
