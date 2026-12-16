import {mobile,mobileBudget} from '../../game/mobile';
import * as T from 'three';

// The owner stays in its normal scene graph, including while a previous LOD is on screen.
// Detached owners are discarded before touching Three's disposed material properties.
const queues = new WeakMap<T.Object3D, StreamWarmup>();
function top(o:T.Object3D) { while(o.parent)o=o.parent; return o; }
// Never use a live mesh as a prototype. V8 would give every such mesh a
// distinct shape, slowing matrix updates and culling long after compilation.
// Three's compile pass only traverses and reads shader inputs. Share the
// geometry, instance attributes and skeleton without cloning their buffers.
function compileLeaf(mesh:T.Mesh,material:T.Material):T.Mesh {
  return Object.assign(Object.create(Object.getPrototypeOf(mesh)),mesh,{children:[],material});
}
export function prepareStream(owner:T.Object3D, ready:()=>void, meshes?:T.Mesh[]) {
  const queue=queues.get(top(owner));
  if(!queue){ready();return;}
  queue.add(owner,ready,meshes);
}

type Program = {isReady():boolean; getUniforms():unknown; program?:WebGLProgram};
type Job = {owner:T.Object3D; ready:()=>void; parts:[T.Mesh,T.Material][];
  textures:Set<T.Texture>; programs:Set<Program>; draws:Map<Program,[T.Mesh,T.Material]>};

export class StreamWarmup {
  private jobs:Job[]=[];
  private managed=new WeakSet<T.Mesh>();
  private seen=new WeakMap<T.Material,Map<number,number>>();
  private background:[T.Mesh,T.Material][]=[];
  private linked=new Set<Program>();
  private stage=new T.Group();
  boost=false;
  get busy(){return this.jobs.length>0||this.background.length>0||this.linked.size>0;}

