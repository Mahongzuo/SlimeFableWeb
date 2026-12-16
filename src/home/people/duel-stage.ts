import {mobile,mobileBudget} from '../../game/mobile';
import * as T from 'three';
import {activeMagicScreen} from '../../magic/contracts';
import type {SlimeCharacter} from '../../slime/character';
import type {WorldDefinition} from '../../slime/world';

const radius=11.4;
export const duelWorld=():WorldDefinition=>({
  surfaces:[{min:[-15,-15],max:[15,15],height:0}],
  boxes:[],bounds:{min:[-radius,-3,-radius],max:[radius,12,radius]},
});

function courtTexture(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=768;
  const c=canvas.getContext('2d')!;
  c.fillStyle='#cfbfa2';c.fillRect(0,0,768,768);
  let seed=813;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<15000;i++){
    c.fillStyle=i%3?'rgba(79,65,48,.065)':'rgba(250,246,221,.23)';
    c.fillRect(random()*768,random()*768,1+random()*3,1+random()*1.5);
  }
  c.translate(384,384);
  const circle=(r:number)=>{c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke();};
  c.lineWidth=2;c.strokeStyle='#ae997b';
  for(let r=38;r<=380;r+=38){
    circle(r);
    const count=Math.max(8,Math.round(r/12));
    for(let i=0;i<count;i++){
      const a=(i+(r%76?.5:0))*Math.PI*2/count;
      c.beginPath();c.moveTo(Math.cos(a)*(r-38),Math.sin(a)*(r-38));
      c.lineTo(Math.cos(a)*r,Math.sin(a)*r);c.stroke();
    }
  }
  c.strokeStyle='#456c68';c.lineWidth=6;circle(335);circle(348);circle(93);
  c.strokeStyle='#b78c4e';c.lineWidth=3;circle(324);circle(102);
  for(let i=0;i<8;i++){
    c.save();c.rotate(i*Math.PI/4);c.fillStyle=i%2?'#77928a':'#496f69';
    c.beginPath();c.moveTo(0,-85);c.lineTo(13,-12);c.lineTo(0,0);c.lineTo(-13,-12);c.closePath();c.fill();
    c.restore();
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  return map;
}

