import {riverStone} from './island-art';
import type {Box} from '../slime/types';
import {stoneBoxes} from './stone-contact';
import {mobile} from '../game/mobile';
import * as T from 'three';
import {plantSightline} from './foliage/plant-sightline';
import {climateMaterial} from './climate-material';
import {gardenSpots,type PlantKind} from './garden-borders';
import {RNG,TAU} from './procgen/math';

const V=T.Vector3;
const heads={
  blue:[0x597ab7,0x8dbfea,0xc5ddff],
  lilac:[0x8865a4,0xba92cc,0xeac5e1],
  ivory:[0x99ad69,0xe4e6b0,0xfff5db],
};
const goldenAngle=2.399963;

/** A continuous tiled saddle with a raised ridge and a shallow drip lip.
 * The grooves and upturned ends are part of the shell, including its ends. */
export function screenCoping(length:number){
  const courses=Math.round(length/.155), steps=courses*6;
  const profile=[
    [-.249,1.827],[.249,1.827],[.257,1.887],[.218,1.894],
    [.083,1.958],[.044,1.979],[.039,2.015],[0,2.027],
    [-.039,2.015],[-.044,1.979],[-.083,1.958],[-.218,1.894],[-.257,1.887],
  ];
  const n=profile.length,points:number[]=[],rgb:number[]=[],tri:number[]=[];
  for(let i=0;i<=steps;i++){
    const t=2*i/steps-1,turn=.107*Math.pow(Math.abs(t),7);
    const rib=Math.pow(.5+.5*Math.cos(i*TAU/6),3);
    for(let j=0;j<n;j++){
      const [z,y]=profile[j],top=j>=2;
      const groove=top&&Math.abs(z)>.05;
      points.push(t*length/2,y+(top?turn:0)+(groove ? .031*rib:0),z);
      const value=top ? .83+.28*rib+.09*Math.cos(i*.21):.47;
      rgb.push(value,value,value);
      if(i){
        const a=(i-1)*n+j,b=(i-1)*n+(j+1)%n;
        tri.push(a,a+n,b,b,a+n,b+n);
      }
    }
  }
  const end=steps*n;
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(profile.map(([z,y])=>new T.Vector2(z,y)),[])){
    tri.push(a,b,c,end+c,end+b,end+a);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setIndex(tri);g.computeVertexNormals();
  return g;
}

/** An open stone lip meets the soil at the inner edge. The soil is one
 * gently heaped surface with darker pockets and patches of moss. */
export function planterTop(width:number,depth:number,rim:T.Material){
  const group=new T.Group(),w=width-.12,d=depth-.12;
  function rectangle(path:T.Path,x:number,z:number){
    path.moveTo(-x,-z);path.lineTo(x,-z);path.lineTo(x,z);path.lineTo(-x,z);path.closePath();
  }
  const outline=new T.Shape(),hole=new T.Path();
  rectangle(outline,width/2+.018,depth/2+.018);
  rectangle(hole,w/2,d/2);outline.holes.push(hole);
  const edge=new T.ExtrudeGeometry(outline,{depth:.108,bevelEnabled:false});
  edge.rotateX(-Math.PI/2);edge.translate(0,.36,0);
  const soil=new T.PlaneGeometry(w,d,Math.ceil(w*16),Math.ceil(d*16)).rotateX(-Math.PI/2);
  const pos=soil.getAttribute('position'),rgb:number[]=[],rand=RNG(Math.round(width*100));
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i);
    const bank=Math.min(1,5*(w/2-Math.abs(x)),5*(d/2-Math.abs(z)));
    const moss=.5+.25*Math.sin(11*x+4*z)+.25*Math.cos(17*z-8*x);
    pos.setY(i,.438+bank*(.009+.010*moss+.005*rand()));
    const c=new T.Color(0x45392f).lerp(new T.Color(0x78804a),moss*moss);
    c.multiplyScalar((.48+.52*bank)*(.68+.57*rand()));
    rgb.push(c.r,c.g,c.b);
  }
  soil.setAttribute('color',new T.Float32BufferAttribute(rgb,3));soil.computeVertexNormals();
  const earth=climateMaterial(new T.MeshStandardMaterial({vertexColors:true,roughness:1}),'structure');
  group.add(new T.Mesh(edge,rim),new T.Mesh(soil,earth));
  for(const piece of group.children)piece.receiveShadow=piece.castShadow=true;
  return group;
}

/** One folded blade or petal shares its central vein. Colour is baked into
 * vertices so the small lobes stay legible when viewed against pale walls. */
