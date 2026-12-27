import { shelfVolumes as volumes, shelfNumber, regions, id, name, tr as l, type Region, type Point } from '../core/catalog';
import type { WorldAtlas } from '../travel/atlas';
import { chart, type ChartHit } from './chart';
import { BEACON_SHELLS } from '../../life/shell-wallet';
import './atlas.css';
import {workRoutes} from '../../../content/workshops/routes';
import {activity,areaCast} from '../../../content/workshops';

export const el = <K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K, text = '', cls = '') => {
  const e = document.createElement(tag);
  e.textContent = text;
  e.className = cls;
  parent.append(e);
  return e;
};

export function button(p: HTMLElement, text: string, f: () => void, cls = '') {
  const b = el(p, 'button', text, cls);
  b.type = 'button';
  b.onclick = f;
  return b;
}

const HELP_STEPS: readonly [string, string][] = [
  ['可选街头互动 · 在路边面向车身，靠近后按鼠标左键或轻点画面攻击，也可用 E、R、Q 或对应技能按钮。远程攻击看落点，打空就绕开墙壁，等车经过再出手。普通行人会跑开再返回。命中道路车辆会引发爆炸，碰撞随车身消失，约 12 秒后交通恢复。不会伤害行人，也不影响任务、列车或缆车。无需破坏车辆即可通关。',
   'Optional street play · Stand near the curb and face a vehicle. Left-click or tap the scene to attack, or use E, R, Q or their skill buttons. Aim for the impact point. If you miss, move clear of walls and try as the vehicle passes. Pedestrians run away and return unharmed. A direct hit makes road vehicles explode and clears their collision for about 12 seconds. Trains, cable cars and quests are unaffected. No destruction is needed to finish a story.'],
  ['观光直升机为可选交通工具。五卷任一地区，在主锚旁的平地按 9 或点 F2 菜单 → 召唤直升机。等露滴号开舱、史莱姆跳进座舱，出现「悬停」后即可驾驶。空间不足时离开树木、建筑或水边再试。',
   'The sightseeing helicopter is optional. On flat land near any atlas gate, press 9 or use F2 Menu → Call helicopter. Wait for Dewdrop to open its door and the slime to hop aboard. Take control at Hover. Move away from trees, buildings or water if space is tight.'],
  ['W / S 前后，A / D 转向，Q / E 侧移，空格上升，C 下降，Shift 加速。触屏用左摇杆前后和转向，右侧按住升降或加速。松手悬停。V 或点视角切换跟随、侧览和全景。M 追踪景点，按方向和距离飞行。遇高楼先爬升。',
   'W / S move, A / D turn, Q / E strafe, Space climbs, C descends, Shift boosts. On touch, steer with the left stick and hold Up, Down or Boost on the right. Release to hover. V or View cycles chase, side and panorama. Use M to track sights by direction and distance. Climb over towers.'],
  ['飞到目标附近，按 9 或点降落。若下方是裂隙、水面或障碍，移到附近开阔平地再试。史莱姆跳下、直升机飞走后可步行、点亮支锚或收集。需要回主锚时按 M 传送。',
   'Near your destination, press 9 or tap Land. Over gaps, water or obstacles, move to clear level land and retry. Once the slime hops out and the aircraft leaves, walk to activate beacons or collect items. Teleport to a gate with M if needed.'],
  ['从主锚沿路寻找正在工作的访客。M 追踪工坊标记，靠近工作台按 F 或点操作。观察样品、调整工具、完成作品。标记未对齐可继续调整；中途离开后回来接着做。B → 历史人物 → 工作手账可重读。探索和故事均为可选。','Walk from the main gate towards a working visitor. Track a workshop with M and press F or tap its bench. Inspect the sample, adjust the tool and finish the piece. Retry the alignment or leave and return to resume. B → Historical people → Field journal records your work. All encounters are optional.'],
  ['五卷每地有五种饮食、五件当地纪念品。B 手账 → 五卷风物可按类型筛选。纪念品可选左、中、右位陈列，也可收回。回港后在凝露小院院内的木台查看。','Each region has five foods and five local souvenirs. Filter by type in B → Local specialties. Choose a left, centre or right slot to exhibit a souvenir, or remove it. Return to the harbor to see the wooden stand in the Dew Courtyard.'],
  ['五卷风物是可选收集。在当前地区的 M 地图选择菱形风物，跟随方向到小展台，落地按 F 或点提示拾取。B 手账 → 五卷风物切换背包与图鉴，点物品拖动查看、食用。每种首次奖励 12 贝壳，次日可再采并得 3 贝壳。余额可用于家园建造。','Local specialties are optional. Open M in your region, track a diamond and follow it to the display. Land and press F or tap to collect. Open B → Local specialties to view your bag or collection, drag to rotate and eat. Each first find earns 12 building shells. Gather again the next day for 3.'],
  ['在当前地区地图点选访客追踪。沿方向与距离走近，按 F 或点交谈提示，点肖像可放大。B 手账的历史人物中可重读五卷图鉴。寻访为可选收集。','Track a guest on the current region map and follow the bearing and distance. Press F or tap to talk, then tap the portrait to enlarge it. Revisit the World atlas collection in the B journal. Encounters are optional.'],
  [
    '从 M 地图选择世界地图册、分卷和地区。金色主锚全部开放。点地点后可传送、收藏或追踪。点页顶「群岛与星球」切回群岛地图，可选其他岛屿或「星球」。在五卷地区使用时会先返回凝露岛。',
    'Open M → World atlas, choose a volume and region. All gold gates are open. Select a place to travel, save or track it. Choose Islands & planets at the top to browse other islands or open the Planets tab. From an atlas region, this takes you back to Ninglu Island first.',
  ],
  [
    `深色菱形是未点亮支锚。沿方向提示移动，在晶体旁落地。首次点亮可跨卷传送，并获得 ${BEACON_SHELLS} 贝壳。白点为普通景点。`,
    `Dark diamonds are dormant beacons. Follow the bearing and land beside the crystal. Lighting one for the first time unlocks travel and earns ${BEACON_SHELLS} shells. White dots are sights.`,
  ],
  [
    'WASD 移动，鼠标转向，空格跳跃，C 摊开，G 发射分身，X 回收。触屏使用摇杆和动作按钮。按 1 切换风属性，在空地长按空格或跳跃键，气流会托起史莱姆。松开滑翔，再轻点一次收伞。',
    'Move with WASD, turn with the mouse, Space to jump, C to spread, G to split and X to recall. On touch, use the stick and action buttons. Choose wind (1) and hold Space or Jump in an open area to ride the updraft. Release to glide and tap again to close the canopy.',
  ],
  [
    '按 8 或点 F2 → 天气时间。五卷与凝露港共享时区和天气，自动天气每三分钟更新。选好时区后点「恢复时间同步」恢复昼夜，四季随日期变化。想看爪印，带上跟随宠物，等地面积雪后走几步再回头看。',
    'Press 8 or use F2 → Weather & time. All volumes share the harbor clock and weather. Auto weather updates every three minutes. Choose a time zone and use Resume time sync to restore the day cycle. Seasons follow the date. To see paw prints, bring a pet along, wait for snow to settle and look back after a few steps.',
  ],
  [
    '可选体验 · 从主锚走到草地，按 1–6 或点头像换属性。草叶会随身体拨开，约两秒回弹。按 C 或点摊开加宽压痕，跳起落地看草浪。走过不会点燃草木。瞄准草丛攻击或施法，看雷光、暗系牵引和物理冲击。',
    'Optional · Walk from the main gate onto grass. Use 1–6 or tap a portrait to change element. Grass parts and springs back in about two seconds. Use C or Spread for a wider trail. Jump to see a wave on landing. Walking never starts fires. Aim attacks or skills at plants for sparks, a dark pull or a physical shock wave.',
  ],
  [
    '瞄准树脚，长按左键或触屏攻击。2 火烧焦，3 水灭火结霜，火熄后按 1 切风长按复绿。水系点 Q 暂停，再长按 Q 回拨本区最近六秒，松开停住，点 Q 继续。没反应时靠近些，避开建筑，落地再试。',
    'Optional · Walk from the main gate to a plant. Aim at its base and hold left click or the attack button. Use 2 fire to scorch, 3 water to quench and frost, then hold with 1 wind to regrow. With water, tap Q to freeze, hold Q to rewind up to six seconds here, release to stop and tap Q to resume. If you miss, land and move closer with a clear view.',
  ],
  [
    '道路车辆会挡住并推开史莱姆。过马路前留意来车。',
    'Road vehicles can block or push the slime. Watch for traffic before crossing.',
  ],
  [
    '按 B 查看手账，在 F2 菜单中选择飞行或落地。飞行时空格上升、C 下降、Shift 加速、松开悬停，按滑翔可缓降。触屏按住升降按钮。裂隙上方请保持飞行。',
    'B opens the journal. Choose Fly or Land from the F2 menu. Space climbs, C descends, Shift boosts. Release to hover or choose Glide. Hold touch arrows for altitude. Stay airborne over gaps.',
  ],
  [
    '按 V 打开家园建造。点「家园选址」跟随方向前往空地，避开建筑、水边与锚点。放好田垄后退出建造，靠近按 F 选种。到岸边按 F 钓鱼。游泳时按住 C 下潜，松开上浮。',
    'V opens building. Find land marks a suggested plot. Avoid buildings, shores and gates. Place a bed, leave build mode and press F nearby to sow. Press F at the shore to fish. Hold C to dive and release to rise.',
  ],
  [
    '追踪家园选址，在推荐地块按 F 打开果园。可购买树苗并种在前方，成熟后靠近采摘。已设为跟随的伙伴会一起旅行。',
    'Track Find homestead and press F at the marked plot to open the orchard. Buy saplings and plant ahead of you. Harvest ripe fruit nearby. Companions set to follow travel with you.',
  ],
  [
    '观景和导览不会解锁地点，点结束返回。卡住时用 M 传回主锚。地图册可返回凝露岛。探索与收集均为可选，没有强制通关顺序。',
    'Views and tours do not unlock sites. End the view to resume. If stuck, use M to return to a gate. Return home from the atlas. Exploration and collecting are optional.',
  ],
];

