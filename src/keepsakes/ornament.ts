import type {Look} from './collection';
import type {MeshFrame,Vec} from '../slime/types';

/** Sample only the main fluid cluster, never a launched clone. The player's
 * optical ellipsoid can be shorter than the visible surface after a jump. */
export function crown(frame:MeshFrame,vertices:ArrayLike<number>,slots:ArrayLike<number>){
  const [x,y,z]=frame.centers[0], [rx,ry,rz]=frame.radii[0];
  let tip=y;
  const step=Math.max(1,Math.floor(frame.count/1200));
  for(let i=0;i<frame.count;i+=step){
    if(slots[i]!==0||vertices[i*3+1]<=tip)continue;
    const dx=(vertices[i*3]-x)/rx, dz=(vertices[i*3+2]-z)/rz;
    if(dx*dx+dz*dz<.88)tip=vertices[i*3+1];
  }
  return {tip:tip===y?y+ry:tip,radius:Math.max(.14,Math.min(.48,(rx+rz)*.5))};
}

/** All parts are generated locally. Matcaps keep their gradient in the actor
 * pass, which has no scene lights. No changes to the fluid materials. */
function build(T:any,id:Look){
  const group=new T.Group();
  group.name='island-wear-'+id;
  const honey=0xffbd48,cream=0xffefbd,leaf=0x238f76,red=0xd64640,blue=0x256694;
  const materials=new Map<number,any>();
  function part(geometry:any,color:number,x:number,y:number,z:number){
    if(!materials.has(color))materials.set(color,new T.MeshMatcapMaterial({color}));
    const mesh=new T.Mesh(geometry,materials.get(color));
    mesh.position.set(x,y,z);
    group.add(mesh);
    return mesh;
  }
  function oval(color:number,x:number,y:number,z:number,w:number,h:number,d:number){
    const obj=part(new T.SphereGeometry(1,14,9),color,x,y,z);
    obj.scale.set(w,h,d);return obj;
  }
  function ring(color:number,r:number,y:number,width:number){
    const m=part(new T.TorusGeometry(r,width,8,32),color,0,y,0);m.rotation.x=Math.PI/2;
    return m;
  }
  function star(color:number,x:number,y:number,z:number,r:number){
    const shape=new T.Shape();
    for(let i=0;i<10;i++){
      const a=Math.PI*i/5,rad=i%2?r*.54:r;
      shape[i?'lineTo':'moveTo'](Math.sin(a)*rad,Math.cos(a)*rad);
    }
    shape.closePath();
    return part(new T.ExtrudeGeometry(shape,{depth:r*.16,bevelThickness:r*.08,bevelSize:r*.07,bevelSegments:2}),color,x,y,z);
  }
  switch(id){
    case 'sunhat':
      // A short woven crown, a sea-green ribbon and a little daisy.
      oval(0xfbc568,0,0,0,.96,.085,.96);
      ring(cream,.925,.005,.041);
      part(new T.CylinderGeometry(.40,.56,.34,32),0xffda83,0,.19,0);
      ring(leaf,.54,.109,.058);
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3;
        oval(cream,.26+.106*Math.cos(a),.18+.106*Math.sin(a),.49,.084,.077,.05);
      }
      oval(0xff9238,.26,.18,.54,.084,.084,.047);
      break;
    case 'clip':
      oval(leaf,-.12,.01,.01,.34,.11,.13).rotation.z=.32;
      star(honey,0,.09,.07,.29).rotation.z=-.2;
      oval(cream,0,.09,.14,.082,.082,.058);
      oval(red,.24,.01,.13,.092,.097,.085);
      break;
    case 'straw':
      oval(honey,0,0,0,1.16,.093,1.16);
      ring(cream,1.08,.015,.04);
      part(new T.CylinderGeometry(.53,.73,.39,26),0xffd779,0,.2,0);
      ring(leaf,.675,.138,.072);
      oval(cream,.37,.23,.57,.12,.23,.062).rotation.z=.32;
      oval(red,.48,.133,.528,.109,.1,.091);
      break;
    case 'scarf':
      ring(red,1.05,0,.145);
      ring(cream,1.107,.085,.055);
      oval(0xa72236,-.64,.01,.96,.23,.18,.17);
      oval(red,-.96,-.095,.99,.34,.106,.092).rotation.z=.32;
      oval(0xf66c46,-.9,.12,.998,.29,.09,.084).rotation.z=-.36;
      break;
    case 'band':
      ring(blue,.91,0,.129);
      ring(cream,.938,.074,.074);
      star(honey,0,.021,1.04,.2);
      oval(blue,.77,.12,-.74,.38,.114,.12).rotation.z=.47;
      oval(cream,.876,.02,-.74,.29,.08,.1).rotation.z=-.21;
      break;
    case 'amber':
      ring(leaf,.736,.016,.086);
      for(let i=0;i<10;i++){
        const x=.739*Math.sin(i*.62832),z=.739*Math.cos(i*.62832);
        oval(i%2?honey:0xff9a44,x,.116,z,.198,.19,.19);
        oval(cream,x*1.18,.189,z*1.18,.089,.09,.082);
      }
      break;
    case 'sky':
      ring(0x9ecaff,.81,.37,.033).rotation.y=.22;
      star(0xffeba1,0,.41,.81,.2);
      star(0xb3f7ff,.81,.21,.12,.105);
      star(0xe5c3ff,-.67,.47,-.384,.136);
      break;
    case 'trail':
      for(let i=0;i<8;i++)star([honey,0xff8b87,0x80e4bf][i%3],0,0,0,.19);
      break;
  }
  return group;
}

