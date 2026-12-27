import {nearby} from '../audio/close-wildlife';
import {activeAnimal,field} from './ecology/seasons';
import {timeJewel} from './island-craft';
import {fairy,petSound} from '../audio/fairy';
import {report as reportLesson} from '../journey/signals';
import {prepareStream} from './render/stream-warmup';
import {CompanionMind} from './pet-studio/behavior';
import {importedAnimals,starterIds} from '../life/companion-catalog';
import {growth,petAsset,maturity} from '../life/companion-care';
import {HOUSE,houseRoom} from './ninglu-layout';
import {disturbAnimalWater} from './water-waves';
import {deckHeight} from './voyage-ship';
import {spawnPackModel, type SpawnedPackModel} from './model-pack';
import {makeEncounterMotes, makeMoteTexture} from './encounter-motes';
import {ITEMS} from '../life/catalog';
import {recordRoutineAction} from '../life/daily-routine';
import {ensureHome, type AdoptedAnimal, type LifeData} from '../life/state';
import {
  RANCH_SPECIES_MAP,
  animalHearts,
  careForAnimal,
  collectAnimalProduct,
  describeItemSource,
  generateDailyEncounters,
  interactWildEncounter,
  toggleAnimalFollow,
  type EncounterEnv,
  type WildEncounterSpot,
} from '../life/ranch';
import type {DetectedPasturePen} from './voxel-mesher';
import type {Interactable, PlayerHandle} from '../zones/types';
import type {Box,Vec} from '../slime/types';
import {travelPose,waterBirdDraft} from './ranch-models';
import {AnimalNavigation,animalYaw,facingStep,groundAnimalBody,type GroundAnimalSpace} from './animal-navigation';

export interface RanchRuntimeHost {
  ctx: any;
  life: LifeData;
  dayKey: () => string;
  env: () => EncounterEnv;
  /** Encounter coordinates use the island zone grid. Atlas districts own their native fauna. */
  islandEncounters?: boolean;
  ground: (x: number, z: number) => number | null;
  fluid: (x: number, z: number) => number | null;
  snow?: import('../world/snow/runtime').AnimalSnow;
  animalSpace: GroundAnimalSpace;
  voxelPens: () => DetectedPasturePen[];
  save: () => void;
  toast: (text: string, ms?: number) => void;
  onChange?: () => void;
}

interface LiveEncounter {
  spot: WildEncounterSpot;
  model: SpawnedPackModel;
  motes: ReturnType<typeof makeEncounterMotes>;
  alert: boolean;
  pos: [number, number];
  yaw: number;
}

interface LiveRanchPet {
  mind?:CompanionMind;
  animal: AdoptedAnimal;
  asset:string;
  reaction:number;
  greet:number;
  closeToResident:boolean;
  nextRipple:number;
  lastMealDue:number;
  mealSeconds:number;
  model: SpawnedPackModel;
  badge: any;
  anchor: [number, number];
  pos: [number, number];
  target: [number, number];
  yaw: number;
  wait: number;
  navigation: AnimalNavigation;
  trailing: boolean;
}

/**
 * 3D Runtime for:
 * 1) Daily Wild Rare Animal Encounters (glowing ecological tracks + stealth/element/feed taming).
 * 2) Adopted Ranch Animals roaming Coops, Barns, player-built Voxel Fenced Pens, Hot Springs, or following the Slime!
 */