export class Book {
  dialog = el(document.body, 'dialog', '', 'wa-book');
  v = 0;
  r?: Region;
  p?: Point;
  q = '';
  filter = '';
  help = false;
  standaloneHelp = false;
  private composing = false;
  private bodyEl?: HTMLElement;
  private filterBtns: { key: string; btn: HTMLButtonElement }[] = [];
  private clearBtn?: HTMLButtonElement;

  constructor(public a: WorldAtlas) {
    this.dialog.setAttribute('aria-label', '世界地图册');

    this.dialog.oncancel = (e) => {
      e.preventDefault();
      this.dismiss();
    };
  }

  open(help = false) {
    this.standaloneHelp = this.help = help;
    this.r = this.a.region;
    this.v = this.r?.n ?? 0;
    this.p = undefined;
    this.q = this.filter = '';
    this.a.lock(true);
    this.paint();
    if (!this.dialog.open) this.dialog.showModal();
  }

  close() {
    if(this.dialog.open){this.dialog.close();this.a.lock(false);}
    this.dialog.replaceChildren();
    this.bodyEl = undefined;
    this.filterBtns = [];
    this.clearBtn = undefined;
  }

  dismiss() {
    if (this.a.active || this.standaloneHelp) this.close();
    else this.a.openTravelMap();
  }

