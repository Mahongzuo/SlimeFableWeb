// QA contact sheet, using the game's actual rigs and animation code.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {starterIds} from '../../src/life/companion-catalog';
import {companionAsset} from '../../src/home/pet-studio/behavior';
import {poseCompanion,capybaraDetails} from '../../src/home/pet-studio/pose';
import {ranchModelUrl,makeRanchAnimator} from '../../src/home/ranch-models';

const labels=['悠闲水豚','金毛犬','小鸡','小鸭','仓鼠','豚鼠','橘猫','垂耳兔','刺猬','虎皮鹦鹉'];
const poses=['idle','notice','walk','run','happy','sniff','eat','sit','sleep','stretch','swim','float'] as const;
const actions=['发呆','打招呼','散步','小跑','摸摸','嗅嗅','吃东西','坐下','打盹','伸懒腰','游泳','漂浮'];
const canvas=document.createElement('canvas');
canvas.width=1500;canvas.height=800;
const paper=canvas.getContext('2d')!;
const r=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
r.setSize(300,300);
const loader=new GLTFLoader();
async function actor(id:string,index:number){
  const {scene:model,animations}=await loader.loadAsync(ranchModelUrl(companionAsset(id),'glb'));
  const phase=index*.087;
  const rig=index===0?capybaraDetails(model,makeRanchAnimator(model,animations,new T.AnimationMixer(model),phase),phase)
    :poseCompanion(model,id.slice(6),phase);
  const scene=new T.Scene();scene.add(model);
  rig.update(0);
  const box=new T.Box3().setFromObject(model,true),size=box.getSize(new T.Vector3()),target=box.getCenter(new T.Vector3());
  const cam=new T.PerspectiveCamera(28,1,.01,30);
  scene.add(new T.HemisphereLight(0xfff6eb,0xffe5df,1.85));
  for(const [x,y,z,c,k] of [[-4,6,4,0xfff7ea,1.85],[3,4,-3,0xffe8bc,2.4],[4,2,2,0xd5edff,.6]]){
    const l=new T.DirectionalLight(c,k);l.position.set(x,y,z);scene.add(l);
  }
  return (n:number,t:number)=>{
    rig.setPose(poses[n]);rig.update(1/24);
    const turn=.49+.28*Math.sin(t*1.4+index*.4)+(n===2||n===3?.58:0);
    cam.position.copy(target).addScaledVector(new T.Vector3(Math.sin(turn),.185,Math.cos(turn)),Math.max(size.x,size.y,size.z)*2.57);
    cam.lookAt(target);cam.updateMatrixWorld();
    const ground=(1-new T.Vector3(target.x,box.min.y,target.z).project(cam).y)*150;
    r.render(scene,cam);
    const x=index%5*300,y=70+Math.floor(index/5)*347;
    paper.save();paper.translate(x,y);
    const soft=paper.createRadialGradient(0,0,0,0,0,112);
    soft.addColorStop(0,'#97673c44');soft.addColorStop(1,'#97673c00');
    paper.save();paper.translate(150,ground);paper.scale(1,.14);paper.fillStyle=soft;paper.fillRect(-113,-113,226,226);paper.restore();
    paper.drawImage(r.domElement,0,0);
    paper.fillStyle='#584537';paper.font='bold 22px "Microsoft YaHei"';paper.fillText(labels[index],150,317);
    paper.restore();
  };
}
Promise.all(starterIds.map(actor)).then(actors=>{
  Object.assign(window,{shot:(frame:number)=>{
    const n=Math.floor(frame/48);
    paper.fillStyle='#faf1dc';paper.fillRect(0,0,1500,800);
    paper.fillStyle='#337065';paper.textAlign='center';paper.font='bold 33px "Microsoft YaHei"';
    paper.fillText('凝露港   /   伙伴动作预览     ·     '+actions[n],750,56);
    actors.forEach(actor=>actor(n,frame/24));
    paper.fillStyle='#34796f';paper.fillRect(0,793,1500*(frame+1)/576,7);
    return canvas.toDataURL('image/jpeg',.945).split(',')[1];
  }});
});

