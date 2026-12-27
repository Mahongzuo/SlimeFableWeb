import {levels} from '../../content/levels/registry';
import {modeById} from '../../content/daily-modes';
import {label,verbs} from '../../content/june-book';
import {JuneField,dist,type Point} from '../templates/june-field';
import {juneStage} from '../themes/june-field';
import {deskLight} from '../themes/jan01-chapter';
import {openChapter} from './jan01-chapter';
import {L,tx} from '../i18n/locale';
import {Save} from '../game/save';
import {levelAccent} from '../audio/journal';
import type {SlimeCharacter} from '../slime/character';
import type {Vec} from '../slime/types';

const query=new URLSearchParams(location.search),id=query.get('id')!,mode=modeById(id);
const run=new JuneField(id,query.get('practice')??id),{gate,model}=run.route;
const spawn:Vec=[0,.16,3.35],pos=(a:SlimeCharacter):Point=>[a.position[0],a.position[2]];
const sky=['compass','eclipse','orbit','rocket','lander','coil'].includes(model);
const code=()=>run.key==='Space'?'Space':run.key==='Shift'?'ShiftLeft':(+run.key?'Digit':'Key')+run.key;
const stars=()=>run.stars.filter(Boolean).length;
const results=()=>tx(L('可选星标','Optional stars'))+' '+stars()+'/2  ·  '+tx(L('精准','Perfect'))+' '+run.perfect;
async function start(){
 const session=mode?(await import('./mode-session')).session:undefined;
 const meta=mode??levels[id];
 if(!('source' in meta&&'fact' in meta&&'souvenir' in meta))throw Error(id);
 const finish=()=>tx(mode?.goal??run.route.finish);
 const guidedAction=():[string,string]=>[code(),run.action==='F'?tx(L('收尾 F','Finish F')):label(run.action)];
 openChapter({id,session:session&&{...session,finish(){
   const save=new Save(),r=save.data.life.records,key=session.spec.saveId+(session.practice?'-practice':'-daily');
   r[key+'-stars']=Math.max(r[key+'-stars']??0,stars());r[key+'-perfect-beats']=Math.max(r[key+'-perfect-beats']??0,run.perfect);
   r[key+'-route-mask']=(r[key+'-route-mask']??0)|((gate===6?run.high:run.side>0)?2:1);
   save.write();session.finish();
 }},title:meta.title,year:mode?.year??Number(id.slice(5)),gate,fact:meta.fact,source:meta.source,souvenir:meta.souvenir,
 opening:tx(L('点金环上方的纸签前往。','Tap the tab above the gold ring.')),
 look:{...deskLight,skyTop:sky?'#1d305a':'#6abbcd',skyHorizon:sky?'#ad889c':'#ffe2bb',ink:'#253751',fog:[16,62]}},stage=>{
   const art=juneStage(stage,run);
   let near=false,repair=0,flash=0;
   return {world:art.world,spawn,diagnostics:{state:run,root:art.root},guidedAction,
     checkpoint:()=>[...spawn],cue:()=>run.busy?null:{point:run.point(),key:run.key,meter:run.timed?[run.pulse,.24,.88]:undefined},
     action(a,key){
       if(run.busy)return;
       const input=key.replace(/^(Key|Digit)/,'').replace(/^Shift(Left|Right)$/,'Shift');
       if(!/^(Q|Space|Shift|[1-6GCXJF])$/.test(input))return;
       if(!run.tryKey(input,pos(a))){repair=2.3;return;}
       repair=0;
       if(input==='Q')return;
       if(input==='Space')a.jump();
       if(input==='C')a.keys.add('KeyC');
       if(input==='G'){
         a.keys.delete('KeyX');const [x,z]=run.target();a.launch([x,.16,z]);a.setMood('Spit',.38);
       }
       if(input==='X')a.keys.add('KeyX');
       if(+input)a.setElement(+input-1,true);
       if(input==='J'){a.setMood('Squash',.22);a.velocity[1]=1.25;}
     },
     update(a,dt){
       const prior=run.index,wasDone=run.end>=0;
       if(run.active&&run.action==='S'){
         const [x,z]=run.point(run.index+1),k=Math.min(1,dt/run.active);
         a.position[0]+=(x-a.position[0])*k;a.position[2]+=(z-a.position[2])*k;
       }
       if(run.active&&['C','H'].includes(run.action))a.keys.add('KeyC');
       if(a.keys.has('KeyX')&&!a.latest?.shots.length)a.keys.delete('KeyX');
       run.update(dt);near=dist(pos(a),run.point())<=.7;repair-=dt;flash-=dt;
       if(prior!==run.index||!wasDone&&run.end>=0){
         a.keys.delete('KeyC');levelAccent(run.end>=0?'prize':'ink');flash=.59;a.setMood('Happy',.43);
         if(run.end>=0){a.keys.clear();a.mode='observe';}
       }
       art.update(dt,pos(a));
     },
     hint(){
       if(run.end>=0)return [meta.souvenir,results()];
       const current=run.action==='F'?finish():tx(verbs[run.action]);
       const head=(run.index+1)+' / '+run.route.actions.length+'　'+current+
         (gate===5?'　'+tx(L('命中','Hits'))+' '+run.hits+'/4':gate===6?'　'+tx(L('连击','Hits'))+' '+run.combo+'/2':'　★ '+stars()+'/2');
       if(run.waiting)return [head,tx(L('已按下，指针进入绿区就会对准。','Pressed. It locks when the pointer reaches green.'))];
       if(run.active)return [head,tx(L('正在完成动作…','In motion…'))];
       if(!near)return [head,tx(repair>0?L('还差一点，点「前往」就能到位。','A little closer. Tap Go to get there.'):
         L('点「前往」或用 WASD 走进金环。','Tap Go or use WASD to enter the gold ring.'))];
       const key=guidedAction()[1];
       if(run.action==='G')return [head,tx(L('点「投出分身」或按 G，自动瞄准红靶。','Tap Cast clone or press G. Aim is automatic.'))];
       if(run.action==='T')return [head,tx(L('按一次 F 对准，提前按也会等到绿区。','Press F once. Early taps wait for green.'))];
       if(run.action==='F')return [head,tx(L('点「收尾 F」或按 F，领取纪念品。','Tap Finish F or press F for the keepsake.'))];
       return [head,(flash>0?'✓  ':'')+tx(L('点纸签或按 ','Tap the tab or press '))+key+
         (run.timed?tx(L('，绿区加分。',' for a bonus in green.')):'')];
     },
     buttons(){
       if(run.end>=0)return [];
       const list:[string,string][]=[];
       if(!run.index&&(gate===5||gate===6))list.push(['KeyQ',tx(gate===5?L('换边 Q','Swap side Q'):run.high?L('改用格挡 Q','Block Q'):L('改用跃击 Q','Jump hit Q'))]);
       list.push(guidedAction());return list;
     },
     records:()=>({clean:Number(!run.errors),checks:run.errors,gems:stars(),'perfect-beats':run.perfect}),
     minimumRecords:['checks'],result:results,done:()=>run.end>=2.2,
     camera(a,wide){
       if(run.view==='low')return [[4.8,1.3,6.6],[0,.81,-3.6]];
       if(run.view==='far')return [[6.8,11,16],[0,.72,-1.4]];
       const ratio=innerWidth/innerHeight,extra=Math.min(9,Math.max(0,6.45/ratio-5.4));
       const x=a.position[0]*.21,z=a.position[2]*.51,e=wide?1:Math.max(0,Math.min(1,run.end/1.51)),k=e*e*(3-2*e);
       return [[x*(1-k)+1.64*k,5.7+.45*extra-2*k,8.4+extra+z-k*(5+z)],
         [x*(1-k),1.15+1.21*k,z-2.07-k*(4.52+z)]];
     }
   };
 });
}
void start();
