import {beijingDay} from '../life/clock';
import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import type {Box} from '../slime/types';
import type {LifeData} from '../life/state';
import {changeShells} from '../life/shell-wallet';
import {SouvenirDisplay} from './souvenir-display';
import {lamplight,lightSurface} from './lantern-light';
import {applyHomeSurface,homeSurfaceMaterial} from './architecture-surfaces';
import type {HomeSurface} from './home-surface-maps';
import {createWindowGlass,takeCottagePanes} from './window-glass';

import {L,tx} from '../i18n/locale';
import {playCue} from '../audio/effects';
import {grantBuff} from '../life/cooking';
import {ensureHome,takeItem} from '../life/state';
import {ISLAND_SECRETS,isSecretSolved,secretsProgress} from './island-secrets';
import type {Interactable} from '../zones/types';
import {HOUSE,houseColliders,houseRoom,canFurnish} from './ninglu-layout';
export {HOUSE} from './ninglu-layout';
type Furnishing = NonNullable<LifeData['cottage']>['furniture'][number];
import {furnishings} from './houses/furniture';
export {furnishings};
export function cottageData(life:LifeData) {
  const cottage:NonNullable<LifeData['cottage']>=life.cottage??={plants:[],furniture:[
    {id:'bed',kind:'bed',x:0,z:0,turn:0,stored:true},{id:'table',kind:'table',x:0,z:0,turn:0,stored:true},
    {id:'nest',kind:'nest',x:-6.76,z:2.80,turn:0},{id:'bowl',kind:'bowl',x:-4.52,z:2.80,turn:0}
  ]};
  if(!cottage.ninglu){
    for(const f of cottage.furniture){
      if(f.stored || !furnishings[f.kind])continue;
      const [w,d]=footprint(f.kind,f.turn);
      if(canFurnish(f.x,f.z,w,d))continue;
      const x=f.kind==='nest'?-6.76:f.kind==='bowl'?-4.52:undefined,z=2.80;
      if(x!==undefined && !cottage.furniture.some(other=>{
        if(other===f||other.stored||!furnishings[other.kind])return false;
        const [ow,od]=footprint(other.kind,other.turn);
        return Math.abs(other.x-x)<(ow+w)/2+.14 && Math.abs(other.z-z)<(od+d)/2+.14;
      }))Object.assign(f,{x,z,turn:0});
      else f.stored=true;
    }
    cottage.ninglu=true;
  }
  return cottage;
}
function footprint(kind:string,turn:number) {
  const def=furnishings[kind];
  return turn%2?[def.depth,def.width]:[def.width,def.depth];
}
export function placeFurniture(life:LifeData,kind:string,x:number,z:number,turn:number,id?:string) {
  const data=cottageData(life), item=id?data.furniture.find(f=>f.id===id):undefined;
  if (!furnishings[kind] || ![x,z,turn].every(Number.isFinite) || id && (!item||item.kind!==kind)) return false;
  turn=((Math.round(turn)%4)+4)%4;
  const [w,d]=footprint(kind,turn);
  if(!canFurnish(x,z,w,d))return false;
  if(data.furniture.some(f=>{
    if(f.id===id || f.stored)return false;
    const [fw,fd]=footprint(f.kind,f.turn);
    return Math.abs(x-f.x)<(w+fw)/2+.14 && Math.abs(z-f.z)<(d+fd)/2+.14;
  }))return false;
  const cost=life.home?.creative?0:furnishings[kind].price;
  if(!item && cost && !changeShells(life,-cost,'spend','cottage'))return false;
  if(item)Object.assign(item,{x,z,turn,stored:false});
  else data.furniture.push({id:crypto.randomUUID(),kind,x,z,turn,paidShells:cost});
  return true;
}
export function sellFurniture(life:LifeData,id:string) {
  const data=cottageData(life), idx=data.furniture.findIndex(f=>f.id===id);
  if(idx<0)return {ok:false,refund:0};
  const item=data.furniture[idx];
  const refund=Math.max(0,item.paidShells??0);
  data.furniture.splice(idx,1);
  if(refund>0)changeShells(life,refund,'refund','cottage');
  return {ok:true,refund};
}

