import {identity,counterNames} from '../../slime/resonance';
import {playFormCue} from '../../audio/effects';
import {FluidEchoes,type EchoFrame} from './fluid-echo';
import {locale} from '../../i18n/locale';
import {prepareStream} from '../render/stream-warmup';
import * as T from 'three';
import type {SlimeCharacter} from '../../slime/character';
import type {Vec} from '../../slime/types';
import type {LifeData} from '../../life/state';
import type {Interactable} from '../../zones/types';
import type {MapMarker} from '../people/map';
import {beijingDay} from '../../life/clock';
import {DUEL_RADIUS,FormCombat} from './combat';
import {VisitorRoute} from './visitor-route';
import {equipped,profileFor,rewards,saveKit,slots,validKit,type Profile,type Slot,type SavedKit} from './loadout';
import {tiers} from './repertoire';
import {FormCamera} from './camera';
import {DuelScene} from './duel-scene';
import {FormControls, type FormAction} from './controls';
import type {FormActor, FormVisuals} from './visual';
import {claimed,clue,districts,fighters,finishVictory,formBonus,formJournal,names,schedule,visitPoint,type Body,type Fighter} from './journal';

interface Host {
  shoePrint?:(side:number)=>boolean;
  daylight?:{value:number};
  spherical?:boolean;
  echoFrame?:()=>EchoFrame|undefined;
  surfaceUp?:(position:T.Vector3)=>T.Vector3;
  slime:SlimeCharacter;scene:T.Scene;camera:T.PerspectiveCamera;renderer:T.WebGLRenderer;
  life:()=>LifeData;seed:()=>string;save:()=>void;sync:()=>void;toast:(text:string)=>void;
  available:()=>boolean;special:()=>boolean;occupied:(x:number,z:number)=>boolean;
}
const commands={light:'light',heavy:'heavy',dodge:'dodge',E:'skill',R:'technique',Q:'ultimate'} as const;
type ActorSlot={preparing?:boolean;actor?:FormActor;pending?:Promise<FormActor|undefined>;retry:number;returning?:VisitorRoute};
interface Match {id:Fighter;day:string;center:Vec;kits:Partial<Record<Profile,SavedKit>>}