export class RanchRuntime {
  private root: any;
  private T: any;
  private encounters = new Map<string, LiveEncounter>();
  private pets = new Map<string, LiveRanchPet>();
  private reserved='';
  availableGuests(){
    if(this.deck||this.interior)return [];
    return [...this.pets.values()].filter(p=>p.model.group.visible&&p.model.group.parent===this.root&&
      !p.animal.care?.resting&&!p.mealSeconds&&this.seek?.id!==p.animal.id).map(p=>({
        animal:p.animal,model:p.model,body:groundAnimalBody(RANCH_SPECIES_MAP[p.animal.speciesId].size*growth(p.animal)),
        position:p.model.group.position.toArray() as Vec
      }));
  }
  setGuest(id=''){
    const pet=this.pets.get(this.reserved);
    if(pet){const pos=pet.model.group.position;pet.pos=[pos.x,pos.z];pet.target=[...pet.pos];pet.navigation.reset();pet.wait=1}
    this.reserved=id;
  }
  private observer:readonly number[]|null=null;
  private lastEncounterKey = '';
  deck:any=null;
  interior:any=null;
  viewYaw=0;
  private cheer=0;
  private rest=0;
  private nextPetSound=0;
  respond(id:string,kind:'pet'|'feed'){
    const pet=this.pets.get(id);
    petSound(pet?.animal.speciesId??this.host.life.home?.ranch?.animals.find(a=>a.id===id)?.speciesId??'',kind);
    if(!pet)return;
    if(kind==='feed')pet.mealSeconds=3.5;
    else if(pet.mind)pet.mind.pet();
    else pet.reaction=1.6;
  }
  celebrate(){
    if(this.cheer>0)return;
    this.cheer=3;
    for(const pet of this.pets.values())if(pet.animal.following){pet.reaction=1.6;pet.mind?.pet();}
  }
  journeyTarget?:[number,number,number];
  pierTarget?:{id:string;x:number;z:number};
  // Keep a single model for the player's duck. Navigation resumes from
  // the landing, even if the player leaves the pier during a jump.
  pierFriend(id:string){
    const pet=this.pets.get(id);
    if(!pet?.animal.following || this.reserved===id || this.seek?.id===id ||
      !pet.model.group.visible || pet.model.group.parent!==this.root)return;
    return pet;
  }
  seek:{id:string;x:number;z:number;found:()=>void}|null=null;
  private moteMap = makeMoteTexture();

  constructor(private host: RanchRuntimeHost) {
    this.T = host.ctx.THREE;
    this.root = new this.T.Group();
    this.root.name = 'home-ranch-runtime';
    host.ctx.scene.add(this.root);
    this.sync();
  }

  sync() {
    this.syncPets();
    this.syncEncounters();
  }

  private pickAnchors(): [number, number][] {
    const home = ensureHome(this.host.life);
    const out: [number, number][] = [];
    for (const pen of this.host.voxelPens()) out.push(pen.center);
    for (const p of home.placed) {
      if (p.itemId === 'poi-barn' || p.itemId === 'poi-coop' || p.itemId === 'pasture-shelter') {
        out.push([p.x + 1.8, p.z + 1.8]);
      }
    }
    if (!out.length) out.push([HOUSE.x+3.7,HOUSE.z+5.3],[HOUSE.x-2,HOUSE.z+5.4]);
    return out;
  }

  private findWarmHotSpring(): [number, number] | null {
    const home = ensureHome(this.host.life);
    if ((home.hotSpringUntil ?? 0) <= Date.now()) return null;
    const hs = home.placed.find(p => p.itemId === 'poi-hotspring');
    return hs ? [hs.x, hs.z] : null;
  }

  private syncPets() {
    const animals = ensureHome(this.host.life).ranch?.animals ?? [];
    const wanted = new Set<string>();
    const anchors = this.pickAnchors();

    animals.forEach((animal, idx) => {
      const existing = this.pets.get(animal.id);
      if(existing&&animal.id===this.reserved){existing.animal=animal;wanted.add(animal.id);return}
      const anchor=animal.station ?? anchors[idx % anchors.length];
      const distance=this.observer?Math.hypot(this.observer[0]-anchor[0],this.observer[2]-anchor[1]):0;
      if(!animal.following && distance>70)return;
      wanted.add(animal.id);
      const nearAsset=petAsset(animal);
      const starter=starterIds.includes(animal.speciesId);
      const far=!starter&&!animal.following && distance>(existing?.asset.endsWith('-far')?18:24) && importedAnimals.has(nearAsset.slice(6));
      const asset=nearAsset+(far?'-far':'');
      if(existing && existing.asset===asset){
        existing.animal=animal;
        if(existing.anchor[0]!==anchor[0]||existing.anchor[1]!==anchor[1] || (!animal.following && !this.interior && Math.hypot(existing.pos[0]-anchor[0],existing.pos[1]-anchor[1])>7)){
          existing.anchor=[...anchor];existing.pos=[...anchor];existing.target=[...anchor];existing.navigation.reset();
        }
        return;
      }
      const keep=existing&&existing.anchor[0]===anchor[0]&&existing.anchor[1]===anchor[1]?existing:undefined;
      const parent=keep?.model.group.parent??this.root;
      const previous=keep?.model.group.position.clone();
      if(existing){existing.badge.geometry.dispose();existing.badge.material.dispose();existing.model.dispose();}
      const sp = RANCH_SPECIES_MAP[animal.speciesId];
      if (!sp) return;
      const model = spawnPackModel(this.T, asset, sp.size, {
        companion: true,
        castShadow: true, outline: false, phaseOffset: Math.random(),
      });
      const gy = this.host.ground(anchor[0], anchor[1]) ?? 0;
      model.group.position.set(anchor[0], gy, anchor[1]);
      if(previous)model.group.position.copy(previous);
      parent.add(model.group);

      // Small golden indicator orb floating above pet when daily product is ready
      const badge = new this.T.Mesh(
        timeJewel().scale(.65,.65,.65),
        new this.T.MeshStandardMaterial({vertexColors:true, emissive: 0xdd8822, emissiveIntensity: 0.3, roughness: 0.3}),
      );
      badge.position.y = sp.size + 0.55;
      model.group.add(badge);

      this.pets.set(animal.id, keep ? {...keep,animal,asset,model,badge} : {
        mind:starter?new CompanionMind(animal.speciesId,Math.random()):undefined,
        animal, asset, model, badge,reaction:0,greet:0,closeToResident:false,nextRipple:0,lastMealDue:animal.care?.due??0,mealSeconds:0,
        anchor: [...anchor], pos: [...anchor], target: [...anchor],
        yaw: Math.random() * Math.PI * 2, wait: 1 + Math.random() * 2,
        navigation: new AnimalNavigation(), trailing:false,
      });
    });

    for (const [id, live] of this.pets) {
      if (!wanted.has(id)) {
        live.badge.geometry.dispose();
        live.badge.material.dispose();
        live.model.dispose();
        this.pets.delete(id);
      }
    }
  }