const courtPigments:Record<string,number>={timber:0x78543e,wood:0xa17a54,paper:0xe9d8ab,stone:0xa39e91,leaf:0x608157,blossom:0xc9848b,glaze:0x65988e,lacquer:0x985546,bronze:0xa18556,ink:0x403d38};
const housePigments:Record<string,number>={Wood:0x9a7153,Wood_Dark:0x72533f,Cushin:0xad8e74,White:0xe1dac4,Kitchen:0x729083,KitchenTop:0xc7b99f,Red:0xba8368,DarkRed:0x935c4b};
const loader=new GLTFLoader(), assets=new Map<string,Promise<T.Group>>();
function loadAsset(asset:string):Promise<T.Group>{
  const cached=assets.get(asset);
  if(cached)return cached;
  const pending:Promise<T.Group>=loader.loadAsync((asset.startsWith('nature-')?'/models/dreamworld/':'/models/companions/')+asset+'.glb').then(({scene})=>{
      scene.traverse(node=>{
        if(!(node instanceof T.Mesh))return;
        node.castShadow=true;node.receiveShadow=true;
        for(const mat of Array.isArray(node.material)?node.material:[node.material]){
          if(mat instanceof T.MeshStandardMaterial){
            const palette=asset.startsWith('court-')?courtPigments:housePigments;
            const shade=asset==='Bookshelf'?0x926c49:palette[mat.name];
            if(shade!==undefined)mat.color.setHex(shade);
            mat.metalness=Math.min(mat.metalness,.09);mat.roughness=Math.max(mat.roughness,.63);
            const name=mat.name;
            const surface=asset==='Bookshelf'||/^(?:wood(?:_dark)?|timber)$/i.test(name)?'timber'
              :name==='lacquer'?'paint':name==='stone'?'stone':name==='glaze'?'glaze':undefined;
            if(surface&&!mat.normalMap)applyHomeSurface(mat,surface,'face');
          }
        }
      });
      return scene;
    }).catch(error=>{assets.delete(asset);throw error;});
  assets.set(asset,pending);
  return pending;
}
function fitModel(parent:T.Object3D,asset:string,x:number,z:number,y:number,w:number,d:number,h?:number) {
  const p=loadAsset(asset);
  const holder=new T.Group();holder.position.set(x,y,z);parent.add(holder);
  void p.then(scene=>{
    const mesh=scene.clone(true), b=new T.Box3().setFromObject(mesh),s=b.getSize(new T.Vector3()),c=b.getCenter(new T.Vector3());
    const sy=h?h/s.y:Math.min(w/s.x,d/s.z);
    mesh.scale.set(w/s.x,sy,d/s.z);mesh.position.set(-c.x*mesh.scale.x,-b.min.y*sy,-c.z*mesh.scale.z);
    holder.add(mesh);
  }).catch(error=>console.warn(asset,error));
  return holder;
}
function finish(hex:number,roughness=.82){return new T.MeshStandardMaterial({color:hex,roughness});}
const wood=homeSurfaceMaterial('timber',0x94684a,{weather:false}),
  dark=homeSurfaceMaterial('timber',0x5e4738,{weather:false}),jade=finish(0x5e897c),linen=finish(0xe3b898);
const brass=finish(0xba995b);
const lit=new T.MeshBasicMaterial({color:0xffe6aa});
function block(parent:T.Object3D,x:number,y:number,z:number,w:number,h:number,d:number,mat:T.Material) {
  const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);parent.add(m);return m;
}
function round(parent:T.Object3D,x:number,y:number,z:number,top:number,bottom:number,h:number,mat:T.Material,n=24) {
  const m=new T.Mesh(new T.CylinderGeometry(top,bottom,h,n),mat);m.position.set(x,y,z);parent.add(m);return m;
}

function cottageSurface(name:string):HomeSurface|undefined {
  if(/_(?:Roof|Awning)$/.test(name))return 'clay';
  if(/_(?:Walls|Shell)$/.test(name))return 'plaster';
  if(/_(?:Foundation|Walkways|Moon_Gate)$/.test(name))return 'stone';
  if(/_(?:Gallery|Floor|Stair|Bridge|Trim)$/.test(name))return 'timber';
}

