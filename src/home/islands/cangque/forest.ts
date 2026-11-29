import * as T from 'three';
import {bytes,data,modelGeometry} from './graphics';
import placement from './placement.json';
import {SEA_LEVEL} from '../../layout';

/** Source leaf clusters, batched by species across the island instead of hundreds of tiny draws. */
export class IslandForest {
  readonly group=new T.Group();
  private cells=new Map<string,{mesh:T.InstancedMesh;index:number;matrix:T.Matrix4}[]>();
  private hidden=new Set<string>();
  private plants=new Map<string,{mesh:T.InstancedMesh;index:number;tint:T.Color}>();
  private dead=false;
  async load(material:T.Material,signal:AbortSignal){
    const rows=await data<Record<string,number[]>>('forest',signal);
    const entries=await Promise.all(Object.entries(rows).map(async ([t,rows])=>({type:t,rows,geo:modelGeometry(await bytes('lod'+t,signal),1)})));
    if(signal.aborted||this.dead){entries.forEach(e=>e.geo.dispose());return;}
    this.group.position.set(0,SEA_LEVEL,placement.z);this.group.name='沧阙岛·原作山林';
    const dummy=new T.Object3D();
    for(const {type,rows,geo} of entries){
      const mesh=new T.InstancedMesh(geo,material,rows.length/11);mesh.layers.set(1);mesh.receiveShadow=true;
      for(let k=0;k<rows.length;k+=11){
        const s=rows[k+3],packed=rows[k+9];
        dummy.position.fromArray(rows,k);dummy.quaternion.fromArray(rows,k+4);dummy.scale.set(s,s*rows[k+8],s);dummy.updateMatrix();
        mesh.setMatrixAt(k/11,dummy.matrix);
        const tint=new T.Color().setRGB((packed>>>24&7)+Math.min(.9999,((packed&255)/255)**2),
          Math.min(.9999,((packed>>>8&255)/255)**2),Math.min(.9999,((packed>>>16&255)/255)**2));
        mesh.setColorAt(k/11,tint);
        const cell=Math.floor(rows[k]/128)+'_'+Math.floor(rows[k+2]/128);
        this.plants.set(cell+':'+type+':'+rows[k+10],{mesh,index:k/11,tint});
        if(!this.cells.has(cell))this.cells.set(cell,[]);
        this.cells.get(cell)!.push({mesh,index:k/11,matrix:dummy.matrix.clone()});
      }
      mesh.computeBoundingSphere();this.group.add(mesh);
    }
  }
  sync(near:Set<string>){
    const changed=new Set([...near,...this.hidden]),zero=new T.Matrix4().makeScale(0,0,0);
    for(const id of changed){
      if(near.has(id)===this.hidden.has(id))continue;
      for(const {mesh,index,matrix} of this.cells.get(id)??[]){mesh.setMatrixAt(index,near.has(id)?zero:matrix);mesh.instanceMatrix.needsUpdate=true;}
    }
    this.hidden=near;
  }
  paintPlant(id:string,burn:number,frost:number){
    const p=this.plants.get(id);if(!p)return;
    p.mesh.setColorAt(p.index,new T.Color().setRGB(p.tint.r,p.tint.g+burn,p.tint.b+frost));p.mesh.instanceColor!.needsUpdate=true;
  }
  dispose(){this.dead=true;this.group.removeFromParent();for(const m of this.group.children as T.InstancedMesh[]){m.geometry.dispose();m.dispose();}this.group.clear();this.cells.clear();this.plants.clear();}
}