  availableEncounters() {
    this.syncEncounters();
    return Array.from(this.encounters.values(), enc=>enc.spot);
  }
  private syncEncounters() {
    if(this.host.islandEncounters===false)return;
    const dayKey = this.host.dayKey();
    const env = this.host.env();
    const key = `${dayKey}-${env.season}-${env.weather}-${env.hour < 6 || env.hour >= 19 ? 'N' : 'D'}-${env.historyDay}-${field.snow}-${field.rain}`;
    if (key === this.lastEncounterKey) return;
    this.lastEncounterKey = key;

    const spots = generateDailyEncounters(this.host.life, dayKey, env).filter(s=>activeAnimal(s.speciesId));
    const wanted = new Set(spots.map(s => s.id));

    for (const [id, live] of this.encounters) {
      if (!wanted.has(id)) {
        live.model.dispose();
        live.motes.dispose();
        this.encounters.delete(id);
      }
    }

    for (const spot of spots) {
      if (this.encounters.has(spot.id)) continue;
      const sp = RANCH_SPECIES_MAP[spot.speciesId];
      if (!sp) continue;
      const model = spawnPackModel(this.T, sp.asset, sp.size, {
        outline: false, phaseOffset: Math.random(),
        onLoaded:group=>{
          const body=group.children.find((o:any)=>o.isGroup);
          if(!body)return;
          body.visible=false;
          prepareStream(body,()=>{body.visible=true;});
        },
      });
      const y = this.host.ground(spot.x, spot.z) ?? 0;
      model.group.position.set(spot.x, y, spot.z);
      this.root.add(model.group);

      const motes = makeEncounterMotes(sp.tier, sp.size, Math.random() * 23, this.moteMap);
      model.group.add(motes.points);
      const yaw = Math.random() * Math.PI * 2;
      model.group.rotation.y = yaw;
      this.encounters.set(spot.id, {spot, model, motes, alert: false, pos: [spot.x, spot.z], yaw});
    }
  }

