import type { DistrictHome } from './home';
import type { ClassicCourse, Words } from '../core/classic';
import type { Vec } from '../../slime/types';
import { tr } from '../core/catalog';
import { recordClassic } from '../persistence/state';
import { ClassicToys } from './classic-toys';
import { output } from '../../audio/mix';
import { ScenicPlay } from './scenic-play';
import type { ScenicCourse } from '../core/scenic-courses';

const distance=(a:Vec,b:Vec)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
const contact=(a:Vec,b:Vec,r:number,h=1)=>distance(a,b)<=r && Math.abs(a[1]-b[1])<=h;
function inCorridor(p:Vec, start:Vec, stops:Vec[]){
  for(const end of stops){
    const dx=end[0]-start[0],dz=end[2]-start[2];
    const along=Math.max(0,Math.min(1,((p[0]-start[0])*dx+(p[2]-start[2])*dz)/(dx*dx+dz*dz||1)));
    if(Math.hypot(p[0]-start[0]-along*dx,p[2]-start[2]-along*dz)<=8)return true;
    start=end;
  }
  return false;
}
const melody=[0,1,2,1,0,2];
const lanes=[0,1.8,-1.8,.9,-.9];
export class ClassicGame {
  toys: ClassicToys;
  scenic?:ScenicPlay;
  state:'outside'|'ready'|'playing'|'done'='outside';
  step=0;
  elapsed=0;
  private previous?:Vec;
  private crossed=false;
  private lastWall?:number;
  private airborne=false;
  private charge=0;
  private fired=false;
  private castHeld=false;
  private finishedClone?:number;
  private wasSwimming=false;
  private mouldEntered=false;
  private clock=0;
  private shot=0;
  private ballX=8;
  private returning=false;
  private bloom=[false,false,false,false];
  private lift=0;
  private pump=0;
  private riding=false;
  private audio?:AudioContext;
  private feedback:Words=['',''];
  private feedbackUntil=0;
  constructor(private home:DistrictHome,readonly course:ClassicCourse|ScenicCourse) {
    this.toys=new ClassicToys(home,course);
    if('stations' in course)this.scenic=new ScenicPlay(home,this.toys,course);
    this.reset();
  }
  private get s(){return this.home.a.s;}
  private get pts(){return this.toys.points;}
  private get key(){return this.home.t.r.id+'/'+this.course.key;}
  help():Words[]{return [this.course.title,this.course.help,...(this.scenic?.guide()??[]),this.course.recovery,
    ['走进金色起点自动开玩，第一次有效动作开始计时。走开退出，绕回起点复玩；地图与帮助会暂停计时。','Walk into the gold starting ring. Your first action starts the clock. Walk away to exit and circle back to replay. Maps and help pause the clock.']];}
  private start(){if(this.state==='ready'){this.state='playing';this.lastWall=performance.now();}}
  pause(){this.lastWall=undefined;}
  private next(){this.start();this.step++;this.s.setMood('Happy',.45);}
  private finish(){
    if(this.state!=='playing')return;
    const a=this.home.a, scores=a.data.classic??={};
    this.elapsed=Math.max(.01,this.elapsed);
    scores[this.key]=recordClassic(scores[this.key],this.elapsed);
    this.state='done';this.toys.finale.visible=true;this.toys.marker.visible=false;
    this.crossed=false;
    a.save.write(); a.game.ui.toast(this.hint(),4500);
  }
  hint(){
    if(this.state==='outside')return undefined;
    if(this.state==='done')return tr(...this.course.title)+' · '+this.elapsed.toFixed(1)+tr(' 秒 · 最快 ',' s · Best ')+this.home.a.data.classic![this.key].best.toFixed(1)+' s';
    if(this.scenic)return this.scenic.hint(this.step)+(this.state==='playing'?' · '+this.elapsed.toFixed(1)+' s':'');
    if(this.feedbackUntil>this.clock)return tr(...this.feedback);
    if(this.waitingForRecall())return tr('按住 X 或回收，让分身离开上一朵莲花','Hold X or Recall to retrieve your clone from the previous flower');
    const labels:Record<string,Words[]>={
      japan:[['从花后推，绕过第一片荷叶的亮圈','Push the flower through the ring beside the first leaf'],['绕到花侧面，推向另一片荷叶的亮圈','Swim around the flower and push toward the second ring'],['把花送进锦鲤围成的圈','Push the flower into the circle of koi']],
      egypt:[['摊开穿过第一个木模','Flatten through the first mould'],['摊开穿过第二个木模','Flatten through the second mould'],['跳进圆模，压出猫脸','Jump into the round stamp']],
      iceland:[['盖住泉眼蓄力，松开弹向亮圈','Flatten over the vent, release and steer to the ring']],
      brazil:[['摊开挡回椰子球','Flatten to return the coconut']],
      usa:[['跟泡沫穿过第一道浮标','Follow the foam through gate one'],['穿过第二道浮标','Swim through gate two'],['跃出水面，落在沙洲印圈','Jump out of the water onto the sand ring']],
      india:[['在花心留下分身，再去踩对岸莲花','Leave a clone on the flower and step on its twin']],
      australia:[['跳上亮起的贝壳','Land on the glowing shell']],
      kenya:[['跳上风箱，连续压三下','Bounce on the bellows three times'],['跳进吊篮','Jump into the basket']],
    };
    const slug=this.course.slug,options=labels[slug];
    const index=slug==='kenya'?Number(this.step===3):Math.min(this.step,options.length-1);
    return tr(...options[index])+(this.state==='playing'?' · '+this.elapsed.toFixed(1)+' s':'');
  }
  private reset(){
    if(this.riding){this.s.releaseDeck();this.riding=false;}
    this.state='outside';this.step=this.elapsed=this.clock=this.charge=this.lift=this.shot=0;
    this.returning=this.fired=this.airborne=this.castHeld=this.mouldEntered=false;
    this.wasSwimming=false;
    this.finishedClone=undefined;
    this.ballX=8;this.bloom.fill(false);this.feedbackUntil=0;this.pause();
    this.pump=0;
    this.crossed=false;
    this.toys.nodes.forEach((n,i)=>{n.position.set(...this.pts[i]);n.scale.set(1,1,1);});
    this.toys.marker.visible=this.toys.finale.visible=false;
    this.scenic?.reset();
    this.animate();
  }
  suspend(){this.reset();this.previous=undefined;}
  private retry(){this.feedback=this.course.recovery;this.feedbackUntil=this.clock+2;}
  private bounce(v:number){this.s.grounded=false;this.s.velocity[1]=v;this.s.setMood('Jump',.4);}
  private near(i:number,r=1.1){return contact(this.s.position,this.pts[i],r);}
  tick(dt:number){
    const p=this.s.position,prev=this.previous;this.previous=[...p];
    const origin=this.toys.entrance.position.toArray() as Vec;
    if(this.home.a.game.forms.busy){this.suspend();return;}
    if(this.state==='outside'){
      if(!prev || distance(prev,p)>4 || !contact(p,origin,2,1.25)){this.crossed=false;return;}
      this.crossed ||= distance(prev,origin)>2;
      if(!this.crossed || !(this.s.grounded||this.s.swimming))return;
      this.state='ready';this.airborne=false;
    }
    if(!inCorridor(p,origin,this.pts) || Math.abs(p[1]-origin[1])>22){
      this.reset();return;
    }
    const wall=performance.now();
    if(this.state==='playing' && this.lastWall!==undefined)this.elapsed+=(wall-this.lastWall)/1000;
    this.lastWall=wall;this.clock+=dt;
    if(this.state==='done'){
      if(distance(p,origin)>3.5)this.crossed=true;
      if(this.crossed && !this.riding && prev && distance(prev,origin)>2 && contact(p,origin,2) && this.s.grounded){
        this.reset();this.state='ready';return;
      }
      if(this.course.slug==='kenya' && this.lift<1){
        this.lift=Math.min(1,this.lift+dt/4.5);const q=this.pts[1],height=2.8*Math.sin(this.lift*Math.PI);
        this.toys.nodes[1].position.y=q[1]+height;
        this.s.attachDeck([q[0],q[1]+height+.3,q[2]],[0,1,0]);this.riding=true;
        if(this.lift===1){this.s.releaseDeck();this.riding=false;}
      }
      this.animate(dt);return;
    }
    const landed=this.airborne && this.s.grounded;
    this.airborne=!this.s.grounded;
    if(this.scenic){
      const outcome=this.scenic.tick(this.step,dt,landed,prev??p);
      if(outcome==='work')this.start();
      if(outcome==='advance'){
        this.next();
        if(this.step===this.scenic.course.stations.length)this.finish();
      }
      this.animate(dt);return;
    }
    switch(this.course.slug){
      case 'japan':this.flower(dt,prev??p);break;
      case 'egypt':this.sand(landed,prev??p);break;
      case 'iceland':this.geyser(dt,landed);break;
      case 'brazil':this.goal(dt);break;
      case 'usa':this.river(dt,landed);break;
      case 'india':this.lotus();break;
      case 'australia':this.shells(landed);break;
      case 'kenya':this.balloon(landed);break;
    }
    this.animate();
  }
  private flower(dt:number,prev:Vec){
    const node=this.toys.nodes[0],f=node.position,p=this.s.position, dx=f.x-p[0],dz=f.z-p[2],d=Math.hypot(dx,dz);
    if(this.s.swimming && d<1.45 && d>.001 && Math.abs(p[1]-f.y)<1.4){
      const push=Math.min(dt*4,Math.max(0,((p[0]-prev[0])*dx+(p[2]-prev[2])*dz)/d)*1.25);
      if(push>.0001){
        this.start();
        // Carry the flower with the swimmer's bow wave. Glancing contact
        // still pushes sideways without trapping the flower under the body.
        const mx=p[0]-prev[0],mz=p[2]-prev[2],len=Math.hypot(mx,mz)||1;
        f.x+=push*(dx/d*.24+mx/len*.76);f.z+=push*(dz/d*.24+mz/len*.76);
      }
    }
    const [ox,oz]=this.course.origin;
    for(const [x,z] of [[ox+5,oz-1],[ox+9,oz+1]]){
      const u=f.x-x,v=f.z-z,r=Math.hypot(u,v);
      if(r<1.45){f.x+=(u/(r||1))*dt;f.z+=(v/(r||1)||.5)*dt;}
    }
    // The shoreline returns a flower pushed out of the navigable pond.
    const u=f.x-1006,v=f.z-214,r=Math.hypot(u,v*1.45);
    if(r>8.7){f.x-=dt*u/r;f.z-=dt*v/r;}
    if(distance(f.toArray(),this.pts[this.step+1])<1.55){
      if(this.step===2)this.finish();else this.next();
    }
  }
  private sand(landed:boolean,prev:Vec){
    if(this.step===2){if(landed && this.near(2,1.3))this.finish();return;}
    const [x,y,z]=this.pts[this.step],p=this.s.position;
    if(this.s.spread>.52 && Math.abs(p[1]-y)<.48 && Math.abs(p[2]-z)<1.32){
      if(p[0]>=x-.65 && prev[0]<x-.65){this.mouldEntered=true;this.start();}
      if(this.mouldEntered && p[0]>=x+.56){this.next();this.mouldEntered=false;}
    }else this.mouldEntered=false;
  }
  private geyser(dt:number,landed:boolean){
    if(this.fired){
      if(landed){
        if(this.near(this.step+1,1.6)){this.next();if(this.step===3)this.finish();}
        else this.retry();
        this.fired=false;
      }
      return;
    }
    if(this.near(this.step,1.45) && this.s.grounded && this.s.keys.has('KeyC')){
      this.start();this.charge=Math.min(1,this.charge+dt*.85);
    }else if(this.charge>.09 && this.near(this.step,1.55)){
      const q=this.pts[this.step+1],p=this.s.position,d=distance(q,p)||1;
      this.bounce(7+this.charge*5);
      this.s.velocity[0]=(q[0]-p[0])/d*3;this.s.velocity[2]=(q[2]-p[2])/d*3;
      this.fired=this.airborne=true;this.charge=0;
    }else this.charge=0;
  }
  private goal(dt:number){
    const p=this.s.position,[x,z]=this.course.origin,ball=this.toys.nodes[1],lane=lanes[this.shot%lanes.length];
    this.ballX+=dt*(this.returning?5:-2.5);
    ball.position.set(x+this.ballX,this.home.t.height(x+this.ballX,z+lane),z+lane);
    ball.rotation.y-=dt*(this.returning?5:-5);
    if(!this.returning && Math.abs(p[0]-ball.position.x)<.65 && Math.abs(p[1]-ball.position.y)<1 &&
      Math.abs(p[2]-ball.position.z)<.48+this.s.spread*.98){
      this.start();this.returning=true;
    }
    if(this.returning && this.ballX>=7){this.next();if(this.step===3)this.finish();}
    else if(this.ballX>=-1.5)return;
    else this.retry();
    this.ballX=8;this.returning=false;this.shot++;
  }
  private river(dt:number,landed:boolean){
    const p=this.s.position;
    if(this.s.swimming && this.step<2){
      this.start();this.s.velocity[0]+=dt*4;
      if(this.near(this.step,1.72))this.next();
      else if(p[0]>this.pts[this.step][0]+3){
        this.s.velocity[0]=-2.6;this.s.velocity[2]=Math.sign(this.pts[this.step][2]-p[2])*1.5;
        this.retry();
      }
    }
    const bank=this.pts[2], reach=distance(p,bank);
    if(this.step===2 && this.wasSwimming && !this.s.grounded && this.s.velocity[1]>1 && reach<6.6){
      this.fired=true;this.s.velocity[1]=Math.max(11.5,this.s.velocity[1]);
    }
    if(this.fired && !this.s.grounded && reach>1.2){
      // Carry the takeoff through the rocky lip. Sideways steering remains live.
      const dx=(bank[0]-p[0])/reach,dz=(bank[2]-p[2])/reach,v=this.s.velocity;
      const impulse=Math.max(0,6.6-dx*v[0]-dz*v[2]);
      v[0]+=dx*impulse;v[2]+=dz*impulse;
    }
    if(this.step===2 && this.fired && landed && !this.s.swimming && this.near(2,1.9))this.finish();
    if(landed)this.fired=false;
    this.wasSwimming=this.s.swimming;
  }
  private waitingForRecall(){
    return this.finishedClone!==undefined && this.s.latest?.shots.some(q=>q.id===this.finishedClone && q.phase==='active');
  }
  private lotus(){
    const first=this.step*2, s=this.s, held=s.keys.has('KeyG');
    if(held && !this.castHeld && !this.waitingForRecall() && this.near(first,1.25) && (s.latest?.shots.length??0)<5){
      s.launch([...this.pts[first]]);this.start();
    }
    this.castHeld=held;
    const shots=s.latest?.generation===s.generation?s.latest.shots:[];
    for(let i=first;i<first+2;i++){
      const clone=shots.some(q=>q.phase==='active' && contact(q.center,this.pts[i],1.3,1.1));
      this.bloom[i]=clone || this.s.grounded && this.near(i,1.25);
    }
    if(!this.waitingForRecall() && this.bloom[first] && this.bloom[first+1] && this.near(first+1,1.25)){
      this.finishedClone=shots.find(q=>q.phase==='active' && contact(q.center,this.pts[first],1.3,1.1))?.id;
      this.next();if(this.step===2)this.finish();
    }
  }
  private note(i:number){
    try{
      const ctx=this.audio??=new AudioContext();void ctx.resume().catch(()=>{});
      const o=ctx.createOscillator(),g=ctx.createGain();
      o.frequency.value=[523.25,659.25,783.99][i];g.gain.setValueAtTime(.06,ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.55);
      o.connect(g);g.connect(output(ctx,'effects'));o.start();o.stop(ctx.currentTime+.56);
    }catch{/* Visual notes also serve muted devices. */}
  }
  private shells(landed:boolean){
    if(!landed)return;
    const pad=this.pts.findIndex((_,i)=>this.near(i,1.12));
    if(pad<0)return;
    if(pad!==melody[this.step]){this.step=this.step<3?0:3;this.retry();return;}
    this.note(pad);this.next();
    if(this.step===melody.length){this.note(0);this.note(1);this.finish();}
    else {this.bounce(8.8);this.airborne=true;}
  }
  private balloon(landed:boolean){
    if(!landed)return;
    if(this.step<3 && this.near(0,1.2)){this.next();this.bounce(8.6);this.airborne=true;this.pump=this.clock+.55;}
    else if(this.step===3 && this.near(1,1.15))this.finish();
  }
  private animate(dt=0){
    const {nodes,ornaments,marker}=this.toys,t=this.clock,slug=this.course.slug;
    if(this.scenic){
      const done=this.state==='done';
      this.scenic.animate(this.step,done,dt);
      this.toys.mark(Math.min(this.step,nodes.length-1),t);
      marker.visible=this.state==='playing'||this.state==='ready';
      return;
    }
    let target=0;
    if(slug==='japan'){
      target=this.step+1;nodes[3].rotation.y=t*.65;
      if(this.state==='done')nodes[0].position.y=this.pts[0][1]+.5+.5*Math.abs(Math.sin(t*2.4));
    }else if(slug==='egypt'||slug==='usa'){
      target=Math.min(this.step,2);
      if(slug==='usa')ornaments.forEach((m,i)=>{m.position.x=(t*.7+i*.2)%1-.5;});
    }
    else if(slug==='iceland'){
      target=Math.min(this.step+1,3);
      ornaments.forEach((m,i)=>{m.scale.y=.24+.08*Math.sin(4*t+i)+(this.step===i?this.charge*1.6:0);});
    }else if(slug==='india'){
      target=Math.min(3,2*this.step+Number(this.bloom[this.step*2]??false));
      ornaments.forEach((m,i)=>{
        m.visible=this.bloom[i];m.scale.y=.7+Math.sin(t*6+i)*.16;
        for(const petal of nodes[i].children.slice(1,7))petal.rotation.z=this.bloom[i]?0:1.05;
      });
    }else if(slug==='australia'){
      target=melody[this.step]??0;
      nodes.forEach((n,i)=>n.scale.y=i===target?1.3+.45*Math.sin(t*5):1);
      ornaments.forEach((rim,i)=>{rim.visible=this.state==='done'||i===target;});
    }else if(slug==='kenya'){
      target=Number(this.step>=3);ornaments[0].scale.set(1+this.step*.24,.38+this.step*.58,1+this.step*.24);
      nodes[0].scale.y=1-Math.min(.65,Math.max(0,this.pump-t)*1.2);
    }else if(slug==='brazil')ornaments.forEach(f=>f.rotation.x=this.state==='done'?Math.sin(t*7)*.7:0);
    this.toys.mark(target,t);
    marker.visible=this.state==='playing'||this.state==='ready';
  }
  dispose(){this.suspend();this.scenic?.dispose();this.toys.art.dispose();void this.audio?.close();}
}
