import cast from './people.json';
import activities from './activities.json';
import {baseLook,type PersonLook,type Tool} from '../people/types';
export type Worker=typeof cast[number];
export type Activity=typeof activities[number];
export const workers:readonly Worker[]=cast;
export const workerById=new Map(workers.map(p=>[p.id,p]));
export const activitiesById=new Map(activities.map(a=>[a.id,a]));
export const outerAreas=['cangque','atlantis','four-harbors'];
export const featured=new Set(['garden','aquarium','lamps','roof','bridge','doll','photo','fossil']);
export const headline:Record<string,[string,string]>={
  garden:['借一座山','Borrow a mountain'],aquarium:['环池观察室','The pool observation room'],lamps:['雾里的第二盏灯','The second light in the fog'],
  roof:['屋顶揭开以后','Beneath the roof'],bridge:['桥面合拢','Closing the span'],doll:['人偶走完最后一步','The final step'],
  photo:['同一条街的两张照片','Two views of one street'],fossil:['石头里露出的一圈','A spiral in the stone']
};
export const areaCast=(area:string)=>workers.filter(p=>p.region===area);
export const activity=(p:Worker)=>activitiesById.get(p.work)!;
export function seed(key:string){let n=2166136261;for(const c of key)n=Math.imul(n^c.charCodeAt(0),16777619);return n>>>0;}
const tools:Record<string,Tool>={model:'slate',bridge:'compass',mechanism:'prism',camera:'camera',stone:'slate',frame:'brush',tank:'book',lamp:'prism',print:'brush',press:'slate',reel:'slate',loom:'palette'};
export function actor(p:Worker){
  const n=seed(p.id),old=Number(p.birth)<1800,east=['beijing','shanghai','guangzhou','nanjing','jinan','hangzhou','chongqing','shenzhen','china','cangque','japan'].includes(p.region),art=activity(p);
  const cloth=[0x526978,0x746656,0x6c6956,0x745b60,0x536e64,0x534e62][n%6];
  const look:PersonLook={...baseLook,height:(p.female?1.58:1.68)+(n%11)/100,build:.94+(n%13)/100,cloth,trim:0xb8a17b,accent:0xa98069,presentation:p.female?'feminine':'masculine',
    age:'mature',hair:p.female?(old?'bun':n%2?'waves':'bob'):old&&east?'topknot':'parted',dress:old&&east?'scholar':p.female?(old?'dress':'jacket'):old?'tunic':'work-coat',
    skin:east?0xd4a57e:['kenya','egypt','morocco','india','indonesia','uae'].includes(p.region)?0xb17f60:0xd5a78d,tool:tools[art.form]??'book',cap:old&&east&&!p.female?'scholar':'none'};
  return {id:p.id,look};
}
export const degree=(p:Worker)=>featured.has(p.work)?12:6;
