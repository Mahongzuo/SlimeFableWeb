import * as T from 'three';
import {baseLook,type PersonLook} from '../../../../content/people/types';
import {createPersonModel} from '../../people/model';
import {Stroll,type Lane} from '../glass/stroll';
import {deck} from './market-kit';
import {surface} from '../../../art/living/finish';

const pi=Math.PI;
const looks:Partial<PersonLook>[]=[
  {dress:'work-coat',cloth:0x518262,cap:'straw',beard:'short'},
  {dress:'chef-coat',cloth:0xfce8be,hair:'bun',presentation:'feminine'},
  {dress:'dress',cloth:0x378585,cap:'straw',hair:'braids',presentation:'feminine'},
  {dress:'jacket',cloth:0x335573,hair:'curls',accessory:'scarf'},
  {dress:'shawl',cloth:0xcc6562,hair:'waves',cap:'flowers',presentation:'feminine'},
  {dress:'work-coat',cloth:0xbd7c37,hairColor:0x664a39,accessory:'glasses'},
];
const walks:Lane[]=[
  [399,deck,5.75,407,5.75,pi,'view'],[412,deck,6,421,6,pi,'view'],
  [398,deck,19.55,408,19.55,0,'flowers'],[411,deck,19.37,419,19.37,0,'view'],
  [395,deck,10,395,18,pi/2,'view'],[416,deck,16,416,9,pi/2,'view'],
  [394,deck,-8,401, -8,pi,'view'],[409,deck,-8,419,-8,pi,'view'],
  [391,deck,-17,400,-17,0,'flowers'],[411,deck,-17,421,-17,0,'view'],
  [398,deck,-28.5,411,-28.5,0,'view'],[400,deck,28.4,415,28.4,pi,'view'],
  [399,deck,13,399,13,.3,'chat'],[399.5,deck,14.6,399.5,14.6,pi+.3,'chat'],
];

export function marketCrowd(root:T.Group,shops:readonly (readonly number[])[]){
  // Keep the reflected lamplight local to this crowd, away from shared NPC materials.
  const cloth=new T.MeshStandardMaterial({vertexColors:true,roughness:.86});
  const glow={value:0};
  cloth.customProgramCacheKey=()=>'east-quay-cloth';
  cloth.onBeforeCompile=shader=>{
    shader.uniforms.marketGlow=glow;
    shader.fragmentShader='uniform float marketGlow;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float fill=.64+.36*inverseTransformDirection(normal,viewMatrix).y;
      outgoingLight+=marketGlow*fill*diffuseColor.rgb*vec3(.32,.187,.095);
      #include <opaque_fragment>`);
  };
  surface(cloth,'weave',1.1);
  const vendors:Lane[]=shops.map(([x,z,a])=>[x,deck,z,x,z,a,'chat']);
  const actors=[...vendors,...walks].map((lane,i)=>{
    const style=shops[i]?.[3]??i%looks.length,look=looks[style];
    const person=createPersonModel({id:'quay-style-'+style,look:{...baseLook,...look}});
    person.group.name='person-quay-local-'+i;
    person.group.scale.setScalar(.96+(i%4)*.031);
    const mesh=person.group.getObjectByProperty('isSkinnedMesh',true) as T.SkinnedMesh;
    mesh.material=cloth;
    mesh.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),1.66);
    mesh.layers.set(1);mesh.frustumCulled=true;mesh.receiveShadow=true;
    person.group.userData.walkThrough=true;
    root.add(person.group);
    return {person,mesh,motion:new Stroll(lane,i)};
  });
  let last=0;
  return {
    update(x:number,z:number,t:number,q:number,night:number){
      glow.value=night;
      const dt=T.MathUtils.clamp(t-last,0,.1);last=t;
      actors.forEach(({person,mesh,motion:m},i)=>{
        const d=Math.hypot(m.x-x,m.z-z);
        person.group.visible=d<(q<.5?39:79);
        if(!person.group.visible)return;
        mesh.castShadow=d<36;
        m.advance(dt,x,deck,z,false);
        person.group.position.set(m.x,0,m.z);
        person.group.rotation.y=m.yaw;
        const phase=t+1.7*i;
        person.pose(m.state==='chat'?'talk':'idle',phase,false);
        const [hips,chest,head,ls,,,rs,re,,lt,lk,,rt,rk]=mesh.skeleton.bones;
        const speed=Math.min(1,m.speed/.8),step=Math.sin(m.stride),swing=.38*step*speed;
        lt.rotation.x=swing;rt.rotation.x=-swing;
        lk.rotation.x=.38*Math.max(0,-Math.cos(m.stride))*speed;
        rk.rotation.x=.38*Math.max(0,Math.cos(m.stride))*speed;
        hips.position.y-=.044*speed*step*step;
        chest.rotation.y+=.28*swing;head.rotation.y+=.17*Math.sin(phase*.75)*(1-speed);
        ls.rotation.x=-.74*swing;rs.rotation.x=.74*swing-1.48*m.wave;
        rs.rotation.z=-.1-m.wave*(.69+.22*Math.sin(phase*10));re.rotation.x=-1.1*m.wave;
      });
    },
    dispose(){for(const {person} of actors)person.dispose();cloth.dispose();},
  };
}