export class Ornament {
  private object:any;
  private selected?:Look;
  private path:Vec[]=[];
  constructor(private T:any){}
  private clear(){
    if(!this.object)return;
    this.object.removeFromParent();
    const mats=new Set<any>();
    for(const child of this.object.children){child.geometry.dispose();mats.add(child.material);}
    for(const mat of mats)mat.dispose();
    this.object=undefined;
    this.path=[];
  }
  update(id:Look|undefined,parent:any,renderer:any,offset:Vec,face:Vec,time:number,still:boolean){
    if(id!==this.selected){this.clear();this.selected=id;}
    if(!id)return;
    const frame:MeshFrame=renderer?.frame;
    if(!parent||!frame?.count||!frame.centers[0]||!frame.radii[0]){
      if(this.object)this.object.visible=false;
      return;
    }
    const obj=this.object??=build(this.T,id);
    if(obj.parent!==parent){parent.add(obj);this.path=[];}
    const attr=renderer.geometry.attributes;
    const {tip,radius:r}=crown(frame,attr.position.array,attr.cluster.array);
    const [x,y,z]=frame.centers[0];
    const yaw=Math.atan2(face[0],face[2]);
    const flat=frame.spread>.58;
    obj.visible=true;
    obj.rotation.set(0,yaw,0);
    obj.scale.setScalar(r);
    obj.position.set(x+offset[0],tip+offset[1],z+offset[2]);
    if(id==='clip'){
      obj.translateX(-r*.47);obj.translateZ(.34*r);
      obj.position.y-=(tip-y)*.064;
    }
    if(id==='band'||id==='scarf'||id==='amber'){
      const lift=id==='scarf'?-.38:id==='band'?.67:.83;
      obj.position.y=offset[1]+(flat?tip+.025:y+(tip-y)*lift);
      if(flat)obj.scale.y*=.42;
    }
    if(id==='sky'&&!still){
      obj.rotation.y+=time*.55;
      obj.position.y+=r*.07*Math.sin(time*2.5);
    }
    if(id==='trail'){
      const start:Vec=[x+offset[0],y+offset[1],z+offset[2]];
      const [a,b,c]=start,p=this.path[0],d=p?Math.hypot(p[0]-a,p[1]-b,p[2]-c):Infinity;
      if(d>3)this.path=[];
      if(d>.14)this.path=[start,...this.path].slice(0,12);
      obj.position.set(a,b,c);
      obj.rotation.y=0;
      obj.scale.setScalar(1);
      for(let i=0;i<obj.children.length;i++){
        const m=obj.children[i],q=this.path[i+3],angle=2.4*i+(still?0:time*.67);
        m.visible=!still||i<4;
        if(q&&Math.hypot(q[0]-a,q[2]-c)>r*1.05)m.position.set(q[0]-a,q[1]-b+.045,q[2]-c);
        else m.position.set(Math.sin(angle)*r*1.48,(.35+i*.16)*r,Math.cos(angle)*r*1.48);
        m.scale.setScalar(r*(1-i*.068));
        m.rotation.set(0,yaw,angle);
      }
    }
  }
}
