import * as T from 'three';
import {FieldSteps} from './field-steps';
import {designs} from './catalogue';
import {bosses,type Boss} from './book';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';

const cache=new Map<string,{refs:number;promise:Promise<any>}>();
const loader=new GLTFLoader();
// Keep colored plumage legible in the atlas' deep directional shadows.
function featherFill(material:T.MeshStandardMaterial){
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.16;');
  };
}
// Keep authored albedo and normal maps. Lift only underlit surfaces and
// catch grazing angles in cool light, without brightening the whole island.
function fieldLight(mat:T.MeshStandardMaterial,fade:{value:number}){
  mat.customProgramCacheKey=()=> 'wild-field-v1';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.wildFade=fade;
    shader.fragmentShader='uniform float wildFade;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 viewDir=normalize(vViewPosition);
      float edge=pow(1.-clamp(dot(normal,viewDir),0.,1.),3.);
      float key=.36+.5*max(0.,dot(normal,normalize(vec3(-.4,.75,.58))));
      vec3 base=diffuseColor.rgb;
      float dark=1.-smoothstep(.08,.6,dot(outgoingLight,vec3(.25,.6,.15)));
      outgoingLight=max(outgoingLight,base*key*vec3(.81,.93,1.05));
      outgoingLight+=dark*(vec3(.009,.014,.024)*key+vec3(.12,.27,.33)*edge);
      if(wildFade>0.){
        float fleck=fract(52.982*fract(dot(floor(gl_FragCoord.xy/2.),vec2(.06711,.00584))));
        if(fleck<wildFade)discard;
        outgoingLight+=vec3(.2,.83,.72)*smoothstep(.0,.16,wildFade)*(1.-smoothstep(0.,.13,fleck-wildFade));
      }
      #include <opaque_fragment>
    `);
  };
}
export class CreatureActor {
  readonly fade={value:0};
  root=new T.Group();
  mixer?:T.AnimationMixer;
  model?:T.Group;
  motions=new Map<string,T.AnimationAction>();
  action?:T.AnimationAction;
  name='';
  dead=false;
  ready:Promise<void>;
  private elapsed=0;
  steps?:FieldSteps;
  constructor(public id:string,source?:ArrayBuffer,private field=false){
    let item=cache.get(id);
    if(!item){
      item={refs:0,promise:source?loader.parseAsync(source,''):loader.loadAsync('/models/invasion/'+id+'.glb')};
      cache.set(id,item);
    }
    item.refs++;
    this.ready=item.promise.then(g=>{
      if(this.dead)return;
      const obj=clone(g.scene) as T.Group;
      obj.traverse((m:any)=>{
        if(!m.isMesh)return;
        m.frustumCulled=false;m.castShadow=true;
        if(this.field&&m.material.isMeshStandardMaterial){
          m.material=m.material.clone();this.accents.push(m.material);
          fieldLight(m.material,this.fade);
        }else if(this.id.replace(/-(mid|far)$/,'') in designs&&m.material.isMeshStandardMaterial)featherFill(m.material);
      });
      if(this.field)this.steps=new FieldSteps(obj);
      this.root.add(obj);this.model=obj;
      const mixer=this.mixer=new T.AnimationMixer(obj);
      for(const clip of g.animations)this.motions.set(clip.name,mixer.clipAction(clip));
      this.play('Idle');mixer.update(0);
    });
  }
  play(name:string,loop=true,fade=.12){
    const action=this.motions.get(name)??this.motions.get('Idle');
    if(!action||this.name===name&&loop)return;
    const changed=this.action!==action;
    if(changed&&this.action){
      if(fade>0)this.action.fadeOut(fade);else this.action.stop();
    }
    this.name=name;this.action=action;
    action.reset().setEffectiveWeight(1).setEffectiveTimeScale(1).setLoop(loop?T.LoopRepeat:T.LoopOnce,loop?Infinity:1);
    action.clampWhenFinished=!loop;
    if(fade>0&&changed)action.fadeIn(fade);
    action.play();
  }
  tick(dt:number,distance=0){
    this.elapsed+=dt;
    if(distance>15&&this.elapsed<(distance>30?.125:.06))return;
    this.steps?.restore();
    this.mixer?.update(this.elapsed);this.elapsed=0;
  }
  private accents:T.MeshStandardMaterial[]=[];
  growth(level:number){
    const stage=level>=30?3:level>=20?2:level>=10?1:0;
    if(!stage)return;
    this.model?.traverse((m:any)=>{
      if(m.isMesh&&m.material.isMeshStandardMaterial){
        const mat=this.field?m.material:(m.material=m.material.clone());
        if(!this.field){this.accents.push(mat);if(this.id in designs)featherFill(mat)}
        mat.emissive.setHex(this.id in designs?parseInt(designs[this.id as keyof typeof designs].palette[2],16):this.id==='io'?0xff661a:this.id==='jinan'?0x3efbff:0x51ffd8);
        mat.emissiveIntensity=[0,.018,.044,.086][stage]*(mat.name==='Lens'?3:1);
        mat.roughness*=1-stage*.086;
      }
      if(!m.isBone)return;
      if(/^(wing|tail0$|feel-?1_0$|plate|mantle|crest|plume)/.test(m.name))m.scale.setScalar(1+stage*.037);
      if(/^head/.test(m.name))m.scale.setScalar(level>=20?1.11:1);
    });
  }
  dispose(){
    if(this.dead)return;this.dead=true;
    this.root.removeFromParent();this.mixer?.stopAllAction();
    this.model?.traverse((m:any)=>m.skeleton?.dispose());
    this.accents.forEach(m=>m.dispose());
    const entry=cache.get(this.id)!;
    if(--entry.refs===0){
      cache.delete(this.id);
      entry.promise.then(g=>g.scene.traverse((m:any)=>{if(m.isMesh){m.geometry.dispose();m.material.map?.dispose();m.material.normalMap?.dispose();m.material.dispose();m.skeleton?.dispose()}})).catch(()=>{});
    }
  }
}

export function turntable(canvas:HTMLCanvasElement,actor:CreatureActor){
  const r=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true});
  const cam=new T.PerspectiveCamera(32,1,.03,60),s=new T.Scene();
  const key=new T.DirectionalLight(0xffebcf,3.12),rim=new T.DirectionalLight(0x97eaff,3);
  key.position.set(-3,6,4);rim.position.set(2,4,-4);
  const fill=new T.DirectionalLight(0xffedce,1.69);fill.position.set(4,1,4);
  s.add(actor.root,key,rim,fill,new T.HemisphereLight(0xfaffff,0xc3aea2,2.5));
  if(actor.id==='gull')for(const light of s.children)if(light instanceof T.Light)light.intensity*=.69;
  const shadow=new T.Mesh(new T.CircleGeometry(1,48),new T.ShaderMaterial({
    transparent:true,depthWrite:false,vertexShader:'varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 u; void main(){gl_FragColor=vec4(.025,.06,.08,.4*(1.-smoothstep(.03,.5,length(u-.5))));}'}));
  s.add(shadow);shadow.rotation.x=-Math.PI/2;shadow.position.y=-.05;
  const big=bosses.includes(actor.id as Boss);
  shadow.scale.setScalar(big?2.5:1.05);
  const contact:T.Mesh[]=[];
  if(actor.id==='mantis')for(let i=0;i<4;i++){
    const o=shadow.clone();o.scale.setScalar(.32);s.add(o);contact.push(o);
  }
  const view={angle:.65,zoom:1,pitch:.22,head:false};
  canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)){view.angle-=e.movementX*.012;view.pitch=Math.min(1.3,Math.max(-.16,view.pitch+e.movementY*.009))}};
  canvas.onwheel=e=>{e.preventDefault();view.zoom=Math.min(2.4,Math.max(.62,view.zoom+e.deltaY*.001))};
  function draw(){
    const w=canvas.clientWidth||720,h=canvas.clientHeight||480;
    if(canvas.width!==w||canvas.height!==h)r.setSize(w,h,false);
    cam.aspect=w/h;cam.updateProjectionMatrix();
    const p=new T.Vector3(0,actor.id==='mantis'?1.49:big?1.13:.61,actor.id==='jinan'?-1:0);
    if(!view.head&&actor.id==='mantis'&&actor.action){
      const t=actor.action.time/actor.action.getClip().duration;
      if(actor.name==='Down'){p.y-=.82*Math.min(1,t*1.45);p.z+=.82*Math.min(1,t*1.45)}
      else if(['Cross','E','Slash','Heavy','R','Q'].includes(actor.name))p.z+=.83*Math.exp(-Math.pow((t-.57)/.17,2));
    }
    if(view.head)actor.model?.getObjectByName('head')?.getWorldPosition(p);
    const d=(view.head?actor.id==='gull'?.91:big?2.95:2:actor.id==='gull'?3.84:actor.id==='jinan'?10.5:big?8.68:4.92)*view.zoom*Math.max(1,1.15/cam.aspect);
    cam.position.set(Math.sin(view.angle)*Math.cos(view.pitch),Math.sin(view.pitch),Math.cos(view.angle)*Math.cos(view.pitch)).multiplyScalar(d).add(p);
    for(let i=0;i<contact.length;i++){
      const o=contact[i];actor.model?.getObjectByName('leg'+(i<2?-1:1)+'_'+i%2+'f')?.getWorldPosition(o.position);
      o.visible=o.position.y<.36;o.position.y=-.038;
    }
    cam.lookAt(p);r.render(s,cam);
  }
  return {view,draw,dispose(){actor.dispose();shadow.geometry.dispose();shadow.material.dispose();r.dispose();r.forceContextLoss()}};
}
