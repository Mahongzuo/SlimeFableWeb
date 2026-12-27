import {mobile} from '../../game/mobile';
import {visitorStep} from './walk';
import {playCue} from '../../audio/effects';
import * as T from 'three';
import {personById,type Person} from '../../../content/people';
import {journal,meetPerson,visitSchedule,type Visit} from '../../life/people';
import {beijingDay} from '../../game/home-rewards';
import {recordRoutineAction} from '../../life/daily-routine';
import type {LifeData} from '../../life/state';
import type {Vec} from '../../slime/types';
import type {SlimeCharacter} from '../../slime/character';
import type {Interactable} from '../../zones/types';
import type {OceanAdventure} from '../ocean-adventure';
import {deckHeight} from '../voyage-ship';
import {islandSlots,islandSlotNames,mapRegion,type OuterId} from './locations';
import {WorkshopField} from '../../workshops/field';
import {outerGround} from '../../workshops/placement';
import {gardenView} from '../../workshops/view';
import {islandWorksites} from '../../../content/workshops/routes';
import {activity,areaCast,outerAreas} from '../../../content/workshops';
import {tr as l} from '../../world-atlas/core/catalog';
import type {MapMarker} from './map';
import {createPersonModel} from './model';
import {PeoplePanel} from './panel';
import {CompanionRod} from './fishing';
import type {CompanionSwing} from './swing';

