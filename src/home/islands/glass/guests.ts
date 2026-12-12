import * as T from 'three';
import {surface} from '../../../art/living/finish';
import {baseLook,type PersonLook} from '../../../../content/people/types';
import {createPersonModel} from '../../people/model';
import type {Build} from './build';
import {promenades,Stroll} from './stroll';
import {Crowd,roster,staff,supplement} from './holiday/people';
import {palace} from './sites';
import {cues} from './signals';

// CP03 has no object names. Recognise the three Promenade topologies by the
// first coat ring as well as vertex count (art/palace/palace.py). Only the
// original figure geometry is reused; the building stays in static batches.
export function bindPromenade(geo:T.BufferGeometry){
  const p=geo.getAttribute('position'),dress=p.count===1180||p.count===1220;
  if(!dress&&p.count!==900)return false;
  if(Math.abs(p.getX(0)-(dress?.53:.208))>.0001||Math.abs(p.getY(0)-(dress?.035:.64))>.0001)return false;
  const index=new Uint16Array(4*p.count),weight=new Float32Array(4*p.count);
  const bind=(start:number,count:number,joint:number)=>{
    for(let i=start;i<start+count;i++){index[i*4]=joint;weight[i*4]=1;}
  };
  // Contiguous primitive runs from the bake. Keep hats, cuffs, parasol and
  // pleats rigid on their respective joints. Straighten the baked half-step.
  const coat=dress?144:40,face=coat+232;
  bind(0,p.count,1);
  bind(face,140,2);bind(face+156,60,2);
  for(let side=0;side<2;side++){
    const leg=coat+116*side,arm=side?3:6,details=face+216+side*114;
    bind(leg,52,side?9:12);
    for(let i=leg;i<leg+52;i++)p.setZ(i,p.getZ(i)-(side?1:-1)*.115*T.MathUtils.clamp((.84-p.getY(i))/.775,0,1));
    bind(leg+52,12,arm);bind(leg+64,52,arm+1);
    bind(details,90,2);bind(details+90,14,arm+1);
  }
  if(dress){
    bind(0,120,0);bind(820,64,2);
    bind(908,40,6);bind(988,40,3);bind(1068,112,0);
    if(p.count===1220)bind(1180,40,4);
  }else bind(716,24,2);
  geo.setAttribute('skinIndex',new T.BufferAttribute(index,4));
  geo.setAttribute('skinWeight',new T.BufferAttribute(weight,4));
  geo.computeVertexNormals();
  return true;
}

const outfits:Partial<PersonLook>[]=[
  {dress:'suit',cloth:0x344b63,beard:'moustache',accessory:'scarf'},
  {dress:'dress',cloth:0x287876,cap:'straw',accessory:'necklace',hair:'bun',presentation:'feminine'},
  {dress:'work-coat',cloth:0x376675,hair:'curls',accessory:'glasses'},
  {dress:'dress',cloth:0xba524e,accessory:'brooch',hair:'waves',cap:'flowers',presentation:'feminine'},
  {dress:'jacket',cloth:0xb78b52,hairColor:0x765039,cap:'traveller'},
  {dress:'dress',cloth:0x5b5183,accessory:'pendant',presentation:'feminine',hair:'braids'},
];