function addRoomFill(material:T.MeshStandardMaterial, amount:{value:number}) {
  const before=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    shader.uniforms.uPaperLight=lamplight;
    // Palette cells 36–38 are the red silk, shadow folds and gold tassels.
    shader.vertexShader='varying float vPaper,vSwatch;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float swatch=dot(floor(uv*8.),vec2(1.,8.));
      vSwatch=swatch;
      vPaper=swatch==36. ? 1. : (swatch==37. ? .54 : (swatch==38. ? .32 : 0.));`);
    shader.fragmentShader='varying float vPaper,vSwatch;uniform float uPaperLight;\n'+shader.fragmentShader;
    shader.uniforms.uCottageFill=amount;
    shader.uniforms.uCottageOrigin={value:new T.Vector3(HOUSE.x,HOUSE.y,HOUSE.z)};
    shader.vertexShader='varying vec3 vCottageWorld;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',
      '#include <worldpos_vertex>\nvCottageWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader='varying vec3 vCottageWorld;\nuniform vec3 uCottageOrigin;\nuniform float uCottageFill;\n'+
      shader.fragmentShader.replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        totalEmissiveRadiance+=vec3(3.8,.69,.076)*vPaper*uPaperLight;
        vec3 room = (vCottageWorld - uCottageOrigin) / ${HOUSE.scale};
        // The model uses a palette atlas. Keep blue tile, lime and timber
        // distinct even where the entire wall shares one material slot.
        // Interpolation can put plaster (56) just below the tile boundary.
        float cell = floor(vSwatch + .5);
        if(cell>=50.&&cell<56.){
          float course=fract(room.y*6.2+.07*sin(room.x*1.7+room.z));
          float lip=smoothstep(.01,.12,course)*(1.-smoothstep(.72,1.,course));
          diffuseColor.rgb*=mix(vec3(.56,.66,.73),vec3(1.02,1.,.97),lip);
        }
        if(cell>=56.&&cell<=57.){
          float eave=room.z>8.?3.35:(room.z>0.?2.89:(room.y>3.3?6.5:3.2));
          float shade=smoothstep(eave-.9,eave,room.y);
          float foot=1.-smoothstep(.12,.98,room.y+.06*sin(4.*room.x+room.z*3.));
          diffuseColor.rgb*=mix(vec3(1.),vec3(.61,.73,.78),max(shade,foot));
        }
        float side = abs(room.x);
        float main = (1.0 - smoothstep(9.65, 10.05, side))
          * smoothstep(-9.15, -8.68, room.z) * (1.0 - smoothstep(-4.0, -2.58, room.z))
          * (1.0 - smoothstep(5.95, 6.45, room.y));
        float wing = smoothstep(4.98, 5.50, side) * (1.0 - smoothstep(10.55, 11.04, side))
          * smoothstep(0.51, 1.16, room.z) * (1.0 - smoothstep(4.72, 5.54, room.z))
          * (1.0 - smoothstep(2.46, 2.86, room.y));
        float roomMask = max(main, wing) * smoothstep(-0.12, 0.08, room.y);
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.88, 0.73) * uCottageFill * roomMask;
      `);
  };
  material.customProgramCacheKey=()=>key+'-cottage-room-fill';
}