interface Host {
  scene:T.Scene;slime:SlimeCharacter;life:LifeData;ocean:OceanAdventure;
  swing:CompanionSwing;save():void;toast(text:string):void;lock(open:boolean):void;
  duel(p:Person,element:number):void;low():boolean;
}
type Detail='near'|'far';
type Actor={model:ReturnType<typeof createPersonModel>;clock:number;follower:boolean;stuck:number;detail:Detail;side?:number};
export class HistoryVisitors{
  readonly panel:PeoplePanel;
  private actors=new Map<string,Actor>();
  private visits:Visit[]=[];private dayCheck=0;
  workshops?:WorkshopField;
  private workSpot?:Interactable;
  private buildBudget=0;
  private rod?:CompanionRod;
  private place=new T.Vector3();
  private shadows:T.InstancedMesh;
  private shadowTransform=new T.Object3D();
  private trail:Vec[]=[];private previousFollower?:string;
  private swingBar=document.createElement('div');private swingHint=document.createElement('span');
  private swingButton=document.createElement('button');
  private swingHelp=document.createElement('small');
  private swingWasOpen=false;private swingCooldown=0;
  constructor(private host:Host){
    this.panel=new PeoplePanel(host);
    const canvas=document.createElement('canvas');canvas.width=canvas.height=32;
    const ink=canvas.getContext('2d')!,fade=ink.createRadialGradient(16,16,0,16,16,16);
    fade.addColorStop(0,'rgba(42,34,35,.48)');fade.addColorStop(.50,'rgba(44,38,36,.25)');fade.addColorStop(1,'rgba(44,38,36,0)');
    ink.fillStyle=fade;ink.fillRect(0,0,32,32);
    const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
    const shadowMat=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
    this.shadows=new T.InstancedMesh(new T.PlaneGeometry(.85,.55).rotateX(-Math.PI/2),shadowMat,5);
    this.shadows.name='同行人物足下阴影';this.shadows.layers.set(3);this.shadows.frustumCulled=false;this.shadows.count=0;host.scene.add(this.shadows);
    this.swingBar.className='people-swing';this.swingBar.hidden=true;
    const add=(label:string,f:()=>void)=>{const b=document.createElement('button');b.textContent=label;b.onclick=f;this.swingBar.append(b);};
    this.swingButton.onclick=()=>this.push();this.swingBar.append(this.swingHint,this.swingButton);
    add('交换位置',()=>this.startSwing(host.swing.rider==='partner'?'player':'partner'));add('F1 帮助',()=>this.toggleSwingHelp());add('结束',()=>this.stopSwing());
    this.swingHelp.textContent='等秋千摆回，按 F 或点推摆按钮。交换位置可以亲自坐上座板。点结束或按 Esc 回到草地。';
    this.swingHelp.hidden=true;this.swingBar.append(this.swingHelp);document.body.append(this.swingBar);
    window.addEventListener('keydown',e=>{
      if(!this.swingWasOpen)return;
      if(e.code==='F1'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)this.toggleSwingHelp();return;}
      if(e.code==='KeyF'||e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat){if(e.code==='Escape')this.stopSwing();else this.push();}}
    },true);
    this.refreshDay();
  }
  private refreshDay(){
    const book=journal(this.host.life),day=beijingDay(),changed=day!==book.date;
    this.visits=visitSchedule(this.host.life,day);if(changed)this.host.save();
  }
  private position(visit:Visit):Vec{return islandSlots[visit.island][visit.slot];}
  private remove(id:string){
    const a=this.actors.get(id);if(!a)return;
    if(a.follower){this.rod?.dispose();this.rod=undefined;}
    a.model.group.removeFromParent();a.model.dispose();this.actors.delete(id);
  }
  private actor(id:string,at:Vec,follower:boolean,detail:Detail='near'){
    let a=this.actors.get(id);
    if(a&&(a.follower!==follower||a.detail!==detail)){
      if(!this.buildBudget&&a.follower===follower)return a;
      this.remove(id);a=undefined;
    }
    if(!a){
      if(!this.buildBudget)return;
      const p=personById.get(id);if(!p)return;
      this.buildBudget--;
      const model=createPersonModel(p,detail);
      // Transient actors use the harbour's main-camera layer, outside the persistent reflection registry.
      model.group.traverse(o=>o.layers.set(3));
      model.group.position.fromArray(at);this.host.scene.add(model.group);
      a={model,clock:0,follower,stuck:0,detail};this.actors.set(id,a);
    }
    return a;
  }
  private foot(x:number,z:number,y:number){
    return this.host.slime.world.support(x,z,y+.25,true);
  }
  private beside(p:Vec):Vec{
    const world=this.host.slime.world;
    for(const [dx,dz] of [[1.05,1.05],[-1.05,.9],[1,-.95],[-1,-.95],[0,.55]]){
      const x=p[0]+dx,z=p[2]+dz,y=this.foot(x,z,p[1]);
      if(y===null||Math.abs(y-p[1])>.85||(world.fluid(x,z)??-Infinity)>y+.15)continue;
      const walk=world.moveCapsule(p,[dx,0,dz],.22,1.52).position;
      if(Math.hypot(walk[0]-x,walk[2]-z)<.2)return [x,y,z];
    }
    return [...p];
  }
  private face(a:Actor,x:number,z:number){const g=a.model.group;g.rotation.y=Math.atan2(x-g.position.x,z-g.position.z);}
  private follow(a:Actor,dt:number,t:number){
    const {slime,ocean,swing}=this.host,p=slime.position,g=a.model.group,at=g.position;
    let action='idle';
    const site=ocean.angling.site,deck=ocean.companionDeck;
    if(deck){
      const x=site?-.84:.82,z=site?.onBoat?1.45:.35;
      this.place.set(x,deckHeight(x,z),z);deck.localToWorld(this.place);at.copy(this.place);g.rotation.y=deck.rotation.y;
      this.trail=[];
    }
    if(site){
      const [dx,dz]=site.direction;
      if(!this.rod){
        if(!deck){
          for(const side of [1,-1,.65,-.65]){
            const x=p[0]+dz*1.3*side,z=p[2]-dx*1.3*side,y=this.foot(x,z,p[1]);
            if(y!==null&&Math.abs(y-p[1])<.85){at.set(x,y,z);break;}
          }
        }
        this.rod=new CompanionRod(this.host.scene,a.model.hand);
      }
      action='fish';g.rotation.y=Math.atan2(dx,dz);
      if(ocean.angling.session?.phase==='caught'){this.face(a,p[0],p[2]);action='talk';}
    }else{
      this.rod?.dispose();this.rod=undefined;
      if(swing.rider){
        const [x,y,z]=swing.seat;
        if(swing.rider==='partner'){
          const height=personById.get(journal(this.host.life).following!)!.look.height;
          at.set(x,y-.32*height/1.72,z);g.rotation.y=0;action='sit';
        }
        else{at.set(x,this.foot(x,68.8,p[1])??p[1],68.8);this.face(a,x,z);action=swing.reach?'push':'idle';if(swing.reach&&this.swingCooldown<=0){swing.pump();this.swingCooldown=.8;}}
        this.swingCooldown-=dt;
        this.swingHint.textContent=swing.rider==='player'?'伙伴在身后推你':swing.reach?'回摆了，可以推':'等待秋千摆回';
      }else if(!deck){
        const d=Math.hypot(p[0]-at.x,p[2]-at.z);
        const last=this.trail.at(-1);
        if(!last||Math.hypot(last[0]-p[0],last[2]-p[2])>.65){this.trail.push([...p]);if(this.trail.length>48)this.trail.shift();}
        if(d>19||Math.abs(at.y-p[1])>7||a.stuck>1.8){
          at.fromArray(this.beside(p));this.trail=[];a.stuck=0;
        }else if(d>1.65){
          while(this.trail.length>1 && Math.hypot(this.trail[0][0]-at.x,this.trail[0][2]-at.z)<.72)this.trail.shift();
          const target=this.trail[0]??p,dx=target[0]-at.x,dz=target[2]-at.z,len=Math.hypot(dx,dz),step=Math.min(len,(d>4?6:3.3)*dt);
          if(len>.01){
            const next=visitorStep(slime.world,[at.x,at.y,at.z],dx/len*step,dz/len*step,a.side);
            if(next){
              const [x,y,z]=next.at;
              if(next.side)a.side=next.side;
              a.stuck=Math.hypot(target[0]-x,target[2]-z)>len-step*.2?a.stuck+dt:0;
              g.rotation.y=Math.atan2(x-at.x,z-at.z);at.set(x,y,z);action=d>4?'run':'walk';
            }else a.stuck+=dt;
          }
        }else{this.trail=[];this.face(a,p[0],p[2]);}
      }
    }
    a.model.pose(action,t);this.rod&&this.rod.update(dt,ocean.angling,at);
  }
  update(t:number,dt:number,visible:boolean){
    this.dayCheck-=dt;if(this.dayCheck<=0&&!this.panel.open){this.refreshDay();this.dayCheck=5;}
    const book=journal(this.host.life),p=this.host.slime.position,following=book.following;
    const region=visible?mapRegion(p):'home';
    if(this.workshops?.area!==region){
      this.workshops?.dispose();this.workshops=undefined;
      if(region!=='home'&&region!=='sea'&&region!=='crystal-palace'&&region!=='cliff-house'){
        const occupied=this.visits.filter(v=>v.island===region).map(v=>this.position(v));
        const ground=outerGround(region,this.host.slime.world,occupied,this.host.life.home?.placed);
        this.workshops=new WorkshopField(region,this.host.scene,this.host.life,this.panel,ground,true,pos=>gardenView(this.host.slime.ctx,pos));
      }
    }
    this.workSpot=this.workshops?.update(p,t);
    if(this.previousFollower!==following){this.trail=[];this.stopSwing();this.previousFollower=following;}
    if(!visible){for(const a of this.actors.values())a.model.group.visible=false;this.shadows.visible=false;this.shadows.count=0;return;}
    const wanted=new Set<string>();
    this.buildBudget=1;
    let full=following?1:0;
    if(following && book.known[following]){
      const existing=this.actors.get(following),a=this.actor(following,existing?.follower?p:this.beside(p),true);
      if(a){wanted.add(following);a.model.group.visible=true;this.follow(a,Math.min(dt,.1),t);}
    }
    const local=this.visits.flatMap(visit=>{
      if(visit.id===following)return [];
      const base=this.position(visit),d=Math.hypot(base[0]-p[0],base[2]-p[2]);
      return d<=60?[{visit,base,d}]:[];
    }).sort((a,b)=>a.d-b.d);
    for(const {visit,base,d} of local){
      const wasNear=this.actors.get(visit.id)?.detail==='near';
      const near=d<(wasNear?22:20)&&full<(this.host.low()?2:4);if(near)full++;
      const existing=this.actors.get(visit.id);
      if(existing&&existing.detail===(near?'near':'far')&&existing.clock>dt){
        existing.clock-=dt;existing.model.group.visible=true;wanted.add(visit.id);continue;
      }
      const floor=this.foot(base[0],base[2],base[1]);
      if(floor===null||Math.abs(floor-base[1])>1)continue;
      const a=this.actor(visit.id,base,false,near?'near':'far');if(!a)continue;wanted.add(visit.id);
      const g=a.model.group;g.visible=true;
      a.clock-=dt;
      if(a.clock>0)continue;
      const elapsed=Math.min(.15,.04-a.clock);
      a.clock=near?.04:mobile?.45:.25;
      const talking=this.panel.talking===visit.id,patrol=near&&d>4&&!talking&&visit.slot%3===0;
      const moving=patrol || (near&&!talking&&Math.hypot(g.position.x-base[0],g.position.z-base[2])>.025);
      if(moving){
        const dx=patrol?.7*Math.sin(t*.44+visit.slot):0,dz=patrol?.38*Math.cos(t*.44+visit.slot):0;
        const x=base[0]+dx-g.position.x,z=base[2]+dz-g.position.z;
        const k=Math.min(1,elapsed*.65/Math.max(.001,Math.hypot(x,z)));
        const next=visitorStep(this.host.slime.world,g.position.toArray() as Vec,x*k,z*k,a.side);
        if(next && Math.abs(next.at[1]-floor)<.38){
          if(next.side)a.side=next.side;
          g.rotation.y=Math.atan2(next.at[0]-g.position.x,next.at[2]-g.position.z);
          g.position.fromArray(next.at);
        }else{a.model.pose('idle',t+visit.slot);continue;}
      }else{
        if(!talking)g.position.set(base[0],floor,base[2]);
        if(d<4)this.face(a,p[0],p[2]);else g.rotation.y=visit.slot*1.73;
      }
      if(mobile&&!talking&&d>8){
        const cam=this.host.slime.ctx.camera;
        this.place.copy(g.position);this.place.y+=.9;this.place.project(cam);
        if(Math.abs(this.place.x)>1.2||Math.abs(this.place.y)>1.3||this.place.z>1)continue;
      }
      a.model.pose(talking?'talk':moving?'walk':'idle',t+visit.slot);
    }
    for(const id of this.actors.keys())if(!wanted.has(id))this.remove(id);
    let shadowCount=0;
    for(const a of this.actors.values()){
      if(a.detail!=='near'||(a.follower&&(this.host.ocean.companionDeck||this.host.swing.rider)))continue;
      const g=a.model.group;this.shadowTransform.position.copy(g.position);this.shadowTransform.position.y+=.015;
      this.shadowTransform.rotation.y=g.rotation.y;this.shadowTransform.updateMatrix();
      this.shadows.setMatrixAt(shadowCount++,this.shadowTransform.matrix);
    }
    this.shadows.count=shadowCount;this.shadows.visible=shadowCount>0;this.shadows.instanceMatrix.needsUpdate=shadowCount>0;
  }
  markers():MapMarker[]{
    const book=journal(this.host.life);
    const markers:MapMarker[]=this.visits.filter(v=>v.id!==book.following).map(v=>{
      const known=!!book.known[v.id],g=this.actors.get(v.id)?.model.group;
      return {id:'visitor-'+v.id,island:v.island,kind:known?'known':'unknown',label:known?personById.get(v.id)!.name:'未知访客',
        position:g?[g.position.x,g.position.y,g.position.z]:this.position(v),radius:2.5,detail:islandSlotNames[v.island][v.slot]};
    });
    if(book.following){const g=this.actors.get(book.following)?.model.group;if(g)markers.push({id:'companion-'+book.following,label:personById.get(book.following)!.name,kind:'companion',position:[g.position.x,g.position.y,g.position.z]});}
    if(this.workshops){const field=this.workshops;for(const marker of field.markers()){
      const e=field.entries.find(v=>v.p.key===marker.key)!;
      markers.push({id:marker.key,label:marker.label,position:e.pos,kind:e.slot<0?(marker.known?'known':'unknown'):'activity',island:field.area as OuterId,radius:2});
    }}
    for(const id of outerAreas){
      if(id===this.workshops?.area)continue;
      const region=id as OuterId;
      areaCast(region).forEach((worker,i)=>{
        const [zh,en]=activity(worker).title;
        markers.push({id:'local-work-'+id+'-'+i+'-1',label:l(zh,en),position:islandWorksites[id]?.[i]?.[0]??islandSlots[region][i],kind:'activity',island:region,radius:3});
      });
    }
    return markers;
  }
  spots():Interactable[]{
    const spots:Interactable[]=[];
    if(this.host.swing.rider||this.panel.open)return spots;
    if(this.workSpot)spots.push(this.workSpot);
    for(const [id,a] of this.actors){
      const g=a.model.group;if(!g.visible)continue;
      const p=personById.get(id)!;
      spots.push({id:'person-'+id,position:[g.position.x,g.position.y,g.position.z],radius:a.follower?1.35:2.65,
        promptAnchor:()=>[g.position.x,g.position.y+a.model.height+.09,g.position.z],
        prompt:()=>({title:journal(this.host.life).known[id]?p.name:'未知访客',sub:'按 F 或点按交谈'}),act:()=>{
          if(meetPerson(this.host.life,id,beijingDay())){const ev=recordRoutineAction(this.host.life,'people_meet');playCue('friend');this.host.save();this.host.toast('初识'+p.name+' · 图鉴已收录 · 贝壳 +3'+(ev.completedTasks.length?' · 今日日常完成！':''));}
          void this.panel.detail(p);
        }});
    }
    if(journal(this.host.life).following){
      const [x,y,z]=this.host.swing.seat;
      spots.unshift({id:'history-swing',position:[x,y,z],radius:3.2,prompt:()=>({title:'与伙伴荡秋千',sub:'按 F 或点按 · 我来推，随时交换'}),act:()=>this.startSwing('partner')});
    }
    return spots;
  }
  private startSwing(rider:'player'|'partner'){
    const {swing,slime}=this.host;slime.releaseDeck();slime.ridePlane=null;
    swing.reset();swing.rider=rider;const [x,y,z]=swing.seat;
    if(rider==='player')slime.teleport([x,y+.02,z]);
    else slime.teleport([x,this.foot(x,68.75,y)??y,68.75]);
    this.swingButton.textContent=rider==='partner'?'推一下 F':'借力荡高 F';
    this.swingBar.hidden=false;this.swingWasOpen=true;this.host.lock(true);
  }
  push(){if(this.host.swing.rider&&this.host.swing.reach){this.host.swing.pump();this.host.slime.setMood('Happy',.7);}}
  toggleSwingHelp(){this.swingHelp.hidden=!this.swingHelp.hidden;}
  stopSwing(){
    if(!this.swingWasOpen)return;
    const {slime,swing}=this.host;const [x,y,z]=swing.seat;swing.reset();slime.ridePlane=null;
    slime.teleport([x+1.55,this.foot(x+1.55,z,y)??y,z]);this.host.lock(false);
    this.swingHelp.hidden=true;this.swingBar.hidden=true;this.swingWasOpen=false;
  }
}
