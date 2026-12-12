import * as T from "three";
import { clone as cloneRig } from "three/addons/utils/SkeletonUtils.js";
import { afterimageMaterial } from "./combat-details.js";

// Capture the pose at takeoff, but only display it if a hit is actually evaded.
export function dodgeAfterimage(scene, actor) {
  const ghost = cloneRig(actor.root);
  const strength = {value:0}, bones=[];
  ghost.traverse(o=>{
    if(o.isMesh) {
      o.visible=!o.name.endsWith("_ink");
      o.castShadow=o.receiveShadow=false;
      if(o.visible) o.material=afterimageMaterial(o.material.uniforms?.albedo?.value ?? o.material.map ?? null,strength);
      o.renderOrder=3;o.frustumCulled=false;
    }
    if(o.isBone) {
      const live=actor.model.getObjectByName(o.name);
      bones.push({live,copy:o,q:new T.Quaternion(),p:new T.Vector3()});
    }
  });
  scene.add(ghost);ghost.visible=false;
  const facing=new T.Quaternion();
  let age=1,originY=0;
  ghost.name='perfect-form-echo';
  return {
    capture(){
      facing.copy(actor.root.quaternion);
      for(const b of bones){b.q.copy(b.live.quaternion);b.p.copy(b.live.position);}
    },
    show(e){
      for(const b of bones){b.copy.quaternion.copy(b.q);b.copy.position.copy(b.p);}
      originY=e.y;ghost.position.set(e.x,originY-scene.position.y+.02,e.z);ghost.quaternion.copy(facing);
      ghost.visible=true;age=0;strength.value=.87;
    },
    update(dt){
      if(!ghost.visible)return;
      ghost.position.y=originY-scene.position.y+.02;
      age+=dt;
      strength.value=.87*(1-T.MathUtils.smoothstep(age,.24,.92));
      ghost.visible=age<.92;
    },
    reset(){ghost.visible=false;}
  };
}