  private anchorStats(rs: Region[]) {
    let open = 0,
      total = 0;
    for (const r of rs) {
      for (const p of r.points) {
        if (p.kind === 'poi') continue;
        total++;
        if (this.a.unlocked(r, p)) open++;
      }
    }
    return { open, total };
  }

  private mark(r: Region, p: Point) {
    return p.kind === 'main' ? '✦' : p.kind === 'poi' ? '•' : this.a.unlocked(r, p) ? '◆' : '◇';
  }

  private kindLabel(r: Region, p: Point) {
    if (p.kind === 'main') return l('主锚 · 常开', 'Gate · Open');
    if (p.kind === 'poi') return l('风景点', 'Sight');
    return this.a.unlocked(r, p) ? l('支锚 · 已点亮', 'Beacon · Lit') : l('支锚 · 待点亮', 'Beacon · Dormant');
  }

  private select(r: Region, p?: Point) {
    this.r = r;
    this.v = r.n;
    this.p = p;
    this.q = this.filter = '';
    this.paint();
  }

  private syncToolbar() {
    for (const { key, btn } of this.filterBtns) {
      const on = !this.q && this.filter === key && !this.r && !this.v;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', String(on));
    }
    if (this.clearBtn) this.clearBtn.hidden = !this.q;
  }

