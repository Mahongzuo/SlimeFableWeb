import type { DistrictHome } from './home';
import type { ClassicToys } from './classic-toys';
import type { Motion, ScenicCourse } from '../core/scenic-courses';
import type { Words } from '../core/classic';
import type { Vec } from '../../slime/types';
import { tr } from '../core/catalog';
import { output } from '../../audio/mix';

const gestures:Record<Motion,Words>={
  take:['走到物件旁，让它浮在头顶','Touch the item to carry it above your head'],
  deliver:['把头顶的物件带进金圈','Bring the item into the gold ring'],
  turn:['贴着轮缘绕一圈，顺逆皆可','Walk a circle around the rim in either direction'],
  stamp:['站进模盘按住 C 或摊开，直到压满','Stand on the mould and hold C or Flatten until full'],
  jump:['按空格或跳跃，落进亮圈','Use Space or Jump and land in the lit ring'],
  push:['从滑块尾部往前顶，沿着两条轨道推到底','Push from behind the slider to the far end of the rails'],
};
const wood='#936942',brass='#eac77d',iron='#455759',linen='#f1e4c4';
export class ScenicPlay {
  readonly needsFlatten:boolean;
  private T:any;
  private moving:any[]=[];
  private cargo:any;
  private ending:any;
  private endingY:number;
  private spinner:any;
  private audio?:AudioContext;
  private lastAngle?:number;
  private angle=0;
  private amount=0;
  private carrying=false;
  private holdingAir=false;
  private railEnds:Vec[]=[];
  private reveal=0;
  constructor(private home:DistrictHome,private toys:ClassicToys,readonly course:ScenicCourse){
    this.T=home.a.ctx.THREE;
    this.needsFlatten=course.stations.some(s=>s.motion==='stamp');
    course.stations.forEach((station,i)=>{
      const end=toys.spot([station.at[0]+3.4,station.at[1]]);
      this.railEnds.push(end);
      this.moving.push(this.makeStation(i,station.motion,end));
    });
    this.cargo=this.group(toys.art.root);
    this.item(this.cargo);
    this.ending=this.group(toys.finale);
    const last=course.stations.at(-1)!;
    const podium=toys.spot([last.at[0]+1,last.at[1]+2.1]),p=toys.points.at(-1)!;
    toys.art.box('display plinth',[podium[0],podium[1]+.07,podium[2]],[2.5,.22,1.45],wood);
    this.ending.position.set(podium[0]-p[0],podium[1]-p[1]+.18,podium[2]-p[2]);
    this.endingY=this.ending.position.y;
    this.makeEnding(this.ending);
  }
  guide():Words[]{
    const actions=[...new Set(this.course.stations.map(s=>s.motion))];
    return actions.map(k=>gestures[k]);
  }
  hint(step:number){
    const station=this.course.stations[step];
    const amount=this.amount>0 && this.amount<1?' · '+Math.round(this.amount*100)+'%':'';
    return tr(...station.label)+' · '+(step+1)+'/'+this.course.stations.length+amount;
  }
  private group(parent:any){
    const g=new this.T.Group();parent.add(g);return g;
  }
  private mesh(parent:any,geo:any,col:string,x=0,y=0,z=0){
    const m=this.toys.art.mesh(geo,col,parent);m.position.set(x,y,z);return m;
  }
  private box(g:any,x:number,y:number,z:number,w:number,h:number,d:number,color:string){
    return this.toys.art.box('scenic toy',[x,y,z],[w,h,d],color,false,g);
  }
  private disc(g:any,x:number,y:number,z:number,top:number,bottom:number,h:number,col:string,sides=18){
    return this.mesh(g,new this.T.CylinderGeometry(top,bottom,h,sides),col,x,y,z);
  }
  private oval(g:any,x:number,y:number,z:number,w:number,h:number,d:number,col:string){
    const m=this.mesh(g,new this.T.SphereGeometry(1,16,12),col,x,y,z);
    m.scale.set(w,h,d);return m;
  }
  private stem(g:any,ax:number,ay:number,az:number,bx:number,by:number,bz:number,r:number,col:string){
    const vector=new this.T.Vector3(bx-ax,by-ay,bz-az);
    const m=this.disc(g,(ax+bx)/2,(ay+by)/2,(az+bz)/2,r,r,vector.length(),col,8);
    m.quaternion.setFromUnitVectors(new this.T.Vector3(0,1,0),vector.normalize());return m;
  }
  private wheel(parent:any,r:number,col:string){
    const rotor=this.group(parent);
    this.mesh(rotor,new this.T.TorusGeometry(r,.065,8,32),col).rotation.x=Math.PI/2;
    this.disc(rotor,0,0,0,.13,.13,.13,brass);
    for(let i=0;i<6;i++){
      const angle=i*Math.PI/3,x=Math.cos(angle),z=Math.sin(angle);
      this.stem(rotor,.12*x,0,.12*z,r*x,0,r*z,.036,col);
    }
    return rotor;
  }
  private petals(g:any){
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      this.oval(g,.36*Math.cos(a),.18,.36*Math.sin(a),.32,.16,.19,this.course.color).rotation.y=-a;
    }
    this.oval(g,0,.32,0,.13,.22,.13,brass);
  }
  private boat(g:any){
    this.oval(g,0,.19,0,.89,.21,.3,'#394a4e');
    for(const k of [-1,1])this.stem(g,k*.66,.2,0,k*.97,.53,0,.06,brass);
    this.box(g,0,.36,0,.22,.08,.48,wood);
  }
  private item(g:any){
    const c=this.course.color;
    switch(this.course.slug){
      case 'china': this.disc(g,0,.2,0,.26,.22,.38,c,8);this.disc(g,0,.42,0,.12,.3,.12,brass,8);break;
      case 'italy': this.stem(g,-.48,0,0,.26,.24,0,.045,wood);this.oval(g,.39,.29,0,.19,.055,.12,brass);break;
      case 'morocco':case 'new-zealand':case 'greece':case 'turkey':
        this.disc(g,0,.23,0,.21,.21,.62,c).rotation.z=Math.PI/2;
        this.box(g,0,.12,.16,.58,.07,.32,c);break;
      case 'spain':this.disc(g,0,.17,0,.32,.34,.15,c,6);break;
      case 'thailand':this.oval(g,0,.22,0,.15,.29,.15,brass);break;
      case 'united-kingdom':
        this.stem(g,-.4,.1,0,.24,.1,0,.07,brass);this.box(g,-.29,.2,0,.09,.22,.1,brass);
        this.mesh(g,new this.T.TorusGeometry(.16,.05,7,18),brass,.3,.1);break;
      default:this.mesh(g,new this.T.OctahedronGeometry(.34),c,0,.35);
    }
  }
  private slider(g:any){
    switch(this.course.slug){
      case 'italy':this.boat(g);break;
      case 'thailand':this.petals(g);break;
      case 'new-zealand':
        for(const [x,y,z] of [[0,.39,0],[.26,.28,.09],[-.24,.33,.09],[0,.32,-.18]])
          this.oval(g,x,y,z,.33,.31,.29,linen);break;
      case 'indonesia':
        for(let i=0;i<3;i++)this.disc(g,0,.28,i*.22-.22,.12,.12,1-i*.15,this.course.color).rotation.z=Math.PI/2;break;
      case 'france':case 'norway':
        this.disc(g,0,.56,0,.51,.51,.13,this.course.color).rotation.z=Math.PI/2;
        this.box(g,0,.15,0,.34,.25,.72,wood);break;
      case 'mexico':this.disc(g,0,.43,0,.43,.43,.23,brass,12).rotation.z=Math.PI/2;break;
      default:this.box(g,0,.32,0,.64,.48,.79,this.course.color);
    }
  }
  private makeStation(i:number,kind:Motion,end:Vec){
    const n=this.toys.nodes[i],p=this.toys.points[i],c=this.course.color;
    const m=this.group(n);
    const footprint:Partial<Record<Motion,[number,number]>>={
      take:[.4,.2],deliver:[.49,.32],stamp:[.62,.16],jump:[.64,.23],turn:[.19,.67],
    };
    const base=footprint[kind];
    if(base)this.toys.art.boxes.push({name:'scenic '+kind,min:[p[0]-base[0],p[1]-.08,p[2]-base[0]],
      max:[p[0]+base[0],p[1]+base[1],p[2]+base[0]],camera:true});
    switch(kind){
      case 'take':
        this.disc(n,0,.1,0,.53,.58,.2,wood);this.item(m);break;
      case 'deliver':
        this.disc(n,0,.15,0,.75,.62,.28,wood);
        this.disc(n,0,.32,0,.54,.6,.08,brass);
        this.item(m);break;
      case 'turn': {
        this.disc(n,0,.34,0,.18,.35,.68,wood);
        const w=this.wheel(m,.71,c);w.position.y=.7;
        this.disc(m,.55,.83,0,.08,.07,.25,brass);break;
      }
      case 'stamp':
        this.disc(n,0,.08,0,.92,.96,.16,wood,10);
        this.disc(m,0,.22,0,.78,.79,.16,c,10);
        for(let j=0;j<6;j++)this.disc(m,.49*Math.cos(j*Math.PI/3),.323,.49*Math.sin(j*Math.PI/3),.10,.10,.04,brass,5);
        break;
      case 'jump':
        this.disc(n,0,.11,0,1,.86,.22,wood);
        this.disc(m,0,.28,0,.88,.95,.12,c);
        this.disc(m,0,.36,0,.33,.36,.055,brass);break;
      case 'push':{
        for(const z of [-.48,.48])this.stem(n,0,.1,z,3.4,end[1]-p[1]+.1,z,.06,wood);
        this.box(n,3.55,end[1]-p[1]+.16,0,.13,.3,1.18,brass);
        this.slider(m);break;
      }
    }
    return m;
  }
  private makeEnding(g:any){
    const c=this.course.color;
    switch(this.course.slug){
      case 'china':
        for(let j=-1;j<=1;j++){
          const h=1.65-Math.abs(j)*.42;
          this.disc(g,j*.9,h/2,0,.21,.28,h,wood,8);
          const lamp=this.disc(g,j*.9,h+.26,0,.36,.31,.54,'#f7a64e',8);
          lamp.material.emissive.set('#f5a03a');
          for(let k=0;k<4;k++){
            const angle=Math.PI*k/2;
            this.stem(g,j*.9+.31*Math.cos(angle),h, .31*Math.sin(angle),
              j*.9+.36*Math.cos(angle),h+.52,.36*Math.sin(angle),.018,wood);
          }
          this.disc(g,j*.9,h+.61,0,.11,.43,.2,'#a54339',8);
        }break;
      case 'france':
        for(const x of [-1,1])for(const z of [-1,1])this.stem(g,x*.74,.04,z*.74,x*.1,2.7,z*.1,.095,iron);
        for(const [y,w] of [[.8,1.35],[1.7,.81],[2.65,.37]])this.box(g,0,y,0,w,.13,w,brass);
        this.oval(g,0,2.94,0,.16,.27,.16,'#b2f5ee').material.emissive.set('#62cabe');break;
      case 'italy':this.boat(g);g.scale.setScalar(1.6);break;
      case 'peru':
        for(let j=0;j<3;j++){
          this.box(g,j*.38,j*.31+.16,0,2.4-j*.45,.31,1.45-j*.22,'#927e61');
          this.box(g,j*.38,j*.31+.33,0,2.33-j*.45,.035,1.39-j*.22,'#7fb8a3');
        }break;
      case 'switzerland':case 'indonesia':{
        for(const s of [-1,1])this.box(g,s,1.15,0,.12,2.3,.14,wood);
        this.box(g,0,2.27,0,2.15,.12,.15,wood);
        this.spinner=this.group(g);this.spinner.position.y=2.16;
        for(let j=0;j<5;j++){
          const x=(j-2)*.34,h=.66+j*.19;
          this.stem(this.spinner,x,0,0,x,-.25,0,.024,iron);
          const bell=this.course.slug==='switzerland';
          this.disc(this.spinner,x,-.25-h/2,0,bell ? .075 : .11,bell ? .21 : .11,h,c);
          if(bell)this.oval(this.spinner,x,-h-.23,0,.07,.1,.07,brass);
        }break;
      }
      case 'greece':case 'uae':{
        this.disc(g,0,.93,0,.44,.62,1.86,linen,this.course.slug==='uae'?4:16);
        this.disc(g,0,2,0,.12,.57,.36,c,8);
        const rotor=this.spinner=this.group(g);rotor.position.set(-.56,1.65,0);
        for(let j=0;j<4;j++){
          const blade=this.group(rotor);blade.rotation.x=j*Math.PI/2;
          this.box(blade,0,.57,0,.065,1.14,.07,wood);this.box(blade,0,.76,.13,.055,.68,.23,c);
        }break;
      }
      case 'turkey':
        this.box(g,0,.25,0,.65,.48,.6,wood);
        for(const x of [-.28,.28])for(const z of [-.25,.25])this.stem(g,x,.45,z,x*1.6,1.24,z*1.6,.026,linen);
        this.oval(g,0,1.9,0,.88,1.11,.88,c);
        this.disc(g,0,1.96,0,.889,.886,.16,brass);break;
      case 'mexico':{
        const sun=this.spinner=this.group(g);sun.position.y=1.4;
        this.box(g,0,.45,0,.18,.9,.2,wood);
        this.disc(sun,0,0,0,.68,.68,.14,c,16).rotation.z=Math.PI/2;
        for(let j=0;j<12;j++){
          const ray=this.group(sun);ray.rotation.x=j*Math.PI/6;
          this.mesh(ray,new this.T.ConeGeometry(.13,.39,4),brass,0,.83);
        }break;
      }
      case 'united-kingdom':
        this.box(g,0,1.06,0,.87,2.12,.86,wood);
        this.disc(g,-.48,1.74,0,.36,.36,.07,linen).rotation.z=Math.PI/2;
        this.spinner=this.group(g);this.spinner.position.set(-.54,1.74,0);
        this.box(this.spinner,0,.12,0,.035,.24,.035,iron);
        this.box(this.spinner,-.024,0,.09,.025,.04,.19,iron);
        this.disc(g,0,2.45,0,.035,.67,.66,iron,4);break;
      case 'spain':{
        this.oval(g,0,.45,0,.78,.28,.32,c);this.oval(g,.75,.48,0,.36,.25,.28,c);
        this.stem(g,-.58,.43,0,-1.24,.27,-.28,.12,c);
        for(const z of [-1,1]){
          this.oval(g,.88,.57,z*.23,.065,.07,.045,iron);
          for(const x of [-.45,.44])this.stem(g,x,.32,z*.16,x+.12,.12,z*.51,.08,c);
        }
        for(let j=0;j<5;j++)this.disc(g,-.52+j*.23,.71,0,.085,.075,.05,j%2?brass:'#cf6f58',5);
        break;
      }
      case 'morocco':case 'new-zealand': {
        const flags=this.course.slug==='morocco'?4:1;
        for(const x of [-1.35,1.35])this.box(g,x,1.17,0,.10,2.34,.1,wood);
        this.stem(g,-1.35,2.28,0,1.35,2.28,0,.026,linen);
        this.spinner=this.group(g);this.spinner.position.y=2.25;
        for(let j=0;j<flags;j++){
          const x=flags===1?0:-.93+j*.61;
          this.box(this.spinner,x,-.54,0,flags===1?1.68:.51,1.08,.047,[c,'#ddaa57','#689c98','#9475a7'][j]);
          this.box(this.spinner,x,-.9,-.034,flags===1?1.55:.46,.075,.021,linen);
        }break;
      }
      case 'norway':
        this.disc(g,0,.71,0,.4,.63,1.42,linen);this.disc(g,0,1.56,0,.44,.44,.32,'#b75049');
        this.spinner=this.group(g);this.spinner.position.y=1.88;
        this.disc(this.spinner,0,0,0,.28,.31,.35,brass);
        this.oval(this.spinner,-.27,0,0,.13,.13,.14,'#fff0ad').material.emissive.set('#ffca67');
        this.disc(g,0,2.17,0,.09,.45,.23,iron);break;
      case 'thailand':this.petals(g);g.scale.setScalar(2.2);break;
    }
  }
  reset(){
    this.lastAngle=undefined;this.angle=this.amount=this.reveal=0;this.carrying=this.holdingAir=false;
    this.cargo.visible=false;
    this.ending.position.y=this.endingY;
    this.course.stations.forEach(({motion},i)=>{
      const m=this.moving[i];m.position.set(0,motion==='take'?.25:0,0);m.rotation.set(0,0,0);m.scale.set(1,1,1);
      m.visible=motion!=='deliver';
    });
  }
  tick(i:number,dt:number,landed:boolean,prev:Vec):'idle'|'work'|'advance'{
    const s=this.home.a.s,p=s.position,q=this.toys.points[i],kind=this.course.stations[i].motion;
    const dx=p[0]-q[0],dz=p[2]-q[2],dist=Math.hypot(dx,dz);
    const near=dist<1.35 && Math.abs(p[1]-q[1])<1.15 && s.grounded && !s.swimming;
    const m=this.moving[i];
    let worked=false,done=false;
    if(!s.grounded && dist<2 && p[1]>q[1]+.22)this.holdingAir=true;
    switch(kind){
      case 'take':if(near){this.carrying=true;m.visible=false;done=true;}break;
      case 'deliver':if(near && this.carrying){m.visible=true;m.position.y=.37;this.carrying=false;done=true;}break;
      case 'stamp':
        if(near && s.spread>.45){
          this.amount=Math.min(1,this.amount+dt*s.spread);worked=true;done=this.amount===1;
          m.scale.y=1-this.amount*.62;m.rotation.y=this.amount*.35;
        }break;
      case 'jump':
        done=landed && near && this.holdingAir;
        if(landed)this.holdingAir=false;
        if(done){m.scale.y=.48;this.note(i);}
        break;
      case 'turn':
        if(dist>.55 && dist<2.65 && s.grounded && Math.abs(p[1]-q[1])<1.3){
          const a=Math.atan2(dz,dx);
          if(this.lastAngle!==undefined && Math.hypot(p[0]-prev[0],p[2]-prev[2])<1){
            const delta=a-this.lastAngle;
            this.angle+=Math.atan2(Math.sin(delta),Math.cos(delta));
            this.amount=Math.min(1,Math.abs(this.angle)/(Math.PI*1.85));
            m.rotation.y=-this.angle;worked=Math.abs(delta)>.001;done=this.amount===1;
          }
          this.lastAngle=a;
        }else this.lastAngle=undefined;
        break;
      case 'push':{
        const offset=this.amount*3.4, gap=offset-dx;
        if(s.grounded && !s.swimming && gap>=-.2 && gap<=1.32 && Math.abs(dz)<.87 && Math.abs(p[1]-q[1]-m.position.y)<1.2){
          const advance=Math.min(.35,Math.max(0,p[0]-prev[0]));
          this.amount=Math.min(1,this.amount+advance/3.4);worked=advance>.001;done=this.amount===1;
          m.position.set(this.amount*3.4,(this.railEnds[i][1]-q[1])*this.amount,0);
        }break;
      }
    }
    this.cargo.visible=this.carrying;
    if(this.carrying)this.cargo.position.set(p[0],p[1]+1.05+.06*Math.sin(this.home.a.time*4),p[2]);
    if(!done)return worked?'work':'idle';
    this.angle=this.amount=0;this.lastAngle=undefined;this.holdingAir=false;return 'advance';
  }
  private note(i:number){
    try{
      const a=this.audio??=new AudioContext();void a.resume().catch(()=>{});
      const tone=a.createOscillator(),gain=a.createGain();
      tone.frequency.value=[330,392,440,494,587][i%5];tone.type=this.course.slug==='indonesia'?'triangle':'sine';
      gain.gain.setValueAtTime(.07,a.currentTime);gain.gain.exponentialRampToValueAtTime(.001,a.currentTime+.6);
      tone.connect(gain);gain.connect(output(a,'effects'));tone.start();tone.stop(a.currentTime+.62);
    }catch{/* The pad and the score also show each successful landing. */}
  }
  animate(step:number,done:boolean,dt:number){
    if(done){
      this.reveal+=dt;
      const t=this.reveal,g=this.ending,slug=this.course.slug;
      if(this.spinner){
        if(['greece','uae','mexico','united-kingdom'].includes(slug))this.spinner.rotation.x=-t*(slug==='united-kingdom'?.48:2.2);
        else if(slug==='norway')this.spinner.rotation.y=t*1.7;
        else this.spinner.rotation.x=Math.sin(t*4)*.16;
      }
      if(slug==='turkey')g.position.y=this.endingY+Math.min(3.8,t*.9);
      if(slug==='italy'||slug==='thailand')g.rotation.z=Math.sin(t*2.2)*.08;
    }else{
      const kind=this.course.stations[step].motion;
      if(kind==='take')this.moving[step].position.y=.43+.12*Math.sin(this.home.a.time*3.6);
    }
  }
  dispose(){void this.audio?.close();}
}
