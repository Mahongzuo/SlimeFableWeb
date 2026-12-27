import {levels} from '../../content/levels/registry';
import {modeById} from '../../content/daily-modes';
import {L,tx} from '../i18n/locale';
import type {Vec} from '../slime/types';
import {levelAccent} from '../audio/journal';
import {Save} from '../game/save';
import {openChapter} from './jan01-chapter';
import {deskLight} from '../themes/jan01-chapter';
import {fieldArt} from '../themes/august-field';
import {SummerRun,command,timed,title} from '../templates/august-journal';

const params=new URLSearchParams(location.search),id=params.get('id')!,mode=modeById(id);
const run=new SummerRun(id,Array.from(params.get('practice')??id).reduce((v,c)=>v*31+c.charCodeAt(0)|0,0));
const {gate,model}=run.page,night=['moon','satellite','sun','rocket','screen'].includes(model);
const spawn:Vec=[0,.15,3.46];
const current=()=>title(run.step);
const records=()=>({clean:Number(!run.misses),'summer-stars':run.stars});
async function start(){
 const session=mode?(await import('./mode-session')).session:undefined;
 const meta=mode??levels[id];
 if(!('fact' in meta&&'source' in meta&&'souvenir' in meta))throw Error(id);
 openChapter({id,gate,title:meta.title,year:mode?.year??+id.slice(5),fact:meta.fact,source:meta.source,souvenir:meta.souvenir,
   opening:current(),look:{...deskLight,skyTop:night?'#10163e':'#529fd8',skyHorizon:night?'#746bae':'#ffdda5',fog:[21,73],ink:'#243049'},
   session:session&&{...session,finish(){
     const save=new Save(),prefix=session.spec.saveId+(session.practice?'-practice':'-daily'),r=save.data.life.records;
     for(const [key,v] of Object.entries(records()))r[prefix+'-'+key]=Math.max(v,r[prefix+'-'+key]??0);
     r[prefix+'-summer-route']=(r[prefix+'-summer-route']??0)|(run.second?2:1);
     save.write();session.finish();
   }}},stage=>{
   const art=fieldArt(stage,run,night);
   let near=false,busy=0,error='',until=0,peak=0,origin=0,reach=0;
   let castSeen=false;
   function warn(text:string){error=text;until=run.elapsed+1.45;}
   const nearby=([x,,z]:Vec)=>Math.hypot(x-run.goal[0],z-run.goal[1])<=.7;
   const walk=()=>tx(L('点「前往」或用 WASD 走到金环。','Tap Go or use WASD to reach the gold ring.'));
   const wait=()=>tx(L('白针进绿段时再点。','Tap when the needle reaches green.'));
   function advance(){
     busy=0;until=0;near=false;run.advance();
     levelAccent(run.end>=0?'prize':'ink');
   }
   return {world:art.world,spawn,diagnostics:{state:run,root:art.root},checkpoint:()=>[run.goal[0],.24,run.goal[1]],
    guidedAction:()=>command(run.step),
    cue:()=>busy||run.end>=0?null:{point:run.goal,key:command(run.step)[0],ready:run.ready,
      meter:timed(run.step)?[run.cycle,.19*run.band,1-.16*run.band]:undefined},
    action(a,key){
      if(busy||run.end>=0)return;
      if(key==='KeyQ'&&run.switchRoute()){near=false;until=0;return;}
      const [code,label]=command(run.step);
      if(!nearby(a.position)){warn(walk());return;}
      if(key!==code&&!(key==='ShiftRight'&&code==='ShiftLeft')){
        if(/^(Digit|Space|Key[FGXCJ]|Shift)/.test(key))warn(tx(L('现在按 ','Press '))+label);
        return;
      }
      if(!run.ready){run.misses++;warn(wait());return;}
      const {act,element}=run.step;
      until=0;busy=.001;origin=a.position[2];peak=0;
      reach=Math.min(1.25,Math.max(.68,origin-run.path[run.index+1]?.[1]));
      if(element!==undefined)a.setElement(element,true);
      if(act==='cast'){
        castSeen=false;
        const [x,z]=run.aim;a.keys.delete('KeyX');a.launch([x,.09,z]);a.setMood('Spit',.35);
      }else if(act==='recall'){a.keys.add('KeyX');a.setMood('Happy',.4);}
      else if(act==='jump'){a.jump();}
      else if(act==='press'||act==='surf')a.keys.add('KeyC');
      else if(act==='finish'){a.keys.add('KeyX');a.setMood('Happy',2);advance();}
      else if(act==='hit'){a.jump();a.setMood('Spit',.47);}
      else a.setMood('Happy',.46);
    },
    update(a,dt,t){
      run.tick(dt);
      const p=a.position,act=run.step.act;
      near=nearby(p);
      if(near&&run.ready&&error===wait())until=0;
      if(busy){
        busy+=dt;
        if(act==='cast'){
          const [x,z]=run.aim;
          const landed=a.latest?.shots.some(s=>s.phase==='active'&&Math.hypot(s.center[0]-x,s.center[2]-z)<.88);
          // Physics may be several seconds behind the renderer on a busy device.
          // Never recall a clone still separating or flying toward its lamp.
          const travelling=a.latest?.shots.some(s=>s.phase==='separating'||s.phase==='flying');
          if(travelling)castSeen=true;
          if(landed)advance();
          else if(!travelling&&(castSeen||busy>10)){
            busy=0;run.misses++;warn(tx(L('再点一次投分身，自动瞄准。','Cast again. Aim is automatic.')));
          }
        }else if(act==='surf'||act==='press'){
          a.keys.add('KeyC');peak=Math.max(peak,a.spread);
          if(act==='surf'&&busy>.29){p[2]=origin-reach*Math.min(1,(busy-.29)/.51);a.velocity[2]=0;}
          if(busy>(act==='surf'?.82:.55)&&peak>.45){a.keys.delete('KeyC');advance();}
        }else if(act==='jump'){
          peak=Math.max(peak,p[1]);
          if(busy>.45&&peak>.32)advance();
          else if(busy>.84){busy=0;warn(tx(L('站稳再跳一次。','Jump again after landing.')));}
        }else if(act==='dash'){
          a.velocity[2]=0;p[2]=origin-reach*Math.sin(Math.min(1,busy/.34)*Math.PI/2);
          if(busy>.34)advance();
        }else if(busy>.38)advance();
      }
      if(a.keys.has('KeyX')&&!a.latest?.shots.length)a.keys.delete('KeyX');
      for(const gem of art.gems)if(gem.visible&&Math.hypot(p[0]-gem.position.x,p[2]-gem.position.z)<.58){
        gem.visible=false;run.stars++;levelAccent('ink');
      }
      art.update(t,run.index/(run.steps.length-1));
    },
    hint(){
      if(run.end>=0)return [tx(meta.souvenir),tx(meta.fact)];
      const label=command(run.step)[1];
      return [(run.index+1)+' / '+run.steps.length+'   '+current(),
       busy?(run.step.act==='cast'?tx(L('分身正在前往灯座…','The clone is on its way…')):tx(L('稍等一下…','One moment…'))):run.elapsed<until?error:!near?walk():!run.ready?wait():
       tx(L('点金色标记，或按 ','Tap the gold marker or press '))+label];
    },
    buttons(){
      if(run.end>=0||busy)return [];
      const list:[string,string][]=[];
      if(!run.index&&run.page.alternate)list.push(['KeyQ',tx(L('换路线 Q','Switch route Q'))]);
      if(near)list.push(command(run.step));
      return list;
    },
    done:()=>run.end>=2.35,records,result:()=>tx(L('可选收集','Optional finds'))+' '+run.stars+'/2',
    camera(a,wide){
      if(run.view==='low')return [[4.65,1.24,5.8],[0,.7,-3.4]];
      if(run.view==='far')return [[7.8,11.45,15.9],[0,.5,-2.6]];
      const ratio=innerWidth/innerHeight,extra=Math.max(0,Math.min(7,5.45/ratio-6.5));
      const z=a.position[2]*.55,x=a.position[0]*.27;
      const eye:Vec=[x+.27,5.53+extra*.52,z+7.16+extra],aim:Vec=[x,.76,z-2.77];
      const endEye=[1.34,3.12+extra*.29,.6+extra],endAim=[0,2.13,-8.16];
      const u=wide?1:Math.min(1,Math.max(0,run.end/1.52)),v=u*u*(3-2*u);
      for(let i=0;i<3;i++){eye[i]+=(endEye[i]-eye[i])*v;aim[i]+=(endAim[i]-aim[i])*v;}
      return [eye,aim];
    }
   };
 });
}
void start();
