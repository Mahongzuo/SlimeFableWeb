import {meshColliders} from './mesh-colliders.js';
import {items} from './catalog.js';
import {modelDefinitions,modelHeight,collisionParts} from './asset-registry.js';

export function structuralParts(o){
  const def=items[o.type],{form}=def,{w,d}=o,parts=[];
  const c=Math.cos(o.a),s=Math.sin(o.a);
  function box(x,z,width,depth,bottom,top,surface=false,angle=0){
    parts.push({object:{...o,x:o.x+c*x+s*z,z:o.z-s*x+c*z,w:width,d:depth,a:o.a+angle},bottom,top,surface});
  }
  const posts=(rx,rz,width,height)=>{for(const i of [-1,1])for(const j of [-1,1])box(i*rx,j*rz,width,width,0,height);};
  if(meshColliders[o.type]){
    const meta=modelDefinitions[o.type],sx=w/meta.width,sz=d/meta.depth,sy=meta.fixedHeight?1:Math.sqrt(sx*sz);
    for(const [x,z,ww,dd,lo,hi] of meshColliders[o.type])
      box(x*sx,z*sz,ww*sx,dd*sz,lo*sy,hi*sy,hi-lo<.42&&Math.min(ww*sx,dd*sz)>.35);
  }else if(o.type==='pavilion'||['open','hall','gate','pergola'].includes(form)&&!modelDefinitions[o.type]){
    const pergola=form==='pergola',h=pergola?w*1.32:o.type==='pavilion'?2.63:2.66;
    if(!pergola)box(0,0,w,d,0,o.type==='pavilion'?.36:.20,true);
    posts(pergola?w*.41:w*.48,pergola?w*.41:d*.48,pergola?w*.078:.2,h);
    box(0,0,w,d,h-.1,h+.7);
    if(meshColliders[o.type]){
    const meta=modelDefinitions[o.type],sx=w/meta.width,sz=d/meta.depth,sy=meta.fixedHeight?1:Math.sqrt(sx*sz);
    for(const [x,z,ww,dd,lo,hi] of meshColliders[o.type])
      box(x*sx,z*sz,ww*sx,dd*sz,lo*sy,hi*sy,hi-lo<.42&&Math.min(ww*sx,dd*sz)>.35);
  }else if(o.type==='pavilion')for(const x of [-w*.33,w*.33])for(const z of [-d*.5,d*.5])box(x,z,w*.21,.28,.50,.95);
  }else if(o.type==='pack-pavilion'||form==='hex'){
    const packed=o.type==='pack-pavilion',rx=w*(packed?1.65/4.8:.412),rz=d*(packed?1.65/4.8:.412),scale=packed?Math.sqrt(w*d)/4.8:1;
    box(0,0,w*.76,d*.76,0,(packed?.365:.15)*scale,true);
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3,x=rx*Math.cos(a),z=-rz*Math.sin(a);
      box(x,z,.19*scale,.19*scale,0,2.65*scale);
      if(packed&&i!==4){
        const xx=rx*Math.cos(a+Math.PI/3),zz=-rz*Math.sin(a+Math.PI/3);
        box((xx+x)/2,(zz+z)/2,Math.hypot(xx-x,zz-z),.09,.36*scale,.86*scale,false,-Math.atan2(zz-z,xx-x));
      }
    }
    box(0,0,w*.88,d*.88,2.65*scale,3.5*scale);
  }else if(['moon','arch'].includes(form)&&!modelDefinitions[o.type]){
    for(const side of [-1,1])box(side*(w*.32+.14),0,w*.36,d*.35,0,2.54);
    box(0,0,w,d*.35,2.5,2.74);
  }else if(form==='court'){
    for(const side of [-1,1]){
      box(0,side*d*.34,w,d*.26,0,2.8);
      box(side*w*.43,0,w*.16,d*.55,0,2.7);
    }
  }else if(['treehouse','lookout','stilt'].includes(form)&&!modelDefinitions[o.type]){
    const h=form==='lookout'?2.22:1.42;
    posts(w*.40,d*.37,.22,h);box(0,0,w,d,h-.23,h+3.4);
  }else if(['round','dome','bell','fort'].includes(form)){
    const height=form==='bell'?4.1:form==='fort'?3.55:2.06;
    for(let i=0;i<10;i++){
      const z=(i-4.5)/5;
      box(0,z*d*.49,w*.98*Math.sqrt(1-z*z),d*.098,0,height);
    }
  }else if(form==='bench'){
    box(0,0,w,w*.4,0,w*.46,true);box(0,-w*.19,w,w*.075,w*.46,w*.82);
  }else if(def.category==='decor'&&!def.brush&&!modelDefinitions[o.type]?.collisionBoxes){
    const sizes={sign:[.10,.10,1.42],nest:[.10,.10,1.42],well:[.86,.82,1.24],logs:[.86,.85,.55],rock:[1.15,1,.75],lantern:[.43,.43,1.4],fire:[.76,.76,.35]};
    const [sx,sz,sy]=sizes[form]??[.82,.76,.75];
    box(0,0,w*sx,d*sz,0,modelHeight(o)??w*sy);
  }else{
    const h=modelHeight(o)??(def.category==='house'?3+w*.31:w);
    for(const object of collisionParts(o))parts.push({object,bottom:0,top:h});
  }
  return parts;
}
