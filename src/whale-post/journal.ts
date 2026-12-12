import { beijingDay } from '../life/clock';
import type { LifeData } from '../life/state';
import { registerGuideSection } from '../ui/guide-catalog';
import {
  type Id,
  type Pair,
  l,
  sites,
  nameOf,
  islands,
  read,
  stories,
  relics,
  daily,
  notes,
  collection,
  unlocked,
} from './book';
import './whale.css';

const help: Record<Id, Pair> = {
  kite: [
    '西郊灯笼前出发。G＋左键放分身压住亮盘，也可走到台阶两侧的青圈按互动辅助投放。走到它旁边的风轮转动，两侧各一次。踩阶上台，向前连按三次跳跃开伞，沿风穿过三环。落地失手从高台重飞，末端木桩前松绳。',
    'Start at the western lantern. G + click to pin the lit plate, or interact on the blue rings beside the stairs to aim a clone. Turn the adjacent mill. Repeat on the other side. Climb, move forward and jump three times to glide through three rings. Retry from the top. Release the rope at the final post.',
  ],
  firefly: [
    '北山竹林中，60 秒内慢走点亮四盏灯。跑太快就停步等萤火归队。白天找三张信纸，夜里跟萤群去树屋下，按住 C 或摊开钻入。',
    'Walk to four lamps in 60 seconds in the northern grove. Stop to regroup if the swarm scatters. Optional: find three scraps by day, or follow the fireflies to the hollow at night. Hold C or Flatten.',
  ],
  tea: [
    '东郊茶园依次采茶、控火、揉捻、冲泡。到各棚前，菱形居中时互动。茶汤品质由节奏决定，喝完有 90 秒脚力加成。',
    'At the eastern terraces pick, heat, roll and brew. Interact at each stand when the diamond reaches the centre. Timing determines quality. Tea boosts movement for 90 seconds.',
  ],
  ball: [
    '南郊从彩球后方朝三道拱门推，跳起撞球可挑球。推偏出界，球回到上一门。',
    'In the south push from behind toward the three arches. Jump to chip. Out of bounds returns the ball to the last arch.',
  ],
  ray: [
    '东侧潟湖沿白拱门入水。按住 C 或轻触下潜，慢游让小鳐跟上，依次穿三环。松开 C、按空格或点上浮。沿金环石阶回岸，依次转三镜直到光束出现。最后在镜旁互动放分身压金盘，再转镜，去岸边唤醒花朵。',
    'Enter the eastern lagoon by the white arches. Hold C or tap Dive. Swim slowly through three rings with the ray. Release C, press Space or tap Surface. Climb the gold stairs. Turn the three lenses until they shine. At the last lens cast a clone onto the plate, turn again, then wake the bloom at the rim.',
  ],
  chess: [
    '西侧棋盘按亮圈走。站后排中央互动放分身压左盘，趁桥转动时跳至尽头落子。分身若回收，重新投放。六局后开放每日局。',
    'Follow the glowing squares in the west. From the centre of the back row cast a clone onto the left plate. Jump over the bridge and place the piece. Recast if recalled. Six boards unlock daily play.',
  ],
  bloom: [
    '北方河谷选择三个花台的启动顺序。先采光再引水最后浇灌能开星冠花。重新开始尝试其他花。',
    'Choose the basin order in the north. Light, channel, water grows a star crown. Try a different sequence on replay.',
  ],
  tide: [
    '南侧先跑再跳上石台。潜过第 3、5 环，避开喷泉，沿金环阶梯上岸冲线。145 秒内完成，重赛能看见最佳路线。',
    'On the southern rim run and jump to the platform. Dive at rings 3 and 5, avoid the fountain and climb the gold stairs. Finish within 145 seconds. Replay against your ghost.',
  ],
  bell: [
    '嘉年华、船坞、香料集市和牧场入口左后方各有一口小铜钟，顺序不限。回嘉年华找钟匠，站上红台。青圈缩到金圈大小时敲一次，合奏四拍。错过就等下一圈。',
    'Play the small bells behind and left of the entrances to the carnival, shipyard, market and ranch in any order. Return to the bell keeper and stand on the red stage. Tap once as blue meets gold for four beats. Wait for the next pulse if missed.',
  ],
  dock: [
    '东港沿木箱跳，白帆自动弹起，落水后用吊篮回来。想挑战高手路线，出发后先到右侧选择蓝线。',
    'Jump along the crates at the east harbor. Canvas launches you. Use the lift after a fall. For expert play select the blue lane on the right before the first jump.',
  ],
  cook: [
    '西南市集挑食材、切配、翻锅、装盘。跟随菱形提示居中互动，连续命中奖励连击。',
    'Shop, chop, toss and serve in the southwest market. Tap with the diamond in the middle to chain perfect actions.',
  ],
  flock: [
    '西北牧场绕到羊后方，朝缺口慢慢逼近。用分身封侧路，六只进圈后到热气球下观光。',
    'Approach the six sheep from behind and guide them through the gap in the northwest. Use clones on the flanks. Take a balloon ride after the roundup.',
  ],
  post: [
    '集齐风之翼、星之歌和归航钟后，在外海航图选无名航点。浮台敲钟，等待木桥升起。到红屋顶下读信，反复互动可选回信，最后去树旁挂灯。浮台另一侧可返港。',
    'With all three relics choose the uncharted stop on the outer chart. Ring the bell on the pontoon and wait for the bridge. Read under the red roof, tap again to choose a reply, then hang a light by the tree. Return via the pontoon.',
  ],
};
export const title = () => l('外海奇遇', 'Outer Isles');
registerGuideSection({
  id: 'whale-post',
  icon: '🐋',
  order: 17.4,
  get title() {
    return title();
  },
  get subtitle() {
    return l(
      '鲸歌与失落的邮局 · M 地图追踪，B 手账查看进度。',
      'Whalesong and the Lost Post · M to track, B for progress.',
    );
  },
  get cards() {
    return [
      {
        title: l('第一次出海', 'First voyage'),
        icon: '✉',
        summary: l(
          '一号门旁外海航图登岛，按 M 或点小地图，在游乐中选地点追踪。灯笼旁按 F 或点互动开始，再次互动重试。金色菱形指示目标，X 召回分身。只有三件信物与邮局为故事必做，其余挑战和邮票均可选。',
          'Take the chart by Gate 1. Use M or the minimap and track an activity. At a lantern press F or tap Interact to begin or retry. Follow the diamond. X recalls clones. Only the three relics and post office are required. Challenges and stamps are optional.',
        ),
      },
      ...[...stories, 'post' as Id, ...sites.map((s) => s.id).filter((k) => !stories.includes(k))].map((k) => ({
        icon: stories.includes(k) ? '✦' : '◇',
        title: nameOf(k),
        summary: l(...help[k]),
      })),
    ];
  },
  get tip() {
    return l(
      '灯笼可重开一局。出发前收回旧分身，邮票藏在沿途的小景里。',
      'Retry by the lantern. Recall spare clones. Look for stamps at roadside scenes.',
    );
  },
});
export function journal(el: HTMLElement, life: LifeData) {
  const wrap = document.createElement('div');
  wrap.className = 'wp-page';
  wrap.dataset.i18nSkip = '';
  const today = daily();
  const row = (header: string, copy: string) =>
    '<section><strong>' + header + '</strong><p>' + copy + '</p></section>';
  wrap.innerHTML =
    '<h2>' +
    l('鲸歌与失落的邮局', 'Whalesong and the Lost Post') +
    '</h2><p>' +
    l('收信人：第一次离开家的人。地址：一直往海的另一边走。', 'To the first-time traveller, beyond the sea.') +
    '</p>' +
    row(
      l('今日挑战 · ', 'Daily challenge · ') +
        nameOf(today) +
        ' ' +
        (['', '🥉', '🥈', '🥇'][read(life, 'daily/' + beijingDay())] ?? ''),
      l(
        '按 M 选择游乐，寻找灯笼。每区沿途有三枚邮票，第二枚跳起摘取，第三枚先完成本区活动。集齐一岛可获建造装饰。',
        'Track activities on M. Seek three stamps near each district. Jump for the second. Finish the activity before the third. Complete an island for décor.',
      ),
    ) +
    islands
      .map(
        (is, i) =>
          '<h3>' +
          l(...is) +
          ' · ' +
          collection(life, i) +
          '/12 · ' +
          (read(life, 'paid/' + stories[i]) ? '✓ ' : '◇ ') +
          l(...relics[i]) +
          '</h3><div class="wp-grid">' +
          sites
            .slice(4 * i, 4 * i + 4)
            .map((s) => {
              const id = s.id,
                seen = read(life, 'visit/' + id),
                done = read(life, 'paid/' + id),
                time = read(life, id + '-ms');
              const stamps = [0, 1, 2].map((j) => (read(life, 'find/' + id + '/' + j) ? '◆' : '◇')).join('');
              return row(
                (done ? '✓ ' : '') + (seen ? nameOf(id) : '◌　?　◌') + '　' + stamps,
                (seen ? l(...help[id]) : l('尚未抵达 · 打开 M 追踪', 'Undiscovered · Track on M')) +
                  (time && !stories.includes(id)
                    ? '<br>' +
                      ['', '🥉', '🥈', '🥇'][read(life, 'medal/' + id)] +
                      ' ' +
                      (time / 1000).toFixed(1) +
                      's · ' +
                      read(life, 'score/' + id) +
                      l(' 分', ' pts')
                    : ''),
              );
            })
            .join('') +
          '</div>',
      )
      .join('') +
    (read(life, 'visit/firefly')
      ? row(
          l('竹谷信纸', 'Grove scraps'),
          [0, 1, 2].map((i) => (read(life, 'scrap/' + i) ? '◆' : '◇')).join(' ') +
            ' · ' +
            (read(life, 'hollow')
              ? l('树洞里的墨点连成一头鲸。', 'Ink drops in the hollow trace a whale.')
              : l('夜里跟着萤火走。', 'Follow the fireflies at night.')),
        )
      : '') +
    (unlocked(life)
      ? row(
          nameOf('post'),
          read(life, 'paid/post') ? l(...(notes[read(life, 'reply') - 1] ?? notes[0])) : l(...help.post),
        )
      : '');
  el.append(wrap);
}