  paint() {
    const d = this.dialog,
      a = this.a,
      s = a.data;
    d.replaceChildren();
    this.filterBtns = [];
    this.clearBtn = undefined;

    const totalStats = this.anchorStats(regions);
    const h = el(d, 'header');
    const titleBox = el(h, 'div', '', 'wa-title-box');
    el(titleBox, 'strong', l('世界地图册', 'World atlas'));
    const meta = el(titleBox, 'div', '', 'wa-total-pill');
    el(meta, 'span', `✦ ${totalStats.open} / ${totalStats.total}`);
    const meter = el(meta, 'i', '', 'wa-meter');
    const fill = el(meter, 'b');
    fill.style.width = `${Math.round((totalStats.open / Math.max(1, totalStats.total)) * 100)}%`;

    const hActions = el(h, 'div', '', 'wa-header-actions');
    if (!this.standaloneHelp)
      button(hActions, l('群岛与星球', 'Islands & planets'), () => a.openTravelMap(), 'wa-hbtn');
    button(
      hActions,
      this.help ? l('返回', 'Back') : l('F1 帮助', 'F1 Help'),
      () => {
        this.help = !this.help;
        this.paint();
      },
      'wa-hbtn',
    );
    if (a.active)
      button(
        hActions,
        l('返回凝露岛', 'Return home'),
        () => {
          this.close();
          a.home();
        },
        'wa-hbtn wa-home-btn',
      );
    button(hActions, '✕', () => this.dismiss(), 'wa-close-btn').setAttribute('aria-label', l('关闭', 'Close'));

    const m = el(d, 'main');
    if (this.help) {
      m.classList.add('wa-help-main');
      el(m, 'h2', l('云海圆盘旅行指南', 'Cloud disc travel guide'));
      const list = el(m, 'div', '', 'wa-help-list');
      const localSteps=[...(a.local?.shadows?.help()??[]),...(a.local?.ninth?.help() ?? a.local?.classic?.help() ?? a.local?.city?.help() ?? [])];
      const steps=a.heli?[...HELP_STEPS,...localSteps]:[...localSteps,...HELP_STEPS];
      steps.forEach(([zh, en], idx) => {
        const card = el(list, 'article', '', 'wa-help-card');
        el(card, 'span', String(idx + 1).padStart(2, '0'), 'wa-help-num');
        el(card, 'p', l(zh, en));
      });
      const foot = el(m, 'div', '', 'wa-help-foot');
      button(foot, l('关闭帮助', 'Close help'), () => this.close(), 'wa-go');
      return;
    }

    // Persistent toolbar so typing in search never destroys the input or interrupts IME composition.
    const bar = el(m, 'div', '', 'wa-bar');
    const searchWrap = el(bar, 'div', '', 'wa-search-wrap');
    el(searchWrap, 'span', '⌕', 'wa-search-icon');
    const input = el(searchWrap, 'input');
    input.type = 'search';
    input.placeholder = l('搜索五卷 · 地区、地标或城市', 'Search regions and landmarks');
    input.value = this.q;
    const clearBtn = button(
      searchWrap,
      '✕',
      () => {
        this.q = '';
        input.value = '';
        this.syncToolbar();
        this.paintBody();
        input.focus();
      },
      'wa-clear-btn',
    );
    clearBtn.setAttribute('aria-label', l('清空搜索', 'Clear search'));
    clearBtn.hidden = !this.q;
    this.clearBtn = clearBtn;

    input.addEventListener('compositionstart', () => (this.composing = true));
    input.addEventListener('compositionend', () => {
      this.composing = false;
      this.q = input.value;
      this.filter = '';
      this.syncToolbar();
      this.paintBody();
    });
    input.oninput = () => {
      this.q = input.value;
      if (this.composing) return;
      this.filter = '';
      this.syncToolbar();
      this.paintBody();
    };

    const filters = el(bar, 'div', '', 'wa-filters');
    const favCount = s.favorites.length;
    const recentCount = s.recent.length;
    const tabDefs: [string, string, number | null][] = [
      ['', l('全部分卷', 'Volumes'), null],
      ['favorites', l('收藏', 'Saved'), favCount || null],
      ['recent', l('最近', 'Recent'), recentCount || null],
      ['beacon', l('支锚', 'Beacons'), null],
      ['poi', l('景点', 'Sights'), null],
    ];
    for (const [k, title, count] of tabDefs) {
      const btn = button(
        filters,
        '',
        () => {
          this.filter = k;
          this.q = '';
          input.value = '';
          this.v = 0;
          this.r = this.p = undefined;
          this.syncToolbar();
          this.paintBody();
        },
        'wa-tab',
      );
      el(btn, 'span', title);
      if (count !== null) el(btn, 'em', String(count), 'wa-count');
      this.filterBtns.push({ key: k, btn });
    }

    this.bodyEl = el(m, 'div', '', 'wa-body');
    this.syncToolbar();
    this.paintBody();
  }

