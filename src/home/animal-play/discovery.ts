import * as T from 'three';
import {LAKE} from '../../world/map';
import {floorKey} from '../../slime/world';
import {L,tx} from '../../i18n/locale';
import type {LifeData,PlacedProp} from '../../life/state';
import type {Vec} from '../../slime/types';
import type {SlimeCharacter} from '../../slime/character';
import {field} from '../ecology/seasons';
import {Attention,progress,mark,Seen,type Encounter} from './notes';
import {Demonstrations,parkPrint} from './scenes';
import {dist,moonlit} from './rules';
import {nearestGlimmer,type Fireflies} from './lights';
import type {Tabby} from './cat';
import type {Otters} from './ice';
import type {Bath} from './bath';

const float:Vec=[-7.8,LAKE.level,102];
const demoWater=[-9,-8,-7].flatMap(x=>[101,102,103].map(z=>floorKey(x,z)));
const actions={
  split:['[data-act="quick-menu"]',L('G + 左键','G + click'),L('分身','Split')],
  flat:['[data-hud-slot="flat"]',L('按住 C','Hold C'),L('按住','Hold')],
  jump:['[data-hud-slot="jump"]',L('空格','Space'),L('跳跃','Jump')],
  freeze:['[data-hud-slot="attack"]',L('长按左键','Hold click'),L('长按','Hold')],
  volt:['[data-el="3"]',L('4 · 雷','4 · Lightning'),L('雷','Lightning')]
} as const;
type Action=keyof typeof actions;

class Nudge{
  private button?:HTMLElement;
  private badge?:HTMLElement;
  private left=0;
  id?:Encounter;
  stop(){
    this.badge?.remove();this.button?.removeAttribute('data-island-nudge');
    this.button=this.badge=this.id=undefined;
  }
  update(dt:number){
    if(this.button&&((this.left-=dt)<=0||!this.button.isConnected))this.stop();
  }
  offer(id:Encounter,action:Action){
    const [selector,desktop,touch]=actions[action];
    const visible=(q:string)=>Array.from(document.querySelectorAll<HTMLElement>(q)).find(b=>b.getClientRects().length>0);
    const target=visible(selector)??(action==='flat'?visible('#game-ui .slime-hud .skills-dock'):undefined);
    if(!target)return false;
    this.stop();this.id=id;this.left=1.85;
    this.button=target;target.dataset.islandNudge=action;
    const tag=this.badge=document.createElement('span');
    tag.className='nudge-key';tag.dataset.i18nSkip='';tag.setAttribute('aria-hidden','true');
    tag.textContent=tx(matchMedia('(pointer: coarse)').matches?touch:desktop);
    target.append(tag);
    return true;
  }
}

