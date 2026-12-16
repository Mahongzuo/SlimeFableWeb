import {mobile} from '../../../game/mobile';
import * as T from 'three';
import type {Build} from './build';
import {palaceSurfaces} from './surfaces';

import {musicians} from './musicians';
import {bindPromenade,guests} from './guests';
import {basin} from './basins';
import {lightPalace} from './lighting';
import {cues} from './signals';

export async function readPack(signal:AbortSignal,file='palace.bin.gz'){
  const res=await fetch(new URL('ocean/glass/'+file,document.baseURI),{signal});
  if(!res.ok)throw new Error(file+' '+res.status);
  const data=await res.arrayBuffer();
  if(new Uint8Array(data)[0]!==31)return data;
  return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

export function assemble(data:ArrayBuffer,b:Build,materials:{enamel:T.Material;glass:T.Material;contact?:T.DataTexture}){
  const header=new Uint32Array(data,0,2);
  if(header[0]!==0x33305043)throw Error('Bad palace mesh version');
  const scene=new T.Group(),pose=new T.Object3D();
  const costumes:T.BufferGeometry[]=[];
  const linear=Float32Array.from({length:256},(_,v)=>T.ColorManagement.toWorkingColorSpace(new T.Color(v/255,0,0),T.SRGBColorSpace).r);
  let cursor=8;
  for(let k=0;k<header[1];k++){
    const [nv,ni,count,pane,detail]=new Uint32Array(data,cursor,5);cursor+=20;
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array(data,cursor,nv*3),3));cursor+=nv*12;
    const attrib=new Uint8Array(data,cursor,nv*4),color=new Float32Array(nv*3),family=new Uint8Array(nv);
    cursor+=nv*4;
    for(let i=0;i<nv;i++){
      for(let j=0;j<3;j++)color[i*3+j]=linear[attrib[i*4+j]];
      family[i]=attrib[i*4+3];
    }
    geo.setAttribute('color',new T.BufferAttribute(color,3));
    geo.setAttribute('family',new T.BufferAttribute(family,1));
    const indices=new Uint32Array(data,cursor,ni);
    // Replace the baked pool (including its lid) rather than drawing through it.
    geo.setIndex(new T.BufferAttribute(family.includes(10)?indices.filter(i=>family[i]!==10):indices,1));cursor+=ni*4;
    const copies=new Float32Array(data,cursor,count*5);cursor+=count*20;
    if(materials.contact&&detail===1&&!pane&&bindPromenade(geo)){
      costumes.push(geo);continue;
    }
    geo.computeVertexNormals();
    const mesh=new T.InstancedMesh(geo,pane?materials.glass:materials.enamel,count);
    for(let i=0;i<count;i++){
      pose.position.fromArray(copies,5*i);pose.rotation.y=copies[5*i+3];pose.scale.setScalar(copies[5*i+4]);
      pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);
    }
    mesh.receiveShadow=!pane;mesh.castShadow=!pane&&!detail;
    mesh.renderOrder=pane?2:0;
    scene.add(mesh);
    if(detail){
      // Complementary distance tests on the linked fine and coarse prototypes.
      const matrices=mesh.instanceMatrix.array.slice();
      mesh.computeBoundingSphere();
      let oldX=Infinity,oldZ=Infinity,oldQ=-1;
      const update=()=>{
        const eye=b.ctx.camera?.position;
        const x=eye?eye.x-b.root.position.x:b.viewer[0],z=eye?eye.z-b.root.position.z:b.viewer[2];
        const q=b.ctx.U.uGrassDensity.value;
        if(q===oldQ&&Math.hypot(x-oldX,z-oldZ)<3)return;
        oldQ=q;
        oldX=x;oldZ=z;
        let visible=0;
        for(let i=0;i<count;i++){
          const a=copies[i*5],c=copies[i*5+2];
          const near=Math.hypot(a-x,c-z)<(detail===1?83:102)*(mobile?.36:q<.45?.67:1)+6*Math.sin(a*.25+c);
          if(near===(detail===3))continue;
          mesh.instanceMatrix.array.set(matrices.subarray(16*i,16*i+16),visible++*16);
        }
        mesh.instanceMatrix.needsUpdate=true;
        mesh.count=visible;mesh.visible=visible>0;
      };
      update();b.animate.push(update);
    }
  }
  const field=materials.contact;
  if(!field){
    scene.name='Headland hotel';b.root.add(scene);b.root.userData.headlandReady=true;return;
  }
  // Release the 1-pixel placeholder before uploading the baked field.
  field.dispose();
  field.image={data:new Uint8Array(data,cursor,2200*1280),width:2200,height:1280};
  field.minFilter=T.LinearMipmapLinearFilter;field.magFilter=T.LinearFilter;field.generateMipmaps=true;field.needsUpdate=true;
  scene.name='Crystal Palace';b.root.add(scene);
  guests(b,costumes);
  b.root.userData.palaceReady=true;
}

