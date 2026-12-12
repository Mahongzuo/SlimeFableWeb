import { pondCarp } from '../../art/living/courtyard';
import type { ClassicCourse, XZ } from '../core/classic';
import type { Vec } from '../../slime/types';
import type { DistrictHome } from './home';
import { CityScenery } from './city-scenery';

export class ClassicToys {
  art: CityScenery;
  points: Vec[];
  nodes: any[];
  entrance: any;
  marker: any;
  private marked=-1;
  ornaments: any[] = [];
  finale: any;
  private T: any;
  constructor(private home: DistrictHome, readonly course: ClassicCourse) {
    this.art = new CityScenery(home);
    this.T = home.a.ctx.THREE;
    this.points = course.targets.map(offset => this.spot(offset));
    this.nodes = this.points.map(p => this.group(p));
    this.entrance = this.group(this.spot([0,0]));
    this.fitRing(this.ring(this.entrance,1.8,'#f8bb53',.055),this.entrance.position);
    this.marker = this.group(this.points[0]);
    this.ring(this.marker,1.12,'#fff09d',.045);
    this.finale = this.group(this.points.at(-1)!);
    this.finale.visible = false;
    this.build();
  }
  spot([dx,dz]: XZ): Vec {
    const [ox,oz] = this.course.origin, x=ox+dx,z=oz+dz,t=this.home.t;
    const land=t.height(x,z),wet=t.water(x,z);
    const y=wet!==undefined && wet>land ? wet : t.top(x,z,land,2);
    return [x,y,z];
  }
  private group(p:Vec) {
    const node = new this.T.Group();
    this.art.root.add(node);
    node.position.set(...p);
    return node;
  }
  private oval(parent:any,x:number,y:number,z:number,w:number,h:number,d:number,color:string) {
    const m=this.art.mesh(new this.T.SphereGeometry(1,14,10),color,parent);
    m.position.set(x,y,z); m.scale.set(w,h,d);
    return m;
  }
  private ring(parent:any,r:number,color:string,thickness=.085) {
    const m=this.art.mesh(new this.T.TorusGeometry(r,thickness,8,36),color,parent);
    m.rotation.x=Math.PI/2; m.position.y=.13;
    return m;
  }
  private fitRing(mesh:any,p:{x:number;y:number;z:number}){
    const t=this.home.t,surface=(x:number,z:number)=>Math.max(t.height(x,z),t.water(x,z)??-Infinity);
    const g=mesh.geometry;
    if(!mesh.userData.levels){
      g.rotateX(Math.PI/2);mesh.rotation.x=0;
      mesh.userData.levels=g.attributes.position.array.slice();
    }
    const baseline=mesh.userData.levels,a=g.attributes.position,center=surface(p.x,p.z);
    for(let i=0;i<a.count;i++){
      const x=p.x+a.getX(i),z=p.z+a.getZ(i);
      a.setY(i,baseline[3*i+1]+surface(x,z)-center);
    }
    a.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
  }
  mark(index:number,clock:number){
    this.marker.position.set(...this.points[index]);
    if(this.marked!==index){
      this.fitRing(this.marker.children[0],this.marker.position);
      this.marked=index;
    }
    this.marker.position.y+=.11+.06*Math.sin(clock*5);
  }
  private flower(parent:any,color:string) {
    for(let i=0;i<6;i++) {
      const a=i*Math.PI/3;
      this.oval(parent,.29*Math.cos(a),.23,.29*Math.sin(a),.42,.15,.23,color).rotation.y=-a;
    }
    this.oval(parent,0,.29,0,.21,.16,.21,'#ffcc52');
  }
  private build() {
    const n=this.nodes;
    switch(this.course.slug) {
      case 'japan': {
        this.flower(n[0],'#ff83a5');
        for(const [dx,dz] of [[5,-1],[9,1]]){
          const leaf=this.group(this.spot([dx,dz]));
          this.oval(leaf,0,.09,0,1.1,.09,.75,'#599f66');
        }
        for(let i=0;i<6;i++){
          const a=i*Math.PI/3,fish=new this.T.Group();n[3].add(fish);
          fish.position.set(1.4*Math.cos(a),-.04,1.4*Math.sin(a));
          fish.rotation.y=-a-Math.PI/2;
          pondCarp(fish,this.T,i);
          this.ornaments.push(fish);
        }
        break;
      }
      case 'egypt': {
        for(let i=0;i<2;i++){
          const [x,y,z]=this.points[i];
          for(const side of [-1,1]) this.art.box('mould jamb',[x,y+.48,z+side*1.55],[.65,.96,.18],'#975f35');
          this.art.box('low mould',[x,y+.69,z],[.66,.48,2.92],'#b5824b');
        }
        this.fitRing(this.ring(n[2],1.25,'#b17b44'),n[2].position);
        const cat=this.finale;
        cat.rotation.y=-Math.PI/2;
        this.oval(cat,0,.35,0,.92,.48,.78,'#e2b67b');
        for(const s of [-1,1]){
          const ear=this.art.mesh(new this.T.ConeGeometry(.31,.65,3),'#cb975e',cat);
          ear.position.set(s*.56,.78,0);
          this.oval(cat,s*.28,.49,.69,.09,.09,.055,'#684630');
          for(const dy of [-.06,.07]){
            const whisker=this.art.box('whisker',[s*.58,.39+dy,.56],[.36,.027,.035],'#967044',false,cat);
            whisker.rotation.z=s*dy;
          }
        }
        this.oval(cat,0,.37,.76,.075,.052,.048,'#a67351');
        // The unfinished sample stands beside the first mould.
        const sample=this.group(this.spot([2,-3]));
        this.oval(sample,0,.25,0,.85,.34,.7,'#cc995d');
        const ear=this.art.mesh(new this.T.ConeGeometry(.26,.55,3),'#cb975e',sample);
        ear.position.set(-.46,.61,0);
        break;
      }
      case 'iceland': {
        for(const node of n){
          this.fitRing(this.ring(node,1.28,'#83d9e9'),node.position);
          this.ornaments.push(this.oval(node,0,.12,0,.67,.3,.67,'#89ebf2'));
        }
        for(let i=0;i<4;i++){
          const arc=this.art.mesh(new this.T.TorusGeometry(1.7+i*.12,.07,5,32,Math.PI),['#b486e8','#72ccd4','#f6cf73','#f19189'][i],this.finale);
          arc.position.y=.35;
        }
        break;
      }
      case 'brazil': {
        for(const side of [-1,1]){
          const [x,y,z]=this.spot([-.9,side*3.15]);
          this.art.box('goal upright',[x,y+1.2,z],[.14,2.4,.14],'#e8dfbe');
          const flag=this.art.box('pennant',[x,y+2.28,z+side*.37],[.09,.45,.6],'#fa8146',false);
          this.ornaments.push(flag);
          const [u,h,v]=this.spot([7,side*3]);
          this.art.box('return flag',[u,h+.52,v],[.09,1.04,.09],'#b48b57',false);
          this.art.box('cloth',[u,h+.88,v+.24],[.08,.28,.42],'#ffd655',false);
        }
        const [x,y,z]=this.spot([-.9,0]);
        this.art.box('goal crossbar',[x,y+2.47,z],[.14,.14,6.45],'#e8dfbe');
        for(let j=-3;j<=3;j++)this.art.box('goal net',[x-.45,y+1.1,z+j*.86],[.022,2.12,.022],'#d6c4a0',false);
        for(let j=1;j<=3;j++)this.art.box('goal net cord',[x-.48,y+j*.55,z],[.022,.022,5.16],'#d6c4a0',false);
        this.oval(n[1],0,.36,0,.37,.36,.37,'#a56f37');
        this.oval(n[1],.25,.52,.13,.07,.06,.07,'#503b2c');
        break;
      }
      case 'usa': {
        for(const node of n.slice(0,2))
          for(const d of [-1,1])this.oval(node,0,.23,d*1.65,.32,.53,.32,'#ff9656');
        for(let i=0;i<12;i++){
          const q=this.group(this.spot([3+i*.9,-8-i*.36]));
          this.ornaments.push(this.oval(q,0,.045,(i%3-1)*.32,.21,.045,.08,'#c8edef'));
        }
        this.fitRing(this.ring(n[2],1.25,'#d0ab70'),n[2].position);
        this.oval(this.finale,0,.1,0,.85,.08,.68,'#578983');
        break;
      }
      case 'india': {
        for(const node of n){
          this.oval(node,0,.07,0,1.05,.12,1.05,'#629e70');
          this.flower(node,'#f5a6b3');
          const spray=this.oval(node,0,.8,0,.15,.8,.15,'#9ce7e8');
          spray.visible=false;this.ornaments.push(spray);
        }
        break;
      }
      case 'australia': {
        for(const [i,node] of n.entries()){
          for(let j=-2;j<=2;j++){
            const rib=this.oval(node,j*.28,.16,Math.abs(j)*.07,.21,.15,.86-Math.abs(j)*.13,['#f5a182','#8ed0ce','#c3a4df'][i]);
            rib.rotation.y=j*.19;
          }
          const rim=this.ring(node,.98,['#ef9570','#64bfb9','#ae8dcd'][i],.042);
          rim.visible=false;this.ornaments.push(rim);
        }
        break;
      }
      case 'kenya': {
        this.oval(n[0],0,.2,0,1.18,.28,1.05,'#bf704a');
        this.ring(n[0],.82,'#e3ad66');
        for(const h of [.13,.23,.33]){
          const pleat=this.ring(n[0],.91,'#8a573e',.035);pleat.position.y=h;
        }
        const basket=n[1];
        this.art.box('basket floor',[0,.14,0],[1.5,.28,1.4],'#a86e42',false,basket);
        for(const s of [-1,1]){
          this.art.box('basket rail',[0,.38,s*.64],[1.5,.35,.12],'#c59157',false,basket);
          for(const x of [-.63,.63])this.art.box('basket rope',[x,1.45,s*.58],[.055,1.85,.055],'#ac895e',false,basket);
        }
        const envelope=this.oval(basket,0,2.8,0,1.65,1.95,1.65,'#ec8d47');
        const stripe=this.art.mesh(new this.T.SphereGeometry(1.012,18,4,0,Math.PI*2,1.14,.29),'#f2c870',envelope);
        stripe.name='balloon band';
        this.ornaments.push(envelope);
        break;
      }
    }
  }
}
