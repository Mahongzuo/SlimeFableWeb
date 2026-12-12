import { build } from 'esbuild';
import { writeFile, mkdir } from 'node:fs/promises';
const out = 'qa/evidence/house-workshop';
await mkdir(out, { recursive: true });
const js = await build({
  write: false,
  bundle: true,
  format: 'iife',
  minify: true,
  stdin: {
    resolveDir: process.cwd(),
    contents: `
 import * as T from 'three';
 import {houseVisual} from './src/home/houses/visual';
 import {sampleDesign} from './src/home/houses/design';
 const scene=new T.Scene(),renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
 renderer.setSize(840,540);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 document.body.append(renderer.domElement);
 const camera=new T.PerspectiveCamera(34,840/540,.15,185);
 scene.background=new T.Color(0xc9e4ec);scene.fog=new T.Fog(0xd3e7df,43,105);
 const sky=new T.HemisphereLight(0xfff7ec,0x9cabb7,1.84),sun=new T.DirectionalLight(0xffedd2,2.13);
 sun.position.set(12,19,9);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-20,right:20,top:20,bottom:-20,far:65});
 sun.shadow.mapSize.set(1536,1536);sun.shadow.normalBias=.035;scene.add(sky,sun);
 const ground=new T.Mesh(new T.PlaneGeometry(220,220),new T.MeshStandardMaterial({color:0x91ac7c}));
 ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
 const box=new T.BoxGeometry(),tree=new T.IcosahedronGeometry(1,1);
 for(let i=0;i<60;i++){
  const a=i*2.3999,t=25+(i%7)*3;
  const mesh=new T.Mesh(tree,new T.MeshStandardMaterial({color:[0x50816c,0x869c5a,0x66956e][i%3]}));
  mesh.position.set(Math.sin(a)*t,2,Math.cos(a)*t);mesh.scale.set(3,3+i%5,3);scene.add(mesh);
 }
 let current;
 window.sample=(style,i,view=0)=>{
  current?.dispose();
  const d=sampleDesign(style,i),{width:w,depth:h,floors:f}=d;
  current=houseVisual({design:d,items:[]});scene.add(current.group);
  const span=Math.max(w,h,3*f+4),az=view===1?-.7:view===2?.85:.55;
  camera.position.set(span*1.72*Math.sin(az),view===1?1.1:span*(view===2?1.72:.92),span*1.72*Math.cos(az));
  const bounds=new T.Box3().setFromObject(current.group),center=bounds.getCenter(new T.Vector3());
  camera.position.sub(center).normalize().multiplyScalar(bounds.getSize(new T.Vector3()).length()*1.56).add(center);
  camera.lookAt(center);
  renderer.render(scene,camera);
  const info={calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,style,i,view,d};
  const measure=z=>{
    current.group.userData.showHouse(new T.Vector3(0,7,z));
    let batches=0,triangles=0;
    current.group.traverseVisible(n=>{
      if(!n.isMesh)return;
      batches++;triangles+=(n.geometry.index?.count??n.geometry.attributes.position.count)/3*(n.isInstancedMesh?n.count:1);
    });
    return {batches,triangles}
  };
  info.near=measure(18);info.far=measure(140);measure(18);
  return info;
 };
 `,
  },
});
await writeFile(
  out + '/preview.html',
  '<!doctype html><meta charset="utf-8"><style>body{margin:0}</style><body><script>' +
    js.outputFiles[0].text.replace(/<\\\/script/g, '<\\\\/script') +
    '</script>',
);
