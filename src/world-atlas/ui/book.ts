import { volumes, regions, id, name, tr as l, type Region, type Point } from '../core/catalog';
import type { WorldAtlas } from '../travel/atlas';
import { chart } from './chart';
import './atlas.css';
export const el = <K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K, text = '', cls = '') => {
  const e = document.createElement(tag);
  e.textContent = text;
  e.className = cls;
  parent.append(e);
  return e;
};
export function button(p: HTMLElement, text: string, f: () => void, cls = '') {
  const b = el(p, 'button', text, cls);
  b.onclick = f;
  return b;
}
export class Book {
  dialog = el(document.body, 'dialog', '', 'wa-book');
  v = 0;
  r?: Region;
  p?: Point;
  q = '';
  filter = '';
  help = false;
  constructor(public a: WorldAtlas) {
    this.dialog.onclose = () => a.lock(false);
    this.dialog.oncancel = (e) => {
      e.preventDefault();
      this.close();
    };
  }
  open(help = false) {
    this.help = help;
    this.r = this.a.region;
    this.v = this.r?.n ?? 0;
    this.p = undefined;
    this.q = this.filter = '';
    this.a.lock(true);
    this.paint();
    if (!this.dialog.open) this.dialog.showModal();
  }
  close() {
    this.dialog.close();
    this.dialog.replaceChildren();
  }
  paint() {
    const d = this.dialog,
      a = this.a,
      s = a.data;
    d.replaceChildren();
    const h = el(d, 'header');
    el(h, 'strong', l('世界地图册', 'World atlas'));
    button(h, this.help ? l('返回', 'Back') : l('F1 帮助', 'F1 Help'), () => {
      this.help = !this.help;
      this.paint();
    });
    if (a.active)
      button(h, l('返回凝露岛', 'Return home'), () => {
        this.close();
        a.home();
      });
    button(h, '✕', () => this.close());
    const m = el(d, 'main');
    if (this.help) {
      el(m, 'h2', l('云海圆盘旅行指南', 'Cloud disc travel guide'));
      for (const line of [
        l(
          '从 M 地图选择世界地图册、分卷和地区。金色主锚全部开放。点地点后可传送、收藏或追踪。',
          'Open M → World atlas, choose a volume and region. All gold gates are open. Select a place to travel, save or track it.',
        ),
        l(
          '深色菱形是未点亮支锚。沿方向提示移动，在晶体旁落地，亮起后即可跨卷传送。白点为普通景点。',
          'Dark diamonds are dormant beacons. Follow the bearing and land beside the crystal to unlock travel. White dots are sights.',
        ),
        l(
          'WASD 移动，鼠标转向，空格跳跃，C 摊开，G 发射分身，X 回收。触屏使用原有摇杆和动作按钮。',
          'Move with WASD, turn with the mouse, Space to jump, C to spread, G to split and X to recall. Touch uses the movement pad and action buttons.',
        ),
        l(
          '按 B 或点飞行起降。飞行时空格上升、C 下降、Shift 加速、松开悬停，按滑翔可缓降。触屏按住升降按钮。裂隙上方请保持飞行。',
          'B or Flight toggles flight. Space climbs, C descends, Shift boosts. Release to hover or choose Glide. Hold touch arrows for altitude. Stay airborne over gaps.',
        ),
        l(
          '按 V 打开家园建造。点「家园选址」跟随方向前往空地，避开建筑、水边与锚点。放好田垄后退出建造，靠近按 F 选种。岸边可钓鱼，空旷处可对练。游泳时按住 C 下潜，松开上浮。',
          'V opens building. Find land marks a suggested plot. Avoid buildings, shores and gates. Place a bed, leave build mode and press F nearby to sow. Fish at the shore or spar on open ground. Hold C to dive and release to rise.',
        ),
        l(
          '果园可购买树苗并种在前方，成熟后靠近采摘。已设为跟随的伙伴会一起旅行。',
          'Buy saplings in Orchard and plant ahead of you. Harvest ripe fruit nearby. Companions set to follow travel with you.',
        ),
        l(
          '观景和导览不会解锁地点，点结束返回。卡住时用 M 传回主锚。地图册可返回凝露岛。探索与收集均为可选，没有强制通关顺序。',
          'Views and tours do not unlock sites. End the view to resume. If stuck, use M to return to a gate. Return home from the atlas. Exploration and collecting are optional.',
        ),
      ])
        el(m, 'p', line);
      button(m, l('关闭帮助', 'Close help'), () => this.close());
      return;
    }
    const row = el(m, 'div', '', 'wa-row'),
      input = el(row, 'input');
    input.placeholder = l('搜索五卷 · 地区、地标或城市', 'Search regions and landmarks');
    input.value = this.q;
    input.oninput = () => {
      this.q = input.value;
      this.filter = '';
      this.paint();
      const next = d.querySelector('input')!;
      next.focus();
      next.setSelectionRange(next.value.length, next.value.length);
    };
    for (const [k, title] of [
      ['', l('全部分卷', 'Volumes')],
      ['favorites', l('收藏', 'Saved')],
      ['recent', l('最近', 'Recent')],
      ['beacon', l('支锚', 'Beacons')],
      ['poi', l('景点', 'Sights')],
    ])
      button(
        row,
        title,
        () => {
          this.filter = k;
          this.q = '';
          this.v = 0;
          this.r = this.p = undefined;
          this.paint();
        },
        this.filter === k && !this.r && !this.v ? 'on' : '',
      );
    const select = (r: Region, p?: Point) => {
      this.r = r;
      this.v = r.n;
      this.p = p;
      this.q = this.filter = '';
      this.paint();
    };
    const mark = (r: Region, p: Point) =>
      p.kind === 'main' ? '✦' : p.kind === 'poi' ? '•' : a.unlocked(r, p) ? '◆' : '◇';
    if (this.q || this.filter) {
      const list = el(m, 'div', '', 'wa-list'),
        f = this.filter,
        keys = f === 'recent' ? s.recent : f === 'favorites' ? s.favorites : null;
      const rows = regions
        .flatMap((r) => r.points.map((p) => ({ r, p, k: id(r, p) })))
        .filter(
          ({ r, p, k }) =>
            (keys ? keys.includes(k) : !f || p.kind === f) &&
            [r.zh, r.en, p.zh, p.en, k].join(' ').toLowerCase().includes(this.q.trim().toLowerCase()),
        );
      if (keys) rows.sort((a, b) => keys.indexOf(a.k) - keys.indexOf(b.k));
      for (const { r, p } of rows)
        button(list, mark(r, p) + '  ' + name(r) + '  /  ' + name(p), () => select(r, p));
      if (!rows.length) el(list, 'p', l('暂无地点', 'No places yet'));
      return;
    }
    const v = volumes.find((v) => v.n === this.v),
      r = this.r;
    const progress = (rs: Region[]) => {
      const all = rs.flatMap((r) => r.points.filter((p) => p.kind !== 'poi').map((p) => a.unlocked(r, p)));
      return l('已开放', 'Open') + ' ' + all.filter(Boolean).length + ' / ' + all.length;
    };
    if (!v || !r) {
      el(m, 'h2', v ? name(v) : l('云海圆盘系列', 'Cloud discs'));
      const grid = el(m, 'div', '', 'wa-grid');
      for (const item of v ? v.regions : volumes) {
        const region = 'id' in item ? item : undefined;
        const b = button(
          grid,
          '',
          () => {
            if (region) select(region);
            else {
              this.v = item.n;
              this.paint();
            }
          },
          'wa-card',
        );
        const img = el(b, 'img');
        img.alt = '';
        img.src = './atlas-art/' + item.n + '-' + (region?.i ?? 'disc') + '.webp';
        img.onerror = () => (img.hidden = true);
        el(b, 'b', (region ? '' : '0' + item.n + '   ') + name(item));
        el(b, 'small', progress(region ? [region] : volumes[item.n - 1].regions));
      }
      return;
    }
    const nav = el(m, 'div', '', 'wa-row');
    button(nav, '‹ ' + name(v), () => {
      this.r = this.p = undefined;
      this.paint();
    });
    el(nav, 'b', name(r) + '   ·   ' + progress([r]));
    const t = a.terrains.get(r.id),
      pos = a.region === r ? a.s.position : undefined,
      p = this.p ?? r.points[0],
      k = id(r, p);
    const split = el(m, 'div', '', 'wa-split'),
      left = el(split, 'section'),
      c = el(left, 'canvas');
    c.width = c.height = 460;
    const hits = chart(c, r, t, pos, s.lit, k);
    c.onclick = (e) => {
      const x = (e.offsetX * 460) / c.clientWidth,
        y = (e.offsetY * 460) / c.clientHeight,
        hit = hits.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
      select(
        r,
        r.points.find((p) => p.key === hit.key),
      );
    };
    el(
      left,
      'small',
      t
        ? l('红点为当前位置，橙色为家园。', 'Red marks you, orange marks your home.')
        : l('地点示意图 · 抵达后显示地形和水域', 'Site outline · terrain and water appear on arrival'),
    );
    const right = el(split, 'section');
    el(right, 'h2', mark(r, p) + ' ' + name(p));
    const preview = el(right, 'img');
    preview.src = './atlas-art/' + r.n + '-' + r.i + '.webp';
    preview.alt = name(r);
    preview.style.cssText = 'width:100%;height:115px;object-fit:cover;border-radius:10px';
    preview.title = name(r);
    const loc = t?.sites.find((q) => q.p === p) ?? p;
    if (pos) el(right, 'p', Math.round(Math.hypot(pos[0] - loc.x, pos[2] - loc.z)) + ' m');
    el(
      right,
      'small',
      l('已发现 ', 'Discovered ') +
        r.points.filter((q) => s.seen.includes(id(r, q))).length +
        ' / ' +
        r.points.length,
    );
    const actions = el(right, 'div', '', 'wa-row');
    if (p.kind !== 'poi') {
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
    button(actions, s.favorites.includes(k) ? '★' : '☆', () => {
      s.favorites = s.favorites.includes(k) ? s.favorites.filter((x) => x !== k) : [k, ...s.favorites];
      a.save.write();
      this.paint();
    });
    if (pos && !a.stage.spectate && !a.game.forms.busy)
      button(actions, l('返回安全位置', 'Recover footing'), () => {
        this.close();
        a.rescue();
      });
    button(actions, l('追踪', 'Track'), () => {
      a.tracked = k;
      this.close();
      if (!pos) void a.go(r, r.points[0]);
    });
    const list = el(right, 'div', '', 'wa-list');
    for (const q of r.points) button(list, mark(r, q) + '  ' + name(q), () => select(r, q), q === p ? 'on' : '');
  }
}
