import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {rng} from '../templates/random';
import {standSeats} from './sports-contact';
import type {Court} from './sports-park';
import type {SportsMatch} from './sports-match';

// Small groups share a scarf colour. Each set of columns is one row, front first.
const rows=[
  [[-8,-7,0,1,2,9],[-2,-1,6,7,8],[-10,-9,3,10],[0,1,7],[-6,-5]],
  [[-10,-9,-8,-2,5,6],[-6,-5,1,2,10],[-9,-8,7,8],[-3,-2,3],[0,1]],
];
const coats=[0xfff1d4,0xf88b38,0xffcf4c,0xfaf2df,0xc88557];
const cream=0xfff4da,ink=0x302136,pink=0xff907d;

export function fanSeats(){
  const random=rng('east-stand');
  const seats:{x:number;y:number;z:number;side:number;column:number;row:number;
    species:number;scale:number;phase:number;flag:boolean;team:number}[]=[];
  for(const seat of standSeats()){
    const columns=rows[seat.side<0?0:1][seat.row];
    const i=columns.indexOf(seat.column);
    if(i===-1)continue;
    const species=(seats.length+seat.row)%coats.length;
    seats.push({...seat,species,scale:random.range(.83,1.07),phase:random.range(0,Math.PI*2),
      flag:i===0&&seat.row<4,team:seat.side<0?0:1});
  }
  return seats;
}

// Build seated silhouettes once per match. Heads, paws and pennants can move
// independently without a skeleton or a material per spectator.
function shape(build:(oval:(color:number,x:number,y:number,z:number,rx:number,ry:number,rz:number,tilt?:number)=>void)=>void){
  const parts:T.BufferGeometry[]=[];
  build((color,x,y,z,rx,ry,rz,tilt=0)=>{
    const geo=new T.SphereGeometry(1,rx>.12?12:8,rx>.12?8:5);
    geo.scale(rx,ry,rz).rotateZ(tilt).translate(x,y,z);
    const c=new T.Color(color),rgb=new Float32Array(geo.attributes.position.count*3);
    for(let j=0;j<rgb.length;j+=3)c.toArray(rgb,j);
    geo.setAttribute('color',new T.BufferAttribute(rgb,3));parts.push(geo);
  });
  const geo=mergeGeometries(parts);
  parts.forEach(p=>p.dispose());return geo;
}

function animalHead(id:number){
  const fur=coats[id],bunny=id===0,fox=id===1,chick=id===2,panda=id===3;
  return shape(oval=>{
    oval(fur,0,0,0,.273,.223,.224);
    for(const side of [-1,1]){
      if(bunny){
        oval(fur,side*.12,.263,0,.07,.185,.059,-side*.22);
        oval(pink,side*.124,.283,.033,.039,.137,.034,-side*.22);
      }else if(fox){
        oval(fur,side*.169,.174,0,.087,.159,.073,-side*.44);
        oval(ink,side*.181,.219,.038,.046,.091,.04,-side*.44);
        oval(cream,side*.118,-.088,.119,.146,.091,.084,side*.28);
      }else if(chick){
        oval(0xff9c35,side*.036,.22,0,.033,.075,.03,-side*.48);
      }else{
        oval(panda?ink:fur,side*.192,.152,0,.094,.093,.066);
        if(!panda)oval(0x864733,side*.2,.164,.035,.06,.059,.04);
      }
      if(panda)oval(0x392e3b,side*.111,.001,.181,.078,.092,.04,side*.54);
      oval(ink,side*.105,.006,.207,.028,.038,.022);
      oval(0xffffff,side*.106-.007,.019,.227,.009,.011,.008);
      oval(pink,side*.167,-.053,.171,.039,.021,.016);
    }
    if(chick)oval(0xff7b26,0,-.047,.22,.074,.032,.049);
    else{
      oval(cream,0,-.065,.197,.097,.062,.045);
      oval(ink,0,-.044,.24,.032,.021,.013);
    }
  });
}

const white=0xffffff;
function pennant(){
  const pole=shape(oval=>oval(0xfff8d6,0,.234,0,.014,.31,.014));
  const cloth=new T.BufferGeometry();
  cloth.setAttribute('position',new T.Float32BufferAttribute([
    0,.32,0, .15,.364,.04, .33,.425,0, .15,.481,.04, 0,.525,0,
  ],3));
  cloth.setIndex([0,1,3,0,3,4,1,2,3]);
  cloth.computeVertexNormals();
  cloth.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(15).fill(1),3));
  cloth.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(10),2));
  const geo=mergeGeometries([pole,cloth]);pole.dispose();cloth.dispose();return geo;
}

