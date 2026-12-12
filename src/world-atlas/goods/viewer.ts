import * as T from 'three';
import {makeSpecialty,disposeSpecialty} from './model';
import type {Specialty} from '../../../content/atlas-goods';

export function createSpecialtyViewer(canvas:HTMLCanvasElement,thumbnail=false){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:thumbnail});
  renderer.setPixelRatio(thumbnail?1:Math.min(devicePixelRatio,1.75));
  renderer.outputColorSpace=T.SRGBColorSpace;
  const scene=new T.Scene();scene.background=new T.Color('#eee6d7');
  const camera=new T.OrthographicCamera(-1,1,1,-1,.01,30);
  scene.add(new T.HemisphereLight(0xfff8e9,0xd3c1ab,1.9));
  const key=new T.DirectionalLight(0xffefd6,2.3);key.position.set(-3,5,3);scene.add(key);
  const rim=new T.DirectionalLight(0xe0eeff,1.2);rim.position.set(2,3,-2);scene.add(rim);
  const pixels=document.createElement('canvas');pixels.width=pixels.height=64;
  const ctx=pixels.getContext('2d')!,fade=ctx.createRadialGradient(32,32,0,32,32,32);
  fade.addColorStop(0,'rgba(90,69,48,.30)');fade.addColorStop(.72,'rgba(90,69,48,.12)');fade.addColorStop(1,'rgba(90,69,48,0)');
  ctx.fillStyle=fade;ctx.fillRect(0,0,64,64);
  const tex=new T.CanvasTexture(pixels);tex.colorSpace=T.SRGBColorSpace;
  const shadow=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;shadow.position.y=-.025;scene.add(shadow);
  let mesh:T.Group|undefined,width=0,height=0,yaw=.29,pitch=.54,size=1,center=new T.Vector3();
  function draw(){
    const w=canvas.clientWidth||128,h=canvas.clientHeight||128;
    if(w!==width||h!==height){width=w;height=h;renderer.setSize(w,h,false);}
    const aspect=w/h,f=size*1.18;
    camera.left=-f*Math.max(aspect,1);camera.right=-camera.left;camera.top=f*Math.max(1/aspect,1);camera.bottom=-camera.top;
    camera.position.set(center.x+4*Math.sin(yaw)*Math.cos(pitch),center.y+4*Math.sin(pitch),center.z+4*Math.cos(yaw)*Math.cos(pitch));
    camera.lookAt(center);camera.updateProjectionMatrix();renderer.render(scene,camera);
  }
  function rotate(dx:number,dy:number){yaw-=dx;pitch=T.MathUtils.clamp(pitch+dy,.10,1.44);draw();}
  let drag:{id:number;x:number;y:number}|undefined;
  canvas.onpointerdown=e=>{drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);};
  canvas.onpointermove=e=>{if(drag?.id===e.pointerId){rotate((e.clientX-drag.x)*.012,(e.clientY-drag.y)*.008);drag.x=e.clientX;drag.y=e.clientY;}};
  canvas.onlostpointercapture=canvas.onpointerup=()=>{drag=undefined;};
  canvas.onkeydown=e=>{if(e.key.startsWith('Arrow')){e.preventDefault();rotate(e.key==='ArrowLeft'?-.22:e.key==='ArrowRight'?.22:0,e.key==='ArrowUp'?.12:e.key==='ArrowDown'?-.12:0);}};
  const ro=thumbnail?undefined:new ResizeObserver(draw);ro?.observe(canvas);
  return {set(item:Specialty){
    if(mesh)disposeSpecialty(mesh);mesh=makeSpecialty(item);scene.add(mesh);
    const bounds=new T.Box3().setFromObject(mesh),dim=bounds.getSize(new T.Vector3());
    bounds.getCenter(center);size=Math.max(dim.x,dim.z,dim.y*1.15)*.52;yaw=.26;pitch=.55;draw();
    return mesh.userData.triangles as number;
  },rotate,dispose(){ro?.disconnect();canvas.onpointerdown=canvas.onpointermove=canvas.onpointerup=canvas.onlostpointercapture=canvas.onkeydown=null;
    if(mesh)disposeSpecialty(mesh);shadow.geometry.dispose();shadow.material.dispose();tex.dispose();renderer.dispose();renderer.forceContextLoss();}};
}
