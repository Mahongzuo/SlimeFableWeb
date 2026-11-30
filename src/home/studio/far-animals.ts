import * as T from 'three';

// Build one indexed, coloured rest pose from the original animal. The vertex grid
// preserves the silhouette while removing details smaller than a distant pixel.
function distantPose(visual:any,width:number) {
  const pose=visual.userData.packLOD?.far??visual;
  visual.updateWorldMatrix(true,true);
  const toLocal=new T.Matrix4().copy(visual.matrixWorld).invert();
  const pos=new T.Vector3(),color=new T.Color(),instanceTint=new T.Color();
  const transform=new T.Matrix4(),instance=new T.Matrix4();
  const vertices:number[]=[],colors:number[]=[],counts:number[]=[],indices:number[]=[];
  const cells=new Map<string,number>();
  pose.traverse((node:any)=>{
    if(!node.isMesh)return;
    const geo=node.geometry,points=geo.getAttribute('position'),tint=geo.getAttribute('color');
    if(!points)return;
    const base=new T.Matrix4().multiplyMatrices(toLocal,node.matrixWorld);
    const count=node.isInstancedMesh?node.count:1,mat=node.material;
    // DreamWorld wildlife has one vertex-coloured material per mesh.
    for(let i=0;i<count;i++){
      transform.copy(base);instanceTint.setRGB(1,1,1);
      if(node.isInstancedMesh){
        node.getMatrixAt(i,instance); transform.multiply(instance);
        if(node.instanceColor)node.getColorAt(i,instanceTint);
      }
      const mapped:number[]=[];
      for(let j=0;j<points.count;j++){
        pos.fromBufferAttribute(points,j).applyMatrix4(transform).divideScalar(width);
        color.copy(mat.color??new T.Color(1,1,1)).multiply(instanceTint);
        if(tint){color.r*=tint.getX(j);color.g*=tint.getY(j);color.b*=tint.getZ(j);}
        const paint=(Math.round(color.r*4)*5+Math.round(color.g*4))*5+Math.round(color.b*4);
        const key=[Math.round(pos.x*23),Math.round(pos.y*23),Math.round(pos.z*23),paint].join(',');
        let id=cells.get(key);
        if(id===undefined){
          id=counts.length;cells.set(key,id);counts.push(0);vertices.push(0,0,0);colors.push(0,0,0);
        }
        mapped.push(id);counts[id]++;
        const k=id*3;
        vertices[k]+=pos.x;vertices[k+1]+=pos.y;vertices[k+2]+=pos.z;
        colors[k]+=color.r;colors[k+1]+=color.g;colors[k+2]+=color.b;
      }
      const index=geo.getIndex(),n=index?index.count:points.count;
      for(let k=0;k<n;k+=3){
        const a=mapped[index?index.getX(k):k],b=mapped[index?index.getX(k+1):k+1],c=mapped[index?index.getX(k+2):k+2];
        if(a!==b&&a!==c&&b!==c)indices.push(a,b,c);
      }
    }
  });
  for(let i=0;i<vertices.length;i++){const count=counts[Math.floor(i/3)];vertices[i]/=count;colors[i]/=count;}
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  return geometry;
}

class AnimalBatch {
  private vertices=1024;
  private indices=4096;
  readonly material=new T.MeshLambertMaterial({vertexColors:true});
  readonly mesh=new T.BatchedMesh(32,this.vertices,this.indices,this.material);
  private geometries=new Map<string,number>();
  constructor(private parent:any){
    this.mesh.name='studio-distant-herd';
    this.mesh.layers.set(1);this.mesh.sortObjects=false;
    // Individual bounds are culled for the main, shadow and water cameras.
    this.mesh.frustumCulled=false;this.mesh.perObjectFrustumCulled=true;
    parent.add(this.mesh);
  }
  allocate(type:string,visual:any,width:number) {
    let geometryId=this.geometries.get(type);
    if(geometryId===undefined){
      const geometry=distantPose(visual,width);
      const addV=geometry.getAttribute('position').count,addI=geometry.getIndex()!.count;
      if(this.mesh.unusedVertexCount<addV||this.mesh.unusedIndexCount<addI){
        this.vertices=Math.max(this.vertices*2,this.vertices-this.mesh.unusedVertexCount+addV);
        this.indices=Math.max(this.indices*2,this.indices-this.mesh.unusedIndexCount+addI);
        this.mesh.setGeometrySize(this.vertices,this.indices);
      }
      geometryId=Number(this.mesh.addGeometry(geometry));this.geometries.set(type,geometryId);
      geometry.dispose();
    }
    if(this.mesh.instanceCount===this.mesh.maxInstanceCount)this.mesh.setInstanceCount(this.mesh.maxInstanceCount*2);
    return this.mesh.addInstance(geometryId);
  }
  release(id:number){
    this.mesh.deleteInstance(id);
    if(this.mesh.instanceCount===0){
      this.mesh.removeFromParent();this.mesh.dispose();this.material.dispose();batches.delete(this.parent);
    }
  }
}
const batches=new WeakMap<object,AnimalBatch>();

export function distantAnimal(owner:any,visual:any,type:string,width:number){
  let batch:AnimalBatch|undefined,id=-1,visible=false,disposed=false;
  let scheduled:number|undefined;
  const worldScale=new T.Matrix4().makeScale(width,width,width);
  const matrix=new T.Matrix4();
  const cancel=()=>{
    if(scheduled!==undefined)window.clearTimeout(scheduled);
    scheduled=undefined;
  };
  return {
    set(distant:boolean){
      // A standalone preview has no world parent and keeps its original meshes.
      if(distant && owner.parent && !batch && scheduled===undefined){
        scheduled=window.setTimeout(()=>{
          scheduled=undefined;
          if(disposed||!owner.parent)return;
          batch=batches.get(owner.parent)??new AnimalBatch(owner.parent);
          batches.set(owner.parent,batch);
          id=batch.allocate(type,visual,width);batch.mesh.setVisibleAt(id,false);
        },0);
      }
      if(!distant)cancel();
      if(!batch)return false;
      if(visible!==distant){
        batch.mesh.setVisibleAt(id,distant);visible=distant;visual.visible=!distant;
        owner.userData.studioFar=distant;
      }
      if(distant){owner.updateMatrix();matrix.multiplyMatrices(owner.matrix,worldScale);batch.mesh.setMatrixAt(id,matrix);}
      return distant;
    },
    dispose(){
      disposed=true;cancel();batch?.release(id);delete owner.userData.studioFar;
    },
  };
}