export class Homestead {
  readonly rooms=new T.Group();readonly interior=new T.Group();readonly shell=new T.Group();
  readonly boxes=houseColliders();readonly furnitureBoxes:Box[]=[];
  inside=false;
  private parts:T.Object3D[]=[];
  private fixtures=new T.Group();private furnitureGroups=new Map<string,T.Group>();
  private roomFill={value:.047};
  private lampBoost=1;
  private souvenirs=new SouvenirDisplay();
  private glass=createWindowGlass();
  constructor(private ctx:any,private life:LifeData) {
    this.shell.name='凝露小院';this.rooms.name='小院建筑与家具';this.interior.name='小院室内伙伴';
    ctx.scene.add(this.shell,this.interior);
    this.shell.position.set(HOUSE.x,HOUSE.y,HOUSE.z);
    this.shell.add(this.rooms);this.rooms.add(this.fixtures);
    this.rooms.add(this.souvenirs.group);this.boxes.push(this.souvenirs.collider);
    void loader.loadAsync('/models/companions/ninglu-courtyard.glb').then(({scene})=>{
      scene.name='凝露小院原作';scene.scale.setScalar(HOUSE.scale);
      const painted=new Map<T.MeshStandardMaterial,Map<HomeSurface|undefined,T.MeshStandardMaterial>>();
      const glass=this.glass;
      scene.traverse(node=>{
        if(node.name.startsWith('SM_'))this.parts.push(node);
        if(!(node instanceof T.Mesh))return;
        node.castShadow=true;node.receiveShadow=true;
        if(node.name==='SM_Gallery_Awning'){
          // Pitch the rear edge under the upper deck (y=3.38), keeping the
          // outer eaves and lanterns in place. No tiles through the thresholds.
          const pos=node.geometry.getAttribute('position');
          for(let i=0;i<pos.count;i++){
            const inset=T.MathUtils.clamp((-pos.getZ(i)-1.25)/2.45,0,1);
            pos.setY(i,pos.getY(i)-.28*inset);
          }
          pos.needsUpdate=true;
          node.geometry.computeVertexNormals();
          node.geometry.computeBoundingBox();
          node.geometry.computeBoundingSphere();
        }
        if(!(node.material instanceof T.MeshStandardMaterial))return;
        const surface=cottageSurface(node.name);
        let finishes=painted.get(node.material);
        if(!finishes){finishes=new Map();painted.set(node.material,finishes);}
        let solid=finishes.get(surface);
        if(!solid){
          solid=node.material.clone();
          if(surface)applyHomeSurface(solid,surface,'face');
          if(!surface)lightSurface(solid);
          addRoomFill(solid,this.roomFill);
          finishes.set(surface,solid);
        }
        node.material=solid;
        if(/^(?:SM_L[12]_Walls|SM_(?:Pet|Tea)_Shell|SM_Exterior_Trim)$/.test(node.name)){
          const panes=takeCottagePanes(node.geometry);
          if(panes){
            const mesh=new T.Mesh(panes,glass);
            mesh.name='cottage-window-panes';
            node.add(mesh);
          }
        }
      });
      this.rooms.add(scene);
    }).catch(error=>console.error('凝露小院模型加载失败',error));
    this.sync();
  }
  sync(){
    // Replace furniture instances only; shared glTF geometry and textures remain loader-owned.
    this.fixtures.clear();this.furnitureBoxes.length=0;
    for(const f of cottageData(this.life).furniture)if(!f.stored)this.addFurniture(f);
  }
  private addFurniture(f:Furnishing){
    const def=furnishings[f.kind];if(!def)return;
    const [w,d]=footprint(f.kind,f.turn);
    this.furnitureBoxes.push({name:def.name,min:[HOUSE.x+f.x-w*.46,HOUSE.y,HOUSE.z+f.z-d*.46],max:[HOUSE.x+f.x+w*.46,HOUSE.y+.10*HOUSE.scale+({bed:.5,chair:.65,table:.76,shelf:1.6,screen:1.63,scrolls:1.28,desk:.86,cushions:.15,chest:.75,lamp:1.8,bowl:.17,nest:.24}[f.kind]??.5),HOUSE.z+f.z+d*.46],camera:false});
    const existing=this.furnitureGroups.get(f.id),g=existing??new T.Group();
    this.fixtures.add(g);g.position.set(f.x,.10*HOUSE.scale+.004,f.z);g.rotation.y=f.turn*Math.PI/2;
    if(existing)return;
    this.furnitureGroups.set(f.id,g);
    populateFurniture(g,f.kind);
  }
  update(p:readonly number[]){
    this.souvenirs.sync(this.life);
    const [x,y,z]=p, zone=houseRoom(x,y,z);
    this.inside=zone!=='outside';
    this.glass.emissive.setRGB(1.32,.48,.105).multiplyScalar(lamplight.value*this.lampBoost);
    this.glass.envMapIntensity=1.45-.98*lamplight.value;
    this.roomFill.value=T.MathUtils.lerp(.068,.045,this.ctx.U.uDaylight.value)*(.85+.15*this.lampBoost);
  }
  /** Real 3D interactions for placed homestead furniture (bed rest, tea table, secret clue desk, lamp toggle). */
  interactables(save:()=>void,toast:(msg:string,ms?:number)=>void,cycleTime?:()=>string|void):Interactable[]{
    const out:Interactable[]=[];
    const placed=cottageData(this.life).furniture.filter(f=>!f.stored);
    const lv=ensureHome(this.life).level??1;
    const durMul=lv>=8?2:1;
    for(const f of placed){
      const wx=HOUSE.x+f.x, wy=HOUSE.y+.10*HOUSE.scale, wz=HOUSE.z+f.z;
      if(f.kind==='bed'){
        out.push({
          id:'cottage-bed-'+f.id,position:[wx,wy,wz],radius:2.1,
          prompt:()=>({title:tx(L('🛏️ 小憩养神','🛏️ Take a Rest')),sub:tx(L(`歇息片刻并切换时段，获 ${15*durMul} 分钟「安眠充沛」祝福`, `Rest & advance time of day (+${15*durMul}m Rested Buff)`))}),
          act:()=>{
            const now=Date.now();
            grantBuff(this.life,'move_speed','🛏️ 安眠充沛',15*60_000*durMul,'cottage-bed',now);
            grantBuff(this.life,'harvest_luck','🛏️ 晨醒丰收',15*60_000*durMul,'cottage-bed',now);
            const timeLabel=cycleTime?.();
            save();playCue('friend');
            toast(tx(L(`🛏️ 舒舒服服小憩了一会儿！获 ${15*durMul} 分钟移速与丰收祝福${timeLabel?' · 时段切换为 '+timeLabel:''}`, `🛏️ Feeling refreshed! +${15*durMul}m Speed & Harvest Luck${timeLabel?' · Time: '+timeLabel:''}`)),3400);
          },
        });
      }else if(f.kind==='table'){
        out.push({
          id:'cottage-table-'+f.id,position:[wx,wy,wz],radius:2.1,
          prompt:()=>({title:tx(L('🍵 庭院品茗','🍵 Brew Courtyard Tea')),sub:tx(L('泡一壶清茶提神，若带茶叶/莲露可享进阶垂钓与滑翔祝福，同行伙伴共饮 +20 好感', 'Brew tea for buffs; tea leaf/lotus dew upgrades it & following pet gains +20 bond'))}),
          act:()=>{
            const now=Date.now();
            const deluxe=takeItem(this.life,'forage-lotus-dew',1)||takeItem(this.life,'crop-tea',1);
            grantBuff(this.life,'fishing_bar',deluxe?'🍵 玉露茗茶':'🍵 清心草茶',(deluxe?15:8)*60_000*durMul,'cottage-table',now);
            grantBuff(this.life,'glide_lift',deluxe?'🍃 茶香御风':'🍃 轻茶微风',(deluxe?15:8)*60_000*durMul,'cottage-table',now);
            const pal=ensureHome(this.life).ranch?.animals.find(a=>a.following);
            let palMsg='';
            const dayKey=beijingDay(now);
            if(pal&&!this.life.records['cottage-tea-'+dayKey]){
              this.life.records['cottage-tea-'+dayKey]=1;
              pal.affection=Math.min(500,pal.affection+20);pal.mood=100;
              palMsg=tx(L(` · 与${pal.name}共饮 +20好感！`,` · Shared with ${pal.name} (+20 bond)!`));
            }
            save();playCue('friend');
            toast(tx(L(deluxe?'🍵 细品玉露茗茶！获 15 分钟垂钓与滑翔双祝福':'🍵 喝了一盏清心茶！获垂钓与滑翔祝福',deluxe?'🍵 Deluxe tea brewed! +15m Fishing & Glide buffs':'🍵 Herbal tea brewed! Fishing & Glide buffs'))+palMsg,3400);
          },
        });
      }else if(f.kind==='desk'||f.kind==='shelf'){
        out.push({
          id:'cottage-lore-'+f.id,position:[wx,wy,wz],radius:2.1,
          prompt:()=>({title:tx(L('📜 翻阅凝露秘录','📜 Read Ninglu Secrets Almanac')),sub:tx(L('查看全岛尚未破解的「六相奇境」秘境线索', 'Check clues for unsolved Six-Element Island Secrets'))}),
          act:()=>{
            const {solved,total}=secretsProgress(this.life);
            const next=ISLAND_SECRETS.find(s=>!isSecretSolved(this.life,s.id));
            if(!next){
              toast(tx(L(`🏆 凝露岛全部 ${total}/${total} 处六相奇境均已破解！`,`🏆 All ${total}/${total} Six-Element Secrets solved!`)),3400);
              return;
            }
            toast(tx(L(`📜 秘境进度 ${solved}/${total} · 线索「${tx(next.name)}」：${tx(next.hint)}`,`📜 Secrets ${solved}/${total} · Clue "${tx(next.name)}": ${tx(next.hint)}`)),4800);
          },
        });
      }else if(f.kind==='lamp'){
        out.push({
          id:'cottage-lamp-'+f.id,position:[wx,wy,wz],radius:1.9,
          prompt:()=>({title:tx(L('🏮 拨亮小院灯火','🏮 Adjust Cottage Lantern')),sub:tx(L('切换柔和夜灯 / 明亮暖光','Toggle soft / bright warm lighting'))}),
          act:()=>{
            this.lampBoost=this.lampBoost>1.2?0.55:this.lampBoost<0.8?1.0:1.55;
            playCue('shell',.35);
            toast(tx(L(this.lampBoost>1.2?'🏮 灯火拨亮了，满室暖光！':this.lampBoost<0.8?'🏮 调暗灯火，静谧安神。':'🏮 恢复柔和常光。',this.lampBoost>1.2?'🏮 Bright warm lantern glow!':this.lampBoost<0.8?'🏮 Dimmed to cozy night glow.':'🏮 Restored gentle light.')),2200);
          },
        });
      }
    }
    return out;
  }
}



