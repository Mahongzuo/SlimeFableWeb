import {bindVital} from '../ui/vital';
import * as T from 'three';
import type {Pack,Unit} from './battle';
import {l,name,element} from './species';
import {moveName} from './techniques';
import {scoutHeight} from './footprint';
import {stars} from './difficulty';

const bar='<div class="wi-track"><i></i><b></b></div>';
const enemy='<div class="wi-enemy"><span></span>'+bar+'<small></small></div>';
const text=(o:Element,value:string)=>{if(o.textContent!==value)o.textContent=value};
function meter(node:HTMLElement,n:number,max:number){
 const scale='scaleX('+T.MathUtils.clamp(n/max,0,1)+')';
 if(node.style.getPropertyValue('--hp')!==scale)node.style.setProperty('--hp',scale);
}
const percent=(u:Unit)=>Math.ceil(100*u.t.health/u.t.maxHealth)+'%';
const point=new T.Vector3();
const forms={phoebe:['湫比','Phoebe'],florolo:['糯糯','Florolo'],guardian:['妮儿','Nier']};
export class EncounterHud {
 private root=document.createElement('div');
 private boss:HTMLElement;
 private hero:HTMLElement;
 private plates:HTMLElement[];
 private tools:HTMLElement;
 private lastTools='';
 private previous=0;
 private previousID='';
 private hurtUntil=0;
 private lastDamage=0;
 private lastPack?:Pack;
 constructor(){
   this.root.className='wi';
   this.root.innerHTML='<section class="wi-boss"><header><em></em><strong></strong><span></span></header>'+bar+
    '<div class="wi-balance"><i></i></div><footer><span></span><b></b></footer></section>'+
    enemy+enemy+'<section class="wi-hero"><header><strong></strong><span></span></header>'+bar+
    '<output></output></section><div class="wi-tools"></div>';
   this.boss=this.root.querySelector('.wi-boss')!;
   this.hero=this.root.querySelector('.wi-hero')!;
   this.plates=Array.from(this.root.querySelectorAll('.wi-enemy'));
   this.tools=this.root.querySelector('.wi-tools')!;
 }
 clear(){
   this.root.remove();this.lastPack=undefined;
 }
 show(hud:HTMLElement,pack:Pack,camera:T.Camera,seconds:number,away:number,buttons:string){
   const [boss,...scouts]=pack.units,c=pack.a.forms.combat;
   if(this.lastPack!==pack){
     hud.replaceChildren(this.root);this.lastPack=pack;
     this.previousID='';this.hurtUntil=0;
   }
   if(buttons!==this.lastTools){this.tools.innerHTML=buttons;this.lastTools=buttons}
   const title=this.boss.querySelector('header')!,foot=this.boss.querySelector('footer')!;
   const down=!boss.t.health,bal=boss.balance;
   const phase=down?l('已击败','Defeated'):boss.rage?l('狂暴','Enraged'):boss.phase==='chain'?l('连招','Chain'):element(pack.a.boss);
   text(title.children[0],stars(pack.a.boss));
   text(title.children[1],name(pack.a.boss)+'  ·  '+phase);
   text(title.children[2],percent(boss));
   meter(this.boss,boss.t.health,boss.t.maxHealth);
   this.boss.classList.toggle('rage',boss.rage&&!down);
   const balance=this.boss.querySelector<HTMLElement>('.wi-balance')!;
   balance.style.setProperty('--stagger',String(bal.exposed?bal.exposed/bal.exposedDuration:bal.value/100));
   const shieldPct=boss.shieldHp>0&&boss.maxShieldHp>0?Math.ceil(100*boss.shieldHp/boss.maxShieldHp):0;
   text(foot.children[0],l('击败 ','Defeated ')+pack.units.filter(u=>!u.t.health).length+' / 3'+
     (down?'':shieldPct>0?l('　护盾 ','　Shield ')+shieldPct+'%':bal.exposed?l('　失衡 ×1.5','　Stagger ×1.5'):bal.protectedFor?l('　稳固','　Stable'):l('　失衡 ','　Stagger ')+bal.value+'%'));
   text(foot.children[1],away?l('返回战场','Return to battle'):boss.spell?moveName(pack.a.boss,boss.id,boss.spell.k):'');
   const el=c.element,id=el+c.form,swap=id!==this.previousID;
   const form=el>=0?l(['水','风','火','雷','暗','物理'][el],['Water','Wind','Fire','Volt','Dark','Stone'][el]):'';
   const key=forms[c.form as keyof typeof forms];
   const hp=Math.ceil(c.hp);
   bindVital(this.hero,el,c.form);
   if(swap){this.previousID=id;this.hurtUntil=0}
   else if(this.previous>hp){this.lastDamage=this.previous-hp;this.hurtUntil=seconds+.75}
   this.previous=hp;
   this.hero.classList.toggle('hurt',seconds<this.hurtUntil);
   this.hero.classList.toggle('critical',c.hp/c.maxHp<.26);
   const hero=this.hero.querySelector('header')!;
   text(hero.children[0],key?l(key[0],key[1]):form);
   text(hero.children[1],hp+' / '+c.maxHp);
   meter(this.hero,c.hp,c.maxHp);
   const out=this.hero.querySelector('output')!;
   out.classList.toggle('wild-dodge',c.perfectFeedback>0);
   text(out,c.perfectFeedback>0?'✦ '+l('完美闪避','Perfect dodge'):this.hurtUntil>seconds?'−'+this.lastDamage:'');
   camera.updateWorldMatrix(true,false);
   let x0=-500,y0=-500;
   scouts.forEach((u,i)=>{
     const plate=this.plates[i];
     if(u.death||!u.t.health||!u.actor.root.visible){plate.hidden=true;return}
     point.set(0,(scoutHeight[u.id]??1)+.14,0);
     u.actor.root.localToWorld(point);
     point.project(camera);
     plate.hidden=point.z>1||point.z< -1||Math.abs(point.x)>1||Math.abs(point.y)>1;
     if(plate.hidden)return;
     const x=T.MathUtils.clamp((point.x+1)*innerWidth*.5,56,innerWidth-56);
     let y=(1-point.y)*innerHeight*.5;
     if(Math.abs(x-x0)<112&&Math.abs(y-y0)<48)y=y0-49;
     x0=x;y0=y;
     plate.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(y)+'px,0) translate(-50%,-100%)';
     text(plate.children[0],name(u.id)+'  '+percent(u));
     text(plate.children[2],u.spell?moveName(pack.a.boss,u.id,u.spell.k):u.shield>0?l('护盾','Shield'):'');
     meter(plate,u.t.health,u.t.maxHealth);
   });
 }
}