export class FootballFans {
  readonly root=new T.Group();
  private readonly seats=fanSeats();
  private readonly material=new T.MeshStandardMaterial({vertexColors:true,roughness:.86});
  private readonly meshes:T.InstancedMesh[]=[];
  private batch(name:string,geo:T.BufferGeometry,count:number){
    const mesh=new T.InstancedMesh(geo,this.material,count);
    mesh.name=name;mesh.receiveShadow=true;mesh.layers.set(1);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.root.add(mesh);this.meshes.push(mesh);return mesh;
  }
  private readonly heads=coats.map((_,id)=>this.batch('fan-head-'+id,animalHead(id),
    this.seats.filter(f=>f.species===id).length));
  private readonly bodies=this.batch('fan-body',shape(oval=>{
    oval(white,0,.166,0,.183,.176,.155);
    for(const side of [-1,1])oval(white,side*.111,.06,.151,.078,.063,.109);
  }),this.seats.length);
  private readonly scarves=this.batch('fan-scarf',shape(oval=>{
    oval(white,0,.299,.007,.199,.054,.18);
    oval(white,.098,.207,.156,.047,.11,.035,.26);
  }),this.seats.length);
  private readonly paws=this.batch('fan-paws',shape(oval=>oval(white,0,.083,0,.057,.126,.066)),this.seats.length*2);
  private readonly flags=this.batch('fan-flag',pennant(),this.seats.filter(f=>f.flag).length);
  private readonly temp=new T.Object3D();
  private readonly slots=coats.map(()=>0);
  private clock=0;
  private points=0;
  private cheerAt=-10;
  constructor(court:Pick<Court,'x'|'y'|'z'>){
    this.root.name='football-fans';this.root.position.set(court.x,court.y,court.z);
    let flag=0;
    this.seats.forEach((seat,i)=>{
      const fur=new T.Color(coats[seat.species]),team=new T.Color(seat.team?0xff592d:0x00c2d2);
      this.bodies.setColorAt(i,fur);this.scarves.setColorAt(i,team);
      this.paws.setColorAt(2*i,fur);this.paws.setColorAt(2*i+1,fur);
      if(seat.flag)this.flags.setColorAt(flag++,team);
    });
  }

  update(dt:number,match:Pick<SportsMatch,'score'|'ball'>){
    this.clock+=Math.min(dt,.1);
    const points=match.score[0]+match.score[1];
    if(points>this.points)this.cheerAt=this.clock;
    this.points=points;
    this.slots.fill(0);
    const o=this.temp,t=this.clock;
    let flag=0;
    this.seats.forEach(({x,y,z,phase,scale,species,flag:hasFlag},i)=>{
      const age=t-this.cheerAt-.23*phase/(2*Math.PI);
      const wave=age>0&&age<1.7?Math.sin(age*Math.PI/1.7):0;
      const bounce=wave*Math.abs(Math.sin(age*6.6));
      const yaw=T.MathUtils.clamp(Math.atan2(match.ball.x-x,Math.max(1,match.ball.z-z)), -1.08,1.08);
      const base=y+.19*bounce;
      o.scale.setScalar(scale);o.rotation.set(0,0,0);
      o.position.set(x,base,z+.056);o.updateMatrix();
      this.bodies.setMatrixAt(i,o.matrix);this.scarves.setMatrixAt(i,o.matrix);
      o.rotation.set(-.035,yaw,.055*Math.sin(1.9*t+phase)+.12*wave*Math.sin(age*8),'YXZ');
      o.position.y=base+(.514+.009*Math.sin(t*2.3+phase))*scale;
      o.updateMatrix();this.heads[species].setMatrixAt(this.slots[species]++,o.matrix);
      for(let hand=0;hand<2;hand++){
        const sign=hand?1:-1;
        const lift=wave*(.71+.29*Math.sin(age*14+sign));
        const angle=(hand&&hasFlag?1.25:1.86)+.12*Math.sin(t*2+phase)-.98*lift;
        // Rotate around a fixed shoulder and carry the pennant at the wrist.
        o.position.set(x+sign*.132*scale,base+.205*scale,z+.123*scale);
        o.rotation.set(0,0,-sign*angle);
        o.updateMatrix();this.paws.setMatrixAt(i*2+hand,o.matrix);
        if(hand&&hasFlag){
          o.translateY(.15*scale);
          o.rotation.z=-.44-.2*Math.sin(t*2+phase)-.34*wave*Math.sin(age*14);
          o.updateMatrix();this.flags.setMatrixAt(flag++,o.matrix);
        }
      }
    });
    for(const mesh of this.meshes){
      mesh.instanceMatrix.needsUpdate=true;
      if(!mesh.boundingSphere){mesh.computeBoundingSphere();mesh.boundingSphere!.radius+=1;}
    }
  }
  dispose(){
    this.root.removeFromParent();
    for(const mesh of this.meshes){mesh.dispose();mesh.geometry.dispose();}
    this.material.dispose();this.root.clear();
  }
}