  getInteractables(player: PlayerHandle): Interactable[] {
    const out: Interactable[] = [];
    const dayKey = this.host.dayKey();

    // 1. Wild Rare Encounters (supports favorite-item gifting OR matching Elemental Resonance!)
    const elTags = ['💧水(1)', '🍃风(2)', '🔥火(3)', '⚡雷(4)', '🌑暗(5)', '🪨物(6)'];
    for (const enc of this.encounters.values()) {
      const sp = RANCH_SPECIES_MAP[enc.spot.speciesId];
      if (!sp) continue;
      const y = this.host.ground(enc.pos[0], enc.pos[1]) ?? 0;
      const favDef = ITEMS[sp.favoriteItem];
      const favLabel = `${favDef?.icon ?? ''}${favDef?.name ?? sp.favoriteItem}`;
      const hasFav = (this.host.life.bag[sp.favoriteItem] ?? 0) > 0;
      const canResonate = player.element === sp.resonateElement;
      const elHint = elTags[sp.resonateElement] ?? '';
      const sourceHint = describeItemSource(sp.favoriteItem);
      out.push({
        id: `wild-${enc.spot.id}`,
        position: [enc.pos[0], y, enc.pos[1]],
        radius: 3.1,
        prompt: () => ({
          title: `✨ 野外遭遇：${sp.icon}${sp.name}${sp.tier === 'legendary' ? ' [传说]' : sp.tier === 'rare' ? ' [稀有]' : ''}`,
          sub: hasFav && canResonate
            ? `✨ 元素共鸣 + 赠「${favLabel}」：按 F 结识并获双倍赠礼！`
            : hasFav
              ? `按 F 赠送「${favLabel}×1」结识（切${elHint}可享双倍赠礼）`
              : canResonate
                ? `✨ ${elHint}元素共鸣就绪！按 F 直接共鸣结识！`
                : `赠「${favLabel}×1」（${sourceHint}）或切 ${elHint} 按 F 共鸣结识`,
        }),
        act: () => {
          if(!activeAnimal(sp.id)||this.encounters.get(enc.spot.id)!==enc)return;
          const res = interactWildEncounter(this.host.life, enc.spot.id, sp.id, {
            element: player.element,
            feedFavorite: hasFav,
            allowResonance: true,
          });
          this.host.toast(res.message, 4200);
          if (res.tamed) {
            reportLesson(this.host.life,'befriend');
            recordRoutineAction(this.host.life, 'wildlife_meet', 1, dayKey);
            player.mood('Happy', 1.4);
            enc.model.dispose();
            enc.motes.dispose();
            this.encounters.delete(enc.spot.id);
            this.host.save();
            this.host.onChange?.();
          } else {
            player.mood('Surprised', 0.8);
          }
        },
      });
    }

    // 2. Adopted Ranch Pets
    for (const pet of this.pets.values()) {
      if(!pet.model.group.visible||pet.animal.following||pet.animal.id===this.reserved)continue;
      const sp = RANCH_SPECIES_MAP[pet.animal.speciesId];
      if (!sp) continue;
      const y = this.host.ground(pet.pos[0], pet.pos[1]) ?? 0;
      if(pet.animal.id===this.reserved){pet.badge.visible=false;continue}
      const canCollect = !pet.animal.care?.resting && pet.animal.lastProduceDay !== dayKey;
      const hasFav = (this.host.life.bag[sp.favoriteItem] ?? 0) > 0;
      const needsCare = pet.animal.lastPetDay !== dayKey || (hasFav && pet.animal.lastFedDay !== dayKey);
      out.push({
        id: `ranch-pet-${pet.animal.id}`,
        position: [pet.pos[0], y, pet.pos[1]],
        radius: 2.5,
        prompt: () => {
          if (canCollect) {
            return {
              title: `收取 ${sp.icon}${pet.animal.name} 的产出（${ITEMS[sp.productId]?.icon ?? ''}${ITEMS[sp.productId]?.name ?? '产物'}）`,
              sub: `❤️ ${animalHearts(pet.animal)}/5 · 心情 ${pet.animal.mood}% · 按 F 收获`,
            };
          }
          if (needsCare) {
            return {
              title: `照顾 ${sp.icon}${pet.animal.name}${hasFav ? `（投喂${ITEMS[sp.favoriteItem]?.name}）` : '（轻抚）'}`,
              sub: `❤️ ${animalHearts(pet.animal)}/5 · 提升亲密度可获双倍与稀有副产品`,
            };
          }
          return {
            title: `${sp.icon}${pet.animal.name}（${pet.animal.following ? '正跟随散步中' : '牧场悠闲漫步'}）`,
            sub: `❤️ ${animalHearts(pet.animal)}/5 · 按 F 切换「${pet.animal.following ? '回牧场休息' : '跟我一起散步'}」`,
          };
        },
        act: () => {
          if (canCollect) {
            const col = collectAnimalProduct(this.host.life, pet.animal.id, dayKey);
            if (col.ok) {fairy('collect');
              recordRoutineAction(this.host.life, 'pet_care', 1, dayKey);
              const summary = col.items.map(it => `${ITEMS[it.id]?.icon ?? ''}${ITEMS[it.id]?.name ?? it.id}×${it.count}`).join(' + ');
              this.host.toast(`🎁 从${pet.animal.name}处收获：${summary}`, 3200);
              player.mood('Happy', 1.2);
              this.host.save();
              this.host.onChange?.();
              return;
            }
          }
          if (needsCare) {
            const c = careForAnimal(this.host.life, pet.animal.id, dayKey, hasFav);
            if(c.petted||c.fed)this.respond(pet.animal.id,c.fed?'feed':'pet');
            if (c.petted || c.fed) recordRoutineAction(this.host.life, 'pet_care', 1, dayKey);
            this.host.toast(c.message, 3000);
            player.mood('Happy', 1.0);
            this.host.save();
            this.host.onChange?.();
            return;
          }
          const fol = toggleAnimalFollow(this.host.life, pet.animal.id);
          fairy(fol?'call':'settle');if(fol)petSound(pet.animal.speciesId,'notice');
          this.host.toast(fol ? `🐾 ${pet.animal.name}开心地跟在你身后散步啦！` : `🏡 ${pet.animal.name}回到牧场休息了`, 2400);
          this.host.save();
        },
      });
    }

    return out;
  }

