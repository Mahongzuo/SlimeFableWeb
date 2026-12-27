import {keys,label,septemberRoute,timed,type Route,type Action} from '../../content/september-book';
import {L,tx} from '../i18n/locale';
import type {GateGuide} from '../../content/gate-help';
import {januaryMatches} from './january-match';
import {defenseMaps} from './january-defense';
export type Point=[number,number];
const align=L('白针进绿段时按键，错过可以等下一圈。','Act when the needle is on green. It comes around again.');
const approach=L('点「前往」或用 WASD 走进金环。','Tap Go or use WASD to enter the gold ring.');
const descriptions={
 B:L('跳起来碰响铃铛。','Jump to ring the bell.'),
 S:L('滑过这段光轨，方向已对准。','Ride the light trail. Steering is automatic.'),
 C:L('按一次，摊开压住印台。','Press once to flatten on the pad.'),
 E:L('切换到雷，点亮电极。','Switch to lightning to light the contact.'),
 G:L('瞄准已就绪，把分身送到青灯。','Send a clone to the blue lamp. Aim is automatic.'),
 X:L('收回分身，让印迹连成线。','Recall the clones to connect the seals.'),
 H:L('摊开挡住来袭的波纹。','Flatten to block the incoming wave.'),
 P:align,J:align,T:align,F:L('亲手盖章，完成这一页。','Stamp this page to finish.')
};
export function instruction(a:Action){return tx(descriptions[a]);}
export const goText=()=>tx(approach);
export class SeptemberRun{
 index=0;clock=0;misses=0;retry=false;end=-1;anim=0;stars=0;casts=0;
 view:'play'|'low'|'far'='play';
 readonly points:Point[];
 constructor(readonly route:Route,seed:string){
   const {d,steps,gate}=route;
   const direction=([...seed].reduce((n,c)=>n+c.charCodeAt(0),d)%2?1:-1);
   const pattern=(d+gate)%4;
   this.points=steps.map((_,i)=>{
     if(i===steps.length-1)return [0,-3.35];
     const u=i/(steps.length-1);
     const x=pattern===0?Math.sin((u+.15)*6):pattern===1?(i%2?-1:1):pattern===2?Math.cos(u*4.9):Math.sin(u*6-.6);
     return [direction*x*(gate===6?1.55:1.96),2.05-u*5.4];
   });
 }
 get action(){return this.route.steps[this.index];}
 get goal(){return this.points[this.index];}
 get pulse(){return .5-.5*Math.cos(this.clock*2.65);}
 get ready(){return !timed(this.action)||this.retry||this.pulse>=.32;}
 get busy(){return this.anim>0||this.end>=0;}
 get duration(){return this.action==='X'?.56:this.action==='B'?.8:this.action==='S'?.55:.68;}
 get progress(){return (this.index+(this.end>=0?1:0))/this.points.length;}
 get seals(){return this.route.steps.slice(0,this.index).filter(a=>a==='J').length;}
 near(x:number,z:number){return Math.hypot(x-this.goal[0],z-this.goal[1])<=.7;}
 press(key:string,x:number,z:number){
   if(this.busy||!this.near(x,z)||keys[this.action]!==key)return false;
   if(!this.ready){this.misses++;this.retry=true;return false;}
   if(this.action==='P'||this.action==='G')this.casts++;
   if(this.action==='X')this.casts=0;
   this.anim=this.duration;return true;
 }
 tick(dt:number){
   this.clock+=dt;
   if(this.end>=0){this.end+=dt;return;}
   if(!this.anim)return;
   this.anim=Math.max(0,this.anim-dt);
   if(!this.anim){
     this.retry=false;this.clock=0;
     if(this.action==='F')this.end=0;
     else this.index++;
   }
 }
}
export function septemberGuide(id:string):GateGuide|undefined{
 const day=id.slice(0,4),route=septemberRoute(id);
 if(route){
   return {title:route.purpose?tx(route.purpose):tx(route.gate===5?L('分身接力','Clone relay'):L('驱散雾团','Clear the mist')),
    steps:[goText()+tx(L('到位后再点一次标记，或按标出的键。','Tap the marker again on arrival or press its key.')),
      ...route.steps.map((a,i)=>label(a)+' · '+(route.gate===5&&i<4?tx(route.relay.names[i])+' · ':'')+instruction(a))],
    repair:tx(L('没到位就再点「前往」。错过绿段会停在可操作状态，再按一次即可。掉下去会回到本步。','Tap Go again to approach. After a miss the timing window stays open. Try again. A fall returns you to this step.')),
    optional:tx(L('两侧的星签和无失误记录都不影响通关。','Both star tabs and a clean run are optional.'))};
 }
 if(id.endsWith('-defense')&&defenseMaps[day]){
   const m=defenseMaps[day];
   return {title:tx(m.finale),steps:[
    tx(L('从「推荐布防」开始，再点开始本轮。也可选水台或风台，点数字手动部署。','Tap Suggested setup, then start the wave. Or select water or wind and tap a numbered pad.')),
    m.sectors.map(s=>tx(s)).join(' → ')+tx(L('。每两轮换区。亮圈换位置后再点一次推荐，或把塔拖到空位。',' · Two waves per sector. Use the suggestion again when the lit pads change, or drag towers to empty pads.')),
    tx(L('有金标时点支援。史莱姆到塔旁可按 F 增幅。六轮后等它到终点，按 F 或点收尾按钮。','Use support when gold marks appear. Press F at a tower to boost. After six waves wait for arrival and press F or tap the finish button.'))],
    repair:tx(L('漏过五批可重试本轮。水台近距处理，风台远距减速。','Retry the current wave after five misses. Water works up close, wind slows from afar.')),
    optional:tx(L('零失误与不使用支援是额外挑战。','No misses and no support are optional challenges.'))};
 }
 if(id.endsWith('-match')&&januaryMatches[day]){
   const m=januaryMatches[day];
   return {title:tx(m.zone),steps:[tx(L('按 ① ② 点相邻两格交换，横竖连三。金框是目标。','Tap adjacent cells ① and ② to make a line of three. Aim for gold frames.')),
    tx(m.rules),m.stages.slice(0,3).map(s=>tx(s)).join(' → '),
    tx(L('完成三段后点「查看通关纪念品」。','After three stages tap the keepsake button.'))],
    repair:tx(L('点「提示一步」看新示范。步数用完可从本段再试。','Tap Hint for a new pair. Retry this stage if moves run out.')),
    optional:tx(L('冲分和额外印记可跳过。','Bonus scoring and extra marks are optional.'))};
 }
}