// Optional staging is separate from the actors. Clearing it never rewinds a
// pose, consumes player input, creates ice collision, or spawns a real split.
export class Discovery{
  private scene?:Demonstrations;
  private print?:T.Group;
  private attention=new Attention();
  private nudge=new Nudge();
  private point=new T.Vector3();
  private sightAge=0;
  private clearSight=false;
  private quietTime=0;
  private rising=0;
  private loopTime=0;
  private wasNear=false;
  private swing=-1;
  private wasSpread=false;
  private dirty=false;
  constructor(private root:T.Group,private s:SlimeCharacter,private life:LifeData,private camera:T.Camera,
    private save:()=>boolean,private quiet:()=>boolean){}
  private remember(id:Encounter,bits:number){
    if(mark(this.life.records,id,bits))this.dirty=true;
  }
  private flags(id:Encounter){return progress(this.life.records,id);}
  private visible(id:Encounter,spot:Vec,dt:number){
    const v=this.point.fromArray(spot);v.y+=.24;v.project(this.camera);
    if(Math.abs(v.x)>.84||Math.abs(v.y)>.83||v.z< -1||v.z>1)return false;
    const eye=this.camera.position;
    if(this.attention.id===id&&(this.sightAge-=dt)>0)return this.clearSight;
    this.sightAge=.16;
    const hit=this.s.world.cast([eye.x,eye.y,eye.z],[spot[0],spot[1]+.28,spot[2]],.025,true);
    return this.clearSight=!hit||hit.t>.93;
  }
  private get stage(){return this.scene??=new Demonstrations(this.root);}
  private stop(){
    this.attention.clear();this.nudge.stop();this.quietTime=this.rising=this.loopTime=0;
    this.wasNear=false;
  }
  hide(){
    this.stop();this.scene?.clear();if(this.print)this.print.visible=false;
    this.swing=-1;this.wasSpread=false;this.sightAge=0;
  }
  update(dt:number,cat?:Tabby,lights?:Fireflies,ice?:Otters,bath?:Bath,site?:PlacedProp){
    this.frame(dt,cat,lights,ice,bath,site);
    if(this.dirty){this.dirty=false;this.save();}
  }
  private frame(dt:number,cat?:Tabby,lights?:Fireflies,ice?:Otters,bath?:Bath,site?:PlacedProp){
    const s=this.s,p=s.position,[x,,z]=p;
    const carrying=cat?.action==='pat'||cat?.action==='nap'||cat?.action==='bring';
    const drawing=lights?.action==='draw';
    const skating=!!ice?.length;
    if(carrying)this.remember('cat',Seen.started|Seen.played|(cat?.two?Seen.secret:0));
    if(drawing)this.remember('lights',Seen.started);
    if(lights?.action==='print')this.remember('lights',Seen.played|(lights.changedColor?Seen.secret:0));
    if(skating)this.remember('ice',Seen.started|(ice!.length>=4?Seen.played:0)|(ice!.skating?Seen.secret:0));
    if(bath?.cozy)this.remember('bath',Seen.started|Seen.played|(bath.garden?Seen.secret:0));
    const swing=s.combat.active?s.combat.age:-1;
    const attack=swing>=0&&(this.swing<0||swing<this.swing);
    this.swing=swing;
    const spread=s.keys.has('KeyC');
    const release=this.wasSpread&&!spread;this.wasSpread=spread;
    const quiet=this.quiet()||document.hidden;
    const posed=carrying||cat?.action==='tumble'||cat?.action==='stalk'||lights?.action==='print'||bath?.cozy;
    this.scene?.clear();
    const byLamp=Math.abs(x+1)<14&&Math.abs(z-56)<14;
    if(byLamp&&!this.print&&!quiet)this.print=parkPrint(this.root);
    if(this.print)this.print.visible=byLamp&&!quiet&&!posed&&!drawing;
    if(quiet||posed||s.hasCombatFocus()||s.aiming||s.swimming||!s.grounded){
      this.stop();return;
    }
    this.nudge.update(dt);
    const still=Math.hypot(s.velocity[0],s.velocity[2])<.55;
    if(skating){
      this.nudge.stop();this.attention.clear();
      const first=ice!.join;
      const nearby=!!first&&!ice!.skating;
      if(nearby&&!this.wasNear&&!still&&!(this.flags('ice')&(Seen.secret|Seen.lift))){
        this.loopTime=1.3;this.remember('ice',Seen.lift);
      }
      this.wasNear=nearby;
      if(still||!nearby)this.loopTime=0;
      if(first&&this.loopTime>0)this.stage.circle(first,1.3-(this.loopTime-=dt),'loop');
      return;
    }
    if(drawing){
      this.attention.clear();
      if(this.nudge.id&&(this.nudge.id!=='lights'||!this.rising))this.nudge.stop();
      if(!still||spread||lights!.lineLength<10){this.quietTime=this.rising=0;this.nudge.stop();return;}
      this.quietTime+=dt;
      const flags=this.flags('lights');
      if(this.quietTime>1.35&&!(flags&(Seen.lift|Seen.played))){
        this.rising=dt;this.remember('lights',Seen.lift);
      }
      if(this.rising>0){
        if(this.rising<1.3)this.stage.circle(p,this.rising,'lift');
        if(this.rising>3&&!(flags&(Seen.hint|Seen.played))&&this.nudge.offer('lights','jump'))this.remember('lights',Seen.hint);
        this.rising+=dt;
      }
      return;
    }
    this.rising=this.quietTime=0;
    if(!still||s.primaryCharge>0||s.latest?.shots.length){this.stop();return;}
    const light=nearestGlimmer(p);
    let id:Encounter|undefined,spot:Vec|undefined,action:Action='flat';
    let tried=attack;
    if(site&&bath?.group.visible&&Math.hypot(x-site.x,z-site.z)<2.8){
      id='bath';spot=[site.x,site.y+.4,site.z];tried=bath.inside&&(attack||release);
    }else if(moonlit(field.hour)&&dist(p,light)<6.8){
      id='lights';spot=[light[0],s.world.support(light[0],light[2],p[1]+.8)??p[1],light[2]];
      if(!lights?.group.visible){action='volt';tried=attack||release;}
    }else if(cat?.observing&&dist(p,cat.spot)<6.8){
      id='cat';spot=cat.spot;action='split';
    }else if(dist(p,float)<7.6){
      id='ice';spot=float;action='freeze';tried=attack&&s.element===0;
    }
    if(!id||!spot||this.flags(id)&Seen.played||!this.visible(id,spot,dt)){this.stop();return;}
    // Never overlap the demonstration floe with the player's real ice.
    if(id==='ice'&&demoWater.some(k=>s.world.definition.magicFloor?.ice?.[k]!==undefined)){
      this.stop();return;
    }
    if(this.nudge.id&&this.nudge.id!==id)this.nudge.stop();
    const flags=this.flags(id);
    if(id==='ice'&&!(flags&Seen.show)&&!this.stage.prepareOtter())return;
    const a=this.attention;
    const start=a.observe(id,dt,flags,tried,id!=='bath'||!!bath?.ready);
    if(start===Seen.hint){
      if(this.nudge.offer(id,action))this.remember(id,Seen.hint);
      a.elapsed=0;return;
    }
    if(start===Seen.show)this.remember(id,Seen.show);
    const t=a.elapsed;
    if(!t||flags&Seen.hint)return;
    if(id==='cat'&&t<2.98){
      const look=this.stage.cat(spot,t);
      cat!.invite(t>2.25?p:look,Math.sin(Math.PI*Math.min(1,t/2.25)),dt);
    }
    if(id==='lights'&&t<3.1)this.stage.circle(spot,t,action==='volt'?'spark':'light');
    if(id==='ice'&&t<3.7)this.stage.otter(spot,p,t,dt);
    if(id==='bath'&&t<2.3)bath!.invite(t/2.3);
  }
}
