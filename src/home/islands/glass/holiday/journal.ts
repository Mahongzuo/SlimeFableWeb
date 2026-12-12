import type { LifeData } from '../../../../life/state';
import { names, habits, animals, species, moments, l, label, titles, read, count, paid, medal } from './diary';
const icons = [
  '🐿️',
  '🌰',
  '🐇',
  '🦔',
  '🦋',
  '🐝',
  '🪷',
  '🪶',
  '💐',
  '🌲',
  '🎨',
  '🎻',
  '🦭',
  '🌊',
  '🦦',
  '🦀',
  '🐢',
  '🪶',
  '⭐',
  '🐟',
  '👒',
  '🐚',
  '🏮',
  '🎶',
];
function illustration(n: number, i: number, show: boolean) {
  const sky = n ? '#a6cbd1' : '#f6d9b3',
    shade = n ? '#367477' : '#62946a',
    x = 15 + ((i * 19) % 79);
  const backdrop = n
    ? '<path d="M0 38 Q25 30 50 39T120 35V64H0Z" fill="#599da7"/><path d="M0 48q15 -6 31 0t40 1t49 0" stroke="#f6e9bf" stroke-width="1.3" fill="none"/><path fill="#fff3ce" d="M91 36l2-21h5l3 21z"/><path fill="#ad5138" d="M90 15l6-7 6 7zM92 21h7v4h-7z"/>'
    : '<path fill="#8fa16a" d="M0 41Q45 24 70 42T120 37V64H0Z"/><path fill="#35624f" d="M9 41l5-27 5 27zM15 42l7-35 7 35zM90 46l6-31 6 31z"/><path d="M4 55q32-15 56-6t58 2v14H4z" fill="#bb7972"/>';
  return `<svg viewBox="0 0 120 64" style="display:block;width:100%;border-radius:5px" aria-hidden="true">
 <rect width="120" height="64" fill="${show ? sky : '#d8d2bb'}"/><circle cx="${x}" cy="18" r="10" fill="#ffefbd"/>
 <path d="M0 38L26 24 52 35 84 21 120 36V64H0Z" fill="${shade}" opacity=".45"/>${backdrop}
 <text x="60" y="47" text-anchor="middle" font-size="32" fill="#fffaeb">${show ? icons[i] : '?'}</text></svg>`;
}
export function journal(life: LifeData) {
  const cards = [0, 1]
    .map((n) => {
      const name = n ? l('悬崖城堡岛', 'Cliff House') : l('水晶宫岛', 'Crystal Palace');
      const people = names
        .slice(n * 6, n * 6 + 6)
        .map((v, j) => {
          const i = n * 6 + j,
            k = n * 3 + j,
            done = j < 3 ? paid(life, k) : !n && life.records['palace/nocturne'] > j - 3;
          return (
            '<p><b>' +
            (done ? '✦ ' : read(life, 'met/' + i) ? '✓ ' : '') +
            label(v) +
            '</b> · ' +
            label(habits[i]) +
            (done ? ' · ' + (j < 3 ? label(titles[k]) : l('花园夜曲', 'Garden Nocturne')) : '') +
            '</p>'
          );
        })
        .join('');
      const memories = moments
        .slice(n * 12, n * 12 + 12)
        .map((pair, j) => {
          const i = 12 * n + j,
            seen = read(life, 'memory/' + i),
            a = n * 8 + j,
            photo = j < 8 && read(life, 'photo/' + a);
          const creature = j < 8 ? label(animals[a]) : '';
          const title = seen ? label(pair) : '···';
          const known = !!(
            seen ||
            photo ||
            (j < 8 && (read(life, 'seen/' + a) || life.dex['ecology-' + species[a]]))
          );
          return `<div style="border:1px solid #b7a680;border-radius:8px;text-align:center;padding:5px;background:#fff9e7;color:#4a4533;line-height:1.35">
 ${illustration(n, i, known)}
 ${creature}<br>${title}${photo ? ' 📷 ' + photo : ''}</div>`;
        })
        .join('');
      const games = titles
        .slice(6 + 3 * n, 9 + 3 * n)
        .map((q, i) => {
          const score = read(life, 'score/' + (6 + n * 3 + i));
          return label(q) + ' ' + (score ? medal(score) + score : '—');
        })
        .join(' · ');
      const times = n
        ? [0, 1]
            .map((m) => life.glassRelay?.[m]?.ms)
            .map((ms) => (ms ? (ms / 1000).toFixed(2) + 's' : '—'))
            .join(' / ')
        : '';
      return `<h3>${name} · ${count(life, n)} / 12</h3><details><summary style="cursor:pointer">${l('居民与日程', 'Residents and routines')}</summary>${people}</details><p>${games} ${times}</p><b>${l('动物和回忆', 'Wildlife and memories')}</b><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(106px,1fr));gap:7px;font-size:13px">${memories}</div>`;
    })
    .join('');
  return `<details data-i18n-skip data-holiday style="margin:8px 0;padding:9px;border:1px solid #bcab81;border-radius:9px"><summary style="cursor:pointer;font-weight:bold">✧ ${l('两岛生活手记', 'Island life journal')} · ${count(life, 0) + count(life, 1)}/24</summary>
 <p>${l('各岛静观八种动物、完成三个故事，再参加庆典，即可解锁建造装饰。', 'Watch eight unique animal behaviours, finish three stories and join the party on each island for a decoration.')}</p>
 ${read(life, 'badge') ? '🏅 ' + l('海风自然观察家', 'Sea Breeze Naturalist') : ''}${cards}</details>`;
}
export const holidayHelp = [
  {
    icon: '🌷',
    get title() {
      return l('花园来客 · 水晶宫岛', 'Garden visitors · Crystal Palace');
    },
    get summary() {
      return l(
        'M 地图找人和挑战，靠近按 F 或点互动。点目标条退出，回起点续故事或重开比赛。B 手账 → 生态观察 → 两岛生活手记。',
        'Use M to locate residents and games. Press F or tap Interact. Tap the objective to leave. Return to resume a story or retry a game. B → Ecology → Island life journal.',
      );
    },
    get bullets() {
      return [
        l(
          '栈桥找伊芙。粉花放西花道，蓝花放东边，金花送到管风琴旁，回去报信。花车快递从中央花道开始，按粉、蓝、金找园丁、画师、花匠两轮，25 秒内连送可加分。',
          'Meet Eve on the pier. Leave pink west, blue east and gold by the organ, then return. For Petal express on the central walk, deliver to gardener, painter and florist twice. Chain stops within 25s.',
        ),
        l(
          '在西花道找乔，跟松鼠到大树下按空格或点跳跃，再按住 C 或摊开钻入倒木，回去找乔。林中保龄球从南侧撞松果，打倒四桩。起点再互动换布局。',
          'Find Joe west. Jump by the squirrel tree with Space or Jump. Hold C or Flatten under the log, then return. Bowl from the south to topple four pins. Interact at the start to switch layouts.',
        ),
        l(
          '东园找露西，静静看三种动物的特殊动作直到出现回忆，再去交画。摄影时拖动视角，让动物靠近画面中央，按 F 或点快门拍三次。三段故事完成后，在大厅入口互动重温开放日。',
          'Find Lucy east. Watch three animals until special memories appear and return. In camera mode drag to centre an animal and use F or the shutter three times. Finish the stories to celebrate at the hall entrance.',
        ),
      ];
    },
  },
  {
    icon: '🐚',
    get title() {
      return l('海风假日 · 悬崖城堡岛', 'Seaside holiday · Cliff House');
    },
    get summary() {
      return l(
        '故事与比赛都可选，随时可玩。按 F 或点互动，失败回起点。首次故事得 12 贝壳，挑战得 8 贝壳。',
        'All activities are optional at any hour. F or Interact to begin. Retry at the start. First clears give 12 shells per story and 8 per game.',
      );
    },
    get bullets() {
      return [
        l(
          '栈桥找奥利，空格或跳跃连按两次登上东边三处高台，第三次滑翔，找海鸥取帽后归还。红塔找里奥，沿坡找三块镜子。灯台互动送分身压住铜盘，再互动点灯。',
          'Meet Ollie on the pier. Double jump up the three eastern perches, jump again to glide. Return the hat by the gull. At the tower, help Leo turn three mirrors. Interact at the beacon to send a clone onto the plate, then light it.',
        ),
        l(
          '西林找米娅。到海边等幼崽靠近，慢游过四环，走散时停下回头，最后找米娅。潮池每天换三种目标，跟随箭头静看，气泡出现时按互动。完成三个故事去红塔露台办晚会。',
          'Meet Mia west. Wait for the pup and swim slowly through four rings. Double back if separated and return to Mia. For the daily tidepool trio, follow the arrow and interact when bubbles rise. Celebrate on the terrace after all stories.',
        ),
        l(
          '东池南侧开接力，再互动切难度。穿过六座池的环，高手按住 C 或下潜。上西坡，从滑梯落到第七池。排球在中池南侧，靠近撞球、用分身，或按 F 或点辅助回球，先得五分获胜。',
          'Start south of the east pool, interact again for Expert. Swim through six pools, hold C or Dive on Expert. Climb the west ramp, slide into the seventh pool. Play volleyball on the south side of the middle pool. Bump, use a clone, press F or tap Assist. First to five wins.',
        ),
      ];
    },
  },
];