export function gardenBush(kind:Exclude<PlantKind,'stone'>){
  const rand=RNG({blue:96,lilac:77,ivory:27,fern:12}[kind]);
  const points:number[]=[],colors:number[]=[],indices:number[]=[];
  function vertex(p:T.Vector3,c:T.Color,light=1){
    points.push(p.x,p.y,p.z);colors.push(c.r*light,c.g*light,c.b*light);
    return points.length/3-1;
  }
  function blade(base:T.Vector3,along:T.Vector3,across:T.Vector3,lift:T.Vector3,col:T.Color){
    const mid=base.clone().addScaledVector(along,.54);
    const a=vertex(base,col,.48),b=vertex(mid.clone().sub(across),col,.84);
    const c=vertex(mid.clone().add(lift),col,1.05),d=vertex(mid.clone().add(across),col,.93);
    const e=vertex(base.clone().add(along),col,1.12);
    indices.push(a,b,c,a,c,d,b,e,c,c,e,d);
  }
  function core(center:T.Vector3,radius:number,tone:T.Color){
    const top=vertex(center.clone().add(new V(0,radius,0)),tone,1.12);
    const bottom=vertex(center.clone().add(new V(0,-radius,0)),tone,.45);
    const start=points.length/3;
    for(let j=0;j<3;j++)for(let i=0;i<8;i++){
      const a=i*TAU/8, y=(1-j)*.63,r=Math.sqrt(1-y*y);
      vertex(center.clone().addScaledVector(new V(r*Math.cos(a),y,r*Math.sin(a)),radius),tone,.84+.29*y);
    }
    for(let i=0;i<8;i++){
      const a=start+i,b=start+(i+1)%8;
      indices.push(top,b,a,bottom,a+16,b+16);
      for(const k of [0,8])indices.push(a+k,b+k,a+k+8,b+k,b+k+8,a+k+8);
    }
  }
  const fern=kind==='fern',leaves=mobile?(fern?24:45):(fern?34:74);
  for(let i=0;i<leaves;i++){
    const t=i/leaves,a=i*goldenAngle,dx=Math.cos(a),dz=Math.sin(a);
    const reach=(.44-.22*t)*(.85+.31*rand()),height=(fern ? .23:.32)+t*(fern ? .35:.27);
    const base=new V(dx*.16*(1-t),fern?-.035:.34*t-.048,dz*.16*(1-t));
    const width=(fern ? .034:.105)*(.7+.5*rand());
    const col=new T.Color(fern?0x47765b:0x285e54).lerp(new T.Color(fern?0xb0bf64:0x83ad68),.66*t+.29*rand());
    blade(base,new V(dx*reach,height-base.y,dz*reach),new V(-dz*width,0,dx*width),new V(0,.09+.06*rand(),0),col);
  }
  if(kind!=='fern'){
    const palette=heads[kind].map(c=>new T.Color(c));
    core(new V(0,.25,0),.27,new T.Color(0x2e6150));
    // Offset domes and a few smaller buds break the silhouette. The florets
    // face outward along a hemisphere, with lighter petals at the crown.
    for(let h=0;h<7;h++){
      const a=h*goldenAngle,spread=h===0?0:.29+.055*rand();
      const center=new V(Math.cos(a)*spread,h===0 ? .72:.49+.17*rand(),Math.sin(a)*spread);
      const radius=h===0 ? .17:.105+.052*rand();
      core(center,radius*.87,palette[0].clone().lerp(palette[1],.25));
      const stem=new V(center.x*.5,.19,center.z*.5);
      blade(stem,center.clone().sub(stem),new V(.012,0,.009),new V(0,0,.008),new T.Color(0x42674a));
      const florets=mobile?(h===0?10:6):h===0 ? 24 : 14;
      for(let j=0;j<florets;j++){
        const u=(j+.5)/florets,ang=j*goldenAngle+h,ny=u*1.32-.32,r=Math.sqrt(1-ny*ny);
        const n=new V(r*Math.cos(ang),ny,r*Math.sin(ang));
        const face=center.clone().addScaledVector(n,radius*.80);
        const tangent=new V(-Math.sin(ang),0,Math.cos(ang)),bitangent=n.clone().cross(tangent);
        const col=palette[0].clone().lerp(palette[1],.23+.55*u).lerp(palette[2],.56*u*rand());
        for(let k=0;k<4;k++){
          const angle=k*TAU/4+j,dx=Math.cos(angle),dy=Math.sin(angle);
          const length=radius*(h===0 ? .30 : .38)*(.93+.20*rand());
          const along=tangent.clone().multiplyScalar(dx).addScaledVector(bitangent,dy);
          const across=n.clone().cross(along);
          const tip=face.clone().addScaledVector(along,length).addScaledVector(n,length*.33);
          const mid=face.clone().lerp(tip,.64).addScaledVector(n,.004);
          const p=vertex(face,col,.58),q=vertex(mid.clone().addScaledVector(across,-length*.48),col);
          const s=vertex(tip,col,1.12),v=vertex(mid.clone().addScaledVector(across,length*.48),col,.94);
          indices.push(p,q,s,p,s,v);
        }
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  return geo;
}

function outcrop(){
  const geo=riverStone(5).scale(.5,.5,.5),p=geo.getAttribute('position'),rgb:number[]=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const seam=Math.sin(x*9+2*z)*Math.cos(z*7-y*3);
    p.setXYZ(i,x*1.28+.14*y,Math.min(.39+.15*x,y)+.035*seam,z*.84);
    const c=new T.Color(0x556161).lerp(new T.Color(0xa1a49a),Math.max(0,y+.24));
    if(y+.14*seam>.35)c.lerp(new T.Color(0x83975b),.62);
    rgb.push(c.r,c.g,c.b);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.computeVertexNormals();
  return geo;
}

export function gardenLeafMaterial(actor={value:new T.Vector4(0,0,0,0)}){
  const leaves=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.92});
  leaves.onBeforeCompile=shader=>{
    shader.uniforms.uGardenActor=actor;
    shader.vertexShader=plantSightline+'uniform vec4 uGardenActor;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 base=(modelMatrix*instanceMatrix[3]).xyz;
        float size=length(instanceMatrix[1].xyz);
        vec2 lean=sightlineLean(base,uGardenActor,.46*size,.91*size);
        vec2 away=base.xz-uGardenActor.xz;
        float d=length(away);
        if(uGardenActor.w>0. && abs(base.y-uGardenActor.y)<.72){
          lean+=away/max(.08,d)*(.75*(1.-smoothstep(.08,uGardenActor.w+.46*size,d)));
        }
        // Keep the base of the bush planted and shift the canopy as one piece.
        lean/=max(1.,length(lean));
        transformed.xz+=(lean*mat2(instanceMatrix[0].xz,instanceMatrix[2].xz)/size)
                        *(.53*smoothstep(0.,.64,transformed.y));
      #endif`);
    // Preserve a cool, muted silhouette when the sky light falls at dusk.
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
      outgoingLight=max(outgoingLight,diffuseColor.rgb*vec3(.036,.048,.065));
      #include <opaque_fragment>`);
  };
  leaves.customProgramCacheKey=()=>'garden-sprays-v2';
  climateMaterial(leaves,'leaves');
  return leaves;
}

export function gardenPlanting(height:(x:number,z:number)=>number,actor={value:new T.Vector4(0,0,0,0)},boxes?:Box[]){
  const root=new T.Group();root.name='garden-flowers-and-stones';
  root.userData.skipHeightBake=root.userData.walkThrough=true;
  const plants=gardenSpots();
  const leaves=gardenLeafMaterial(actor);
  const stone=climateMaterial(new T.MeshStandardMaterial({vertexColors:true,roughness:.98}),'model');
  for(const kind of ['blue','lilac','ivory','fern','stone'] as const){
    const geo=kind==='stone'?outcrop():gardenBush(kind);
    // Split at the park so a camera in town can cull the hillside.
    for(const hill of [false,true]){
      const spots=plants.filter(p=>p.kind===kind&&(p.z>45)===hill);
      if(!spots.length)continue;
      const mesh=new T.InstancedMesh(geo,kind==='stone'?stone:leaves,spots.length);
      mesh.name='garden-foliage-'+kind;
      mesh.userData.walkThrough=true;mesh.castShadow=mesh.receiveShadow=true;
      const pose=new T.Object3D();
      spots.forEach((p,i)=>{
        pose.position.set(p.x,p.raised ? .444:height(p.x,p.z)-.015,p.z);
        pose.rotation.y=p.yaw;pose.scale.setScalar(p.size);pose.updateMatrix();
        mesh.setMatrixAt(i,pose.matrix);
      });
      mesh.computeBoundingSphere();root.add(mesh);
      if(boxes&&kind==='stone')boxes.push(...stoneBoxes(mesh,hill?'hill-stone':'garden-stone'));
    }
  }
  return root;
}
