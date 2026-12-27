import type {Game} from '../game/game';
import type {Save} from '../game/save';
import {L,tx} from '../i18n/locale';
import {choose,mark} from '../journey/state';
import {inHome,looks,palLine,readWear,type Look} from './collection';
import {Ornament} from './ornament';
import {Studio} from './studio';

let studio:Studio|undefined;
let takePhoto:((e:KeyboardEvent)=>void)|undefined;
// Register before the separate atlas and planet capture handlers.
if(typeof window!=='undefined')window.addEventListener('keydown',e=>{
  if(studio)studio.key(e);
  else if(e.code==='KeyO')takePhoto?.(e);
},true);

export function installKeepsakes(game:Game){
  const host=game as any,save:Save=host.save,ctx=host.app.ctx;
  const {slime,stars,atlas,builder}=game;
  const ornament=new Ornament(ctx.THREE);
  const still=matchMedia('(prefers-reduced-motion: reduce)');
  function available(){
    if(studio||game.state!=='play'||game.wild?.fighting||game.wild?.dialog.open||
      !host.canToggleWorldOverlay()||game.forms.combat.active||builder.active||
      document.querySelector('dialog[open],#meal,#orchard-preview'))return false;
    if(stars.active)return stars.phase==='walk'&&!stars.inMapView&&!stars.field?.builder.active&&!stars.field?.fight.forms.combat.active;
    if(atlas.active&&(atlas.loading||!atlas.stage||atlas.stage.spectate||atlas.local?.builder.active||atlas.flying||atlas.heli))return false;
    return slime.mode==='play'&&host.oceanAdventure.mode==='idle'&&!slime.magic?.cutting;
  }
  function open(photo=false){
    if(!available())return false;
    if(host.life.dexOpen)host.closeDex(false);
    if(host.ui.quickMenuOpen)host.ui.setQuickMenu(false,false);
    studio=new Studio(game,save,photo,()=>{studio=undefined;});
    return true;
  }
  takePhoto=e=>{
    if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.defaultPrevented||
      host.life.dexOpen||host.ui.quickMenuOpen||slime.inputLock&&!stars.active||
      stars.active&&stars.native.paused||
      e.target instanceof Element&&e.target.closest('input,textarea,select,[contenteditable]'))return;
    if(open(true)){e.preventDefault();e.stopImmediatePropagation();}
  };

  let revision=-1,worn:Look|undefined;
  function update(){
    const s=save.data;
    if(revision!==s.meta?.revision){
      revision=s.meta?.revision??0;
      const chosen=readWear(s);worn=chosen.hidden?undefined:chosen.id;
    }
    const active=stars.active,body=active?stars.body:undefined;
    const human=active?stars.field?.fight.human:slime.humanoid;
    const actor=active?body?.actor:slime.renderer;
    const parent=atlas.active?(atlas as any).stage?.world?.wedges[atlas.region?.i??0]?.group:actor?.scene;
    const id=human?undefined:studio&&studio.preview!==null?studio.preview:worn;
    ornament.update(id,parent,actor,active?[0,0,0]:slime.surfaceOffset(),body?.forward??slime.forward,
      performance.now()*.001,still.matches||slime.quality!=='high'||!!s.journey?.choices['learn/quiet']?.value);
  }
  const starFrame=ctx.starFrame,atlasFrame=ctx.atlasFrame;
  ctx.starFrame=(dt:number)=>{if(stars.active)update();return starFrame(dt);};
  ctx.atlasFrame=(dt:number)=>{if(atlas.active)update();return atlasFrame(dt);};
  const started=performance.now();
  let last=save.data.journey?.choices['learn/keepsake']?.value;
  let welcome=last,until=started+5500;
  let hunt=false,nextRoomCheck=0;
  ctx.onUpdate(()=>{
    update();
    if(game.state!=='play')return;
    const s=save.data,j=s.journey;if(!j)return;
    const pal=s.life.home?.ranch?.animals.find(a=>a.following);
    const quiet=!!j.choices['learn/quiet']?.value;
    const huntState=game.journey as unknown as {hunt?:string;cache:number};
    const searching=huntState.hunt==='park';
    if(hunt&&!searching&&huntState.cache===3&&j.marks.includes('event/park'))builder.ranch.celebrate();
    hunt=searching;
    const recent=j.choices['learn/keepsake']?.value;
    if(recent!==last){
      last=recent;welcome=undefined;until=performance.now()+4500;
      const key=recent as Look;
      if(!quiet&&key&&Object.hasOwn(looks,key))host.ui.gain(tx(looks[key][0])+tx(L(' · 已收入手账装扮',' · Added to the wardrobe')),false);
    }
    if(studio||slime.inputLock||game.wild?.fighting||host.ui.quickMenuOpen)return;
    if(pal&&performance.now()>=nextRoomCheck){
      nextRoomCheck=performance.now()+600;
      const id='first-room/'+pal.id;
      if(!j.marks.includes(id)){
        const pet=builder.ranch.availableGuests().find(p=>p.animal.id===pal.id);
        const home=game.cottage.inside||pet&&s.life.home?.placed.some(p=>inHome(p,slime.position,pet.position));
        if(home&&mark(j,id)){
          builder.ranch.celebrate();
          choose(j,'learn/keepsake','home');save.write();
          if(!quiet)host.ui.toast(tx(pal.name)+tx(L('第一次进家门，开心地跳了起来！',' is excited to visit your home for the first time!')),3400);
        }
      }
    }
    if(welcome&&performance.now()>=until&&!document.querySelector('dialog[open],#game-ui .toast.show')){
      if(!quiet)host.ui.toast(palLine(s,welcome),4500);
      builder.ranch.celebrate();welcome=undefined;
    }
  });
  return {open};
}
