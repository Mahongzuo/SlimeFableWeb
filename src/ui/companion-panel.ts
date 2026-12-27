import {recollection} from '../home/duck-hop/story';
import {freeRation} from '../life/welcome';
import {petSound,fairy,celebrate} from '../audio/fairy';
import * as T from 'three';
import {handIcon} from './hand-icons';
import {type LifeData,ensureHome} from '../life/state';
import {beijingDay} from '../life/clock';
import {recordRoutineAction} from '../life/daily-routine';
import {petAsset,claimStarter,mealState,buyRation,maturity,settleRest,settleMeals} from '../life/companion-care';
import {starterIds} from '../life/companion-catalog';
import {capacityProgress} from '../life/shell-wallet';
import {L,tx as petText} from '../i18n/locale';
import {collectAnimalProduct,careForAnimal,RANCH_SPECIES_MAP,toggleAnimalFollow} from '../life/ranch';
import {ITEMS} from '../life/catalog';
import {isBuildItemUnlocked} from '../life/unlocks';
import {spawnPackModel,packThumbUrl,type SpawnedPackModel} from '../home/model-pack';
import {planWidth,planDepth} from '../home/ninglu-layout';
import {cottageData,furnishings,placeFurniture,HOUSE} from '../home/homestead';
import {plantChoices,type BiomePreserves} from '../home/biome-preserves';
import type {RanchRuntime} from '../home/ranch-runtime';
import './companion-panel.css';

import type {RanchPose} from '../home/ranch-models';

const previews:Partial<Record<RanchPose,string>>={
  happy:'摸摸',eat:'吃东西',sleep:'打盹',walk:'散步',run:'小跑',notice:'打招呼',sit:'坐下',sniff:'嗅嗅',stretch:'伸懒腰',swim:'游泳',float:'漂浮',idle:'发呆',
};
function previewMarkup(extended:boolean){
  const actions=extended?Object.keys(previews) as RanchPose[]:['happy','eat','sleep'] as const;
  return `<canvas class="pet-preview"></canvas>
    <small>${petText('拖动旋转，点它摸摸')}</small>
    <div class="pet-tricks">${actions.map(p=>`<button data-action="try" value="${p}" aria-pressed="false">${petText(previews[p]!)}</button>`).join('')}</div>`;
}

type Page='bond'|'starter'|'pets'|'room'|'plot';
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
type Host={sync:()=>void;life:LifeData;biomes:BiomePreserves;ranch:RanchRuntime;near:()=>boolean;position:()=>readonly number[];change:()=>void;furniture:()=>void;toast:(s:string)=>void;help:()=>void;lock:(on:boolean)=>void};
const button=(action:string,label:string,value='',disabled=false)=>`<button type="button" data-action="${action}" value="${esc(value)}" ${disabled?'disabled':''}>${label}</button>`;

function framePet(camera:T.PerspectiveCamera,bounds:T.Box3) {
  const target=bounds.getCenter(new T.Vector3());
  const extent=bounds.getSize(new T.Vector3());
  const towardsCamera=new T.Vector3(.54,.20,1).normalize();
  const tanY=Math.tan(T.MathUtils.degToRad(camera.fov)*.5);
  const width=Math.max(extent.x,extent.z);
  const distance=Math.max(extent.y*1.27,width*1.075/camera.aspect)/(2*tanY)+width*.24;
  camera.position.copy(target).addScaledVector(towardsCamera,distance);
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  const floor=new T.Vector3(target.x,bounds.min.y,target.z).project(camera);
  return (1-floor.y)*50+'%';
}

