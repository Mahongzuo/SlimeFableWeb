import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Quaternion,Vector3} from 'three';

for(const [model,prop] of Object.entries({Phoebe:'BellfallSword',Florolo:'RoseBaton',Qgirl:'FrostCrescent'})){
  test(model+' keeps its closed grip and prop together and carries outside the body',()=>{
    const file=readFileSync(new URL('../public/forms/'+model+'.glb',import.meta.url));
    const size=file.readUInt32LE(12),doc=JSON.parse(file.toString('utf8',20,20+size));
    const find=(name:string)=>doc.nodes.findIndex((n:{name:string})=>n.name===name);
    const wrist=find('mixamorig:RightHand'),hand=find('ClosedGrip'),item=find(prop);
    assert.ok(doc.nodes[wrist].children.includes(hand)&&doc.nodes[wrist].children.includes(item));
    assert.deepEqual(doc.nodes[hand].translation,doc.nodes[item].translation);
    const parents=new Map<number,number>();
    doc.nodes.forEach((n:{children?:number[]},i:number)=>n.children?.forEach(j=>parents.set(j,i)));
    for(const clip of doc.animations.filter((a:{name:string})=>a.name.startsWith('Mixamo'))){
      const tracks=new Map<number,Float32Array>();
      for(const ch of clip.channels){
        if(ch.target.path!=='rotation')continue;
        const a=doc.accessors[clip.samplers[ch.sampler].output],v=doc.bufferViews[a.bufferView];
        tracks.set(ch.target.node,new Float32Array(file.buffer,
          file.byteOffset+28+size+(v.byteOffset??0)+(a.byteOffset??0),a.count*4));
      }
      const count=tracks.get(wrist)!.length;
      for(let k=0;k<count;k+=4){
        const world=new Quaternion();
        for(let i:number|undefined=wrist;i!==undefined;i=parents.get(i)){
          const q=tracks.get(i);
          if(q)world.premultiply(new Quaternion().fromArray(q,k));
          else if(doc.nodes[i].rotation)world.premultiply(new Quaternion().fromArray(doc.nodes[i].rotation));
        }
        const axis=new Vector3(0,0,1).applyQuaternion(world);
        assert.ok(axis.x<-.1,clip.name+' turns the prop inward at key '+k/4);
      }
    }
  });
}
