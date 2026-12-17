import {fairy} from '../audio/fairy';
import * as T from 'three';
import {activity,seed,type Worker} from '../../content/workshops';
import {tr as l} from '../world-atlas/core/catalog';
import {makeDevice} from './device';
import './workshops.css';
import {instrumentControls} from './gesture';
export function workTable(parent:HTMLElement,p:Worker,step:number,apply:(value:number,done:boolean)=>void,complete:(print?:string)=>void,photo?:string){
  const art=activity(p),target=step===0?78:step===2?90:38+seed(p.id)%25;
  const view=document.createElement('div'),label=document.createElement('p'),slider=document.createElement('input'),submit=document.createElement('button'),message=document.createElement('p');
  view.className='workshop-view';label.textContent=l(art.steps[step][0],art.steps[step][1]);
  const scene=new T.Scene();scene.background=new T.Color(0xe0d5bc);
  const device=makeDevice(p,step===2?(['roof','fossil','photo','bridge','doll'].includes(p.work)?0:1):step);
  scene.add(device.root,new T.HemisphereLight(0xfff7dd,0x938b94,2.1));
  const light=new T.DirectionalLight(0xffead4,3.1);light.position.set(-2,4,3);scene.add(light);
  const r=new T.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:true});r.setPixelRatio(1);r.setSize(480,245,false);view.append(r.domElement);
  const cam=new T.PerspectiveCamera(34,480/245,.05,20);
  let angle=.52,value=0,finished=false;
  const shot=document.createElement('canvas'),image=new Image();shot.width=320;shot.height=180;
  const compose=()=>{if(!image.naturalWidth)return;const ink=shot.getContext('2d')!,w=image.width*.76,h=image.height*.76;
    ink.drawImage(image,(image.width-w)*(.5+.48*Math.sin(angle)),(image.height-h)*.47,w,h,0,0,320,180);};
  let landscape:T.Texture|undefined;
  if(photo&&p.work==='garden'){
    landscape=new T.Texture(image);landscape.colorSpace=T.SRGBColorSpace;
    image.onload=()=>{landscape!.needsUpdate=true;scene.background=landscape!;render();};image.src=photo;
  }else if(photo){shot.className='workshop-exposure';shot.ariaLabel=l('街景取景框','Street viewfinder');image.onload=compose;image.src=photo;view.append(shot);}
  function render(){
    const garden=p.work==='garden',fossil=p.work==='fossil';
    const distance=garden?4.25:fossil?1.55:2.85;
    cam.position.set(Math.sin(angle)*distance,garden?1.48:fossil?1.46:1.73,Math.cos(angle)*distance);
    cam.lookAt(0,garden?1.3:fossil?1.035:.98,0);
    r.render(scene,cam);
  }
  let releaseFrame=0;
  function set(n:number){value=Math.min(100,Math.max(0,n));slider.value=String(value);const v=p.work==='roof'&&step===2?1-value/100:value/100;
    if(p.work==='fossil'&&step===2)light.position.set(3.5*Math.cos(v*Math.PI),.45+(1-v)*3.0,2.8*Math.sin(v*Math.PI)+.2);
    device.set(v,finished);apply(v,finished);render();}
  slider.type='range';slider.min='0';slider.max='100';slider.step='1';slider.ariaLabel=label.textContent;slider.oninput=()=>set(+slider.value);
  const scale=document.createElement('div');scale.className='workshop-scale';scale.style.setProperty('--stop',target+'%');scale.append(slider);
  let last:number|undefined;
  r.domElement.onpointerdown=e=>{last=e.clientX;r.domElement.setPointerCapture(e.pointerId);};
  r.domElement.onpointermove=e=>{if(last===undefined)return;angle+=(e.clientX-last)*.016;last=e.clientX;render();compose();};
  r.domElement.onpointerup=r.domElement.onpointercancel=()=>{last=undefined;};
  message.setAttribute('role','status');
  message.textContent=l('拖动画面查看侧面。移动手柄到铜色刻线，按下操作。','Drag the scene to look around. Move the handle to the brass witness mark and operate the tool.');
  submit.textContent=label.textContent;submit.type='button';
  submit.onclick=()=>{
    if(finished)return;
    if(Math.abs(value-target)>7){message.textContent=value<target?l('还差一点，向右移动手柄。','Short of the mark. Move the handle right.'):l('越过刻线了，向左回一点。','Past the mark. Ease the handle left.');return;}
    finished=true;
    fairy(p.work==='photo'&&step===2?'camera':step===2?'craft':step===1?'lock':'tool');
    if(p.work==='lamps'&&step===2){const start=performance.now();submit.disabled=true;
      const sail=(t:number)=>{const v=Math.min(1,(t-start)/850);set(v*100);if(v<1)releaseFrame=requestAnimationFrame(sail);else complete();};
      releaseFrame=requestAnimationFrame(sail);return;
    }
    set(target);complete(p.work==='photo'&&image.naturalWidth?shot.toDataURL('image/jpeg',.78):undefined);
  };
  const instrument=instrumentControls(p,step,target,{value:()=>value,move:set,rotate:delta=>{angle+=delta;render();compose();},
    status:s=>{message.textContent=s;},finish:()=>submit.click()});
  parent.append(label,view);
  if(instrument.custom){message.textContent='';parent.append(instrument.root,message);}
  else parent.append(scale,message,submit);
  set(4);
  return ()=>{cancelAnimationFrame(releaseFrame);image.onload=null;landscape?.dispose();instrument.dispose();device.dispose();r.dispose();r.forceContextLoss();};
}
