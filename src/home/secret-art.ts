import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type {IslandSecretDef} from './island-secrets';

const turned=(profile:number[][])=>new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),40);
const hoop=(r:number,y:number,t=.016)=>new T.TorusGeometry(r,t,8,40).rotateX(Math.PI/2).translate(0,y,0);

export function secretBase(group:T.Group,kind:IslandSecretDef['kind'],stone:T.Material,wood:T.Material,gold:T.Material){
  const bronze=new T.MeshStandardMaterial({color:0x316767,roughness:.37,metalness:.27});
  const details:T.BufferGeometry[]=[];
  const add=(geo:T.BufferGeometry,mat:T.Material)=>{
    const m=new T.Mesh(geo,mat);m.castShadow=m.receiveShadow=true;group.add(m);
  };
  if(kind==='dark_phys'){
    add(turned([[0,-.12],[.46,-.12],[.54,.04],[.54,.13],[.45,.16],[.46,.24],[.61,.4],
      [.65,.54],[.64,.61],[.59,.65],[.505,.65],[.48,.61],[.4,.43],[.23,.34],[0,.32]]),stone);
    add(turned([[0,-.43],[.114,-.43],[.134,-.35],[.083,-.2],[.061,.32],[.081,.41],[.056,.46],[0,.46]])
      .rotateZ(-.81).translate(.42,.684,0),wood);
    details.push(hoop(.527,.139),hoop(.644,.53,.022),hoop(.082,.334,.012).rotateZ(-.81).translate(.42,.684,0));
  }else if(kind==='wind_then_open'){
    add(new RoundedBoxGeometry(1.23,.54,.85,3,.084).translate(0,.235,0),wood);
    add(new RoundedBoxGeometry(1.27,.205,.88,3,.082).translate(0,.585,0),bronze);
    for(const x of [-.43,.43]){
      add(new RoundedBoxGeometry(.089,.706,.894,3,.052).translate(x,.34,0),gold);
    }
    for(const z of [-.45,.45])details.push(new T.TorusGeometry(.1,.024,8,24).translate(0,.45,z));
    const leaves:T.BufferGeometry[]=[];
    for(let i=0;i<9;i++)leaves.push(new T.SphereGeometry(.1,12,7).scale(.75,.18,1.6).rotateX(.16)
      .rotateY(2.4*i).translate(.32*Math.sin(i),.704+.024*Math.cos(i*1.2),.22*Math.cos(i)));
    add(mergeGeometries(leaves),new T.MeshStandardMaterial({color:0xa29e36}));
  }else{
    add(turned([[0,-.14],[.66,-.14],[.69,.07],[.67,.13],[.55,.18],[.47,.29],[.49,.36],
      [.62,.45],[.64,.53],[.56,.57],[0,.57]]),stone);
    details.push(hoop(.68,.111),hoop(.62,.465),hoop(.49,.3,.024));
    if(kind==='night_water'){
      for(let i=0;i<3;i++)details.push(new T.TorusGeometry(.53+.05*i,.015,8,48)
        .rotateX(.35+i*.85).rotateY(.6*i).translate(0,1.08,0));
      add(turned([[0,.568],[.32,.568],[.24,.626],[.165,.66],[0,.66]]),bronze);
    }else{
      for(const sign of [-1,1]){
        const x=sign*.375;
        add(new RoundedBoxGeometry(.248,.84,.34,3,.071).translate(x,.952,0),bronze);
        details.push(hoop(.117,0).translate(x,1.37,0));
        add(new RoundedBoxGeometry(.268,.05,.36,2,.024).translate(x,.67,0),gold);
        add(new T.SphereGeometry(.117,20,16).translate(x,1.38,0),
          new T.MeshStandardMaterial({color:sign===1?0xf2753d:0x4fcbea}));
      }
    }
  }
  add(mergeGeometries(details),gold);
}

// A pierced brass pendant around a glazed, fluted stone. Both faces are finished.
export function secretPendant(group:T.Group,kind:IslandSecretDef['kind'],lift:number,solved:boolean){
  const orbMat=new T.MeshStandardMaterial({color:solved?0x75e1b9:0xffb33b,
    emissive:solved?0x4ad682:0xfc7e1d,emissiveIntensity:.38,roughness:.2,metalness:.15});
  const orb=new T.Mesh(new T.SphereGeometry(.13,24,16).scale(.89,1.22,.86),orbMat);
  const parts=[new T.TorusGeometry(.236,.019,8,48)];
  for(let i=0;i<8;i++){
    const angle=i*Math.PI/4;
    parts.push(new T.SphereGeometry(.036,10,8).scale(.65,1.55,.75).translate(0,.199,0).rotateZ(angle));
    parts.push(new T.SphereGeometry(.019,8,6).translate(0,.234,0).rotateZ(angle+.393));
  }
  const ring=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({
    color:0xdba044,metalness:.48,roughness:.31,
  }));
  orb.add(ring);
  const h=lift+(kind==='flatten_arch'?.295:kind==='wind_scarecrow'?2.685:kind==='wind_vanes'?.99:1.086);
  if(kind==='flatten_arch')orb.scale.setScalar(.76);
  if(kind==='wind_vanes')orb.position.z=.296;
  orb.position.y=h;
  orb.userData.walkThrough=true;group.add(orb);
  return {orb,orbMat,ring,h};
}
