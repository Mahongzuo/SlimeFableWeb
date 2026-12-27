// 展台的操作与移动标记为游戏演绎，直接读取原机关的判定。
import type {DecemberRun} from '../templates/december-chapters';
import type {WinterRun} from '../templates/winter-chapters';
import type {MidwinterRun} from '../templates/midwinter-chapters';
import type {Vec} from '../slime/types';
import type {Cue} from './december-guide';

// The ice crossing spans x = ±0.63 and z = ±0.57. Align before entering.
export function iceRoute([x,,z]:Vec,goal:[number,number]):Cue|null{
 const sign=Math.sign(goal[0]);
 if(x*sign>=1.05)return null;
 if(x*sign<-.62&&Math.abs(z)>.21)return {point:[-1.36*sign,0],key:'➜'};
 return {point:[1.41*sign,0],key:'➜'};
}
// English fallback when legacy HUD strings include counters or changing values.
export function englishInstruction(c:Cue|null|undefined){
 if(!c)return 'Watch the result of your last action.';
 if(c.key==='…')return c.ready===false&&!c.meter?'Wait for the clone to settle.':'Stay here until the tag changes.';
 if(c.key==='➜')return 'Tap the tag to walk along the gold trail. Follow each new tag.';
 if(c.meter&&c.ready===false&&c.key!=='C')return 'Wait for the needle to enter the green band, then tap the tag.';
 switch(c.key){
  case 'G':return 'Cast a clone at the marked ring. Leave it there until the next step.';
  case '↑ G':return 'Tap once to jump and cast a clone.';
  case 'X':return 'Recall the clone with X, then follow the new tag.';
  case 'C':return 'Tap the tag to change shape with C. Watch for the next action.';
  case '↑':return 'Jump on the marked spot and let the slime land.';
  case '↑ F':case '↑ J':return 'Tap once to jump and act in midair.';
  case 'Shift J':return 'Tap the tag to dash and act together.';
  default:return 'Tap the tag to approach, then tap again or press '+c.key+'.';
 }
}
type Early=DecemberRun|WinterRun|MidwinterRun;
export function earlyCue(s:Early,p:Vec,air:boolean):Cue|null{
 if(s.end>=0)return null;
 const dist=(a:number[])=>Math.hypot(a[0]-p[0],a[1]-p[2]);
 const b=s.alternative,point=b&&dist(b)<dist(s.goal)?b:s.goal;
 const flat=s.flat?'F':'C',jump=s.flat?'C':air?'F':'↑ F',rise=s.flat?'C':'F';
 const land=air?'…':'↑';
 const walk=s.flat?'➜':'C',side=point===s.spec.sites[1]?1:0;
 const cue=(key='F'):Cue=>({key,point});
 const band=(key:string,value:number,lo:number,hi=1,ready=value>=lo&&value<=hi):Cue=>({point,key,meter:[value,lo,hi],ready});
 if(s.ready)return cue(s.story==='message'?s.flat?'C':land:s.story==='drum'?flat:'F');
 if(s.spec.pin&&!s.pin)return {point:s.spec.pin,key:'G'};
 if('notes' in s){
   switch(s.story){
    case 'mail':return cue(s.step===1?land:'F');
    case 'archive':return cue(s.step?'F':walk);
    case 'rover':return cue(s.step===1?walk:'F');
    case 'lens':case 'message':case 'bridge':return cue(s.step===2?flat:'F');
    case 'lantern':return cue(flat);
    case 'drum':return cue(s.step<2?'F':s.count?'➜':land);
    case 'falls':return cue(s.step?jump:flat);
    case 'foil':return cue(!s.step?flat:s.step===1?walk:rise);
   }
 }
 if('medalX' in s){
   switch(s.story){
    case 'lecture':case 'mouse':return cue(s.step===2?flat:'F');
    case 'jovian':return band(s.step?flat:'F',(1+Math.cos(s.phase-s.arc))/2,.94,1,s.window);
    case 'relay':return cue(s.step===1?'F':flat);
    case 'recovery':return cue(flat);
    case 'street':return cue(!s.flat?'C':dist(point)<.45?'…':'➜');
    case 'sorghum':return cue(s.step?jump:flat);
    case 'medal':{
      const close=Math.abs(s.medalX-s.target)<.31;
      return band(close?flat:s.flat?'C':'…',1-Math.min(1,Math.abs(s.medalX-s.target)/3.4),.91,1,s.plateStill);
    }
    case 'harbor':return band(s.step===1?'F':flat,s.tide,.57,.81,s.highWater);
    case 'atlas':return cue(s.mask&&s.carry>=0?flat:'F');
   }
 }
 if('proof' in s){
   switch(s.story){
    case 'press':if(s.carry>=0&&s.proof<1)return cue(!s.flat?'C':dist(point)<.4?'…':'➜');return cue(s.step===2?flat:'F');
    case 'bell':return cue(s.step===2?flat:'F');
    case 'radio':return !s.step?cue(s.chosen<0?jump:flat):band('F',s.t%1.08/1.08,0,.5,s.pulse&&s.lastBeat!==s.beat);
    case 'garden':return cue(s.step?'F':!s.flat?'C':dist(point)<.4?'…':'➜');
    case 'ridge':return band(side?jump:flat,(Math.sin(s.t*1.29)+1)/2,.55,1,s.fogOpen);
    case 'tent':case 'twins':return band(flat,(1+(side?1:-1)*(s.story==='tent'?s.shadow:s.gap))/2,s.story==='tent'?.825:.79,1,s.aligned(side));
    case 'sign':return cue(s.step===1?walk:'F');
    case 'dynamo':return s.step===1?band(flat,(1+Math.cos(s.offset))/2,.93,1,s.synced):cue(s.step?flat:'F');
    case 'letter':return cue(s.step===2?flat:s.carry>=0?'F':side?jump:flat);
   }
 }
 return cue();
}