function waterworks(b:Build){
  const signal=cues(b.ctx);
  const streams:number[]=[],indices:number[]=[],phase:number[]=[];
  const jets=new T.BufferGeometry(),tracks:number[]=[],seeds:number[]=[];
  for(const s of [-1,1]){
    for(const [cx,base,z,scale] of [[32,4.8,26.6,1],[62,4.8,26.6,.61],[44,7.4,-21,.61]]){
      basin(b,cx*s,base,z,scale,signal.music);
      for(let j=0;j<54;j++){
        const a=j*2.4,high=j<22;
        const low=j>=41;
        const lift=high?(cx===44?4.4:10.5)*(1+.17*Math.sin(j*14)):low?1.9:1.2;
        const n=high?62:31;
        for(let i=0;i<n;i++){
          tracks.push(cx*s,base,z,scale);
          seeds.push(a,(i+.34*Math.sin(j))/n,lift,high?1:low?2:3);
        }
        const first=streams.length/3;
        for(let k=0;k<=30;k++){
          const u=k/30,arc=4*u*(1-u);
          const r=high?.13+u*.86:low?6.7-4.1*u:3.08+2.1*u;
          const y=(high?8.3:low?.83:4.83)*(1-u)+.79*u+arc*lift;
          const x=cx*s+Math.cos(a)*r*scale,p=z+Math.sin(a)*r*scale;
          const width=(high?.079:.038)*(1-.57*u)*scale;
          for(let h=0;h<4;h++){
            const angle=h*Math.PI*.5;
            const v=scale*(lift*4*(1-2*u)+.79-(high?8.3:low?.83:4.83));
            const speed=scale*(high?.86:low?-4.1:2.1);
            const tilt=Math.atan2(v,speed);
            const normal=width*Math.sin(angle)*Math.sin(tilt),lateral=width*Math.cos(angle);
            streams.push(x+normal*Math.cos(a)-lateral*Math.sin(a),base+scale*y-width*Math.sin(angle)*Math.cos(tilt),p+normal*Math.sin(a)+lateral*Math.cos(a));
            phase.push(u,j*.27+angle*.14,scale*arc*lift,high?0:low?1:2);
            if(k>0){
              const a0=first+(k-1)*4+h,a1=first+(k-1)*4+(h+1)%4;
              indices.push(a0,a1,a0+4,a1,a1+4,a0+4);
            }
          }
        }
      }
    }
  }
  jets.setAttribute('position',new T.BufferAttribute(new Float32Array(seeds.length/4*3),3));
  jets.setAttribute('seed',new T.Float32BufferAttribute(seeds,4));
  jets.setAttribute('origin',new T.Float32BufferAttribute(tracks,4));
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{clock:{value:0},day:b.daylight,levels:signal.jets,encore:signal.music},
    vertexShader:`
      attribute vec4 seed,origin;
      uniform float clock,encore;uniform vec3 levels;
      varying float mist;
      void main(){
        float u=fract(seed.y+clock*(seed.w==1.?.35:.79));
        float spray=sin(seed.y*415.+seed.x);
        float arc=4.*u*(1.-u);
        float r=seed.w==1.?.34+u*(.98+.61*spray):seed.w==2.?6.7-4.1*u:3.08+2.1*u;
        float y=mix(seed.w==1.?8.3:seed.w==2.?.83:4.83,.79,u)+seed.z*arc*(levels[int(seed.w)-1]+encore*.29);
        float angle=seed.x+.028*spray;
        vec3 p=origin.xyz+origin.w*vec3(cos(angle)*r+.12*u,y,sin(angle)*r);
        if(seed.w==1.)p.xz+=origin.w*arc*vec2(.51+.19*sin(clock*1.6+u*5.),.13*cos(clock*2.+u));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((seed.w==1.?54.:26.)*(1.+.38*spray)*origin.w/max(1.,-mv.z),1.,25.);
        mist=seed.w==1.?.084:.21;
      }`,
    fragmentShader:`
      varying float mist;uniform float day;
      void main(){
        vec2 d=gl_PointCoord*2.-1.;
        gl_FragColor=vec4(mix(vec3(.38,.66,1.),vec3(.87,.94,.98),day),mist*(1.-smoothstep(.02,1.,dot(d,d))));
      }`,
  });
  const ribbons=new T.BufferGeometry();
  ribbons.setAttribute('position',new T.Float32BufferAttribute(streams,3));
  ribbons.setAttribute('curve',new T.Float32BufferAttribute(phase,4));ribbons.setIndex(indices);
  const stream=new T.Mesh(ribbons,new T.ShaderMaterial({
    uniforms:material.uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`varying vec2 flow;
      attribute vec4 curve;uniform vec3 levels;uniform float encore,clock;
      void main(){
        flow=curve.xy;
        vec3 p=position;
        if(curve.w==0.)p.xz+=curve.z*.097*vec2(.51+.19*sin(clock*1.6+flow.x*5.),.13*cos(clock*2.+flow.x));
        p.y+=curve.z*(levels[int(curve.w)]-1.+encore*.29);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying vec2 flow;uniform float clock,day;
      void main(){
        float a=flow.x*32.-clock*17.+flow.y*16.;
        float spray=.5+.5*sin(a+sin(a*2.36)*.67);
        gl_FragColor=vec4(mix(mix(vec3(.021,.072,.14),vec3(.44,.66,.83),spray*spray),vec3(.56,.67,.73)+.64*spray,day),(.17+.41*spray)*(1.-.81*flow.x));
      }`
  }));
  stream.renderOrder=3;b.root.add(stream);
  const points=new T.Points(jets,material);points.frustumCulled=false;points.renderOrder=4;b.root.add(points);
  b.animate.push(t=>{material.uniforms.clock.value=t;points.visible=stream.visible=Math.hypot(b.viewer[0],b.viewer[2])<218;});
}
export function mountPalace(b:Build){
  musicians(b);
  const state=b.root.userData;
  state.palaceReady=false;
  state.palaceLightReady=false;
  const control=new AbortController(),clock={value:0};
  const surfaces=palaceSurfaces(clock,b.daylight,cues(b.ctx).lantern);
  const ground=b.root.getObjectByName('Palace grounds') as T.Mesh<T.BufferGeometry,T.Material>;
  ground.material.dispose();ground.material=surfaces.garden;
  surfaces.garden.addEventListener('dispose',()=>control.abort());
  b.animate.push(t=>{clock.value=t;});
  const signal=cues(b.ctx);
  b.animate.push(()=>{
    surfaces.performanceLight.value=signal.music.value;
  });
  readPack(control.signal,'palace-light.gz').then(data=>{
    if(!control.signal.aborted)lightPalace(b,surfaces.volume,surfaces.shadows,data);
  }).catch(e=>{if(!control.signal.aborted)console.warn(e);}).finally(()=>{
    if(!control.signal.aborted)state.palaceLightReady=true;
  });
  readPack(control.signal).catch(error=>{
    if(control.signal.aborted)throw error;
    return readPack(control.signal);
  }).then(data=>{
    if(control.signal.aborted)return;
    assemble(data,b,surfaces);waterworks(b);
  }).catch(error=>{if(!control.signal.aborted)console.error(error);}).finally(()=>{
    if(!control.signal.aborted)state.palaceReady=true;
  });
}