export class IslandForms {
  readonly combat:FormCombat;
  private readonly fluidEcho:FluidEchoes;
  readonly controls:FormControls;
  private readonly shots:FormCamera;
  private visual?:FormVisuals;
  private initializing?:Promise<FormVisuals>;
  private mark=new T.Mesh(new T.RingGeometry(.085,.11,4),new T.MeshBasicMaterial({color:0xffedaf,transparent:true,depthWrite:false,side:T.DoubleSide}));
  private npcs=new Map<Fighter,ActorSlot>();
  get cookingActor(){return this.combat.form==='slime'?undefined:this.bodies.get(this.combat.form)?.actor?.root}
  private bodies=new Map<Fighter,ActorSlot>();
  private echoes=new Map<Fighter,ActorSlot>();
  private previous:Body='slime';
  private profile(){return profileFor(this.combat.form,this.combat.element);}
  private art(slot:Slot){
    const p=this.profile(),kit=(this.match?.kits??this.book.kits)[p]?.kit??{};
    return equipped(p,kit,slot);
  }
  private warmProfile(){
    const p=this.profile(),kit=(this.match?.kits??this.book.kits)[p]?.kit;
    if(!kit)return;
    for(const slot of slots){
      const a=equipped(p,kit,slot);if(!a)continue;
      const pool=a.owner===p?this.bodies:this.echoes,actor=pool.get(a.owner)?.actor;
      if(!actor)void this.load(a.owner,pool);
      else if(a.move)actor.prepareElements();
    }
  }
  private use(slot:Slot){
    const a=this.art(slot);if(!a)return false;
    if(this.changing||this.controls.modalOpen)return true;
    const pool=a.owner===this.combat.form?this.bodies:this.echoes;
    if(!pool.get(a.owner)?.actor){
      void this.load(a.owner,pool);this.host.toast('正在准备'+names[a.owner]+'，请稍后再试');return true;
    }
    if(this.combat.castArt(a)){
      if(this.combat.form==='slime')this.host.slime.resonateBorrow?.(slot);
    }else if(this.combat.remaining(a)<=0&&!a.native)this.host.toast('收招后可施放'+a.name);
    return true;
  }
  private locations=new Map<Fighter,Vec>();
  private ring?:T.Mesh;
  private match?:Match;
  private scene?:DuelScene;
  private sceneStep=0;
  get presenting(){return !!this.scene;}
  private checkIn=0;
  private changing?:{to:Body;time:number};
  private loadingChoice?:Body;
  private suspended=false;
  private restoreAfter=0;
  private dead=false;
  private readonly headPoint=new T.Vector3();
  private readonly headNdc=new T.Vector3();
  private nextSightCheck=0;
  private headOccluded=false;
  private readonly restoreRender:()=>void;
  constructor(private host:Host){
    const s=host.slime;
    this.mark.visible=false;this.mark.layers.set(host.spherical?0:3);host.scene.add(this.mark);
    this.fluidEcho=new FluidEchoes(host.scene,s,host.spherical?0:3,host.echoFrame);
    this.shots=new FormCamera(host.camera,s.world);
    this.combat=new FormCombat(s,{
      bonus:id=>formBonus(this.book,id),
      event:(side,id,event)=>{
        this.shots.impact(side,id,event);
        if(side==='player'&&event.type==='perfect'){
          if(id==='slime')this.fluidEcho.reveal();
          if(this.combat.active)host.toast(locale()==='en'?'Perfect dodge':'完美闪避');
        }
        if(id==='slime')return;
        const actor=(event.assist?this.echoes:side==='player'?this.bodies:this.npcs).get(id)?.actor;
        if(actor)this.visual?.event(actor,event);
      },
      finish:(won,time)=>this.finish(won,time),
    });
    s.onDashStart=()=>{if(this.combat.startSlimeDodge())this.fluidEcho.remember()};
    s.islandSkills={
      cast:slot=>this.available()&&this.combat.form==='slime'&&this.use(slot),
      hud:state=>{
        if(!this.available()||this.combat.form!=='slime')return;
        for(const skill of state.skills){
          const a=this.art(skill.slot);if(!a)continue;
          const cd=this.combat.remaining(a);
          Object.assign(skill,{trial:false,name:names[a.owner]+' · '+a.name,shortName:a.name,cd,maxCd:a.cd,energyCost:0,ready:cd<=.01});
        }
      },
    };
    this.controls=new FormControls({
      skip:()=>this.scene?.skip(),
      book:()=>this.book,profile:()=>this.profile(),dash:()=>{if(this.available()&&!this.controls.modalOpen)s.startHomeDash();},
      nativeName:(el,slot)=>s.skills.snapshot(el).skills.find(k=>k.slot===slot)!.name,
      quick:()=>{
        if(this.previous===this.combat.form)this.controls.showWheel();
        else void this.choose(this.previous);
      },
      save:draft=>{
        if(this.match)return false;
        this.host.sync();
        const keys=Object.keys(draft) as Profile[];
        if(keys.some(p=>!validKit(this.book,p,draft[p]!)))return false;
        for(const p of keys)saveKit(this.book,p,draft[p]!);
        this.host.save();this.warmProfile();this.host.toast('技能搭配已保存');return true;
      },
      canvas:host.renderer.domElement,enabled:()=>this.available(),form:()=>this.combat.form,
      choose:id=>{void this.choose(id);},
      action:a=>{
        if(this.changing||this.controls.modalOpen)return;
        if(a==='E'||a==='R'||a==='Q')this.use(a);
        else this.combat.command(commands[a]);
      },
      pointerMenu:open=>s.setMenuPointer('forms',open),clearMovement:()=>{s.keys.clear();s.cancelMagicInput();s.setGardenWalk(null);},
      look:()=>s.requestMouseLook(),jump:()=>s.jump(),jumpHold:held=>s.setJumpHeld(held),
      walk:(x,forward)=>s.setGardenWalk(x||forward?[Math.cos(s.yaw)*x-Math.sin(s.yaw)*forward,-Math.sin(s.yaw)*x-Math.cos(s.yaw)*forward]:null),
      element:id=>{if((this.available()||s.swimming&&this.host.available())&&(this.match||this.combat.form==='slime')&&!this.controls.modalOpen&&!this.combat.frozen)s.setElement(id);},
      preview:id=>this.npcs.get(id)?.actor?.prepareElements(),
      start:(id,tier)=>this.start(id,false,tier),yield:()=>this.finish(false,this.combat.elapsed),
      retry:id=>this.start(id,true),dismiss:()=>{this.checkIn=0;},
    });
    // Shot cameras and the player's orbit both settle after simulation. Use the main draw's final matrices.
    const scene=host.scene,previous=scene.onBeforeRender;
    const beforeRender:T.Scene['onBeforeRender']=(...args)=>{
      previous.apply(scene,args);
      if(args[2]===host.camera)this.projectOpponent();
    };
    scene.onBeforeRender=beforeRender;
    this.restoreRender=()=>{if(scene.onBeforeRender===beforeRender)scene.onBeforeRender=previous;};
    if(!host.spherical)window.addEventListener('pagehide',e=>{if(!e.persisted)this.dispose();});
  }
  private get book(){return formJournal(this.host.life());}
  private projectOpponent(){
    if(!this.match||this.controls.modalOpen)return;
    const head=this.npcs.get(this.match.id)?.actor?.displayedHead;
    if(!head){this.controls.positionOpponent();return;}
    const camera=this.host.camera,p=this.headPoint;
    head.getWorldPosition(p);p.y+=.12;
    const ndc=this.headNdc.copy(p).applyMatrix4(camera.matrixWorldInverse);
    if(ndc.z>=-camera.near){this.controls.positionOpponent();return;}
    ndc.applyMatrix4(camera.projectionMatrix);
    if(Math.abs(ndc.x)>1||Math.abs(ndc.y)>1||Math.abs(ndc.z)>1){this.controls.positionOpponent();return;}
    const now=performance.now();
    if(now>=this.nextSightCheck){
      this.nextSightCheck=now+100;
      this.headOccluded=!!this.host.slime.world.cast(camera.position.toArray() as Vec,p.toArray() as Vec,.01,true);
    }
    if(this.headOccluded)this.controls.positionOpponent();
    else this.controls.positionOpponent(50*(1+ndc.x),50*(1-ndc.y));
  }
  private faceSurface(root:T.Object3D,yaw:number){
    root.rotation.set(0,yaw,0);
    if(this.host.surfaceUp)root.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),this.host.surfaceUp(root.position)));
  }
  private inAtlas=false;
  atlasMode(on:boolean){
    if(on===this.inAtlas)return;
    this.fluidEcho.clear();this.inAtlas=on;this.locations.clear();this.checkIn=0;
    for(const slot of this.npcs.values())if(slot.actor)slot.actor.root.visible=false;
  }
  visitors?:T.Group;
  atlasObjects(){
    const objects:T.Object3D[]=this.visitors?[this.visitors]:[];
    for(const pool of [this.bodies,this.echoes,this.npcs])for(const slot of pool.values())if(slot.actor?.root.visible){
      slot.actor.collectAtlasObjects(objects);
    }
    if(this.fluidEcho.root.children.length)objects.push(this.fluidEcho.root);
    if(this.mark.visible)objects.push(this.mark);
    if(this.ring)objects.push(this.ring);
    if(this.scene)objects.push(this.scene.sparks);
    return objects.filter(Boolean);
  }
  setTravelling(away:boolean){
    if(away)this.fluidEcho.clear();
    for(const [id,slot] of this.bodies)if(slot.actor)slot.actor.root.visible=!away&&id===this.combat.form;
  }
  get busy(){return !!this.match || this.presenting || this.controls.modalOpen;}
  private available(){return !this.dead && this.host.available() && !this.host.special() && !this.host.slime.swimming;}
  private graphics(){
    if(!this.initializing)this.initializing=import('./visual').then(({FormVisuals})=>{
      if(this.dead)throw Error('场景已关闭');
      return this.visual=new FormVisuals(this.host.scene,this.host.camera,this.host.renderer,this.host.daylight);
    }).catch(err=>{this.initializing=undefined;throw err;});
    return this.initializing;
  }
  private load(id:Fighter,slots:Map<Fighter,ActorSlot>){
    const slot:ActorSlot=slots.get(id)??{retry:0};slots.set(id,slot);
    if(slot.actor)return Promise.resolve(slot.actor);
    if(slot.pending)return slot.pending;
    if(performance.now()<slot.retry)return Promise.resolve(undefined);
    slot.pending=this.graphics().then(v=>v.actor(id)).then(a=>{
      if(this.dead||slots.get(id)!==slot){a.dispose();return;}
      if(slots===this.echoes)a.makeEcho();
      a.root.visible=false;
      if(slots===this.npcs&&!this.host.spherical&&!this.inAtlas){
        slot.preparing=true;
        prepareStream(a.root,()=>{slot.preparing=false;});
      }
      return slot.actor=a;
    }).catch(err=>{
      slot.retry=performance.now()+5000;
      console.warn('幻形资源读取失败',id,err);
      if(slots===this.bodies)this.host.toast(names[id]+'的资源暂时无法读取，请稍后再试');
      return undefined;
    }).finally(()=>{slot.pending=undefined;});
    return slot.pending;
  }
  private async choose(id:Body,restore=false){
    if(!this.available()||this.changing||this.loadingChoice||id===this.combat.form)return;
    if(!this.combat.canSwitch){if(!restore)this.host.toast('收招或受击硬直结束后可以换形');return;}
    this.loadingChoice=id;
    const ready=id==='slime'||await this.load(id,this.bodies);
    if(this.loadingChoice!==id)return;
    this.loadingChoice=undefined;
    if(!ready||!this.available()||!this.combat.canSwitch||this.controls.paused||this.presenting)return;
    const s=this.host.slime,actor=id==='slime'?undefined:this.bodies.get(id)?.actor;
    if(actor){actor.root.position.fromArray(s.position);actor.root.rotation.y=this.combat.playerYaw;void actor.warm();}
    const previous=this.combat.form==='slime'?undefined:this.bodies.get(this.combat.form)?.actor;
    const from=this.combat.form;
    if(!this.combat.setForm(id))return;
    this.previous=from;this.warmProfile();
    for(const [key,slot] of this.bodies)if(slot.actor)slot.actor.root.visible=key===id;
    this.changing={to:id,time:0};
    this.visual?.transform(actor??null,[...s.position],id,previous);
    if(!restore){this.book.selected=id;this.host.save();}
  }
  private clearing=(x:number,z:number)=>{
    if(this.host.occupied(x,z))return false;
    const w=this.host.slime.world,y=w.terrain(x,z);
    if(y===null)return false;
    for(let i=-1;i<8;i++){
      const dx=i<0?0:4*Math.cos(i*Math.PI/4),dz=i<0?0:4*Math.sin(i*Math.PI/4);
      const px=x+dx,pz=z+dz,h=w.support(px,pz,y+2,true),soil=w.terrain(px,pz),fluid=w.fluid(px,pz);
      if(h===null||soil===null||h-soil>.45||Math.abs(h-y)>1.5||(fluid!==null&&fluid>h+.04))return false;
      if(w.cast([x,y+.85,z],[px,h+.85+(i<0?.8:0),pz],.32))return false;
    }
    return true;
  };
  private refresh(){
    if(this.host.spherical||this.inAtlas)return;
    const book=this.book,world=this.host.slime.world;
    const changed=schedule(book,beijingDay(),this.host.seed(),this.clearing);
    const previous=new Map(this.locations);
    this.locations.clear();
    for(const id of fighters){
      const v=book.visits[id];if(!v)continue;
      const [x,z]=visitPoint(v),y=world.terrain(x,z)??0;
      this.locations.set(id,[x,world.support(x,z,y+.45,true)??y,z]);
      const before=previous.get(id),slot=this.npcs.get(id);
      if(slot?.returning&&before&&(before[0]!==x||before[2]!==z))slot.returning=undefined;
    }
    if(changed)this.host.save();
  }
  markers():MapMarker[]{
    const result:MapMarker[]=[];
    for(const [id,point] of this.locations){
      const v=this.book.visits[id];if(!v)continue;
      const feet=this.visitorPosition(id,point);
      let position=feet;
      if(!v.found){
        // Mark the landmark-facing edge of today's clearing. These eight directions are checked by clearing().
        const anchor=districts[v.district].anchor;
        const angle=Math.round(Math.atan2(anchor[2]-feet[2],anchor[0]-feet[0])/(Math.PI/4))*Math.PI/4;
        const x=feet[0]+4*Math.cos(angle),z=feet[2]+4*Math.sin(angle);
        position=[x,this.host.slime.world.support(x,z,feet[1]+2,true)??feet[1],z];
      }
      result.push({id:'forms-'+this.book.date+'-'+id,label:names[id]+(v.found?' · 原地挑战':' · 今日线索'),
        position,island:'home',kind:v.found?'known':'unknown',
        detail:v.found?'靠近按 F 邀战':clue(this.book,id)+'沿亮黄色箭头进入圈内的空地。',radius:2.4,
        searchArea:v.found?undefined:{radius:8,destination:feet},
        portrait:v.found?'/forms/pick-'+id+'.webp':undefined});
    }
    return result;
  }
  spots():Interactable[]{
    if(this.inAtlas||this.host.spherical||!this.available()||this.busy)return [];
    return [...this.locations].filter(([id])=>this.npcs.get(id)?.actor?.root.visible).map(([id,position])=>({
      id:'invite-'+id,position:this.visitorPosition(id,position),radius:3.4,prompt:()=>({title:names[id],sub:'F · 原地邀战'}),
      promptAnchor:()=>{
        const head=this.npcs.get(id)?.actor?.displayedHead;
        if(!head){
          const [x,y,z]=this.visitorPosition(id,position);
          return [x,y+2,z];
        }
        const p=head.getWorldPosition(this.headPoint);
        // From below, the near side of the hair projects above the crown bone.
        const eye=this.host.camera.position;
        const rise=(p.y-eye.y)/Math.max(.01,p.distanceTo(eye));
        const hairDepth=id==='phoebe'?.29:.26;
        return [p.x,p.y+Math.max(.12,.05+hairDepth*rise),p.z];
      },
      act:()=>{void this.npcs.get(id)?.actor?.warm();this.controls.invite(id,!claimed(this.book,this.book.date,id));},
    }));
  }
  private visitorPosition(id:Fighter,home:Vec):Vec{
    const slot=this.npcs.get(id);
    return slot?.returning&&slot.actor?slot.actor.root.position.toArray() as Vec:home;
  }
  private start(id:Fighter,retry=false,tier=this.combat.tier){
    if(this.inAtlas||this.host.spherical)return;
    if(beijingDay()!==this.book.date){
      this.controls.close();this.refresh();this.host.toast('新一天的来客已换位置，可在地图查看线索');return;
    }
    const p=this.locations.get(id),s=this.host.slime;
    if(!p||!this.available())return;
    const feet=this.visitorPosition(id,p);
    const distance=Math.hypot(feet[0]-s.position[0],feet[2]-s.position[2]);
    if(distance>DUEL_RADIUS || retry&&Math.hypot(p[0]-s.position[0],p[2]-s.position[2])>DUEL_RADIUS){
      if(!retry)return;
      const dx=p[0]-feet[0],dz=p[2]-feet[2],gap=Math.hypot(dx,dz);
      const offset:Vec=gap>2?[dx/gap*1.8,0,dz/gap*1.8]:[0,0,1.8];
      const spot=s.world.moveCapsule(feet,offset,.32,1.65).position;
      spot[1]=s.world.support(spot[0],spot[2],feet[1]+.5,true)??feet[1];s.teleport(spot);
    }
    this.controls.close();this.match={id,day:this.book.date,center:[...p],kits:structuredClone(this.book.kits)};
    this.combat.start(id,[...feet],p,tier);this.createBoundary(p);
    const slot=this.npcs.get(id);if(slot)slot.returning=undefined;
    this.beginScene(id,feet);
  }
  private beginScene(id:Fighter,feet:Vec,result?:string){
    const scene=this.scene=new DuelScene(id,result,this.combat.form,[...feet],this.host.slime.position,this.shots.reducedMotion);
    this.host.scene.add(scene.sparks);
    this.shots.beginScene(scene);
    this.controls.startScene(id,!!result);
    this.mark.visible=false;
    this.sceneStep=0;
  }
  private endScene(){
    this.scene?.dispose();this.scene=undefined;this.sceneStep=0;
    this.controls.endScene();this.shots.reset();
  }
  private playScene(scene:DuelScene){
    const dt=this.sceneStep;this.sceneStep=0;
    if(dt>0)scene.advance(dt);
    // Let the last strike disperse without ticking projectiles, skills or damage callbacks.
    const s=this.host.slime;
    if(scene.result&&dt>0)s.slashVfx?.update(dt,s.elapsed+scene.progress*scene.duration,s.position);
    const npc=this.npcs.get(scene.id)?.actor;
    if(npc){
      npc.root.visible=true;npc.root.position.fromArray(scene.feet);
      if(dt){
        const yaw=npc.root.rotation.y;
        const turn=Math.atan2(Math.sin(scene.direction-yaw),Math.cos(scene.direction-yaw));
        this.faceSurface(npc.root,yaw+turn*(1-Math.exp(-dt*9)));
        npc.pose(dt,0);
        if(!scene.reduced)npc.salute(scene.progress,scene.gesture,!!scene.result);
      }
    }
    const body=scene.body==='slime'?undefined:this.bodies.get(scene.body)?.actor;
    if(body){
      body.root.visible=true;body.root.position.fromArray(s.position);
      if(dt)body.pose(dt,0);
    }
    this.shots.frameScene(scene);
    this.controls.sceneFrame(scene.weight);
    if(scene.done){
      if(scene.result)this.controls.result(scene.id,true,scene.result);
      this.endScene();
    }
  }
  private finish(won:boolean,time:number){
    const match=this.match;if(!match)return;
    const slot=this.npcs.get(match.id);
    if(slot?.actor)slot.returning=new VisitorRoute();
    this.match=undefined;this.combat.stop();this.removeBoundary();this.clearEffects(false);
    let message='调整站位或换一套招式，再来一场。';
    if(won){
      this.host.sync();
      const before=formBonus(this.book,match.id),gained=rewards(this.book,match.id,this.combat.tier);
      const life=this.host.life(),paid=finishVictory(life,match.day,match.id,Math.max(.01,time),this.combat.tier);this.host.save();
      const after=formBonus(this.book,match.id);
      message=[names[match.id]+'幻形生命与伤害 '+(after>before?'提升至':'维持')+' +'+after+'%',
        paid.shells?'贝壳 +'+paid.shells:'今日首胜已领取',
        '用时 '+time.toFixed(1)+' 秒','历史最快 '+this.book.fastest[match.id]!.toFixed(1)+' 秒'].join(' · ');
      if(gained.length)message+='。新习得 '+gained.map(a=>a.name).join('、')+'。在技能装配中选择招式。';
    }
    const detail=tiers[this.combat.tier].label+' · '+message;
    if(won&&slot?.actor)this.beginScene(match.id,slot.actor.root.position.toArray() as Vec,detail);
    else this.controls.result(match.id,won,detail);
  }
  private createBoundary(point:Vec){
    this.removeBoundary();
    const pos:number[]=[],index:number[]=[],world=this.host.slime.world;
    for(let i=0;i<=120;i++){
      const a=i/120*Math.PI*2;
      for(const r of [DUEL_RADIUS-.06,DUEL_RADIUS+.06]){
        const x=point[0]+r*Math.cos(a),z=point[2]+r*Math.sin(a);
        pos.push(x,(world.terrain(x,z)??point[1])+.065,z);
      }
      if(i){const k=i*2;index.push(k-2,k,k-1,k-1,k,k+1);}
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(index);
    this.ring=new T.Mesh(g,new T.MeshBasicMaterial({color:0x83eaca,transparent:true,opacity:.58,side:T.DoubleSide,depthWrite:false}));
    this.ring.layers.set(this.host.spherical?0:3);this.host.scene.add(this.ring);
  }
  private removeBoundary(){
    if(!this.ring)return;
    this.ring.removeFromParent();this.ring.geometry.dispose();this.ring.material.dispose();this.ring=undefined;
  }
  private clearEffects(resetCamera=true){
    this.fluidEcho.clear();
    if(resetCamera)this.shots.reset();
    this.controls.updateUltimate(null);
    for(const slot of [...this.bodies.values(),...this.npcs.values(),...this.echoes.values()])slot.actor?.suspend();
  }
  private returnToClearing(slot:ActorSlot,actor:FormActor,home:Vec,dt:number){
    if(dt<=0)return;
    const pos=actor.root.position;
    const next=slot.returning!.walk(this.host.slime.world,pos.toArray() as Vec,home,1.8*dt,dt);
    const x=next[0]-pos.x,z=next[2]-pos.z,speed=Math.hypot(x,z)/dt;
    if(speed>.01){
      const yaw=Math.atan2(x,z)-actor.root.rotation.y;
      actor.root.rotation.y+=Math.atan2(Math.sin(yaw),Math.cos(yaw))*(1-Math.exp(-dt*12));
      pos.fromArray(next);
    }
    if(Math.hypot(home[0]-pos.x,home[2]-pos.z)<.001&&Math.abs(pos.y-home[1])<.1)slot.returning=undefined;
    actor.pose(dt,speed);
  }
  /** Called before locomotion, including frames owned by other activities. */
  prepare(dt:number){
    this.shots.beforeFrame();
    const s=this.host.slime;
    if(this.match&&s.swimming){
      const center=this.match.center;
      this.finish(false,this.combat.elapsed);
      s.teleport([...center]);s.swimming=false;s.submerged=false;
    }
    const special=this.host.special()||s.swimming;
    if(special&&!this.suspended){
      if(this.scene)this.endScene();
      this.suspended=true;this.loadingChoice=undefined;this.changing=undefined;
      // Swimming puts away the human form, but does not end a shore encounter.
      if(!this.combat.wildActive||this.host.special())this.combat.stop();
      this.match=undefined;this.removeBoundary();this.controls.close();this.clearEffects();
      this.combat.setForm('slime',true);s.setHumanoid(false);
      for(const slot of this.bodies.values())if(slot.actor)slot.actor.root.visible=false;
    }
    if(!special&&this.suspended){this.suspended=false;this.restoreAfter=0;}
    if(this.scene){
      this.sceneStep=this.available()&&!this.controls.paused?dt:0;
      return 0;
    }
    if(!this.available())return dt;
    if(this.controls.paused)return 0;
    return this.controls.wheelOpen?dt*.25:dt;
  }
  update(dt:number){
    if(this.dead)return;
    if(this.scene){
      this.playScene(this.scene);
      if(this.scene)return;
      // Repaint the correct HUD on the handoff frame without advancing combat.
      dt=0;
    }
    const s=this.host.slime,c=this.combat,enabled=this.available();
    // Date and current terrain are sampled outside active matches so a midnight victory settles on the starting day.
    this.checkIn-=dt;
    if(enabled && this.checkIn<=0 && !this.busy){this.checkIn=3;this.refresh();}
    const step=enabled&&!this.controls.paused?dt:0;
    const priorUltimate=c.frozen;
    if(!enabled&&s.swimming&&c.wildActive&&this.host.available()&&!this.host.special()&&!this.controls.paused)c.update(dt);
    if(enabled)this.warmProfile();
    if(step>0){
      this.restoreAfter-=step;
      if(this.book.selected!==c.form&&!this.changing&&!this.loadingChoice&&!this.busy&&this.restoreAfter<=0){
        this.restoreAfter=5;void this.choose(this.book.selected,true);
      }
      this.fluidEcho.step(step);
      c.update(step);
      if(this.scene){this.playScene(this.scene);return;}
      if(this.changing){
        this.changing.time+=step;
        s.plantingPose(Math.min(1,this.changing.time/.32));
        if(this.changing.time>=.25)s.setHumanoid(this.changing.to!=='slime');
        if(this.changing.time>=.6)this.changing=undefined;
      }
    }
    const opponent=c.foe,ultimate=c.playerUltimate;
    this.controls.updateUltimate(ultimate);
    if(step>0)this.shots.update(step,{form:c.form,position:s.position,pose:c.playerPose},opponent??undefined,s.arm,ultimate);
    else if(!this.suspended)this.shots.hold();
    for(const id of fighters){
      const p=this.locations.get(id),foe=this.match?.id===id?c.foe:null,at=foe?.position??p;
      const distance=at?Math.hypot(at[0]-s.position[0],at[2]-s.position[2]):Infinity;
      if(distance<38 && enabled&&!this.npcs.get(id)?.actor)void this.load(id,this.npcs);
      const actor=this.npcs.get(id)?.actor;
      if(actor){
        if(distance>52){actor.dispose();this.npcs.delete(id);continue;}
        const slot=this.npcs.get(id)!;
        actor.root.visible=!!at&&!this.suspended&&!slot.preparing;
        if(at&&slot.returning&&!foe){
          this.returnToClearing(slot,actor,at,this.controls.paused?0:step);
        }else if(at){
          actor.root.position.fromArray(at);
          if(foe){
            this.faceSurface(actor.root,foe.yaw);
            if(step&&!priorUltimate&&!c.frozen&&!c.foeStopped)actor.pose(step,foe.pose?.speed??0,foe.pose);
          }else if(step){
            const watch=distance>.4&&distance<12&&Math.abs(s.position[1]-at[1])<4;
            actor.pose(step,0,undefined,undefined,watch?Math.atan2(s.position[0]-at[0],s.position[2]-at[2]):null);
          }
          const v=this.book.visits[id];
          if(!this.inAtlas&&!this.host.spherical&&v&&!v.found&&enabled&&distance<10&&Math.abs(s.position[1]-at[1])<4 &&
            !s.world.cast([s.position[0],s.position[1]+1,s.position[2]],[at[0],at[1]+1,at[2]],.04)){
            v.found=true;this.host.save();this.host.toast('发现'+names[id]+' · 已在地图标记，靠近按 F 邀战');
          }
        }
      }
    }
    const body=c.form==='slime'?undefined:this.bodies.get(c.form)?.actor;
    if(body){
      body.root.visible=!this.suspended;
      body.root.position.fromArray(s.position);this.faceSurface(body.root,c.playerYaw);
      if(step){
        const [vx,vy,vz]=s.velocity,speed=Math.hypot(vx,vz);
        const launching=!s.grounded&&s.jumps===1&&vy>1&&speed>1&&
          ['idle','walk','run','land'].includes(body.locomotionState);
        const wall=launching?s.world.wall(s.position,[vx,vz],Math.min(1.4,.35+speed*.2)):null;
        const height=wall?wall.top-s.position[1]:0;
        body.pose(step,speed,c.playerPose,{grounded:s.grounded,verticalVelocity:vy,jumps:s.jumps,
          morphing:!!this.changing,lowObstacleAhead:height>.2&&height<.92});
        const contact=body.contact;
        if(contact&&!this.suspended&&!s.swimming&&!s.cling&&!s.inputLock){
          const snowy=contact!=='jump'&&this.host.shoePrint?.(contact==='land'?0:contact);
          const type=contact==='jump'?'jump':contact==='land'?'land':'step';
          playFormCue({form:body.id,type,snowy,run:body.locomotionState==='run'});
        }
      }
    }
    if(step){
      for(const [id,slot] of this.bodies)if(id!==c.form)slot.actor?.residue(step,c.hazardsFor(id),c.spellsFor(id));
      for(const [id,slot] of this.echoes){
        const actor=slot.actor,echo=c.assistant(id);
        if(!actor)continue;
        if(!echo){if(actor.root.visible)actor.suspend();continue;}
        actor.root.visible=true;actor.root.position.fromArray(echo.position);this.faceSurface(actor.root,echo.yaw);
        actor.pose(step,0,echo.pose);
        actor.echo(.64*Math.max(0,1-echo.tail/.36));
      }
      this.visual?.update(step);
    }
    const cds:Partial<Record<FormAction,number>>={};
    for(const a of Object.keys(commands) as FormAction[])cds[a]=c.cooldowns[commands[a]];
    const labels:Partial<Record<FormAction,string>>={};
    const resonance=this.host.slime.resonance,enemy=resonance?.marked;
    if(resonance?.counter)labels.light=counterNames[identity(c.form,this.host.slime.element)][locale()==='en'?1:0];
    this.mark.visible=!!enemy&&enemy.health>0&&this.host.slime.combat.targets.includes(enemy);
    if(enemy&&this.mark.visible){
      this.mark.position.fromArray(enemy.position);this.mark.position.y+=2.08;
      this.mark.quaternion.copy(this.host.camera.quaternion);
      this.mark.material.opacity=Math.min(.92,resonance!.focus*4);
    }
    const owners:Partial<Record<Slot,Fighter>>={},durations:Partial<Record<Slot,number>>={};
    for(const slot of slots){
      const a=this.art(slot);if(!a)continue;
      owners[slot]=a.owner;durations[slot]=a.cd;
      labels[slot]=a.name;cds[slot]=c.remaining(a);
    }
    this.controls.update({labels,owners,durations,dash:s.dashFeedback,jump:s.jumpFeedback,swimming:s.swimming&&this.host.available(),fighting:!!this.match,opponent:this.match?.id,health:c.hp,maxHealth:c.maxHp,
      lives:c.healthByElement,switchCd:s.skills.switchCd,element:s.swimming?s.element:c.element,tier:c.tier,cast:c.repertoire?.cast?.move.name,
      foeHealth:c.foeHp,foeMaxHealth:c.foeMaxHp,foeGuard:c.foeGuard,foeBroken:c.foe?.pose.broken,cooldowns:cds,
      resource:c.form==='florolo'?'花音 '+c.notes+' / 3':c.form==='guardian'?'钟盾 '+Math.ceil(c.guard):undefined});
  }
  dispose(){
    if(this.scene)this.endScene();
    this.shots.reset();
    if(this.dead)return;this.dead=true;this.restoreRender();this.controls.dispose();this.combat.stop();this.removeBoundary();
    this.mark.removeFromParent();this.mark.geometry.dispose();this.mark.material.dispose();
    this.host.slime.onDashStart=undefined;this.fluidEcho.dispose();
    this.host.slime.islandSkills=undefined;
    for(const slot of [...this.bodies.values(),...this.npcs.values(),...this.echoes.values()])slot.actor?.dispose();
    this.visual?.dispose();
  }
}