  update(time: number, dt: number, playerPos: readonly [number, number, number]) {
    this.observer=playerPos;
    this.syncEncounters();
    const dayKey = this.host.dayKey();
    const warmSpring = this.findWarmHotSpring();
    const space=this.host.animalSpace;
    if(this.pets.size)space.refresh(time,playerPos);

    for (const enc of this.encounters.values()) {
      const dx = playerPos[0] - enc.pos[0], dz = playerPos[2] - enc.pos[1];
      const horizontal = Math.hypot(dx, dz);
      const sameLevel = Math.abs(playerPos[1] - enc.model.group.position.y) < 2.2;
      const distance = sameLevel ? horizontal : Math.max(5.2, horizontal);
      enc.motes.update(time, dt, distance);
      enc.alert = distance <= (enc.alert ? 3.35 : 3);
      const group = enc.model.group;
      if (!enc.alert) {
        // Gentle scenic roaming within 2.4m of the encounter clearing instead of standing like a statue
        const phase = time * 0.45 + enc.spot.x * 0.37;
        const roamX = enc.spot.x + Math.sin(phase) * 1.9;
        const roamZ = enc.spot.z + Math.cos(phase * 0.85) * 1.6;
        const rx = roamX - enc.pos[0], rz = roamZ - enc.pos[1], rd = Math.hypot(rx, rz);
        if (rd > 0.08) {
          const step = Math.min(rd, 0.55 * dt);
          enc.pos[0] += (rx / rd) * step;
          enc.pos[1] += (rz / rd) * step;
          enc.yaw = Math.atan2(rx, rz);
          enc.model.setPose?.('walk');
        } else {
          enc.model.setPose?.('idle');
        }
      } else {
        enc.model.setPose?.('notice');
      }
      group.position.set(enc.pos[0], this.host.ground(enc.pos[0], enc.pos[1]) ?? group.position.y, enc.pos[1]);
      if(group.visible)nearby(enc.spot.speciesId,group.position,playerPos,this.host.ctx.camera);
      const targetYaw = enc.alert && horizontal > .12 ? Math.atan2(dx, dz) : enc.yaw;
      const delta = targetYaw - group.rotation.y;
      group.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-3.5 * dt));
    }

    this.cheer=Math.max(0,this.cheer-dt);
    this.rest+=dt;
    for (const pet of this.pets.values()) {
      const canCollect = !pet.animal.care?.resting && pet.animal.lastProduceDay !== dayKey;
      pet.badge.visible = canCollect && !pet.animal.following && !this.interior;
      if (canCollect) {
        pet.badge.rotation.y = time * 2.2;
        pet.badge.position.y = (RANCH_SPECIES_MAP[pet.animal.speciesId]?.size ?? 0.8) + 0.55 + Math.sin(time * 3) * 0.08;
      }

      let speed = 0.85;
      const g=pet.model.group,scale=growth(pet.animal);
      const size=RANCH_SPECIES_MAP[pet.animal.speciesId].size*scale;
      const stage=maturity(pet.animal),sleeping=pet.animal.care?.resting&&!pet.animal.following;
      pet.model.setAge?.(stage);
      if(sleeping&&this.seek?.id===pet.animal.id)this.seek=null;
      g.scale.setScalar(scale);
      const due=pet.animal.care?.due??0;
      if(due>pet.lastMealDue && pet.lastMealDue>0)pet.mealSeconds=4;
      pet.lastMealDue=due;
      g.rotation.x=0;
      pet.reaction=Math.max(0,pet.reaction-dt);pet.greet=Math.max(0,pet.greet-dt);
      const tooLarge=this.interior && size>2.25;
      if(tooLarge&&!this.deck&&pet.animal.following){
        const spot=space.placement(HOUSE.x+.8,HOUSE.z+5.2,groundAnimalBody(size),this.host.ground);
        this.root.add(g);g.visible=!!spot;
        if(spot){pet.pos=[spot[0],spot[2]];g.position.set(...spot);}
        pet.model.setPose?.('idle');continue;
      }
      const homeInside=this.interior && !pet.animal.station && !pet.animal.following && !tooLarge;
      const parent=pet.animal.following && this.deck ? this.deck : (this.interior && pet.animal.following || homeInside) ? this.interior : this.root;
      if(g.parent!==parent){
        parent.add(g);
        pet.pos=homeInside?[HOUSE.x-5.8,HOUSE.z+3.05]:pet.animal.following?[playerPos[0]+.6,playerPos[2]+.4]:[...pet.anchor];
        pet.target=[...pet.pos];pet.navigation.reset();pet.trailing=false;
      }
      const withinReach=homeInside && houseRoom(playerPos[0],playerPos[1],playerPos[2])==='pet' && Math.hypot(playerPos[0]-pet.pos[0],playerPos[2]-pet.pos[1])<3;
      const arrived=withinReach&&!pet.closeToResident;pet.closeToResident=!!withinReach;
      if(parent===this.deck){g.visible=true;g.position.set(.78,deckHeight(.78,1.1),1.1);g.rotation.y=-.3;pet.model.setPose?.(pet.mind?.step(dt,'idle',!!sleeping)??'idle');continue;}
      const seeking=this.seek?.id===pet.animal.id?this.seek:null;
      const decor=homeInside?this.host.life.cottage?.furniture:undefined;
      const resting=decor?.find(f=>f.kind==='nest' && !f.stored);
      const bowl=decor?.find(f=>f.kind==='bowl' && !f.stored);
      let arrival=.17;
      const shelter=!seeking&&!homeInside&&!pet.animal.following&&!pet.animal.station&&
        (field.snow||field.season===3)&&!activeAnimal(pet.animal.speciesId)
        ? this.host.life.home?.placed.find(p=>p.itemId==='pasture-shelter'||p.itemId==='poi-barn'||p.itemId==='poi-coop')
        :undefined;
      const roaming=!shelter&&!seeking&&!homeInside&&!pet.animal.following&&!(pet.animal.speciesId==='ranch-capybara'&&warmSpring);
      const body=groundAnimalBody(size);
      const indoors=parent===this.interior;
      const room=houseRoom(playerPos[0],playerPos[1],playerPos[2]);
      const upstairs=indoors&&pet.animal.following&&room==='upper';
      const roomY=HOUSE.y+3.38*HOUSE.scale;
      const height=(x:number,z:number)=>{
        if(upstairs)return houseRoom(x,roomY,z)==='upper'?roomY:null;
        const ground=this.host.ground(x,z);
        return ground===null?null:Math.max(ground,this.host.fluid(x,z)??ground);
      };
      const centeredOn=(box:Box,x:number,z:number)=>
        Math.abs((box.min[0]+box.max[0])*.5-x)<.01&&Math.abs((box.min[2]+box.max[2])*.5-z)<.01;
      const stepOnto=resting?(box:Box)=>box.name==='藤编软窝'&&centeredOn(box,HOUSE.x+resting.x,HOUSE.z+resting.z):undefined;
      if(seeking){
        const approachingTeaDoor=seeking.x>HOUSE.x+4&&Math.abs(pet.pos[0]-seeking.x)>.24&&houseRoom(pet.pos[0],HOUSE.y,pet.pos[1])!=='tea';
        pet.target=approachingTeaDoor?[seeking.x,HOUSE.z+4.6]:[seeking.x,seeking.z];
        speed=2.4;
        if(Math.hypot(pet.pos[0]-seeking.x,pet.pos[1]-seeking.z)<.3){pet.model.setPose?.('notice');this.seek=null;seeking.found();pet.reaction=2.5;pet.wait=3;pet.target=[...pet.pos];}}
      else if(homeInside){
        if(pet.mealSeconds>0){
          arrival=.075;
          const mealX=HOUSE.x+(bowl?.x??-5.75),mealZ=HOUSE.z+(bowl?.z??1.69);
          const reach=.34+body.radius;
          pet.target=[[-reach,0],[reach,0],[0,-reach],[0,reach]].map(([dx,dz]):[number,number]=>[mealX+dx,mealZ+dz])
            .find(([x,z])=>{const y=height(x,z);return y!==null&&!space.blocked([x,y,z],[x,y,z],body,stepOnto);})??[...pet.pos];
        }
        else if(arrived){pet.greet=3;pet.reaction=1;pet.target=[playerPos[0]+.65,playerPos[2]+.65];}
        else if(pet.greet<=0)pet.target=[HOUSE.x+(resting?.x??-6.7),HOUSE.z+(resting?.z??2.2)];
      }
      else if (this.pierTarget?.id===pet.animal.id && pet.animal.following && !indoors &&
        Math.hypot(playerPos[0]-pet.pos[0],playerPos[2]-pet.pos[1])<9) {
        pet.target=[this.pierTarget.x,this.pierTarget.z];
        speed=3.1;arrival=.13;
      }
      else if (this.journeyTarget && pet.animal.following && !indoors && this.cheer<1.4 && Math.hypot(playerPos[0]-this.journeyTarget[0],playerPos[2]-this.journeyTarget[2])<16) {
        const dx=this.journeyTarget[0]-playerPos[0],dz=this.journeyTarget[2]-playerPos[2];
        const ratio=Math.min(1,(stage<.25?1.7:stage<.6?3:4.5)/Math.max(.01,Math.hypot(dx,dz)));
        pet.target=[playerPos[0]+dx*ratio,playerPos[2]+dz*ratio];speed=stage<.25?2.9:3.8;
        if(Math.hypot(pet.pos[0]-pet.target[0],pet.pos[1]-pet.target[1])<.55)pet.reaction=.8;
      }
      else if (pet.animal.following) {
        const dPlayer = Math.hypot(playerPos[0] - pet.pos[0], playerPos[2] - pet.pos[1]);
        const yaw=this.viewYaw,side=Math.min(1.55,.68+size*.45),ahead=this.cheer>1.4?1.18:.46;
        const px=indoors?playerPos[0]:playerPos[0]+Math.cos(yaw)*side-Math.sin(yaw)*ahead;
        const pz=indoors?playerPos[2]:playerPos[2]-Math.sin(yaw)*side-Math.cos(yaw)*ahead;
        if(dPlayer>14||this.cheer>2.86&&!indoors&&dPlayer>2.2){
          const regroup=space.placement(px,pz,body,height,upstairs?roomY:playerPos[1]);
          if(regroup){pet.pos=[regroup[0],regroup[2]];pet.navigation.reset();pet.trailing=false;}
        }
        arrival=indoors?.85:.24;
        pet.trailing=Math.hypot(px-pet.pos[0],pz-pet.pos[1])>arrival+(pet.trailing?0:.34);
        pet.target=pet.trailing?[px,pz]:[...pet.pos];
        speed=dPlayer>5?6:3.7;
      } else if (pet.animal.speciesId === 'ranch-capybara' && warmSpring) {
        pet.target = warmSpring;
        speed = 1.1;
      } else if (shelter) {
        // Shelter opening faces local +Z. Keep solid barns accessible from outside.
        const offset=shelter.itemId==='pasture-shelter'?.4:1.9;
        pet.target=[shelter.x+offset*Math.sin(shelter.yaw),shelter.z+offset*Math.cos(shelter.yaw)];
      }

      const [x,z]=pet.pos,y0=height(x,z);
      let from:Vec|undefined=y0===null?undefined:[x,y0,z];
      if(!from||space.blocked(from,from,body,stepOnto)){
        from=space.placement(x,z,body,height,y0??undefined,stepOnto);
        pet.navigation.reset();
        if(from&&roaming)pet.target=[from[0],from[2]];
      }
      g.visible=!!from;
      if(!from){pet.model.setPose?.('idle');continue;}
      const start=from;
      let next=pet.navigation.advance(start,pet.target,speed,dt,arrival,(px,pz)=>space.probe(start,px,pz,body,height,stepOnto));
      const previousYaw=pet.yaw;
      const turning=next&&facingStep(start,next,pet.yaw,dt);
      if(turning){
        pet.yaw=turning.yaw;
        if(!turning.aligned)next=undefined;
      }
      const end=next??start;
      pet.pos=[end[0],end[2]];
      const dist=Math.hypot(pet.target[0]-end[0],pet.target[1]-end[2]);
      const moving=!!next;
      if(!turning&&pet.animal.following){
        pet.yaw=animalYaw(pet.yaw,Math.atan2(playerPos[0]-end[0],playerPos[2]-end[2]),dt);
      }
      if(turning){
        pet.wait=Math.max(1.75,pet.wait);
      }else if(roaming&&(pet.wait-=dt)<=0){
        pet.wait=2.2+Math.random()*3;
        const angle=Math.random()*Math.PI*2,r=.9+Math.random()*2.8;
        pet.target=[pet.anchor[0]+Math.cos(angle)*r,pet.anchor[1]+Math.sin(angle)*r];
        pet.navigation.reset();
      }
      const gy = this.host.ground(pet.pos[0], pet.pos[1]) ?? 0;
      const fl = this.host.fluid(pet.pos[0], pet.pos[1]);
      const y = fl !== null && gy < fl ? fl : gy;
      const soaking = pet.animal.speciesId === 'ranch-capybara' && !pet.animal.following && warmSpring
        && Math.hypot(pet.pos[0] - warmSpring[0], pet.pos[1] - warmSpring[1]) < .72;
      const birdDraft=waterBirdDraft[pet.asset.slice(6).replace(/-far$/,'')];
      const draft=birdDraft&&pet.mind ? .21 : birdDraft??.22;
      const aquatic=!!birdDraft||pet.animal.speciesId==='ranch-otter'||pet.animal.speciesId==='ranch-capybara';
      const swimDepth=aquatic?Math.min(.22,size*draft*.68):Math.max(.30,size*draft);
      const swimming=!indoors&&fl!==null&&fl>gy+swimDepth;
      const wading=!indoors&&fl!==null&&fl>gy+.025&&!swimming;
      if(parent===this.root && (swimming||wading) && moving && time>=pet.nextRipple && Math.hypot(playerPos[0]-pet.pos[0],playerPos[2]-pet.pos[1])<40){
        disturbAnimalWater(this.host.ctx,pet.pos[0]-.22*size*Math.sin(pet.yaw),pet.pos[1]-.22*size*Math.cos(pet.yaw),Math.min(.32,.12+.09*size));
        pet.nextRipple=time+(swimming?.68:.58);
      }
      const eating=!moving&&!turning&&!swimming&&pet.mealSeconds>0 && (!homeInside||!bowl||dist<=arrival+.015) && !seeking;
      if(eating){pet.mealSeconds=Math.max(0,pet.mealSeconds-dt);g.rotation.x=.045+.035*Math.sin(time*6);}
      const nestDistance=resting?Math.hypot(pet.pos[0]-HOUSE.x-resting.x,pet.pos[1]-HOUSE.z-resting.z):Infinity;
      const nestLift=.25*Math.max(0,Math.min(1,(.53-nestDistance)/.25));
      if(moving&&pet.animal.following)this.rest=0;
      if(this.cheer>1.4&&pet.animal.following&&!swimming&&!moving)pet.reaction=.35;
      const best=!pet.mind&&!moving&&!turning&&!swimming&&pet.animal.affection>=500&&pet.animal.following&&this.cheer>1;
      const pace=(moving?Math.hypot(end[0]-start[0],end[2]-start[2])/size:.16*Math.abs(pet.yaw-previousYaw))/Math.max(.001,dt);
      const travel=travelPose(pace,swimming||!!soaking);
      const pose=travel!=='idle'?travel:sleeping?'sit':eating?'eat':pet.reaction>0 || seeking && dist<.45?'notice':
        (homeInside&&dist<.18||pet.animal.following&&this.rest>12)?'sit':'idle';
      const performed=pet.mind?.step(dt,pose,!!sleeping)??pose;
      pet.model.setPose?.(performed,pace);
      if(pet.animal.following&&time>this.nextPetSound&&!indoors&&!this.deck&&
        Math.hypot(playerPos[0]-pet.pos[0],playerPos[2]-pet.pos[1])<6){
        this.nextPetSound=time+8+Math.random()*12;
        petSound(pet.animal.speciesId,performed,.42);
      }
      const wetY=swimming?Math.max(gy,y-size*draft):wading?gy:soaking?y-.12:y;
      pet.model.group.position.set(pet.pos[0],indoors?end[1]+nestLift:wetY+(!pet.mind&&this.cheer>2&&pet.animal.following&&!swimming?.17*Math.abs(Math.sin((3-this.cheer)*Math.PI*2)):0),pet.pos[1]);
      if(!pet.animal.following&&!indoors&&g.visible&&!sleeping)nearby(pet.animal.speciesId,g.position,playerPos,this.host.ctx.camera);
      if(moving&&!indoors&&!swimming&&!wading&&!soaking&&this.cheer<=2)
        this.host.snow?.footstep(g,pet.pos[0],pet.pos[1],size);
      pet.model.group.rotation.y = pet.yaw+(best?(3-this.cheer)*Math.PI:0);
      g.rotation.z=best?.15*Math.sin(13*time):0;
    }
  }

  dispose() {
    for (const enc of this.encounters.values()) {
      enc.model.dispose();
      enc.motes.dispose();
    }
    for (const pet of this.pets.values()) {
      pet.badge.geometry.dispose();
      pet.badge.material.dispose();
      pet.model.dispose();
    }
    this.moteMap.dispose();
    this.encounters.clear();
    this.pets.clear();
    this.root.removeFromParent();
  }
}