  // The reverse view can suddenly expose the whole harbor. Collect only new or
  // invalidated variants during the existing cull scan, then submit small batches.
  observe(mesh:T.Mesh){
    if(this.managed.has(mesh))return;
    const inst=mesh as T.InstancedMesh;
    const kind=(inst.isInstancedMesh?1:0)|(inst.instanceColor?2:0)|((mesh as T.SkinnedMesh).isSkinnedMesh?4:0)|
      (mesh.morphTargetInfluences?8:0)|(mesh.geometry.attributes.color?.itemSize===4?16:0);
    for(const mat of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
      if(!mat)continue;
      let variants=this.seen.get(mat);
      if(!variants)this.seen.set(mat,variants=new Map());
      if(variants.get(kind)===mat.version)continue;
      variants.set(kind,mat.version);
      this.background.push([mesh,mat]);
    }
  }
  private advanceBackground(r:T.WebGLRenderer,cam:T.Camera,hdr:T.WebGLRenderTarget){
    const stage=this.stage;
    const limit=this.boost?24:mobile?2:12;
    while(this.background.length&&stage.children.length<limit){
      const [mesh,mat]=this.background.shift()!;
      if(top(mesh)!==this.scene||this.managed.has(mesh))continue;
      if(Array.isArray(mesh.material)?!mesh.material.includes(mat):mesh.material!==mat)continue;
      const leaf=compileLeaf(mesh,mat);
      stage.children.push(leaf);
    }
    if(stage.children.length){
      try{
        r.setRenderTarget(hdr);
        r.compile(stage,cam,this.scene);
        for(const leaf of stage.children){
          const p=(r.properties.get((leaf as T.Mesh).material as T.Material) as {currentProgram?:Program}).currentProgram;
          if(p)this.linked.add(p);
        }
      }finally{stage.children.length=0;}
    }
    for(const p of this.linked){
      if(!p.program||this.initialized.has(p)){this.linked.delete(p);continue;}
      if(!p.isReady())continue;
      p.getUniforms();this.initialized.add(p);this.linked.delete(p);
      if(!this.boost)break;
    }
  }
  // ANGLE can specialize a linked skinning program for its actual vertex layout on the
  // first draw. Exercise one layout per frame before an entire flock fades in.
  private drawn=new WeakSet<Program>();
  private drawCooldown=0;
  private scratch=new T.Scene();
  private pixel=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType});
  private prime(r:T.WebGLRenderer,cam:T.Camera,mesh:T.Mesh,mat:T.Material){
    const scene=this.scratch;
    scene.matrixWorldAutoUpdate=false;scene.fog=this.scene.fog;scene.environment=this.scene.environment;
    const {visible,frustumCulled,material,children}=mesh;
    const {autoUpdate,needsUpdate}=r.shadowMap;
    try{
      this.scene.traverseVisible(o=>{if((o as T.Light).isLight)scene.children.push(o);});
      scene.children.push(mesh);
      mesh.children=[];mesh.material=mat;mesh.visible=true;mesh.frustumCulled=false;
      r.shadowMap.autoUpdate=false;r.shadowMap.needsUpdate=false;
      r.setRenderTarget(this.pixel);r.render(scene,cam);
    }finally{
      scene.children.length=0;
      mesh.children=children;mesh.material=material;mesh.visible=visible;mesh.frustumCulled=frustumCulled;
      r.shadowMap.autoUpdate=autoUpdate;r.shadowMap.needsUpdate=needsUpdate;
    }
  }
  private initialized=new WeakSet<Program>();
  private uploaded=new WeakMap<T.Texture,number>();
  private depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
  constructor(private scene:T.Scene){queues.set(scene,this);}
  add(owner:T.Object3D,ready:()=>void,meshes?:T.Mesh[]){
    const job:Job={owner,ready,parts:[],textures:new Set(),programs:new Set(),draws:new Map()};
    const collect=(o:T.Object3D)=>{
      const m=o as T.Mesh;if(!m.isMesh)return;
      this.managed.add(m);
      for(const mat of Array.isArray(m.material)?m.material:[m.material]){
        job.parts.push([m,mat]);
        for(const v of Object.values(mat))if((v as T.Texture)?.isTexture)job.textures.add(v as T.Texture);
        if(mat instanceof T.ShaderMaterial)for(const u of Object.values(mat.uniforms) as {value?:T.Texture}[]){
          if(u.value?.isTexture&&!u.value.isRenderTargetTexture)job.textures.add(u.value);
        }
      }
    };
    if(meshes)meshes.forEach(collect);else owner.traverse(collect);
    this.jobs.push(job);
  }
  tick(r:T.WebGLRenderer,cam:T.Camera,mirror:T.Camera,hdr:T.WebGLRenderTarget,refl:T.WebGLRenderTarget){
    if(!this.jobs.length&&!this.background.length&&!this.linked.size)return;
    const previous=r.getRenderTarget(),deadline=performance.now()+(this.boost?28:mobile?(mobileBudget.pressure?.45:.85):1.6);
    // Poll link completion first. Three r170 also queries driver logs and uniforms on first use.
    // Unlike compileAsync this holds no timer or disposed material after a stream cancellation.
    try{
      let visits=mobile?Math.min(this.jobs.length,2):this.jobs.length;
      this.drawCooldown=Math.max(0,this.drawCooldown-1);
      while(visits-->0 && this.jobs.length){
        const job=this.jobs.shift()!;
        if(top(job.owner)!==this.scene)continue;
        try{
          const part=job.parts.pop();
          if(part){
            const [mesh,mat]=part;
            // Preserve skinning, morph and instance attributes. Never reparent a live mesh.
            const leaf=compileLeaf(mesh,mat);
            const link=(camera:T.Camera,target:T.WebGLRenderTarget)=>{
              r.setRenderTarget(target);
              r.compile(leaf,camera,this.scene);
              const program=(r.properties.get(leaf.material as T.Material) as {currentProgram?:Program}).currentProgram;
              if(program){
                job.programs.add(program);
                if(camera===cam&&leaf.material===mat&&mat instanceof T.MeshStandardMaterial&&(mesh as T.SkinnedMesh).isSkinnedMesh)
                  job.draws.set(program,[mesh,mat]);
              }
            };
            link(cam,hdr);
            if(!mobile&&mesh.layers.test(mirror.layers))link(mirror,refl);
            if(mesh.castShadow&&r.shadowMap.enabled){
              const depth=this.depth,source=mat as T.MeshStandardMaterial;
              depth.side=mat.shadowSide??(mat.side===T.FrontSide?T.BackSide:mat.side===T.BackSide?T.FrontSide:T.DoubleSide);
              depth.map=source.map??null;depth.alphaMap=source.alphaMap??null;depth.alphaTest=mat.alphaTest;
              leaf.material=mesh.customDepthMaterial??depth;
              // Three draws the directional depth pass with the world lights but an empty
              // (fogless) scene. Restore the live fog even if the driver rejects the shader.
              const fog=this.scene.fog;
              try{this.scene.fog=null;link(cam,hdr);}
              finally{this.scene.fog=fog;depth.map=null;depth.alphaMap=null;}
            }
          }else{
            for(const p of job.programs){
              if(!p.program||this.initialized.has(p)){job.programs.delete(p);continue;}
              if(!p.isReady())continue;
              p.getUniforms();
              this.initialized.add(p);
              job.programs.delete(p);
              break;
            }
            if(!job.programs.size){
              const texture=job.textures.values().next().value;
              if(!texture){
                for(const [program,part] of job.draws){
                  if(!program.program||this.drawn.has(program)){job.draws.delete(program);continue;}
                  if(!this.boost&&this.drawCooldown)break;
                  this.prime(r,cam,...part);this.drawCooldown=this.boost?0:3;
                  this.drawn.add(program);job.draws.delete(program);
                  if(!this.boost)break;
                }
                if(!job.draws.size)job.ready();else this.jobs.push(job);
                if(this.drawCooldown===3)return;
                continue;
              }
              job.textures.delete(texture);
              if(texture.image && texture.version && this.uploaded.get(texture)!==texture.version){
                r.initTexture(texture);this.uploaded.set(texture,texture.version);
              }
            }
          }
          this.jobs.push(job);
        }catch(error){
          console.warn('Stream preparation failed, using normal first draw',error);
          job.ready();
        }
        if(performance.now()>=deadline)break;
      }
      if(performance.now()<deadline&&(this.background.length||this.linked.size))this.advanceBackground(r,cam,hdr);
    }finally{r.setRenderTarget(previous);}
  }
  dispose(){queues.delete(this.scene);this.jobs.length=0;this.background.length=0;this.linked.clear();this.pixel.dispose();this.depth.dispose();}
}
