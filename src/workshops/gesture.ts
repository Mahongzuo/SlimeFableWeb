import {activity,seed,type Worker} from '../../content/workshops';
import {tr as l} from '../world-atlas/core/catalog';

type Controls={value:()=>number;move:(v:number)=>void;finish:()=>void;rotate:(delta:number)=>void;status:(s:string)=>void};
/** Each instrument uses the same visible, articulated object in the scene and the inspection pane. */
export function instrumentControls(p:Worker,step:number,target:number,c:Controls){
  const root=document.createElement('div');root.className='workshop-instrument';
  const button=(label:string,run:()=>void)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=run;root.append(b);return b;};
  const info=(s:string)=>{const t=document.createElement('p');t.textContent=s;root.append(t);};
  const art=activity(p),title=l(art.steps[step][0],art.steps[step][1]);
  let frame=0,disposed=false;
  const run=(ms:number,act:(v:number)=>void,done:()=>void)=>{cancelAnimationFrame(frame);const start=performance.now();
    const tick=(now:number)=>{if(disposed)return;const v=Math.min(1,(now-start)/ms);act(v);if(v<1)frame=requestAnimationFrame(tick);else done();};
    frame=requestAnimationFrame(tick);};
  const finish=()=>{c.move(target);c.finish();};
  const observe=()=>{const views=new Set<number>();info(l('从两侧看一遍模型，再记录观察。','Inspect both sides of the model before recording.'));
    for(const [i,txt] of [l('左侧观察','Inspect left'),l('右侧观察','Inspect right')].entries())button(txt,()=>{views.add(i);c.rotate(i?1.1:-1.1);c.move(i?76:28);c.status(views.size+'/2');});
    button(title,()=>{if(views.size===2)finish();else c.status(l('另一侧还有一处细节。','Inspect the detail on the other side.'));});};
  const rhythm=()=>{const pattern=[0,1,0+(seed(p.id)%2)];const glyphs=['●','◇'];let hit=0;info(l('按样谱顺序敲出三拍','Play the three marks in order')+'　'+pattern.map(n=>glyphs[n]).join('　'));
    glyphs.forEach((g,i)=>button(g,()=>{if(pattern[hit]!==i){hit=0;c.move(0);c.status(l('节拍错开了，从第一拍再来。','Out of sequence. Try from beat one.'));return;}
      hit++;c.move(hit*29);c.status(hit+'/3');if(hit===3)finish();}));};
  const choice=()=>{info(l('绕到箱侧看触腕与壳口的方向，再挑一张速写。','Look from the side at the shell and arms, then choose a sketch.'));
    button(l('从侧面观察','View the side'),()=>{c.rotate(1.1);c.move(62);});
    const swatches=['↺ 〰','〰 ↻','︵ ↑'];for(const [i,s] of swatches.entries())button(s,()=>{if(i===0)finish();else c.status(l('看壳口一侧露出的触腕，再试一张。','Look where the arms meet the shell and try another sketch.'));});};
  const exposure=()=>{info(l('先调整取景，再释放快门。','Compose the image, then release the shutter.'));
    let swung=false;button(l('向左取景','Pan left'),()=>{swung=true;c.rotate(-.17);c.move(38);});button(l('向右取景','Pan right'),()=>{swung=true;c.rotate(.17);c.move(70);});
    button(title,()=>{if(swung)finish();else c.status(l('先选一个取景角度。','Choose a camera angle first.'));});};
  const actuate=()=>{let ready=false;
    const arm=button(p.work==='bridge'?l('把小车放上轨道','Set the cart on the track'):p.work==='doll'?l('给人偶上弦','Wind the spring'):l('扶正屋架','Steady the rafters'),()=>{ready=true;c.move(22);arm.disabled=true;});
    const go=button(title,()=>{if(!ready){c.status(l('先在工作案上准备好模型。','Prepare the model on the bench first.'));return;}
      go.disabled=true;run(1250,v=>c.move(v*100),finish);});};
  const winding=()=>{let n=0;info(l('缓慢转动手轮，看铜齿逐格前进。','Advance the wheel one tooth at a time.'));button(l('转过一齿','Turn one tooth'),()=>{n=Math.min(4,n+1);c.move(n*20);c.status(n+'/4');});
    button(l('设定停点','Set the stop'),()=>{if(n===4)finish();else c.status(l('黄铜轮还没走到定位齿。','The brass wheel has yet to reach the stop.'));});};
  let custom=true;
  if(p.work==='aquarium'&&step===2)choice();
  else if(p.work==='photo'&&step===2)exposure();
  else if(['roof','doll','bridge'].includes(p.work)&&step===2)actuate();
  else if(p.work==='doll'&&step===1||['clock','disc','brake'].includes(p.work)&&step===1)winding();
  else if(['rhythm','disc','shadow'].includes(p.work)&&step===2)rhythm();
  else if(step===0&&['bridge','stone','camera','tank'].includes(art.form)||p.work==='aquarium'&&step===1||p.work==='lamps'&&step===1)observe();
  else custom=false;
  return {root,custom,dispose(){disposed=true;cancelAnimationFrame(frame);}};
}