export function guests(b:Build,models:T.BufferGeometry[]=[]){
  const garden=b.id===palace,music=cues(b.ctx),lanes=roster(garden,promenades(b.id));
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.81,side:T.DoubleSide});
  surface(material,'weave',1.1);
  const actors=lanes.map((lane,i)=>{
    const role=i<(garden?3:6)?staff[i+(garden?0:3)]:!garden&&i>=23?{dress:'sports-kit' as const,cap:'none' as const,cloth:i%2?0x226275:0xb24d41}:i%5===0?supplement[Math.floor(i/5)%6]:undefined;
    const model=!role&&models.length?models[i%models.length]:undefined;
    const outfit=model?0:i%outfits.length;
    const person=createPersonModel({id:'holiday-'+b.id+i,look:{...baseLook,...outfits[outfit],...role,height:1.77}});
    const root=person.group;
    root.name='person-guest-'+i;root.userData.walkThrough=true;
    const mesh=root.getObjectByProperty('isSkinnedMesh',true) as T.SkinnedMesh;
    const bones=mesh.skeleton.bones;
    if(model){
      mesh.geometry=model;mesh.morphTargetInfluences=undefined;mesh.morphTargetDictionary=undefined;
      // The palace costumes have lower shoulders and sleeves than the
      // shared bind pose. Pivot around the physical seam, not the collar.
      for(const s of [-1,1]){
        const j=s>0?3:6;
        bones[j].position.set(.18*s,.28,0);
        bones[j+1].position.set(.07*s,-.33,.02);
      }
      mesh.updateMatrixWorld(true);mesh.skeleton.calculateInverses();
    }
    mesh.material=material;mesh.receiveShadow=true;
    mesh.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),1.7);
    mesh.frustumCulled=true;
    root.scale.setScalar(.94+.13*((i*.47)%1));
    root.visible=false;b.root.add(root);
    const motion=new Stroll(lane,i);
    root.userData.motion=motion;
    const parasol=model?.getAttribute('position').count===1220;
    return {motion,person,mesh,bones,parasol,baked:!!model,look:0,talk:0};
  });
  const company=new Crowd(b,actors);
  let last=NaN;
  b.animate.push(t=>{
    const dt=Number.isFinite(last)?T.MathUtils.clamp(t-last,0,.1):0;
    last=t;
    const [px,py,pz]=b.viewer;
    const eye=b.ctx.camera?.position;
    const ex=eye?eye.x-b.root.position.x:px,ez=eye?eye.z-b.root.position.z:pz;
    const blend=1-Math.exp(-6*dt);
    company.begin(t,ex,ez);
    for(let i=0;i<actors.length;i++){
      const a=actors[i],{motion:m,person,mesh,bones,parasol}=a;
      const y=m.lane[1],d=Math.hypot(ex-m.x,ez-m.z);
      person.group.visible=d<(b.ctx.U.uGrassDensity.value<.45?49:82);
      if(!company.advance(i,dt,t,px,py-b.root.position.y,pz,music.show>0)||!person.group.visible)continue;
      mesh.castShadow=d<32;
      const phase=t+i*1.791,step=Math.sin(m.stride),stride=Math.min(1,m.speed/.8);
      const [hips,chest,head,ls,le,,rs,re,,lt,lk,,rt,rk]=bones;
      person.pose(m.state==='chat'?'talk':'idle',phase,false);
      const sweep=.36*stride*step;
      lt.rotation.x=sweep;rt.rotation.x=-sweep;
      if(!a.baked){
        lk.rotation.x=.38*Math.max(0,-Math.cos(m.stride))*stride;
        rk.rotation.x=.38*Math.max(0,Math.cos(m.stride))*stride;
      }
      hips.position.y-=.047*stride*step*step;
      hips.rotation.y=-sweep*.12;chest.rotation.y=sweep*.3;
      ls.rotation.x=parasol?-.035+.034*Math.sin(phase):-.75*sweep;
      le.rotation.x=parasol?-.03:a.baked?0:-.13;
      if(parasol)ls.rotation.z=.018;
      const chat=m.state==='chat',watch=m.state==='watch'||m.state==='greet';
      a.talk+=((chat?.54+.43*Math.sin(phase*1.62):m.state==='sea'?.32:0)-a.talk)*blend;
      a.look+=((watch?.41:m.state==='flowers'?.28:m.state==='listen'?-.12:0)-a.look)*blend;
      chest.rotation.x+=a.look*.29;
      head.rotation.x=a.look+.09*a.talk*Math.sin(phase*4);
      head.rotation.y+=.24*Math.sin(phase*.85)*(1-stride)*(watch?0:1);
      rs.rotation.x=.75*sweep-.53*a.talk-m.wave*1.48;
      rs.rotation.z=-.09-m.wave*(.66+.24*Math.sin(phase*10));
      re.rotation.x=-(a.baked?.48:1.16)*(m.wave+a.talk);
      company.pose(i,t);
    }
  });
  b.cleanup.push(()=>{
    for(const a of actors)a.person.dispose();
    for(const g of models)g.dispose();
    material.dispose();
  });
}
