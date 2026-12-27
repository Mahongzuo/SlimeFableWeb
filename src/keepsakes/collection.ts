import type {SaveData} from '../game/save-codec';
import {choose,readJourney} from '../journey/state';
import {ITEMS} from '../life/catalog';
import {L,tx} from '../i18n/locale';
import type {Mood} from '../slime/face';
import type {Vec} from '../slime/types';
import {layout,within} from '../home/houses/design';
import type {PlacedProp} from '../life/state';

/** A companion in the yard or on a different storey is not in the room. */
export function inHome(p:PlacedProp,player:Vec,companion:Vec){
  if(!p.house)return false;
  const d=p.house.design;
  if(Math.hypot(player[0]-p.x,player[2]-p.z)>d.width+d.depth)return false;
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw),plan=layout(d);
  return plan.rooms.some(room=>[player,companion].every(([x,y,z])=>{
    const height=y-p.y-plan.rise-d.height*room.level,dx=x-p.x,dz=z-p.z;
    return height>=-.25&&height<d.height-.25&&within(room,dx*c-dz*s,dz*c+dx*s,.05);
  }));
}

export const looks = {
  sunhat:[L('凝露小草帽','Dewdrop sunhat'),L('凝露岛迎新礼，抵达养成岛时收到。','A welcome gift on arrival at Garden Island.')],
  clip: [L('寻宝发夹','Treasure pin'),L('到伙伴乐园完成一次寻宝。','Finish a hunt in the companion garden.')],
  straw: [L('垂钓草帽','Fishing hat'),L('亲手钓上一条鱼。','Reel in a fish.')],
  scarf: [L('集市围巾','Market scarf'),L('在风物集市招待试吃。','Host a tasting at the market.')],
  band: [L('运动发带','Sports band'),L('在运动公园完成一场比赛。','Finish a match at the sports park.')],
  sky: [L('观星光泽','Starlight'),L('在星光观测台放映星空。','Project the sky at the observatory.')],
  trail: [L('庆典拖尾','Festival trail'),L('亲自主持万象庆典开幕。','Host the opening of the festival.')],
  amber: [L('琥珀花冠','Amber wreath'),L('建成集市，在「岛上活动」投入 60 贝壳和一件加工品。','Build the market. In Island events, contribute 60 shells and one artisan good.')],
} as const;
export type Look=keyof typeof looks;
export const styles=Object.keys(looks) as Look[];
export const faces={
  Happy:L('开心','Happy'), Wicked:L('眨眼','Wink'), Bliss:L('满足','Bliss'),
  Surprised:L('惊讶','Surprise'), Focus:L('专注','Focus'), Sleep:L('困啦','Sleepy'),
  Jump:L('欢呼','Cheer'), Glide:L('微笑','Smile'), Move:L('期待','Eager'),
  Spit:L('嘟嘴','Pout'), Hurt:L('泪汪汪','Teary'), Attack:L('勇敢','Brave'),
  Squash:L('害羞','Shy'), Idle:L('自在','Relax'),
} satisfies Record<Mood,ReturnType<typeof L>>;

// Eligibility follows this island's earned milestones, including pre-wardrobe saves.
export function earned(s:SaveData,id:Look){
  const marks=s.journey?.marks??[];
  switch(id){
    case 'sunhat':return s.life.records['welcome/arrival']===1;
    case 'clip': return marks.includes('event/park')||marks.includes('order/park');
    case 'straw':return Object.entries(s.life.dex).some(([key,d])=>ITEMS[key]?.kind==='fish'&&d.n>0);
    case 'scarf':return marks.includes('event/market')||marks.includes('order/market');
    case 'band':return (s.life.sports?.matches??0)>0;
    case 'sky':return marks.includes('event/sky')||marks.includes('order/sky');
    case 'trail':return marks.includes('order/fair');
    case 'amber':return s.life.records['harvest/finish']>0;
  }
}
export function collected(s:SaveData){
  return styles.filter(id=>earned(s,id));
}
export function rememberDiscovery(s:SaveData,previous:Look[],reset=false){
  const next=collected(s);
  const found=next.find(id=>!previous.includes(id));
  if(!reset&&found&&s.journey)choose(s.journey,'learn/keepsake',found);
  return next;
}
const selection='show/keepsake';
export function readWear(s:SaveData){
  const raw=s.journey?.choices[selection]?.value??'';
  const id=styles.find(k=>raw===k||raw==='hidden/'+k);
  return {id:id&&earned(s,id)?id:undefined,hidden:raw.startsWith('hidden/')};
}
export function wear(s:SaveData,id:Look|undefined,hidden:boolean,persist:()=>boolean){
  if(id&&!earned(s,id))return false;
  const j=s.journey??=readJourney(),prev=j.choices[selection];
  choose(j,selection,id?(hidden?'hidden/':'')+id:'');
  if(persist())return true;
  if(prev)j.choices[selection]=prev;
  else delete j.choices[selection];
  return false;
}
export function palLine(s:SaveData,activity:string){
  const pet=s.life.home?.ranch?.animals.find(a=>a.following);
  const pal=pet?tx(pet.name):tx(L('海鸥','Seagull'));
  const line=activity==='home'?L('还记得新家的窗边吗？一起回去看看吧。','Remember the window in our new home? Let’s go back.')
    :activity==='sunhat'?L('戴上小草帽，去海边走走吧。','Let’s put on your sunhat and visit the shore.')
    :activity==='clip'?L('上次找到的发夹还在呢，一起戴上拍张照吧！','We still have that treasure pin. Let’s wear it for a photo!')
    :activity==='scarf'?L('还记得上次集市的香味吗？一起去尝尝吧。','Remember the market aromas? Let’s have another taste.')
    :activity==='sky'?L('今晚还去观测台看星星吗？','Shall we watch the stars again tonight?')
    :activity==='band'?L('上次的比赛真精彩，再去公园跑一圈吧。','What a match! Let’s visit the park again.')
    :activity==='straw'?L('记得那条鱼吗？去湖边坐坐吧。','Remember that catch? Let’s sit by the lake.')
    :activity==='amber'?L('花冠还在呢，我们去集市合影吧。','Let’s wear that wreath for a market photo.')
    :L('一起把上次的庆典打扮拍下来吧！','Let’s get a photo of our festival look!');
  return pal+' · '+tx(line);
}
