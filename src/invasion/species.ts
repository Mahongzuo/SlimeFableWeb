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
 return l('在群岛地图、星图或地区地图按 M 追踪入侵，靠近魔物按 F 或点「迎战入侵」。星越多，敌人血越厚、伤害越高、出招间隔越短。迎战后主怪和两只小怪一起进攻，击败顺序不限。上方红条是主怪生命，金线是失衡积累，小怪血条跟随头顶，底部显示当前角色生命。离开实心预警区，遇到空心环可贴近中心或跳起，连续落点要保持移动。治疗或护盾会支援同伴，优先击倒支援者更轻松。五星访客血量低于 70% 后会连出两招。用普攻、E/R/Q 和 1–6 换系，触屏点攻击、技能和头像。看准落招前按右键或点闪避。面对敌人，第三击时按空格或点跳跃升空。空中点两次普攻追击，再点一次或长按直接下砸，着地才破防。空中换系保留段数。反向移动或闪避可脱离追击。完美闪避留下幻影，0.8 秒内点普攻反击。打满失衡值后，主怪有 1.2 秒破绽，随后稳固 8 秒。史莱姆和幻形成功避开打向起点或自身的攻击，原地会留下短暂幻影。离开预警范围，镰螳交叉斩要向侧面闪，晶兽重落看脚下，荷蛟水环可跳过。低于 40% 时当心连续攻击。六系倒下或离场可重试。胜后按 F 或点「收服」完成结算。每日零点按北京时间刷新，重复挑战仅记成绩。部分地区首胜后，回到原地可切换挑战远行访客，另计首胜。可选收集在 B → 万灵图鉴，选定后按 Y 或点召唤，再按收回。20 级点战宠头像放终技。传送后需重新召唤。',
 'Face a foe and press Space or tap Jump on hit three. Tap Attack twice in the air, then tap again to plunge. Hold Attack in midair to plunge early. Guard pressure applies on landing. Switching elements keeps your air count. Move away or dodge to disengage. After a perfect dodge leaves an echo, tap Attack within 0.8 seconds to counter. Stagger a boss to expose it for 1.2 seconds. It then resists stagger for 8 seconds. Track the incursion with M on the island, star or region map. Approach and press F or tap Challenge. More stars mean tougher enemies with stronger, more frequent attacks. All three attack together. Defeat them in any order. The red bar and gold line show boss HP and stagger. Scouts have overhead bars. Your active HP is below. Leave filled zones, jump rings or stay in their hollow centre, and keep moving between marked strikes. Defeating healers or shield bearers first can help. Five-star visitors chain attacks in pairs below 70% HP. Attack, use E/R/Q and switch with 1–6 or tap the attack, skill and portrait buttons. Right-click or tap Dodge just before impact. If the attack reaches you or your starting point, a perfect dodge leaves a brief afterimage in either form. Evade the marked zones. Sidestep the cross, leave the landing circle or jump the ripple. Expect chains below 40%. Retry after a party wipe or leaving the area. Press F or tap Tame to finish. Rewards reset at midnight in Beijing. Replays only update records. In select regions, win locally to unlock a visiting boss at the same spot with a separate daily reward. Optional pets are in B → Bestiary. Select one and press Y or tap Call, then repeat to recall. Tap its portrait at level 20 for a finisher. Call again after travel.');
}