export class CompanionPanel {
 readonly root=document.createElement('dialog');
 private page:Page='pets';private selected=starterIds[0];private renderer?:T.WebGLRenderer;private model?:SpawnedPackModel;
 private perform?:(pose:RanchPose)=>void;
 private plot=0;private furnitureId='';private kind='chair';private turn=0;private message='';private chosenPet='';private plantKind:string='nature-fern';
 constructor(private host:Host){
   this.root.className='companion-book';this.root.setAttribute('aria-label','临水小院');document.body.appendChild(this.root);
   this.root.addEventListener('cancel',e=>{e.preventDefault();this.close();});
   this.root.addEventListener('click',e=>{
     const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-action]');
     if(b&&!b.disabled)this.act(b.dataset.action!,b.value);
     const grid=(e.target as HTMLElement).closest<HTMLElement>('[data-plan]');
     if(!b&&grid){const rect=grid.getBoundingClientRect();this.at((e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height);}
   });
   this.root.addEventListener('change',e=>{const select=e.target as HTMLSelectElement;
     if(select.name==='plot'){this.plot=Number(select.value);this.draw();}
     if(select.name==='plant')this.plantKind=select.value;
     if(select.name==='furnishing'){this.furnitureId=select.value.startsWith('owned:')?select.value.slice(6):'';this.kind=this.furnitureId?cottageData(host.life).furniture.find(f=>f.id===this.furnitureId)!.kind:select.value;this.draw();}
   });
 }
 get visible(){return this.root.open;}
 open(page:Page='pets',plot=0){
   if(page==='starter'&&!starterIds.includes(this.selected))this.selected=starterIds[0];
   this.plot=plot;this.page=page;this.message='';if(!this.visible){this.root.showModal();this.host.lock(true);}
   this.draw();
 }
 close(){
   const ranch=ensureHome(this.host.life).ranch!;
   if(this.page==='starter'&&!ranch.starter)ranch.starter='later';
   this.previewOff();this.root.close();this.host.lock(false);this.host.change();
 }
 showHelp(){this.previewOff();this.root.close();this.host.help();}
 resumeHelp(){this.root.showModal();this.host.lock(true);this.draw();}
 private previewOff(keep=false){
   this.perform=undefined;
   this.model?.dispose();this.model=undefined;
   if(this.renderer){this.renderer.setAnimationLoop(null);if(keep)return;this.renderer.dispose();this.renderer.forceContextLoss();this.renderer=undefined;}
 }
 private preview(age=0){
   const slot=this.root.querySelector<HTMLCanvasElement>('.pet-preview');if(!slot)return;
   const canvas=this.renderer?.domElement??slot;
   if(canvas!==slot)slot.replaceWith(canvas);
   delete canvas.dataset.ready;
   const renderer=this.renderer??=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
   renderer.setPixelRatio(Math.min(2,devicePixelRatio));
   const scene=new T.Scene(),cam=new T.PerspectiveCamera(33,1,.02,24);
   const bounds=new T.Box3();
   let width=0,height=0,ready=false;
   const frame=()=>canvas.style.setProperty('--foot-y',framePet(cam,bounds));
   cam.layers.enable(1);
   scene.add(new T.HemisphereLight(0xfff6eb,0xffe5df,1.85));
   const key=new T.DirectionalLight(0xfff7ea,1.85);key.position.set(-4,6,4);scene.add(key);
   const rim=new T.DirectionalLight(0xffe8bc,2.4);rim.position.set(3,4,-3);scene.add(rim);
   const fill=new T.DirectionalLight(0xd5edff,.6);fill.position.set(4,2,2);scene.add(fill);
   const selected=this.selected;
   canvas.style.background='center/contain no-repeat url("'+packThumbUrl(selected)+'")';
   const model=this.model=spawnPackModel(T,selected,1.22,{
     manual:true,companion:true,outline:false,placeholder:false,phaseOffset:.13,
     onLoaded:()=>{bounds.setFromObject(model.group,true);ready=true;frame();},
   });
   scene.add(model.group);
   model.setAge?.(age);
   let lastX:number|undefined,drag=0,elapsed=0,last=0;
   let requested:RanchPose|undefined;
   const tricks=this.root.querySelectorAll<HTMLButtonElement>('.pet-tricks button');
   const show=(pose?:RanchPose)=>{
     elapsed=0;requested=pose;if(pose)petSound(selected,pose);
     tricks.forEach(b=>b.setAttribute('aria-pressed',String(b.value===pose)));
   };
   this.perform=show;
   canvas.style.touchAction='none';canvas.style.cursor='grab';
   canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);lastX=e.clientX;drag=0};
   canvas.onpointermove=e=>{if(lastX!==undefined){
     drag+=Math.abs(e.clientX-lastX);model.group.rotation.y+=(e.clientX-lastX)*.022;lastX=e.clientX;
   }};
   canvas.onpointerup=()=>{if(lastX!==undefined&&drag<5)show('happy');lastX=undefined;};
   canvas.onlostpointercapture=()=>{lastX=undefined;};

   renderer.setAnimationLoop((t:number)=>{
     const w=canvas.clientWidth,h=canvas.clientHeight;
     if(!w||!h)return;
     const resized=w!==width||h!==height;
     if(resized){width=w;height=h;renderer.setSize(w,h,false);cam.aspect=w/h;}
     if(!ready)return;
     if(resized)frame();
     const dt=last?Math.min(.075,(t-last)/1000):0;last=t;
     elapsed+=dt;
     if(requested&&elapsed>(requested==='sleep'?5:3.25))show();
     const phase=elapsed%13;
     model.setPose?.(requested??(phase<4?'idle':phase<6?'notice':phase<9?'walk':phase<11?'sniff':'stretch'));
     model.advance?.(dt);
     renderer.render(scene,cam);
     if(!canvas.dataset.ready){canvas.style.background='';canvas.dataset.ready='1'}
   });
 }
 private draw(){
   this.previewOff(this.page==='starter'||this.page==='bond');
   settleRest(this.host.life);
   const life=this.host.life,ranch=settleMeals(life,Date.now()),cap=capacityProgress(life),near=this.host.near();
   const close=button('close',this.page==='starter'?'暂时不养':'返回游戏');
   const companion=this.page==='bond'?ranch.animals.find(a=>a.id===this.chosenPet):undefined;
   if(this.page==='bond'&&!companion){this.open('pets');return;}
   let title='',body='';
   if(this.page==='starter'){
     title='选一只幼宠，一起回家';const sp=RANCH_SPECIES_MAP[this.selected];
     body=`<div class="adoption"><div class="portrait">${previewMarkup(false)}<h3>${sp.name}</h3><small>爱吃${ITEMS[sp.favoriteItem]?.name} · 随身附两份口粮</small></div><div class="species-list">${starterIds.map(id=>`<button data-action="select" value="${id}" aria-pressed="${id===this.selected}"><img src="${packThumbUrl(id)}" alt="">${RANCH_SPECIES_MAP[id].name}</button>`).join('')}</div></div><footer>${close}${button('claim',ranch.animals.length>=cap.total?cap.hint:'免费领养'+sp.name,this.selected,ranch.animals.length>=cap.total)}</footer>`;
   }else if(companion){
     title=esc(companion.name);
     this.selected=petAsset(companion);
     body=`<div class="portrait pet-closeup">${previewMarkup(true)}<small>${petText('动作预览不消耗口粮，也不计入照料。')}</small></div>
       <footer>${button('pets',petText('回到伙伴列表'))}${close}</footer>`;
   }else if(this.page==='pets'){
     title='我的伙伴';
     body=`<div class="pet-summary">已养 ${ranch.animals.length}/${cap.total} 只 · ${cap.hint}</div>`+
       `<p>${petText(L('每天首次同行和照料分别加速成长 24 和 8 小时。休养只暂停产出，仍可同行。补喂恢复产出，软糖只加好感和心情。','First daily outings and care speed growth by 24 and 8 hours. A resting friend can still follow. Feed a meal to resume production. Candy only boosts bond and mood.'))}</p>`+
       ranch.animals.map(a=>{const sp=RANCH_SPECIES_MAP[a.speciesId],c=a.care!,state=mealState(a),p=maturity(a),rest=state==='休养';
         const stage=p===1?petText('成年'):p>=.6?petText('少年期'):p>=.25?petText('成长期'):petText('幼年');
         const memoryLine=recollection(life,a)||(a.speciesId==='ranch-duckling'?
           petText(L('一起去柳岸码头，在金圈里摊开试试。','Visit Willow Pier together. Try spreading out in the gold circle.')):'');
         return `<article><img src="${packThumbUrl(petAsset(a))}" alt=""><div><h3>${esc(a.name)}</h3><small>${petText(state)} · ${petText('备粮')} ${c.reserve}/3 · ${stage} ${Math.floor(p*100)}% · ${handIcon('heart',{size:13})} ${a.affection}/500</small>${memoryLine?'<small>✧ '+esc(memoryLine)+'</small>':''}<progress max="1" value="${p}"></progress><div class="actions">${starterIds.includes(a.speciesId)?button('bond',petText('近看'),a.id):''}${!rest&&a.lastProduceDay!==beijingDay()?button('collect',petText('收取产出'),a.id):''}${a.lastPetDay!==beijingDay()?button('pet',petText('轻抚'),a.id):''}${button('ration',freeRation(life)?petText(L('迎新口粮 · 免费','Free welcome meal')):state==='饱足'?'备粮 · 3 贝壳':'补喂 · 3 贝壳',a.id,(!freeRation(life)&&life.coins<3) || state==='饱足'&&c.reserve>=3)}${button('favorite','喂'+(ITEMS[sp.favoriteItem]?.name??''),a.id,!life.bag[sp.favoriteItem])}${button('follow',a.following?'送回安置点':'召来',a.id)}${button('home','留在小院',a.id)}${button('station','安置到生态区',a.id)}${near&&!rest?button('seek','陪它寻物',a.id):''}</div></div></article>`;}).join('')+
       (ranch.starter!=='claimed'?button('starter','领取首只幼宠'):'')+
       (ranch.memorials?.length?`<p>纪念册 · ${ranch.memorials.map(m=>esc(m.name)).join('、')}</p>`:'')+
       (this.host.ranch.seek?button('stop','结束寻物'):'')+
       (near?button('room','布置房间'):'')+close;
   }else if(this.page==='room'){
     title='布置小屋';const furniture=cottageData(life).furniture,kind=furnishings[this.kind];
     body=`<p>选好家具，在平面图上点按放置。可在主楼一层和两侧厢房的空位添置家具。旧家具可从「已收起」中取出。</p><select name="furnishing" aria-label="选择家具">${furniture.map(f=>`<option value="owned:${f.id}" ${this.furnitureId===f.id?'selected':''}>${furnishings[f.kind].name}${f.stored?'（已收起）':''}</option>`).join('')}${Object.entries(furnishings).map(([id,d])=>`<option value="${id}" ${!this.furnitureId&&id===this.kind?'selected':''}>购置${d.name} · ${life.home?.creative?0:d.price} 贝壳</option>`).join('')}</select><div class="floor-plan" data-plan><span>厨房 · 餐室</span><span>会客厅 · 书房</span><span>宠物房</span><span>茶室</span>${furniture.filter(f=>!f.stored).map(f=>`<button data-action="pick" value="${f.id}" style="left:${(f.x/planWidth+.5)*100}%;top:${(f.z/planDepth+.5)*100}%">${furnishings[f.kind].name}</button>`).join('')}</div><p>${kind.name} · 朝向 ${this.turn*90}°</p>${button('rotate','旋转 90°')}${this.furnitureId?button('store','收起这件'):''}${close}`;
   }else{
     title=this.chosenPet?'为伙伴选安置点':'在空地种植';
     const plots=this.host.biomes.plots();body=`<select name="plot" aria-label="选择空地">${plots.map((p,i)=>`<option value="${i}" ${i===this.plot?'selected':''}>${p.name}</option>`).join('')}</select>`+
       (this.chosenPet?button('settle','安置在这块空地'): `<select name="plant" aria-label="植物">${plantChoices.map(([id,name])=>`<option value="${id}" ${this.plantKind===id?'selected':''} ${isBuildItemUnlocked(life,id)?'':'disabled'}>${name} · 5 贝壳</option>`).join('')}</select><p>点按空地选择种植位置</p><div class="plant-plan" data-plan>${handIcon('ecology', {size: 28})}</div>`)+close;
   }
   this.root.innerHTML=`<main><header><h2>${title}</h2><span>${life.coins} 贝壳 ${button('help','F1 帮助')} ${button('close','✕')}</span></header>${body}<output aria-live="polite">${esc(this.message)}</output></main>`;
   if(this.page==='starter'||companion)this.preview(companion?maturity(companion):0);
 }
 private at(u:number,v:number){
   if(this.page==='room'){
     const ok=placeFurniture(this.host.life,this.kind,(u-.5)*planWidth,(v-.5)*planDepth,this.turn,this.furnitureId||undefined);
     this.message=ok?'已摆好。':'这里放不下，或贝壳不足。请在房间内留出通道和家具间距。';if(ok){fairy('place');this.host.furniture();}
   }else if(this.page==='plot'&&!this.chosenPet){const p=this.host.biomes.plots()[this.plot];this.message=this.host.biomes.plant(this.plantKind,p.x+(u-.5)*7.9,p.z+(v-.5)*5.9)?'种好了。':'此处已种植、品种未解锁或贝壳不足。';}
   this.host.change();this.draw();
 }
 private act(action:string,value:string){
   if(action==='claim'||action==='favorite'||action==='pet'||action==='collect'||action==='ration')this.host.sync();
   const life=this.host.life,ranch=ensureHome(life).ranch!,a=ranch.animals.find(a=>a.id===value);
   if(action==='try'){this.perform?.(value as RanchPose);return;}
   if(action==='bond'&&a){this.chosenPet=value;this.open('bond');return;}
   if(action==='pets'){this.open();return;}
   if(action==='help'){this.showHelp();return;}
   if(action==='close'){this.close();return;}
   if(action==='select'){this.selected=value;petSound(value,'notice');this.draw();return;}
   if(action==='claim'&&claimStarter(life,value)){celebrate('adopt');petSound(value,'happy');this.close();this.host.ranch.celebrate();this.host.toast(petText('从今天起，它会陪你一起冒险。'));return;}
   if(action==='claim'){this.open('pets');return;}
   if(action==='starter'){this.open('starter');return;}
   if(action==='pet'&&a){
     const res=careForAnimal(life,value,beijingDay(),false);
     if(res.petted){recordRoutineAction(life,'pet_care');this.host.ranch.respond(value,'pet')}
     this.message=res.message;
   }
   if(action==='collect'&&a){
     const col=collectAnimalProduct(life,value,beijingDay());
     if(col.ok){fairy('collect');recordRoutineAction(life,'pet_care');this.message=col.items.map(it=>petText(ITEMS[it.id]?.name??it.id)+' × '+it.count).join(' · ')}
   }
   if(action==='ration'){const ok=buyRation(life,value);if(ok){fairy('grain');recordRoutineAction(life,'pet_care');}this.message=ok?'食槽已更新。':'无法添粮。';}
   if(action==='favorite'){const res=careForAnimal(life,value,beijingDay(),true);if(res.fed||res.petted){recordRoutineAction(life,'pet_care');this.host.ranch.respond(value,res.fed?'feed':'pet');}this.message=res.message;}
   if(action==='follow'){if(toggleAnimalFollow(life,value)){fairy('call');if(a)petSound(a.speciesId,'notice');}else fairy('settle');this.host.ranch.seek=null;}
   if(action==='home'&&a){fairy('settle');a.following=false;a.station=undefined;this.host.ranch.seek=null;}
   if(action==='station'){this.chosenPet=value;this.open('plot');return;}
   if(action==='settle'){const p=this.host.biomes.plots()[this.plot],pet=ranch.animals.find(a=>a.id===this.chosenPet);if(pet){fairy('settle');pet.station=[p.x,p.z];pet.following=false;}this.chosenPet='';this.page='pets';}
   if(action==='room'){this.open('room');return;}
   if(action==='pick'){const f=cottageData(life).furniture.find(f=>f.id===value)!;this.furnitureId=f.id;this.kind=f.kind;this.turn=f.turn;}
   if(action==='rotate'){fairy('rotate');this.turn=(this.turn+1)%4;}
   if(action==='store'){const f=cottageData(life).furniture.find(f=>f.id===this.furnitureId);if(f){fairy('remove');f.stored=true;this.host.furniture();}}
   if(action==='seek'&&a){this.chosenPet=value;this.root.innerHTML='<main><header><h2>把铃铛藏在哪里？</h2><span>'+life.coins+' 贝壳 '+button('help','F1 帮助')+' '+button('close','✕')+'</span></header>'+button('hide','窗边茶桌','tea')+button('hide','小院廊下','yard')+button('close','返回游戏')+'</main>';return;}
   if(action==='hide'){
     const pet=ranch.animals.find(a=>a.id===this.chosenPet);if(!pet)return;
     if(!pet.following)toggleAnimalFollow(life,pet.id);
     fairy('search');this.host.ranch.seek={id:pet.id,x:HOUSE.x+(value==='tea'?5.74:0),z:HOUSE.z+(value==='tea'?3.05:-1.45),found:()=>{
       fairy('found');pet.affection=Math.min(500,pet.affection+8);this.host.change();this.host.toast(pet.name+'找到了铃铛！亲密度 +8');}};
     this.chosenPet='';this.host.toast('铃铛藏好了！跟着伙伴看看。');this.close();return;
   }
   if(action==='stop')this.host.ranch.seek=null;
   this.host.change();this.draw();
 }
 openPlot(i:number){this.chosenPet='';this.open('plot',i);}
}

