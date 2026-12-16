import test from 'node:test';
import assert from 'node:assert/strict';
import {L, tx, setLocale, initLocale, locale, hasPhrase, _resetLocaleForTests} from '../src/i18n/locale';
import {shownText} from '../src/i18n/apply';
import {sportHelp} from '../src/life/sports';
import '../src/i18n/phrases';
import {ITEMS} from '../src/life/catalog';
import {ARTISAN_RECIPES} from '../src/life/artisan';
import {RANCH_SPECIES} from '../src/life/ranch';
import {CODEX_MILESTONES} from '../src/life/codex';
import {entries} from '../src/star/species';
import {clusters, planets} from '../src/star/catalog';
import {MARINE_SPECIES, MARINE_ZONES} from '../src/home/ocean-life';
import {getGuideSections} from '../src/ui/guide-catalog';
import {islandFormsGuide} from '../src/home/forms/controls-guide';

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
    clear: () => data.clear(),
    key: (index: number) => [...data.keys()][index] ?? null,
    get length() { return data.size; },
  };
}

test('language switch, placeholders, and Chinese fallback', t => {
  const store = memoryStorage();
  const previousStorage = globalThis.localStorage;
  const previousNavigator = globalThis.navigator;
  Object.defineProperty(globalThis, 'localStorage', {configurable: true, value: store});
  t.after(() => {
    _resetLocaleForTests();
    Object.defineProperty(globalThis, 'localStorage', {configurable: true, value: previousStorage});
    Object.defineProperty(globalThis, 'navigator', {configurable: true, value: previousNavigator});
  });

  _resetLocaleForTests();
  assert.equal(locale(), 'zh-CN');
  assert.equal(tx(L('进入家园', 'Enter the harbor')), '进入家园');
  assert.equal(tx('你好 {name}', {name: '凝露'}), '你好 凝露');

  setLocale('en');
  assert.equal(locale(), 'en');
  assert.equal(store.getItem('slimefable.locale.v1'), 'en');
  assert.equal(hasPhrase('进入家园'), true);
  assert.equal(tx('进入家园'), 'Enter the harbor');
  assert.equal(tx(L('进入家园', 'Enter the harbor')), 'Enter the harbor');
  assert.equal(tx('今天是 {day}', {day: 'Friday'}), '今天是 Friday');
  assert.equal(tx('没有这句话'), '没有这句话');
  assert.equal(tx('8月15日'), 'August 15');
  assert.equal(tx('8月15日展出 '), 'August 15: ');
  assert.equal(tx(' 个历史故事。左侧进故事，右侧选固定玩法。'), ' historical stories. Stories are on the left, set modes on the right.');
  assert.equal(tx('第 3 扇门'), 'Gate 3');
  assert.equal(tx('地图 M'), 'Map M');
  assert.equal(tx('镜湖'), 'Mirror Lake');
  assert.equal(tx('开放海域 · 可自由下潜 ｜ 返港 ↓209m ｜ 沧阙↓2.0km · 亚特兰←1.1km · 四津→2.3km'), 'Open sea · free to dive | Return ↓209m | Cangque ↓2.0km · Atlantis ←1.1km · Four Harbors →2.3km');
  assert.equal(tx('潜水 C'), 'Dive C');
  assert.equal(tx('F · 原地邀战'), 'F · spar here');
  assert.equal(tx('柳岸钓台 · 史莱姆号 · 弹药 12 发 · 贝壳 130'), 'Willow-shore pier · Slime ship · 12 shots · 130 shells');
  assert.equal(tx('劈啪清脆的千年算盘珠韵'), 'The crisp click of a thousand-year abacus');
  assert.equal(tx('[访客风物]'), '[Visitors]');
  assert.equal(tx('贝壳账本：余额'), 'Shell ledger: balance');
  assert.equal(tx('（再赚 219 贝壳可养第 3 只）'), '(Earn 219 more shells to keep companion 3)');
  assert.equal(tx('家园繁荣度 · Lv.4'), 'Home prosperity · Lv.4');
  assert.equal(tx('距 Lv.5 还差 31 繁荣'), '31 prosperity to Lv.5');
  assert.equal(tx('○ 睡莲丛'), '○ Water lilies');
  assert.equal(tx('湖泊 / 水巷'), 'Lake / Lane');
  assert.equal(tx('湖泊 / 溪涧 · 18–4时'), 'Lake / Creek · 18–4h');
  assert.equal(tx('水巷 · 清晨/白昼/黄昏'), 'Lane · Morning/Day/Dusk');
  assert.equal(tx('2 / 64 · 六类水域 · 共 64 项'), '2 / 64 · Six waters · 64 entries');
  assert.equal(tx('生态观察 +26'), 'Ecology +26');
  assert.equal(tx('幻形'), 'Form');
  assert.equal(tx('闪避'), 'Dodge');
  assert.equal(tx('跳跃'), 'Jump');
  assert.equal(tx('风 · 高速游击刺客'), 'Wind · Swift striker');
  assert.equal(tx('龙卷（Q） · 冷却 15 秒 · 能量 100'), 'Tornado (Q) · cooldown 15s · energy 100');
  assert.equal(tx('宋 · 诗词 · 沧阙岛'), 'Song · Poetry · Cangque');
  assert.equal(tx('发现 欧亚水獭 · 镜湖及岸边 · 贝壳 +2'), 'Found Eurasian otter · Mirror Lake and its shore · Shells +2');
  assert.equal(tx('正在追踪 · 镜湖'), 'Tracking · Mirror Lake');
  assert.equal(tx('水磨精面粉 × 2'), 'Mill flour × 2');
  assert.equal(tx('磨制精面粉（黄金小麦×2）'), 'Mill the flour (Wheat × 2)');
  assert.equal(tx('丁鱥 × 1'), 'Tench × 1');
  assert.equal(tx('绒尾小熊猫 ◆稀有'), 'Red panda ◆ Rare');
  assert.equal(tx('芽帽小星人'), 'Sprout-cap starling');
  assert.equal(tx('003 · 芽帽小星人'), '003 · Sprout-cap starling');
  assert.equal(tx('星球生物\u30001 / 90'), 'Planet life  1 / 90');
  assert.equal(tx('全图鉴收录 25 项 (+25 贝壳)'), 'Journal entries: 25 (+25 shells)');
  assert.equal(tx('群岛行者 · 观察 15 种生态动物 (4/15)'), 'Archipelago walker · watch 15 ecology animals (4/15)');
  assert.equal(tx('当前钓竿：'), 'Current rod: ');
  assert.equal(tx('（轻便好上手的基础钓竿。）'), ' (A light rod that is easy to start with.)');
  assert.equal(tx('产出：云朵软绒 · 喜食：胡萝卜'), 'Gives: Cloud fluff · likes: Carrot');
  assert.equal(tx('向阳星的居民。在地面结伴觅食，受惊时会跳开。'), 'Sunward resident. It feeds in a group on the ground and hops away when startled.');
  assert.equal(tx('主线：一口道尽千古事的灯影皮影戏'), 'Main: Shadow puppetry that tells the stories of the ages in a single phrase');
  assert.equal(tx('2011 年，中国皮影戏列入联合国教科文组织人类非物质文化遗产代表作名录。'), 'In 2011, Chinese shadow puppetry was inscribed on the UNESCO Representative List of the Intangible Cultural Heritage of Humanity.');
  assert.equal(tx('阿尔弗雷德·诺贝尔在巴黎签署遗嘱，为设立诺贝尔奖留下资金'), 'Alfred Nobel signed his will in Paris, leaving funds to establish the Nobel Prize');
  assert.equal(tx('华龙一号全球首堆并网点亮'), "The world's first Hualong One unit lights up as it joins the grid");
  assert.equal(tx('在西站留下分身，从东侧接续卫星回音。'), 'Leave a clone at the west station and continue the satellite echo from the east side.');
  assert.equal(tx('从冰水、热浴和中间刻线取样，刻出一根温度尺。'), 'Sample from ice water, a hot bath, and the middle graduation, and engrave a temperature scale.');
  assert.equal(tx('11 月 27 日　·　6 号门 · 战斗 RPG'), 'November 27 · Gate 6 · Battle RPG');
  assert.equal(tx('走入前方光环，弹跳或摊开一次，按 F 完成热身。'), 'Step into the ring ahead, bounce or flatten once, then press F to finish the warm-up.');
  assert.equal(tx('回到凝露港'), 'Back to Dew Harbor');
  assert.equal(tx('11 月 27 日 · 2011 年 · 一号门'), 'November 27 · 2011 · Gate 1');
  assert.equal(tx('两段跳 · 空中再按化伞'), 'Double jump · press again in the air to glide');
  assert.equal(tx('定影 F'), 'Expose F');
  assert.equal(tx('稍歇片刻'), 'A short rest');
  assert.equal(tx('再来一次'), 'Play again');
  assert.equal(tx('重新开始这一关'), 'Restart this level');
  assert.equal(tx('外海航图 · 出行选择'), 'Outer-sea chart · Where to go');
  assert.equal(tx('湫比'), 'Qiubi');
  assert.equal(tx('史莱姆本体 · 六属性与凝露术'), 'Slime body · six elements and dew arts');
  assert.equal(tx('生命与伤害 +15%'), 'Health and damage +15%');
  assert.equal(tx('11月27日 · 2011　1 号门 · 中国历史'), 'November 27 · 2011 · Gate 1 · Chinese history');
  assert.equal(tx('✦ 支线 · 再找找纪念品'), '✦ Side · Look again for the souvenir');
  assert.equal(tx('这一年还在等你。'), 'This year is still waiting for you.');
  assert.equal(tx('抵达主台 · 拉开重返联合国纪念幕'), 'Reach the main stand · Draw the curtain of the return to the United Nations');
  assert.equal(tx('✦ 支线 · 和平橄榄枝 0 / 8'), '✦ Side · Peace olive branch 0 / 8');
  assert.equal(tx('田园鸡舍'), 'Meadow coop');
  assert.equal(tx('25 贝壳'), '25 shells');
  assert.equal(tx('选择编辑'), 'Select');
  assert.equal(tx('家园全图'), 'Home map');
  assert.equal(tx('北 ↑'), 'N ↑');
  assert.equal(tx('点地图上的加号，可连续选择相邻地块。'), 'Tap a plus on the map. You can keep choosing neighboring plots.');
  assert.equal(tx('新地布置'), 'Layout for the new land');
  assert.equal(tx('已选 0 块'), '0 selected');
  assert.equal(tx('合计 0 m² · 0 贝壳'), 'Total 0 m² · 0 shells');
  assert.equal(tx('取消选地'), 'Cancel selection');
  assert.equal(tx('● 我的位置'), '● You');
  assert.equal(tx('■ 已有土地'), '■ Land you own');
  assert.equal(tx('＋ 可扩建'), '＋ Open to buy');
  assert.equal(tx('✓ 待确认'), '✓ Waiting to confirm');
  assert.equal(tx('与镜湖北岸、风车东坡接壤 · 40 × 40 m'), 'Borders Mirror Lake, north shore, Windmill east slope · 40 × 40 m');
  assert.equal(tx('东岬海原 (1,0)，加入扩建'), 'East cape sea plain (1,0), add to the expansion');
  assert.equal(tx('整景 120 贝壳，放在最后选中的地块。'), 'The scene costs 120 shells and sits on the last plot you pick.');
  assert.equal(tx('绘本染色：'), 'Storybook dye:');
  assert.equal(tx('存为蓝图'), 'Save blueprint');
  assert.equal(tx('观景滑翔塔 (36)'), 'Lookout glide tower (36)');
  assert.equal(tx('围栏放牧圈 (26)'), 'Fenced pasture ring (26)');
  assert.equal(tx('青瓦小轩 (29)'), 'Blue-tile pavilion (29)');
  assert.equal(tx('染色：月白'), 'Dye: Moon white');
  assert.equal(tx('左键贴面堆叠搭建 ·'), 'Left-click a face to stack ·');
  assert.equal(tx('旋转瓦坡阶梯 · 木栅栏围成圈自动成为牧场！'), 'rotate slopes and stairs · a closed fence becomes a pasture!');
  assert.equal(tx('读当天的地标线索'), 'Read today’s landmark clue');
  assert.equal(tx('走近邀战'), 'Walk up and challenge');
  assert.equal(tx('指向幻形，松开确认'), 'Point at a form, then release');
  assert.equal(tx('轻按 Tab'), 'Tap Tab');
  assert.equal(tx('切回上一形态'), 'Return to the previous form');
  assert.equal(tx('长按左键'), 'Hold left click');
  assert.equal(tx('人形重击'), 'Heavy attack as a person');
  for (const sec of [...getGuideSections(), islandFormsGuide]) {
    for (const kb of sec.keybinds ?? []) {
      for (const key of kb.keys) {
        if (/[\u4e00-\u9fff]/.test(key)) assert.equal(/[\u4e00-\u9fff]/.test(tx(key)), false, key);
      }
      if (/[\u4e00-\u9fff]/.test(kb.label)) assert.equal(/[\u4e00-\u9fff]/.test(tx(kb.label)), false, kb.label);
    }
  }
  assert.equal(tx('爱吃黄金小麦 · 随身附两份口粮'), 'Loves Wheat · two rations come along');
  assert.equal(tx('免费领养小鸡'), 'Adopt Chick for free');
  assert.equal(tx('爱吃南瓜 · 随身附两份口粮'), 'Loves Pumpkin · two rations come along');
  assert.equal(tx('宠物食槽'), 'Pet trough');
  assert.equal(tx('选择作物种植'), 'Choose a crop to plant');
  assert.equal(tx('背包有 32 种种子 · 支持 6 属性刀光交互（火烧/水冲/雷催熟）'), 'Bag holds 32 kinds of seed · six element strikes (scorch / soak / volt-ripen)');
  const controlsIntro = '鼠标转动镜头（点击画面自动锁定视角，或按住中键拖动）。家园里点右键可向前冲刺突进，10 月 21 日战斗中点右键闪避。';
  const controlsF1 = '随时打开 / 关闭帮助与主要玩法教程（含完整按键速查）';
  const controlsChronicle = '打开 / 合上史书';
  assert.equal(tx(controlsChronicle), 'Open or close the chronicle');
  for (const line of [controlsIntro, controlsF1, controlsChronicle, '背包有 32 种种子 · 支持 6 属性刀光交互（火烧/水冲/雷催熟）', '宠物食槽', '选择作物种植']) {
    assert.equal(/[\u4e00-\u9fff]/.test(tx(line)), false, line);
  }
  for (const sp of RANCH_SPECIES) {
    const food = ITEMS[sp.favoriteItem]?.name ?? '';
    const line = `爱吃${food} · 随身附两份口粮`;
    assert.equal(/[\u4e00-\u9fff]/.test(tx(line)), false, line);
  }
  const catchLine = '捉到瓢虫！轻轻放走了';
  const catchFirst = '🐞 捉到瓢虫！图鉴新增 · 轻轻放走了';
  const loadingLines = [
    '场景已就绪，正在生成史莱姆',
    '正在生成史莱姆',
    '正在唤醒果冻…',
    '身体正在生成，请稍候',
    '史莱姆正在醒来…',
    '史莱姆正在凝聚…',
    '正在准备航程…',
    '星芽号 · 正在升空',
  ];
  assert.equal(tx(catchLine), 'Caught Ladybug! Let go gently');
  assert.equal(tx(catchFirst), '🐞 Caught Ladybug! New in the journal · Let go gently');
  for (const line of [catchLine, catchFirst, ...loadingLines]) {
    assert.equal(/[\u4e00-\u9fff]/.test(tx(line)), false, line);
  }
  assert.equal(tx('养成 · Lv.3 ⇄'), 'Nurture · Lv.3 ⇄');
  assert.equal(tx('田园鸡舍 · 与已摆放的「木框高架农田」重叠'), 'Meadow coop · Overlaps the placed “Wood-frame raised bed”');
  assert.equal(/[\u4e00-\u9fff]/.test(tx('左 · 冰点校零　右 · 沸点稳刻。到对应光环按 F 装备。')), false);
  assert.equal(shownText(' 绒尾小熊猫 ◆稀有'), ' Red panda ◆ Rare');
  assert.equal(shownText(' 磨制精面粉（黄金小麦×2）'), ' Mill the flour (Wheat × 2)');
  assert.equal(shownText(' 草甸野兔'), ' Meadow hare');
  assert.equal(tx('史莱姆已就绪 · 可以开始游玩'), 'The slime is ready · you can start playing');
  assert.equal(tx('拖动航图 · 点击星球查看地表与收藏　✓ 已到访　当前在凝露岛'), 'Drag the chart · click a star to see its surface and collection   ✓ Visited   Now at Dew Island');
  assert.equal(tx('拖动航图 · 点击星球查看地表与收藏　✓ 已到访　当前在 向阳星'), 'Drag the chart · click a star to see its surface and collection   ✓ Visited   Now at Sunward');
  assert.equal(tx('星露海航图'), 'Star Dew Sea chart');
  assert.equal(tx('六大星群'), 'Six constellations');
  assert.equal(/[\u4e00-\u9fff]/.test(tx('拖动浏览，＋／− 缩放，定位回到当前位置。选星后前往摘星发射台，按 F 登船。落地后选择标记追踪，虚线表示球面方向，遇障碍需绕行。再次按 F1 返回。')), false);
  assert.equal(/[\u4e00-\u9fff]/.test(tx(sportHelp.football)), false);
  assert.equal(/[\u4e00-\u9fff]/.test(tx(sportHelp.basketball)), false);
  assert.equal(/[\u4e00-\u9fff]/.test(tx(sportHelp.tennis)), false);
  assert.equal(/[\u4e00-\u9fff]/.test(tx(sportHelp.badminton)), false);
  assert.equal(/[\u4e00-\u9fff]/.test(tx(sportHelp.swim)), false);
  const stillChinese = (label: string) => /[\u4e00-\u9fff]/.test(label) && tx(label) === label;
  const misses = [
    ...Object.values(ITEMS).flatMap(item => [item.name, item.kind === 'space' ? '' : item.desc]),
    ...ARTISAN_RECIPES.map(recipe => recipe.name),
    ...RANCH_SPECIES.flatMap(species => [species.name, species.desc]),
    ...entries.flatMap(entry => [entry.name, entry.desc]),
    ...CODEX_MILESTONES.map(milestone => milestone.label),
    ...planets.map(planet => planet.name),
    ...clusters,
    ...MARINE_SPECIES.map(species => species.name),
    ...Object.values(MARINE_ZONES).map(zone => zone.label),
  ].filter(stillChinese);
  assert.equal(misses.join('\n'), '');

  setLocale('zh-CN');
  assert.equal(tx('进入家园'), '进入家园');
  assert.equal(store.getItem('slimefable.locale.v1'), 'zh-CN');

  store.clear();
  Object.defineProperty(globalThis, 'navigator', {configurable: true, value: {language: 'en-US'}});
  initLocale();
  assert.equal(locale(), 'en');
  assert.equal(store.getItem('slimefable.locale.v1'), null);
});