/** Shared by the original courtyard and custom residences. */
export function populateFurniture(g:T.Group,kind:string){
    const def=furnishings[kind];if(!def)return;
    const shadow=new T.Mesh(new T.CircleGeometry(1,32),new T.MeshBasicMaterial({color:0x4d3229,transparent:true,opacity:.18,depthWrite:false}));
    shadow.rotation.x=-Math.PI/2;shadow.scale.set(def.width*.54,def.depth*.53,1);g.add(shadow);
    const {width:w,depth:d,height:h}=def;
    if(kind==='painting')shadow.visible=false;
    if(h&&!def.asset){
      const half=h/2;
      if(kind==='runner'||kind==='rug'){
        block(g,0,.009,0,w,.018,d,kind==='runner'?jade:wood);
        for(const s of [-1,1])block(g,s*(w/2-.08),.021,0,.045,.006,d-.12,linen);
        for(const s of [-1,1])block(g,0,.021,s*(d/2-.08),w-.21,.006,.045,linen);
        for(let i=-1;i<=1;i++)block(g,0,.021,i*d*.23,.19,.006,.19,brass).rotation.y=Math.PI/4;
      }else if(kind==='hearth'){
        block(g,0,.64,-.21,w,1.28,.26,dark);
        for(const s of [-1,1])block(g,s*.55,.57,.09,.26,1.14,.43,wood);
        block(g,0,1.245,.05,w+.08,.21,d,wood);
        block(g,0,.08,.1,.82,.16,.44,dark);
        for(let i=-2;i<=2;i++)round(g,i*.14,.36,.14,.013,.095,.3+.13*Math.cos(i),lit,7);
      }else if(kind==='tray'){block(g,0,.022,0,w,.044,d,wood)}
      else if(def.small){
        const mat=kind==='candle'?brass:kind==='teaCup'?linen:jade;
        round(g,0,h*.37,0,w*.44,w*.34,h*.74,kind==='lantern'?lit:mat);
        round(g,0,h*.84,0,w*(kind==='vase'?.21:.48),w*.44,h*.2,mat);
        round(g,0,h*.97,0,w*.33,w*.33,h*.06,kind==='candle'?lit:dark);
      }else{
        const seat=kind==='couch'?.44:h;
        for(const i of [-1,1])for(const j of [-1,1])block(g,i*(w/2-.09),(seat-.1)/2,j*(d/2-.09),.09,seat-.1,.09,dark);
        block(g,0,seat-.05,0,w,.1,d,kind==='ottoman'?linen:wood);
        if(kind==='couch'){
          block(g,0,.53,.08,w-.14,.18,d-.16,jade);block(g,0,.685,-.33,w-.12,.49,.16,jade);
          for(const s of [-1,1])block(g,s*.71,.735,-.04,.28,.23,.28,linen);
        }
      }
      return;
    }
    if(def.asset){
      // Keep the table top at a known height so its tea service moves and rotates with it.
      fitModel(g,def.asset,0,0,0,def.width,def.depth,h??({table:.75,bed:.78,desk:.86,scrolls:1.28,screen:1.63,cushions:.15,shelf:1.63} as Record<string,number>)[kind]);
      if(kind==='table'){
        fitModel(g,'court-tea-set',0,0,.759,.87,.55,.27);
      }
      if(kind==='desk'){
        fitModel(g,'court-calligraphy-brush',-.40,-.05,.86,.52,.26,.45);
        fitModel(g,'court-inkstone-and',.42,.02,.86,.36,.23,.16);
        block(g,.01,.873,.04,.38,.019,.27,finish(0xf3e4bf));
      }
      if(kind==='shelf'){
        block(g,0,.82,-.239,1.40,1.58,.032,wood);
        const spines=[jade,wood,linen,dark,finish(0xc8a46a)],pose=new T.Object3D();
        const batches=spines.map(()=>[] as T.Matrix4[]);
        for(const [shelfIndex,y] of [.025,.245,.485,.715,.947,1.176,1.403].entries()){
          for(let i=0;i<9;i++){
            if((i+shelfIndex*2)%13===0)continue;
            const x=-.585+i*.131,h=.174+.023*Math.sin(i*13+y);
            pose.position.set(x,y+h/2,.015);pose.scale.set(.103,h,.30);pose.updateMatrix();
            batches[(i+shelfIndex)%4].push(pose.matrix.clone());
            pose.position.set(x,y+h*.68,.169);pose.scale.set(.078,.015,.011);pose.updateMatrix();
            batches[4].push(pose.matrix.clone());
          }
        }
        const cube=new T.BoxGeometry(1,1,1);
        batches.forEach((matrices,i)=>{
          const batch=new T.InstancedMesh(cube,spines[i],matrices.length);
          matrices.forEach((m,j)=>batch.setMatrixAt(j,m));batch.computeBoundingSphere();g.add(batch);
        });
      }
      if(kind==='bed'){
        const carved=finish(0x79513c),brass=finish(0xba995b);
        block(g,0,1.08,-1.04,1.64,1.14,.10,carved);
        block(g,0,1.21,-.978,1.39,.70,.05,jade);
        for(let i=-3;i<=3;i++){
          const cross=block(g,i*.185,1.24,-.94,.028,.49,.037,brass);cross.rotation.z=.46;
        }
        block(g,0,1.65,-1.03,1.77,.103,.14,carved);
        const quilt=finish(0x719e91);block(g,0,.67,.37,1.46,.095,1.35,quilt);
        for(let i=0;i<5;i++)block(g,0,.72,.62+i*.074,1.45,.012,.023,i%2?linen:jade);
        const pillow=new T.Mesh(new T.SphereGeometry(1,20,12),finish(0xf7e8ce));pillow.position.set(0,.68,-.64);pillow.scale.set(.59,.145,.31);g.add(pillow);
      }
      return;
    }
    if(kind==='lamp'){round(g,0,.07,0,.23,.27,.14,wood);round(g,0,.77,0,.045,.055,1.35,dark);round(g,0,1.52,0,.22,.32,.49,lit);}
    else if(kind==='bowl'){round(g,0,.105,0,.27,.2,.21,jade);round(g,0,.213,0,.204,.204,.012,wood);}
    else {
      round(g,0,.13,0,.51,.44,.26,wood);
      for(let i=0;i<5;i++)round(g,0,.046+i*.044,0,.462+i*.012,.466+i*.012,.019,linen,32);
      const cushion=new T.Mesh(new T.SphereGeometry(1,24,12),finish(0xcfa079));cushion.scale.set(.439,.11,.42);cushion.position.y=.26;g.add(cushion);
      for(const [x,z] of [[-.1,-.1],[.1,.1]])round(g,x,.363,z,.02,.02,.009,wood,8);
    }
}
