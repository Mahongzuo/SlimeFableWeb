import {L,tx} from '../../i18n/locale';
import {progress,Seen,type Encounter} from './notes';

const pictures={
  lights:new URL('./photos/lights.jpg',import.meta.url).href,
  bath:new URL('./photos/bath.jpg',import.meta.url).href,
  ice:new URL('./photos/ice.jpg',import.meta.url).href,
  cat:new URL('./photos/cat.jpg',import.meta.url).href,
  twins:new URL('./photos/twins.jpg',import.meta.url).href,
};
export const hotSpringPhoto=pictures.bath;
export const meadowPhoto=pictures.lights;
const pages={
  cat:[
    L('橘猫','Tabby'),L('风车公园 · 松果林','Windmill Park · Pinecone Grove'),
    L('它盯着我分出去的那一小团，屁股扭了两下。','It wiggled twice, eyes fixed on the tiny piece I split off.'),
    L('按住 G，瞄准几步外的干地，点击发射。触屏用快捷菜单里的分身。','Hold G, aim at dry ground a few steps away and click. On touch, use Split in the quick menu.'),
    L('橘猫抱着分身睡着了。','The tabby fell asleep cuddling my split.'),
    L('再分一团，草里会多一对耳朵吗？','Would a second split bring another pair of ears?'),
    L('两只橘猫分享同一只枕头。','Two tabbies shared a pillow.')],
  lights:[
    L('萤火虫','Fireflies'),L('公园路灯 · 松果林林缘','Park lamp · Pinecone Grove edge'),
    L('夏夜的草会发光。到了冬夜，我带了一点雷光来。','The grass glows on summer nights. In winter I bring a spark of Lightning.'),
    L('19 点至次日 6 点找光点，夏季晴夜外先切雷。按 C 或点摊开，跑出图案后跳一下。','Look for lights from 19:00 to 06:00. Outside clear summer nights, use Lightning. Press C or Spread, run a shape and jump.'),
    L('跳起来，走过的路就亮了。','I jumped and my path lit up.'),
    L('我换了元素，光也会变吗？','What if I change element while drawing?'),
    L('我给萤火换了颜色。','I changed the glow mid-drawing.')],
  ice:[
    L('水獭','Otters'),L('镜湖南岸','Mirror Lake · South bank'),
    L('小家伙滑到冰的尽头，回头等我把路接上。','At the edge of the ice, it looked back and waited for me to extend the path.'),
    L('在岸边切水属性，朝湖面长按攻击，边铺冰边往前走。','From the bank, use Water and hold Attack toward the lake. Walk as the ice forms.'),
    L('我的冰道后面排起了小队。','A skating team formed behind me.'),
    L('它总回头看最早的脚印。绕一圈试试？','They keep looking at the first footprints. What about a loop?'),
    L('冰道合上了，它们自己也能滑。','They skated the loop all by themselves.')],
  bath:[
    L('水豚','Capybara'),L('家园 · 露天温泉池','Home · Outdoor hot spring'),
    L('泡澡时，它贴着水面趴低，给我让了半个身位。','It sank low in the spring and made room for me.'),
    L('建好温泉池，切水或火按 F 或点互动。进池按住 C 或摊开，等它靠近。','Build a spring. Use Water or Fire and press F or tap Interact. Get in and hold C or Spread until it cuddles up.'),
    L('松开摊开，它也没有走。','It stayed beside me when I let go.'),
    L('花圃和蜂箱旁，谁会来泡澡？','Who comes to a spring beside flowers or a hive?'),
    L('池边多了一位花园来客。','A garden visitor joined our bath.')]
};

export function animalNotes(records:Record<string,number>){
  const rows=(Object.keys(pages) as Encounter[]).map(id=>{
    const [name,spot,line,help,done,next,end]=pages[id].map(v=>tx(v));
    const flags=progress(records,id),played=!!(flags&Seen.played),secret=!!(flags&Seen.secret);
    const caption=secret?end:played?done:line;
    const photo=played||id==='bath'||id==='lights';
    const back={
      cat:L('它睡着以后，我才敢按 X 把枕头拿回来。','I waited for it to nod off, then held X to take my pillow back.'),
      lights:L('路灯下，晚上七点。先摊开，再把想画的线跑一遍。','By the lamp at seven in the evening. Spread out first, then run the line you want to draw.'),
      ice:L('水魔法别松手，走过的冰道会替你留住脚印。','Keep holding Water magic. The ice remembers where you walked.'),
      bath:L('水引来小鸭，火引来橘猫。昨天我在池边种了一簇花。','Water brings a duckling and fire a tabby. Yesterday I planted flowers beside the spring.')
    };
    return `<details class="natural-note" data-ecology-row="story-${id}">
      <summary><span>${played?'✓':'✧'} ${name}</span><small>${spot}</small></summary>
      <div class="natural-inside">${photo?`<details class="island-print"><summary><img loading="lazy" alt="${name}" src="${pictures[id==='cat'&&secret?'twins':id]}"><span>${tx(L('翻到背面','Turn over'))}</span><span>${tx(L('看照片','View photo'))}</span></summary><i>${tx(back[id])}</i></details>`:''}
        <div><strong>${caption}</strong>${played&&!secret?`<p>${next}</p>`:''}
        <details class="natural-help"><summary>${tx(L('查看动作','Show controls'))}</summary>${help}</details></div>
      </div></details>`;
  }).join('');
  return `<div class="natural-notes" data-i18n-skip data-ecology-group><h3>${tx(L('动物奇遇','Animal encounters'))} <small>${tx(L('翻看岛民的观察笔记','Field notes from the island'))}</small></h3><div class="natural-grid">${rows}</div></div>`;
}