export class DuelStage {
  readonly THREE=T;
  readonly renderer=new T.WebGLRenderer({antialias:!mobile,alpha:false,powerPreference:'low-power'});
  readonly camera=new T.PerspectiveCamera(57,1,.04,115);
  readonly scene=new T.Scene();
  readonly controls={enabled:false,target:new T.Vector3(),update(){}};
  readonly sun=new T.DirectionalLight(0xffe2b4,2.4);
  readonly opponentSpellLight=new T.PointLight(0xffffff,0,0,2);
  private sceneColor=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType});
  private blit=new T.Scene();
  private baked=new T.MeshBasicMaterial({map:this.sceneColor.texture,depthTest:false,depthWrite:false});
  private quad=new T.Mesh(new T.PlaneGeometry(2,2),this.baked);
  private flatCamera=new T.OrthographicCamera(-1,1,1,-1,0,2);
  private bufferSize=new T.Vector2();
  private environment=new T.Group();
  private floorMap=courtTexture();
  constructor(mount:HTMLElement){
    this.renderer.setPixelRatio(mobile?mobileBudget.scale:Math.min(1.5,devicePixelRatio));
    this.renderer.domElement.setAttribute('aria-label','切磋练习场');
    mount.prepend(this.renderer.domElement);
    this.camera.layers.enable(1);
    this.scene.background=new T.Color(0xd7e8dd);
    this.scene.fog=new T.FogExp2(0xcbdfd7,.022);
    this.sun.position.set(-14,22,9);
    this.scene.add(this.environment,this.sun,this.opponentSpellLight,new T.HemisphereLight(0xfff6e3,0xa4aeac,1.8));
    this.sceneColor.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
    this.flatCamera.position.z=1;this.blit.add(this.quad);
    this.court();
    this.resize();
  }
  private court(){
    const stone=new T.MeshStandardMaterial({color:0x70918b,roughness:.89});
    const pale=new T.MeshStandardMaterial({color:0xe8d6b7,roughness:.95});
    const bronze=new T.MeshStandardMaterial({color:0x997b54,roughness:.68});
    const add=(g:T.BufferGeometry,m:T.Material,x:number,y:number,z:number)=>{
      const o=new T.Mesh(g,m);o.position.set(x,y,z);this.environment.add(o);return o;
    };
    const slab=add(new T.CylinderGeometry(18.7,19.25,1.35,64),stone,0,-.70,0);
    slab.receiveShadow=true;
    const tile=add(new T.CircleGeometry(18.7,96),new T.MeshStandardMaterial({map:this.floorMap,roughness:.95}),0,0,0);
    tile.rotation.x=-Math.PI/2;
    const shaft=new T.CylinderGeometry(.42,.52,2.9,10);
    const foot=new T.CylinderGeometry(.71,.86,.44,10);
    const cap=new T.CylinderGeometry(.72,.53,.36,10);
    const torch=new T.OctahedronGeometry(.43);
    for(let i=0;i<16;i++){
      const a=Math.PI*2*(i+.5)/16,x=Math.sin(a)*16.8,z=Math.cos(a)*16.8;
      add(foot,stone,x,.22,z);add(shaft,pale,x,1.88,z);add(cap,bronze,x,3.51,z);
      add(torch,stone,x,4.06,z);
    }
    // A second, distant ring sits below the floating court, outside its playable bounds.
    const mountain=new T.ConeGeometry(1,1,6);
    const ridge=new T.MeshStandardMaterial({color:0x80a59b,flatShading:true});
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12,r=54+12*Math.sin(i*6.4),height=13+8*Math.sin(i*2.4);
      const m=add(mountain,ridge,Math.sin(a)*r,-9,Math.cos(a)*r);m.scale.set(12,height,10);m.rotation.y=i;
    }
  }
  private resize(){
    const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight);
    if(this.renderer.domElement.clientWidth===0||this.camera.aspect!==w/h||this.renderer.domElement.width!==Math.floor(w*this.renderer.getPixelRatio())||this.renderer.domElement.height!==Math.floor(h*this.renderer.getPixelRatio())){
      this.renderer.setSize(w,h);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();
    }
    this.renderer.getDrawingBufferSize(this.bufferSize);
    if(this.sceneColor.width!==this.bufferSize.x||this.sceneColor.height!==this.bufferSize.y)this.sceneColor.setSize(this.bufferSize.x,this.bufferSize.y);
  }
  render(actor:SlimeCharacter,time:number){
    this.resize();
    const r=this.renderer,color=this.sceneColor;
    r.setRenderTarget(color);r.render(this.scene,this.camera);
    const screen=activeMagicScreen(r);
    const target=screen?.copyScene(color.texture,color.depthTexture,color.width,color.height);
    if(!target){r.setRenderTarget(null);r.render(this.blit,this.flatCamera);}
    actor.render({color:color.texture,depth:color.depthTexture,time,...(target?{target}:{})});
    if(target)screen!.resolve(target.texture,target.depthTexture,this.camera,color.width,color.height,true);
  }
  dispose(){
    this.opponentSpellLight.dispose();
    const geos=new Set<T.BufferGeometry>(),mats=new Set<T.Material>();
    this.environment.traverse(o=>{if(o instanceof T.Mesh){geos.add(o.geometry);mats.add(o.material);}});
    for(const g of geos)g.dispose();for(const m of mats)m.dispose();
    this.floorMap.dispose();this.sceneColor.dispose();this.quad.geometry.dispose();this.baked.dispose();
    this.renderer.dispose();this.renderer.forceContextLoss();this.renderer.domElement.remove();
  }
}