  private paintBody() {
    const body = this.bodyEl;
    if (!body) return;
    body.replaceChildren();
    const a = this.a,
      s = a.data;

    // Search / filter results list
    if (this.q.trim() || this.filter) {
      const f = this.filter,
        keys = f === 'recent' ? s.recent : f === 'favorites' ? s.favorites : null,
        needle = this.q.trim().toLowerCase();
      const rows = volumes.flatMap(volume => volume.regions)
        .flatMap((r) => r.points.map((p) => ({ r, p, k: id(r, p) })))
        .filter(
          ({ r, p, k }) =>
            (keys ? keys.includes(k) : !f || p.kind === f) &&
            (!needle || [r.zh, r.en, p.zh, p.en, k].join(' ').toLowerCase().includes(needle)),
        );
      if (keys) rows.sort((x, y) => keys.indexOf(x.k) - keys.indexOf(y.k));

      const head = el(body, 'div', '', 'wa-section-head');
      const heading = this.q.trim()
        ? l(`搜索结果 · ${rows.length} 处`, `Results · ${rows.length}`)
        : f === 'favorites'
          ? l(`已收藏地点 · ${rows.length}`, `Saved places · ${rows.length}`)
          : f === 'recent'
            ? l(`最近抵达 · ${rows.length}`, `Recent places · ${rows.length}`)
            : f === 'beacon'
              ? l(`全部支锚 · ${rows.length}`, `All beacons · ${rows.length}`)
              : l(`全部景点 · ${rows.length}`, `All sights · ${rows.length}`);
      el(head, 'h2', heading);

      const list = el(body, 'div', '', 'wa-list wa-list--wide');
      for (const { r, p } of rows) {
        const mark = this.mark(r, p);
        const btn = button(list, '', () => this.select(r, p), 'wa-place-row');
        el(btn, 'span', mark, `wa-mark wa-mark--${p.kind}${p.kind === 'beacon' && a.unlocked(r, p) ? ' is-lit' : ''}`);
        const text = el(btn, 'span', '', 'wa-place-text');
        el(text, 'b', name(p));
        el(text, 'small', `${l('卷', 'Vol.')}0${shelfNumber(r.n)} · ${name(r)}`);
        el(btn, 'span', this.kindLabel(r, p), 'wa-place-badge');
      }
      if (!rows.length) {
        const empty = el(body, 'div', '', 'wa-empty');
        el(empty, 'p', l('暂无匹配的地点', 'No matching places yet'));
      }
      return;
    }

    const v = volumes.find((vol) => vol.n === this.v),
      r = this.r;

    // Volume overview (5 discs)
    if (!v) {
      const head = el(body, 'div', '', 'wa-section-head');
      el(head, 'h2', l('云海圆盘系列', 'Cloud discs'));
      el(
        head,
        'small',
        l('五卷 · 四十处风光地区 · 选择分卷展开浏览', '5 volumes · 40 regions · pick a volume to explore'),
      );
      const grid = el(body, 'div', '', 'wa-grid wa-grid--volumes');
      for (const vol of volumes) {
        const stats = this.anchorStats(vol.regions);
        const pct = Math.round((stats.open / Math.max(1, stats.total)) * 100);
        const here = a.active && a.region?.n === vol.n;
        const card = button(
          grid,
          '',
          () => {
            this.v = vol.n;
            this.paintBody();
            this.syncToolbar();
          },
          'wa-card wa-card--vol' + (here ? ' is-here' : ''),
        );
        const thumb = el(card, 'div', '', 'wa-thumb');
        const img = el(thumb, 'img');
        img.alt = name(vol);
        img.src = `./atlas-art/${vol.n}-disc.webp`;
        img.onerror = () => (img.hidden = true);
        el(thumb, 'span', `VOL 0${shelfNumber(vol.n)}`, 'wa-vol-tag');
        el(thumb, 'span', `✦ ${stats.open} / ${stats.total}`, 'wa-stat-tag');
        if (here) el(thumb, 'span', l('当前所在', 'Here'), 'wa-here-tag');

        const info = el(card, 'div', '', 'wa-card-body');
        el(info, 'b', `0${shelfNumber(vol.n)}  ${name(vol)}`);
        const previewNames = vol.regions.map((reg) => name(reg)).join(' · ');
        el(info, 'span', previewNames, 'wa-region-strip');
        const barWrap = el(info, 'div', '', 'wa-card-foot');
        el(barWrap, 'small', `${l('已开放', 'Open')} ${stats.open} / ${stats.total}`);
        const prog = el(barWrap, 'i', '', 'wa-meter');
        const pf = el(prog, 'b');
        pf.style.width = `${pct}%`;
      }
      return;
    }

    // Region grid inside a volume (8 regions)
    if (!r) {
      const nav = el(body, 'div', '', 'wa-crumb');
      button(
        nav,
        '‹ ' + l('全部分卷', 'All volumes'),
        () => {
          this.v = 0;
          this.paintBody();
          this.syncToolbar();
        },
        'wa-back-btn',
      );
      const stats = this.anchorStats(v.regions);
      el(nav, 'h2', `0${shelfNumber(v.n)} · ${name(v)}`);
      el(nav, 'span', `${l('已开放', 'Open')} ${stats.open} / ${stats.total}`, 'wa-crumb-stat');
      const switcher = el(nav, 'div', '', 'wa-vol-switch');
      for (const vol of volumes) {
        button(
          switcher,
          `0${shelfNumber(vol.n)}`,
          () => {
            this.v = vol.n;
            this.paintBody();
          },
          'wa-vol-pill' + (vol.n === v.n ? ' on' : ''),
        ).title = name(vol);
      }

      const grid = el(body, 'div', '', 'wa-grid wa-grid--regions');
      for (const reg of v.regions) {
        const rs = this.anchorStats([reg]);
        const seenCount = reg.points.filter((q) => s.seen.includes(id(reg, q))).length;
        const here = a.active && a.region?.id === reg.id;
        const tile = el(grid, 'div', '', 'wa-city-tile');
        const card = button(
          tile,
          '',
          () => this.select(reg),
          'wa-card wa-card--reg' + (here ? ' is-here' : ''),
        );
        button(tile, l('前往主锚', 'Travel to gate'), () => void a.go(reg, reg.points[0]), 'wa-direct');
        const thumb = el(card, 'div', '', 'wa-thumb');
        const img = el(thumb, 'img');
        img.alt = name(reg);
        img.src = `./atlas-art/${reg.n}-${reg.i}.webp`;
        img.onerror = () => (img.hidden = true);
        el(thumb, 'span', `✦ ${rs.open}/${rs.total}`, 'wa-stat-tag');
        if (here) el(thumb, 'span', l('当前所在', 'Here'), 'wa-here-tag');

        const info = el(card, 'div', '', 'wa-card-body');
        el(info, 'b', name(reg));
        const foot = el(info, 'div', '', 'wa-card-foot');
        const dots = el(foot, 'span', '', 'wa-anchor-dots');
        for (const pt of reg.points) {
          if (pt.kind === 'poi') continue;
          const dot = el(dots, 'i');
          dot.className =
            pt.kind === 'main' ? 'is-main' : a.unlocked(reg, pt) ? 'is-lit' : 'is-dormant';
          dot.title = name(pt);
        }
        el(foot, 'small', `${l('发现', 'Seen')} ${seenCount}/${reg.points.length}`);
      }
      return;
    }

    // Region detail view (split map + postcard & place list)
    const regStats = this.anchorStats([r]);
    const nav = el(body, 'div', '', 'wa-crumb');
    button(
      nav,
      '‹ ' + name(v),
      () => {
        this.r = this.p = undefined;
        this.paintBody();
      },
      'wa-back-btn',
    );
    el(nav, 'h2', name(r));
    el(nav, 'span', `${l('已开放', 'Open')} ${regStats.open} / ${regStats.total}`, 'wa-crumb-stat');
    if (a.active && a.region === r) el(nav, 'span', l('当前所在', 'Current region'), 'wa-here-pill');

    const t = a.terrains.get(r.id),
      pos = a.region === r ? a.s.position : undefined,
      p = this.p ?? r.points[0],
      k = id(r, p);

    const split = el(body, 'div', '', 'wa-split');

    // Left: interactive high-DPI sector map
    const left = el(split, 'section', '', 'wa-map-pane');
    const canvasWrap = el(left, 'div', '', 'wa-canvas-wrap');
    const c = el(canvasWrap, 'canvas');
    const tip = el(canvasWrap, 'div', '', 'wa-map-tip');
    tip.hidden = true;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const drawSize = Math.round(460 * dpr);
    c.width = c.height = drawSize;
    let hoveredKey = '';
    const area=r.id.split('/').pop()!,cast=areaCast(area);
    const remote=(workRoutes[area]?.stations??[]).flatMap((pos,i)=>{
      if(!pos||!cast.length)return [];
      const art=activity(cast[i%cast.length]);
      return [{key:'local-work-'+area+'-'+i+'-1',x:pos[0],z:pos[2],label:l(art.title[0],art.title[1]),known:false,work:true}];
    });
    const markers=a.region===r?[...(a.local?.residents.markers()??[]),...(a.local?.goods.markers()??[]),...(a.local?.workshops.markers()??[]),...(a.local?.ninth?.markers()??[]),...a.game.wild.atlasMarkers()]:remote;
    const paths=markers.map(m=>({...m,trail:'work' in m&&a.tracked.endsWith('/'+m.key)?a.local?.workshops.trail(m.key):undefined}));
    const draw=()=>chart(c,r,t,pos,s.lit,(a.tracked.startsWith(r.id+'/guest-')||a.tracked.startsWith(r.id+'/local-'))?a.tracked:k,false,hoveredKey,paths);
    let hits: ChartHit[] = draw();

    const hitAt = (e: MouseEvent) => {
      const rect = c.getBoundingClientRect();
      const x = ((e.clientX - rect.left) * drawSize) / Math.max(1, rect.width);
      const y = ((e.clientY - rect.top) * drawSize) / Math.max(1, rect.height);
      let best: ChartHit | undefined;
      let bestD = Infinity;
      for (const h of hits) {
        const dist = Math.hypot(h.x - x, h.y - y);
        if (dist < bestD) {
          bestD = dist;
          best = h;
        }
      }
      return { best, bestD, rect };
    };

    c.onmousemove = (e) => {
      const { best, bestD, rect } = hitAt(e);
      const threshold = 26 * dpr;
      const nextKey = best && bestD <= threshold ? r.id+'/'+best.key : '';
      if (nextKey !== hoveredKey) {
        hoveredKey = nextKey;
        hits = draw();
      }
      if (best && bestD <= threshold) {
        tip.hidden = false;
        tip.textContent = best.label;
        tip.style.left = `${Math.max(12, Math.min(rect.width - 12, (best.x / drawSize) * rect.width))}px`;
        tip.style.top = `${Math.max(12, (best.y / drawSize) * rect.height - 14)}px`;
        c.style.cursor = 'pointer';
      } else {
        tip.hidden = true;
        c.style.cursor = 'crosshair';
      }
    };
    c.onmouseleave = () => {
      tip.hidden = true;
      if (hoveredKey) {
        hoveredKey = '';
        hits = draw();
      }
    };
    c.onclick = (e) => {
      const { best,bestD } = hitAt(e);
      if (!best) return;
      if(best.key.startsWith('guest-')||best.key.startsWith('local-')){
        if(bestD<=26*dpr){const key=r.id+'/'+best.key;a.tracked=a.tracked===key?'':key;this.close();}
        return;
      }
      this.select(
        r,
        r.points.find((q) => q.key === best.key),
      );
    };

    const legend = el(left, 'div', '', 'wa-legend');
    const items: [string, string][] = [
      ['main', l('主锚', 'Gate')],
      ['lit', l('已亮支锚', 'Lit')],
      ['dormant', l('未亮支锚', 'Dormant')],
      ['poi', l('景点', 'Sight')],
    ];
    if (pos) items.push(['player', l('当前位置', 'You')]);
    if (t) items.push(['home', l('家园', 'Home')]);
    for (const [cls, label] of items) {
      const it = el(legend, 'span', '', 'wa-leg-item');
      el(it, 'i', '', `wa-leg-dot wa-leg--${cls}`);
      el(it, 'span', label);
    }
    el(
      left,
      'small',
      t
        ? l('点击地图或右侧列表选择目标', 'Click the map or list to select a destination')
        : l('地点示意图 · 抵达后显示地形和水域', 'Site outline · terrain and water appear on arrival'),
      'wa-map-note',
    );

    // Right: full 16:10 landmark postcard + selected place actions + grouped place list
    const right = el(split, 'section', '', 'wa-detail-pane');
    if(a.region===r)a.local?.shadows?.map.mount(right);
    const wildId=r.id.split('/').pop() as import('../../invasion/book').Boss;
    const localWild=a.region===r&&a.game.wild.atlasMarkers().length>0;
    const alert=localWild?button(right,a.game.wild.title(wildId),()=>{a.tracked=r.id+'/wild';this.close()},'wa-tab'):el(right,'small',a.game.wild.title(wildId));
    const portrait=document.createElement('img');
    portrait.src='/models/invasion/'+a.game.wild.currentBoss(wildId)+'.webp';portrait.width=portrait.height=32;portrait.alt='';portrait.style.verticalAlign='middle';alert.prepend(portrait);
    if(a.region===r && a.local?.ninth){
      const n=a.local.ninth,box=el(right,'section','','wa-filters');
      for(const [j,title] of [[0,l('♪ 前往现场','♪ Go to story')],[1,l('♫ 前往唱片亭','♫ Go to booth')],[6,l('前往隐藏街区','Go to backstreet')]] as const)
        button(box,title,()=>{this.close();n.travel(j)},'wa-tab').dataset.ninthGo=String(j);
      const walking=a.tracked===n.walk.key;
      button(box,'◉ '+(walking?l('暂停采音环线','Pause walk'):l('采音环线','Sound walk'))+' '+n.walk.progress,()=>{
        if(!walking)n.walk.start();a.tracked=walking?'':n.walk.key;this.close();
      },'wa-tab');
      for(const m of n.markers().filter(m=>m.key!=='local-nine-walk')){
        const key=r.id+'/'+m.key;
        button(box,(a.tracked===key?'◎ ':m.known?'✓ ':m.symbol+' ')+m.label,()=>{a.tracked=a.tracked===key?'':key;this.close()},'wa-tab');
      }
    }
    if(a.region===r && a.local?.residents.entries.length){
      const guests=a.local.residents,box=el(right,'section','','wa-filters');
      for(const marker of guests.markers()){
        const key=r.id+'/'+marker.key;
        button(box,(a.tracked===key?'◎ ':marker.known?'✓ ':'? ')+marker.label,()=>{
          a.tracked=a.tracked===key?'':key;this.close();
        },'wa-tab');
      }
    }
    if(a.region===r && a.local){
      const box=el(right,'section','','wa-filters');
      for(const m of a.local.workshops.markers()){
        const key=r.id+'/'+m.key;button(box,'⚒ '+m.label,()=>{a.tracked=a.tracked===key?'':key;this.close();},'wa-tab');
      }
      for(const m of a.local.goods.markers()){
        const key=r.id+'/'+m.key;
        button(box,(a.tracked===key?'◎ ':m.ready?'◆ ':'◇ ')+m.label,()=>{a.tracked=a.tracked===key?'':key;this.close();},'wa-tab');
      }
    }
    const hero = el(right, 'div', '', 'wa-hero');
    const preview = el(hero, 'img');
    preview.src = `./atlas-art/${r.n}-${r.i}.webp`;
    preview.alt = name(r);
    preview.title = name(r);
    preview.onerror = () => (hero.hidden = true);
    const heroCap = el(hero, 'div', '', 'wa-hero-cap');
    el(heroCap, 'span', `${l('卷', 'Vol.')}0${shelfNumber(r.n)} · ${name(r)}`);
    el(
      heroCap,
      'small',
      `${l('已发现', 'Discovered')} ${r.points.filter((q) => s.seen.includes(id(r, q))).length} / ${r.points.length}`,
    );

    const focus = el(right, 'div', '', 'wa-focus');
    const focusHead = el(focus, 'div', '', 'wa-focus-head');
    el(
      focusHead,
      'span',
      this.mark(r, p),
      `wa-mark wa-mark--${p.kind}${p.kind === 'beacon' && a.unlocked(r, p) ? ' is-lit' : ''}`,
    );
    const focusTitle = el(focusHead, 'div', '', 'wa-focus-title');
    el(focusTitle, 'h3', name(p));
    const subParts = [this.kindLabel(r, p)];
    const loc = t?.sites.find((q) => q.p === p) ?? p;
    if (pos) subParts.push(`${Math.round(Math.hypot(pos[0] - loc.x, pos[2] - loc.z))} m`);
    el(focusTitle, 'small', subParts.join('  ·  '));

    const actions = el(focus, 'div', '', 'wa-actions');
    if (p.kind !== 'poi' || a.unlocked(r,p)) {
      const ok = a.unlocked(r, p);
      button(
        actions,
        ok ? l('传送至此', 'Travel here') : l('落地靠近后点亮', 'Land nearby to unlock'),
        () => {
          this.close();
          void a.go(r, p);
        },
        'wa-go',
      ).disabled = !ok;
    }
    button(
      actions,
      l('追踪', 'Track'),
      () => {
        a.tracked = k;
        this.close();
        if (!pos) void a.go(r, r.points[0]);
      },
      'wa-act-btn',
    );
    button(
      actions,
      s.favorites.includes(k) ? '★' : '☆',
      () => {
        s.favorites = s.favorites.includes(k) ? s.favorites.filter((x) => x !== k) : [k, ...s.favorites];
        a.save.write();
        this.paint();
      },
      'wa-fav-btn' + (s.favorites.includes(k) ? ' on' : ''),
    ).title = l('收藏地点', 'Save place');
    if (pos && !a.stage.spectate && !a.game.forms.busy)
      button(
        actions,
        l('返回安全位置', 'Recover footing'),
        () => {
          this.close();
          a.rescue();
        },
        'wa-act-btn',
      );

    const list = el(right, 'div', '', 'wa-list');
    for (const q of r.points) {
      const m = this.mark(r, q);
      const qk = id(r, q);
      const btn = button(list, '', () => this.select(r, q), 'wa-place-row' + (q === p ? ' on' : ''));
      el(btn, 'span', m, `wa-mark wa-mark--${q.kind}${q.kind === 'beacon' && a.unlocked(r, q) ? ' is-lit' : ''}`);
      el(btn, 'span', name(q), 'wa-place-name');
      if (s.favorites.includes(qk)) el(btn, 'span', '★', 'wa-row-star');
    }
  }
}
