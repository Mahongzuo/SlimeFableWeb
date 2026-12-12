import * as T from 'three';
import type {Vec} from '../slime/types';
import {beijingDay} from '../life/clock';
import {type Boss,bosses,regionOf,featured,guestOf,journal,discover,finish,cycle} from './book';
import {stars} from './difficulty';
import {l,name,element,guide,affinity} from './species';
import {Unit,Pack,ground,gap,type Arena} from './battle';
import './wild.css';
import {atlasSpot,coast,isles,grounds,offshore,islandBoss,beach,type Shore} from './sites';
import type {SeaIsland} from '../home/voyage-islands';
import type {MapMarker} from '../home/people/locations';
type Phase='watch'|'scouts'|'boss'|'tame'|'lost';
export class InvasionDirector{
 root=new T.Group();
 pack?:Pack;
 pet?:Unit;
 arena?:Arena;
 phase:Phase='watch';
 owner:any;
 day='';
 date='';
 place='';
 seconds=0;
 away=0;
 last?:Vec;
 previousNormal?:T.Vector3;
 distance=Infinity;
 selected=0;
 lastHUD='';
 check=0;
 summonCd=0;
 used=false;
 fallen=false;
 hud=document.createElement('div');
 dialog=document.createElement('dialog');
 constructor(private g:any){
   this.hud.id='wild-actions';this.hud.hidden=true;this.hud.setAttribute('data-i18n-skip','');
   this.dialog.id='wild-guide';this.dialog.setAttribute('data-i18n-skip','');
   document.body.append(this.hud,this.dialog);
   this.dialog.onclose=()=>this.arena?.slime.setMenuPointer('wild',false);
   this.hud.onpointerdown=e=>e.stopPropagation();
   this.hud.onclick=e=>{const act=(e.target as HTMLElement).closest('button')?.dataset.wild;
     if(act==='swap')this.switchBoss();if(act==='help')this.help();if(act==='go')this.act();if(act==='pet')this.toggle();
     if(act==='quit')this.clearFight();if(act==='ult')this.ultimate()};
   window.addEventListener('keydown',e=>{
      if(e.ctrlKey||e.altKey||e.metaKey)return;
      if(this.dialog.open){
        e.stopImmediatePropagation();
        if(e.code==='Escape'||e.code==='F1'){e.preventDefault();this.dialog.close()}return;
      }
      if(this.hud.hidden||!this.arena||this.g.life.dexOpen||document.querySelector('dialog[open]'))return;
      const code=e.code;
      if(code==='KeyF'&&this.canAct||code==='KeyY'&&this.book.chosen||code==='F1'&&(this.canAct||this.busy)||this.busy&&['KeyB','KeyV','KeyM','KeyF','Escape'].includes(code)){
        e.stopImmediatePropagation();e.preventDefault();if(e.repeat)return;
        if(code==='KeyY')this.toggle();if(code==='KeyF'&&this.canAct)this.act();
        if(code==='F1')this.help();if(code==='Escape')this.clearFight();
      }
   },true);
   window.addEventListener('wild-call',()=>this.toggle());
 }
 get book(){return journal(this.g.save.data.life)}
 get busy(){return this.phase!=='watch'}
 get fighting(){return this.phase==='scouts'||this.phase==='boss'}
 get canAct(){return !!this.pack&&(this.phase==='lost'||this.phase==='tame'||!this.busy&&this.distance<6)}
 help(){
   if(this.dialog.open)return;
   this.dialog.innerHTML='<h2>'+l('万灵入侵','Wild incursions')+'</h2><p>'+guide()+'</p><button>'+l('返回','Back')+'</button>';
   this.dialog.querySelector('button')!.onclick=()=>this.dialog.close();
   this.arena?.slime.keys.clear();this.arena?.slime.setMenuPointer('wild',true);this.dialog.showModal();
 }
 preferred?:Boss;
 currentBoss(b:Boss){
   const now=beijingDay();
   return featured(this.book,b,now,this.day===now?this.preferred:undefined);
 }
 switchBoss(target?:Boss){
   if(this.busy||!this.arena)return;
   const a=this.arena,base=regionOf(a.boss),guest=guestOf(base);
   if(!guest||!this.book.pages[base]?.days.includes(beijingDay()))return;
   const next=target??(base===a.boss?guest:base);
   if(next!==guest&&next!==base||a.boss===next)return;
   this.preferred=next;
   this.pack?.dispose();this.pack=undefined;a.boss=next;this.check=0;
 }
 title(local:Boss){
   const id=this.currentBoss(local),guest=guestOf(local);
   const note=!guest?'':id===guest?l(' · 远行访客',' · Visitor'):this.book.pages[guest]?.days.includes(beijingDay())?l(' · 访客已胜',' · Visitor cleared'):l(' · 首胜后出现 ',' · Win to meet ')+name(guest);
   const done=this.book.pages[id]?.days.includes(beijingDay());
   return (done?'✓ ':'⚠ ')+name(id)+' · '+element(id)+' · '+stars(id)+(done?l(' · 今日已胜',' · Cleared'):'')+note;
 }
 private island?:SeaIsland;
 archipelago(p:Vec){
   const {region,island}=coast(p,()=>this.g.oceanAdventure?.islands.shores??[]);
   if(this.island!==island&&this.island&&(this.island.x!==island?.x||this.island.z!==island?.z))this.reset();
   this.island=island;
   return region;
 }
 markers():MapMarker[]{
   const today=cycle(beijingDay());
   const mark=(id:string,b:Boss,island:MapMarker['island'],position:Vec):MapMarker=>({
     id:'wild-'+id,portrait:'/models/invasion/'+this.currentBoss(b)+'.webp',kind:'activity',island,position,label:this.title(b),detail:guide(),radius:4
   });
   const out=isles.map(id=>mark(id,islandBoss(id),id,this.place===id&&this.arena?.center.some(Boolean)?this.arena.center:grounds[id][today]));
   if(this.island&&this.place===beach[this.island.kind]&&this.arena)out.push(mark(this.place,this.arena.boss,'sea',this.arena.center));
   return out;
 }
 atlasMarkers(){
   if(!this.g.atlas.active||!this.arena?.center.some(Boolean)||this.place!==regionOf(this.arena.boss))return [];
   const [x,,z]=this.arena.center,label=this.title(this.arena.boss);
   return [{x,z,key:'wild',label,known:true,p:{x,z,key:'wild',kind:'poi' as const,zh:label,en:label}}];
 }
 reset(){
   this.clearFight();this.recall();this.pack?.dispose();this.pack=undefined;this.arena=undefined;
   this.root.removeFromParent();this.owner=undefined;this.hud.hidden=true;this.last=undefined;this.distance=Infinity;this.previousNormal=undefined;
   this.place='';this.preferred=undefined;this.check=0;this.regionSpot=undefined;if(this.dialog.open)this.dialog.close();
 }
 clearFight(){
   if(this.busy&&this.arena){
     for(const u of this.pack?.units??[]){u.leave();u.death=false;u.t.health=u.t.maxHealth;u.t.position=[...u.home]}
     this.arena.slime.battleAim=undefined;
     this.arena.forms.combat.stop();
   }
   if(this.pet&&this.busy){this.pet.step=0;this.pet.clearSpell();this.pet.cd=0}
   this.phase='watch';this.away=0;this.used=false;this.fallen=false;
 }
 act(){
   if(!this.canAct||!this.arena||!this.pack)return;
   const a=this.arena;
   if(this.phase==='tame'){
     this.g.save.syncFromStorage();
     const first=finish(this.book,a.boss,this.date,this.seconds);
     this.g.save.write();this.g.ui.toast(first?l('已收服 · 精华 +3　经验 +30','Tamed · +3 essence, +30 XP'):l('练习成绩已记录','Practice time saved'),3000);
     this.clearFight();this.pack.dispose();this.pack=undefined;this.check=1;this.preferred=undefined;
     const next=this.currentBoss(a.boss);
     if(next!==a.boss&&next!==regionOf(next))this.g.ui.toast(l('远行访客已抵达 · ','Visitor arrived · ')+name(next),3700);
     return;
   }
   if(!this.pack.units.every(u=>u.actor.model&&u.actor.id===u.id)){
     this.g.ui.toast(l('正在准备魔物','Preparing creatures'),1300);return;
   }
   if(this.phase==='lost'){
     this.clearFight();
     if(this.distance>8){this.g.ui.toast(l('返回入侵点后再战','Return to the incursion to retry'),2000);return}
   }
   this.date=beijingDay();this.seconds=0;this.away=0;
   this.phase='scouts';a.forms.combat.startWild();
   if(this.pet){this.pet.t.health=this.pet.t.maxHealth;this.pet.step=0;this.pet.cd=1;this.pet.clearSpell()}
   for(const [i,u] of this.pack.units.entries()){
     u.cd=1.24+i*.31;u.t.aura=null;u.t.hitFlash=0;u.step=0;u.t.position=[...u.home];
     if(i)u.join();
   }
 }
 lose(){
   this.clearFight();this.phase='lost';
 }
 recall(){this.pet?.dispose();this.pet=undefined}
 toggle(){
   if(this.pet){this.recall();return}
   const a=this.arena,id=this.book.chosen;
   if(!id||!a||this.fallen||this.g.state!=='play'||a.forms.busy)return;
   const level=this.book.pages[id]?.level;if(!level)return;
   const pet=this.pet=new Unit(a,id,[...a.slime.position] as Vec,490+level*24,true);
   pet.cd=1.1;pet.actor.ready.then(()=>{if(this.pet===pet){pet.actor.growth(level);pet.actor.play('Call',false)}}).catch(()=>{if(this.pet===pet)this.recall()});
 }
 get petLevel(){return this.pet?this.book.pages[this.pet.id]?.level??1:0}
 ultimate(){
   if(!this.pet||!this.pack||!this.fighting||this.used||this.petLevel<20)return;
   this.used=true;this.pet.burst(this.pet.id as Boss,6,3.2,this.pet.p);this.pet.cd=2.4;this.pet.actor.play('Q',false);this.pet.step=-1;
 }
 updatePet(dt:number){
   const pet=this.pet,a=this.arena!;if(!pet)return;
   if(!pet.t.health){this.fallen=true;this.recall();return}
   const s=a.slime;
   pet.age+=dt;pet.cd-=dt;
   if(pet.fx){
     pet.fx.update(1-Math.max(0,pet.cd)/(pet.step<0?2.4:2.12));
     if(pet.cd<=0)pet.clearSpell();
   }
   const target=this.fighting?this.pack?.units.find((u,i)=>u.t.health>0&&((i===0)===(this.phase==='boss'))):undefined;
   const goal:Vec=target?target.p:[s.position[0]-1.32,s.position[1],s.position[2]+.78];
   const d=gap(pet.p,goal);
   let motion=pet.actor.name||'Idle';
   if(!target&&d>11)pet.t.position=[...s.position] as Vec;
   if(pet.step<0&&pet.cd<1.1){
     for(const u of this.pack?.units??[])if(u.t.health>0&&s.combat.targets.includes(u.t))u.t.health=Math.max(0,u.t.health-380);
     pet.step=0;
   }
   if(pet.cd<=0||!target&&pet.age>1.3){
     if(d>(target?1.79:.87)){pet.move(goal,Math.min(d,dt*5.6));motion='Follow'}
     else if(target&&!s.combat.blocked(pet.p,target.p)){
       const lv=this.petLevel;
       const skill=++pet.step%4===0&&lv>=10?'R':pet.step%2===0&&lv>=5?'E':'Slash';
       if(skill!=='Slash')pet.burst(pet.id as Boss,skill==='E'?4:5,1.7,target.p);
       motion=skill;pet.cd=skill==='Slash'?1.53:2.12;
       const damage=(skill==='R'?52:skill==='E'?37:21)+lv+(lv>=15&&target.t.aura!=null?lv>=25?34:18:0);
       s.combat.applyHitToTarget(target.t,damage,affinity(pet.id),s.elapsed,()=>{},pet.p);
     }else motion='Idle';
   }
   pet.render(dt,motion,.53+this.petLevel*.004);
 }
 frame(dt:number,place:string,forms:any,star?:any){
   const h=forms.host,s=h.slime;
   if(this.owner!==forms||place!==this.place){this.reset();this.owner=forms;this.place=place;this.day='';this.root.name='wild';h.scene.add(this.root)}
   if(this.g.state!=='play'||h.special()||forms.busy||s.swimming||this.g.atlas?.flying||this.g.atlas?.heli||this.g.atlas?.local?.builder.active||star?.f.ui.fish||star?.f.builder.busy){
     if(this.busy)this.clearFight();this.hud.hidden=true;this.root.visible=false;this.recall();return;
   }
   if(this.last&&gap(s.position,this.last)>9&&!star){this.clearFight();this.recall()}
   if(star){
     const n=star.f.w.n;
     if(this.previousNormal&&this.previousNormal.distanceTo(n)*star.f.g.r>6){this.clearFight();this.recall()}
     this.previousNormal=n.clone();
   }else this.previousNormal=undefined;
   this.last=[...s.position] as Vec;
   const day=beijingDay();
   const ready=h.available()&&!this.dialog.open&&!document.hidden&&!this.g.life.dexOpen;
   if(!ready||star?.f.t.inMapView){this.hud.hidden=true;return}
   this.root.visible=true;
   const enabled=place==='home'||bosses.includes(place as Boss);
   const local:Boss=place==='home'||!enabled?'mantis':place as Boss;
   const boss=this.busy&&this.arena?this.arena.boss:this.currentBoss(local);
   if(this.arena&&this.arena.boss!==boss){
     this.pack?.dispose();this.pack=undefined;this.arena.boss=boss;this.check=0;
   }
   if(!this.arena)this.arena={slime:s,forms,boss,center:[0,0,0],root:this.root,up:h.surfaceUp};
   const a=this.arena;
   if(!this.busy&&(day!==this.day||(this.check-=dt)<=0)){
     this.check=1.25;
     if(this.day!==day){this.pack?.dispose();this.pack=undefined;this.preferred=undefined;this.day=day}
     if(enabled&&!star){
       const idx=cycle(day);
       let seed:Vec|undefined;
       if(this.g.atlas.active){
         if(this.regionSpot?.day!==day){
           const p=atlasSpot(this.g.atlas,day);
           if(p)this.regionSpot={day,p};
         }
         seed=this.regionSpot?.p;
       }else if(isles.includes(place as Shore))seed=grounds[place as Shore][idx];
       else if(this.island)seed=offshore(this.island,idx);
       if(seed){
         const near=gap(seed,s.position)<43;
         let pos=near?this.clearSpot(s,seed[0],seed[2],seed[1]):seed;
         if(!pos&&near&&isles.includes(place as Shore)){
           for(let k=1;k<3&&!pos;k++){
             const [x,y,z]=grounds[place as Shore][(idx+k)%3];
             pos=this.clearSpot(s,x,z,y);
           }
         }
         if(!pos&&near&&this.island&&!this.g.atlas.active){
           for(let k=1;k<3&&!pos;k++){
             const [x,y,z]=offshore(this.island,(idx+k)%3);
             pos=this.clearSpot(s,x,z,y);
           }
         }
         if(!pos||!this.pack||gap(pos,a.center)>1||Math.abs(pos[1]-a.center[1])>.6){
           this.pack?.dispose();this.pack=undefined;a.center=pos??[0,0,0];
         }
       }
     }
   }
   if(star&&enabled&&!this.busy){
     const site=star.f.wildSite;
     if(!site)return;
     const normal=new T.Vector3(...site.n);
     const pos=star.local(star.f.g.point(normal,star.f.g.floor(normal)));
     if(this.pack){const delta=pos.clone().sub(new T.Vector3(...a.center));for(const u of this.pack.units){u.home=new T.Vector3(...u.home).add(delta).toArray();u.t.position=new T.Vector3(...u.p).add(delta).toArray()}}
     a.center=pos.toArray();
   }
   this.distance=enabled&&(star||a.center.some(Boolean))?new T.Vector3(...a.center).distanceTo(new T.Vector3(...s.position)):Infinity;
   if(enabled&&!this.pack&&this.distance<(star?14:39)&&(star||a.center.some(v=>v!==0))){
     this.pack=new Pack(a);
   }
   if(this.pack&&this.distance>(star?19:48)&&!this.busy){this.pack.dispose();this.pack=undefined}
   if(this.pack&&this.distance<9&&!this.book.pages[boss]){discover(this.book,boss);this.g.save.write()}
   if(!a.forms.combat.frozen&&dt>0){
     this.updatePet(dt);
     if(this.pack)this.battle(dt);
   }
   this.refresh();
 }
 private regionSpot?:{day:string;p:Vec};
 private clearSpot(s:any,X:number,Z:number,Y=1):Vec|undefined{
   for(let i=0;i<72;i++){
     const x=X+Math.cos(i*2.4)*Math.sqrt(i)*1.42,z=Z+Math.sin(i*2.4)*Math.sqrt(i)*1.42;
     const y=s.world.support(x,z,Y+1.7,true);
     if(y==null||!Number.isFinite(y)||Math.abs(y-Y)>2.25||s.world.cast([x,y+.33,z],[x,y+2.85,z],.22))continue;
     if([0,1,2,3,4,5,6,7].every(k=>ground(s,x+Math.cos(k*.785)*2.6,z+Math.sin(k*.785)*2.6,y)!==null)&&ground(s,x,z,y)!=null)return [x,y,z];
   }
   return undefined;
 }
 battle(dt:number){
   const a=this.arena!,pack=this.pack!,s=a.slime;
   if(!this.busy){for(const u of pack.units)u.roam(dt);return}
   if(!this.fighting){for(const u of pack.units)u.actor.tick(dt);return}
   this.seconds+=dt;
   this.away=this.distance>(this.island&&beach.some(b=>b===a.boss)?Math.min(13,this.island.r*.58):13)?this.away+dt:0;
   if(this.away>2.5||a.forms.combat.hp<=0){this.lose();return}
   const [main,...small]=pack.units;
   const live=this.phase==='boss'?[main]:small;
   const closest=live.filter(u=>u.t.health>0).sort((u,v)=>gap(u.p,s.position)-gap(v.p,s.position))[0];
   if(closest)s.battleAim={target:closest.t,hard:false,duel:true,denied:(t:string)=>s.toast(t)};
   if(this.phase==='scouts')main.render(dt,'Alert');
   else for(const u of small)u.actor.tick(dt);
   for(const u of live)if(!s.magicFrozen?.(u.t)||!u.t.health)u.advance(dt,live,this.pet);
   if(live.every(u=>!u.t.health)){
     if(this.phase==='scouts'){this.phase='boss';main.join();main.cd=1}
     else{this.phase='tame';s.battleAim=undefined}
   }
 }
 refresh(){
   const a=this.arena!,pet=this.pet,id=this.book.chosen;
   const show=this.busy||this.canAct||!!id;
   this.hud.hidden=!show;if(!show)return;
   const button=(key:string,txt:string)=>'<button data-wild="'+key+'">'+txt+'</button>';
   const icon=(key:string)=>'<img width="28" height="28" alt="" src="/models/invasion/'+key+'.webp">';
   let msg='';
   if(this.fighting){
     const active=this.pack!.units.filter((_,i)=>(i===0)===(this.phase==='boss'));
     msg=stars(a.boss)+' '+active.map(u=>name(u.id)+' '+Math.ceil(100*u.t.health/u.t.maxHealth)+'%').join(' · ');
     if(a.forms.combat.perfectFeedback>0)msg+=' <strong class="wild-dodge">✦ '+l('完美闪避','Perfect dodge')+'</strong>';
     if(this.pack!.units[0].phase==='chain')msg+=' · '+l('连招','Chain');
     if(this.pack!.units[0].rage)msg+=' · '+l('狂暴','Enraged');
     msg+='　'+(this.away?l('请回到战场','Return to battle'):this.pack!.cue)+'<br>♥ '+a.forms.combat.healthByElement.map(Math.ceil).join(' / ');
   }
   if(this.canAct)msg+=button('go',icon(a.boss)+'F · '+(this.phase==='tame'?l('收服并结算','Tame & finish'):this.phase==='lost'?l('再战','Retry'):l('迎战入侵','Challenge')+' · '+name(a.boss)+' '+stars(a.boss)));
   const local=regionOf(a.boss),guest=guestOf(local);
   if(!this.busy&&this.canAct&&guest&&this.book.pages[local]?.days.includes(this.day)){
     const next=local===a.boss?guest:local;
     msg+=button('swap',icon(next)+l('切换 · ','Switch · ')+name(next)+' '+stars(next));
   }
   if(this.busy||this.canAct)msg+=button('help',l('F1 帮助','F1 Help'));
   if(this.busy)msg+=button('quit',l('退出','Exit'));
   if(id&&!this.fallen)msg+=button('pet','Y · '+(pet?l('收回','Recall'):l('召唤','Call'))+' '+name(id));
   if(pet&&this.fighting)msg+=button('ult',icon(pet.id)+'✦ '+Math.ceil(pet.t.health)+' '+(this.petLevel<20?'Lv.20':this.used?'✓':l('终技','Ultimate')));
   if(this.lastHUD!==msg){this.hud.innerHTML=msg;this.lastHUD=msg}
 }
}
