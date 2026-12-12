import * as T from 'three';
import type {Build} from './build';

// RGB8 probes are square-root encoded. Expand to RGBA for portable WebGL2 filtering.
export function lightPalace(b:Build,volume:T.Data3DTexture,shadows:T.DataTexture,data:ArrayBuffer){
  const cells=112*24*88,offset=2200*1280;
  if(data.byteLength<offset+cells*3||(data.byteLength-offset-cells*3)%16)throw Error('Bad palace probe data');
  shadows.dispose();
  shadows.image={data:new Uint8Array(data,0,offset),width:2200,height:1280};
  shadows.minFilter=T.LinearMipmapLinearFilter;shadows.magFilter=T.LinearFilter;
  shadows.generateMipmaps=true;shadows.needsUpdate=true;
  const colors=new Uint8Array(data,offset,3*cells),rgba=new Uint8Array(cells*4);
  for(let i=0;i<cells;i++){
    rgba[4*i]=colors[3*i];rgba[4*i+1]=colors[3*i+1];rgba[4*i+2]=colors[3*i+2];rgba[4*i+3]=255;
  }
  volume.dispose();
  volume.image={data:rgba,width:112,height:24,depth:88};volume.needsUpdate=true;
  const bulbs=new Float32Array(data,offset+3*cells);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(bulbs,4));
  const halo=new T.Points(geometry,new T.ShaderMaterial({
    uniforms:{day:b.daylight},depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec4 source;
      varying float power;
      void main(){
        vec4 mv=modelViewMatrix*vec4(source.xyz,1.);
        mv.xyz+=normalize(-mv.xyz)*min(.61,source.w*.47);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(720.*source.w/max(.1,-mv.z),2.,310.);
        power=smoothstep(1.,5.,-mv.z);
      }`,
    fragmentShader:`
      uniform float day;
      varying float power;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        float soft=exp(-r*r*5.)*.28+exp(-r*r*26.)*.54;
        gl_FragColor=vec4(1.,.492,.147,soft*power*(1.-smoothstep(.04,.69,day)));
      }`
  }));
  geometry.setAttribute('source',geometry.getAttribute('position'));
  halo.frustumCulled=false;halo.renderOrder=6;halo.name='Opal halos';
  b.root.add(halo);
  b.animate.push(()=>{halo.visible=b.daylight.value<.69;});
}
