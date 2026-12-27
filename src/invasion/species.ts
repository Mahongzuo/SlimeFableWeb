import {designs} from './catalogue';
import {places} from './places';
import {locale} from '../i18n/locale';
import {type Boss,type Species,regionOf,broods,bosses} from './book';
export const l=(zh:string,en:string)=>locale()==='en'?en:zh;
export const wildTitle=()=>l('万灵图鉴','Bestiary');
export const design=(id:Species)=>designs[id as keyof typeof designs] as typeof designs[keyof typeof designs]|undefined;
const advice={
 dash:'Step out of the charge lane.',dive:'Leave the landing mark before impact.',fan:'Slip between the three rays.',
 leap:'Dodge the landing sideways.',mine:'Move away from the three traps.',shield:'Wait for the guard to fade.',
 spin:'Stay beyond the spinning blades.',veil:'Watch the ground marks when it vanishes.',wave:'Jump as the wave arrives.'
};
export const labels={
 ...Object.fromEntries(Object.entries(designs).map(([k,d])=>[k,[d.zh,d.en,d.coat+' · '+d.attack+'。'+d.counter+'。',d.action+' · '+advice[d.move]]])),
 mantis:['翡翠镰螳','Jade Mantis','伏在芦叶间，抬臂后双镰交切。','Ambushes from reeds. Watch both raised arms.'],
 hopper:['芦叶跳虫','Reed Hopper','蹬地扑向脚边，侧移躲开。','Sidestep its springing pounce.'],
 moth:['露光飞蛾','Dew Moth','露翅闪光时为跳虫疗伤。','Its glowing wings heal the hopper.'],
 io:['熔脊晶兽','Caldera Beast','沿热泉结晶生长，蓄力后高跃落地。','Its crystals grow by hot springs. Watch the landing zone.'],
 skink:['炭壳幼蜥','Ember Skink','贴地冲刺，落下余烬。','Skims the ground and scatters embers.'],
 spark:['浮晶虫','Prism Beetle','升起结晶护盾，优先击破。','Shields the skink. Defeat it first.'],
 jinan:['碧泉荷蛟','Lotus Wyrm','藏在荷影下，随泉涌连续跃起。','Hides beneath lotus leaves and leaps on successive surges.'],
 jelly:['莲灯水母','Lotus Bell','灯瓣收拢时跳过水环。','Jump the ripple as the petals close.'],
 fish:['碧鳞跳鱼','Jade Fin','沿岸跃出，横移避开喷流。','Leaps along the bank. Evade its jet sideways.']
} as Record<Species,[string,string,string,string]>;
export const habitats=(s:Species)=>bosses.filter(b=>b===s||(broods[b] as readonly Species[]).includes(s));
export const owner=(s:Species,local?:Boss)=>local&&(local===s||(broods[local] as readonly Species[]).includes(s))?local:bosses.find(b=>b===s||(broods[b] as readonly Species[]).includes(s))!;
export const name=(id:Species)=>l(labels[id][0],labels[id][1]);
export const place=(b:Boss)=>l(places[regionOf(b)][0],places[regionOf(b)][1]);
export const affinity=(b:Species)=>design(b)?.el??(['mantis','hopper','moth'].includes(b)?1:['io','skink','spark'].includes(b)?2:0);
export const element=(b:Species)=>l(['水','风','火','雷','暗','物'][affinity(b)],['Water','Wind','Fire','Volt','Dark','Stone'][affinity(b)]);
export const hue=Object.fromEntries(bosses.map(b=>[b,parseInt(design(b)?.palette[2]??(b==='mantis'?'35e9b3':b==='io'?'ff8e3b':'56cfff'),16)])) as Record<Boss,number>;
export const attacks=['Slash','Cross','Heavy','Jump','E','R','Q'];
export function trick(id:Boss,index:number){
 const zh={mantis:['左镰','双镰连切','破甲重斩','折翼突袭','翠风裂','芦影潜行','千叶风域'],io:['前爪','晶角连撞','碎岩','熔脊腾跃','爆晶扇','阶池喷涌','火山坠星'],jinan:['荷爪','双鳍回环','龙尾拍岸','跃泉','分水刃','荷浪回旋','三叠泉潮']};
 const en={mantis:['Hook','Twin cut','Rend','Pounce','Jade cross','Reed veil','Leaf tempest'],io:['Claw','Crystal rush','Crush','Vault','Prism fan','Geyser','Meteor shower'],jinan:['Claw','Fin spiral','Tail slam','Spring leap','Split current','Lotus eddy','Triple tide']};
 if(id==='mantis'||id==='io'||id==='jinan')return l(zh[id][index],en[id][index]);
 const d=designs[id];
 return l(['轻袭','连击','重压','飞扑',d.attack,element(id)+'影追击',d.attack+' · 终式'][index],['Strike','Double hit','Crush','Pounce',d.action,element(id)+' pursuit',d.action+' · Finale'][index]);
}
export function guide(){
 return l('在群岛地图、星图或地区地图按 M 追踪入侵，靠近魔物按 F 或点「迎战入侵」。迎战后主怪和两只小怪一起进攻，击败顺序不限。战斗中按 Z 或鼠标中键可手动锁定目标，按 N 或点「切目标」在主怪与治疗/护盾小怪间自由切换。战斗态左键按下即刻出招，换系冷却缩短至 0.25 秒，超载范围爆炸、风系扩散传附着、感电/余烬持续灼烧与物理破韧削韧均已激活。遇到攻击来不及闪避时，按住 C 摊平可触发 40% 软体缓冲并吸收能量，下次普攻或 E 触发软体反吐！敌人护盾可用物理或元素反应快速击碎，潜行闪现后立即反打可触发看破失衡；打满失衡值后主怪倒地 2.5 秒并承受 1.5 倍易伤，随后稳固 5 秒。胜后按 F 或点「收服」可获得贝壳、繁荣度与星尘软糖，重复切磋也会获得贝壳与精华。在 B → 万灵图鉴可查看战宠 6 大协战流派（1 级即用原型协战技，5 级解锁百分比协同终技），也可喂食星球矿物合成的星尘软糖快速升级，或开启「凝露港同行漫步」带它回家逛街。',
 'Track the incursion with M on the island, star or region map, then press F or tap Challenge. Press Z or Middle-Click to lock onto a target and N or Cycle to switch between the boss and healer/shield scouts. Attacks fire immediately on press in combat with a 0.25s element switch cooldown and full AoE Overload, Swirl aura spread, DoT, and BreakPoise effects. Hold C to flatten for a 40% soft-body damage cushion that absorbs energy for a Gel Spit counter on your next attack or E. Break real enemy shields with Physical or reactions, punish veil blinks for bonus stagger, and enjoy a 2.5s 1.5x damage stagger window (5s stable afterwards). Press F to tame for shells, Home XP, and Star Candy; replays also grant shells and essence. In B → Bestiary, view all 6 pet co-op archetypes (Lv.1 archetype skills, Lv.5 ultimate), feed Star Candy to level anytime, or enable Harbour Stroll to walk together at Ninglu Harbour.');
}
