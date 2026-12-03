import {ELEMENT_ORDER,elements} from '../../slime/elements';
import type {SkillSlot} from '../../slime/skills';

interface Profile {
  hp:number;
  role:string;
  tip:string;
  damage:Record<'primary'|SkillSlot,number>;
}

// Indexed by the authored element ID, independent of the keyboard order.
// Scale each original hit before reactions. The six health pools still total 6000.
export const profiles:readonly Profile[]=[
  {hp:1150,role:'远程周旋',tip:'用水弹挂水，R 补伤害，再切火或雷触发反应。',
    damage:{primary:1,E:1.10,R:1.20,Q:.90}},
  {hp:950,role:'近身追击',tip:'用 E 贴近，连续普攻追到第四击。',
    damage:{primary:1.50,E:1.55,R:1.05,Q:.95}},
  {hp:800,role:'远程爆发',tip:'先用 E 试探，等对手收招或破盾再落下 Q。',
    damage:{primary:.85,E:1.55,R:1.10,Q:1.75}},
  {hp:900,role:'雷击连招',tip:'先挂水，再用 E、R 连击，冷却时接普攻。',
    damage:{primary:1.15,E:1.50,R:1.80,Q:1.05}},
  {hp:700,role:'持续施法',tip:'生命最低。等对手停步再用 R 和黑洞 Q，尽量打满多段。',
    damage:{primary:.75,E:1,R:1.60,Q:1.85}},
  {hp:1500,role:'重击破盾',tip:'生命最高。贴身用岩拳和普攻重击压低钟盾，给队友留出爆发机会。',
    damage:{primary:1.05,E:1.15,R:.80,Q:.90}},
];
export const maxLives=profiles.map(p=>p.hp);
export const duelDamage=profiles.map(p=>p.damage);
export const profileGuide=ELEMENT_ORDER.map(id=>{
  const {role,tip,damage:d}=profiles[id];
  const rates=[d.primary,d.E,d.R,d.Q].map(n=>Math.round(n*100)+'%').join(' / ');
  return {icon:elements[id].icon,title:elements[id].name+'系 · '+role,
    summary:tip+' 相对原伤害，普攻、E、R、Q 依次为 '+rates+'。'};
});
