import * as T from 'three';
import { L, tx, onLocale } from '../../i18n/locale';
import type { LifeData } from '../../life/state';
import {
  houseDefault,
  sampleDesign,
  minimum,
  layout,
  normalize,
  variant,
  ranges,
  quote,
  reconcile,
  clamp,
  fits,
  type HouseData,
  type HouseDesign,
} from './design';
import { furnishings } from './furniture';
import { houseVisual } from './visual';
const tr = (a: string, b: string) => tx(L(a, b));
type Host = {
  life: LifeData;
  scene: T.Object3D;
  camera: T.Camera;
  point: T.Vector3;
  orientation: (p: T.Vector3) => T.Quaternion;
  frame: (p: T.Vector3, height: number, span: number) => void;
  mask?: (p: T.Vector3, d: HouseDesign, yaw: number) => void;
  ground: (p: T.Vector3) => T.Vector3;
  save: () => void;
  close: () => void;
  initial?: HouseData;
  initialYaw?: number;
  source?: { house: HouseData; yaw: number; paid: number; node: T.Object3D };
  apply: (data: HouseData, p: T.Vector3, yaw: number, paid: number, commit: boolean) => string;
};
let active: Workshop | undefined;
if (typeof window !== 'undefined')
  window.addEventListener(
    'keydown',
    (e) => {
      if (!active) return;
      const input = (e.target as HTMLElement)?.matches?.('input,select');
      if (
        input ||
        ['F1', 'Escape', 'KeyV', 'KeyQ', 'KeyE', 'KeyR', 'Delete', 'Backspace', 'KeyZ', 'KeyY'].includes(e.code)
      ) {
        e.stopImmediatePropagation();
        if (input && !['F1', 'Escape'].includes(e.code)) {
          if (e.code === 'Enter') (e.target as HTMLElement).blur();
          return;
        }
        e.preventDefault();
        if (e.repeat) return;
        if (e.code === 'F1') active.help();
        if (e.code === 'Escape' || e.code === 'KeyV') active.back();
        if (e.code === 'KeyQ' || e.code === 'KeyE') active.rotate(e.code === 'KeyQ' ? 1 : -1);
      }
    },
    true,
  );
const sty = () =>
  tr(
    '江南徽派|北欧木屋|欧式石堡|现代玻璃宅|地中海别墅|奇幻树屋',
    'Jiangnan|Nordic|Castle|Modern|Mediterranean|Tree house',
  ).split('|');
const button = (action: string, label: string, on = false) =>
  '<button type="button" data-op="' + action + '" class="' + (on ? 'chosen' : '') + '">' + label + '</button>';
const tico = () => tr('尺寸|构件|装修|蓝图', 'Plan|Style|Rooms|Plans').split('|');
export class Workshop {
  private panel = document.createElement('section');
  private dialog = document.createElement('dialog');
  private root = new T.Group();
  private preview?: ReturnType<typeof houseVisual>;
  private data: HouseData;
  private yaw: number;
  private pos: T.Vector3;
  private tab = 0;
  private floor = 0;
  private focus = -1;
  private note = '';
  private start?: { p: T.Vector3; pos: T.Vector3; d: HouseDesign; handle: string; dy: number };
  private handles = new T.Group();
  private mesh = new T.BoxGeometry();
  private marker = new T.MeshBasicMaterial({
    color: 0xffcb60,
    depthTest: false,
    depthWrite: false,
    transparent: true,
  });
  private block = new T.Mesh(
    this.mesh,
    new T.MeshBasicMaterial({ color: 0x6fcab0, transparent: true, opacity: 0.57, depthWrite: false }),
  );
  private off: () => void;
  private drawing: boolean;
  constructor(private host: Host) {
    active?.close();
    active = this;
    this.data = structuredClone(host.source?.house ?? host.initial ?? { design: houseDefault(), items: [] });
    this.pos = host.source ? host.point.clone() : host.ground(host.point.clone());
    this.yaw = host.source?.yaw ?? host.initialYaw ?? 0;
    this.drawing = !host.source;
    if (host.source) host.source.node.visible = false;
    host.scene.add(this.root);
    this.root.add(this.handles, this.block);
    this.panel.dataset.i18nSkip = '';
    this.panel.className = 'house-workshop';
    this.dialog.className = 'house-guide';
    document.getElementById('build-ui')!.append(this.panel);
    document.body.append(this.dialog);
    this.panel.onclick = (e) => {
      const op = (e.target as HTMLElement).closest('button')?.dataset.op;
      if (op) this.action(op);
    };
    this.dialog.onclick = (e) => {
      if ((e.target as HTMLElement).closest('button')) this.dialog.close();
    };
    this.panel.onchange = (e) => this.change(e.target as HTMLInputElement);
    this.off = onLocale(() => this.refresh());
    this.refresh();
  }
  private get d() {
    return this.data.design;
  }
  private get paid() {
    const s = this.host.source;
    return quote(this.data, !!this.host.life.home?.creative, s?.house, s?.paid);
  }
  private issue(commit = false) {
    const m = minimum(this.d);
    if (m.bad) return tr('本户型至少需要 ', 'Minimum size ') + m.width + ' × ' + m.depth + ' m';
    if (this.paid - (this.host.source?.paid ?? 0) > this.host.life.coins)
      return tr('贝壳不足', 'Not enough shells');
    return this.host.apply(this.data, this.pos, this.yaw, this.paid, commit);
  }
  close() {
    if (active !== this) return;
    active = undefined;
    this.off();
    this.panel.remove();
    this.dialog.remove();
    this.preview?.dispose();
    this.root.removeFromParent();
    this.mesh.dispose();
    this.marker.dispose();
    this.block.material.dispose();
    if (this.host.source) this.host.source.node.visible = true;
    this.host.close();
  }
  back() {
    if (this.dialog.open) this.dialog.close();
    else this.close();
  }
  help() {
    if (this.dialog.open) {
      this.dialog.close();
      return;
    }
    this.dialog.innerHTML =
      '<h2>' +
      tr('自由建房', 'Design a home') +
      '</h2>' +
      [
        tr(
          '从 V 建造进入自由建房。拖出地基或轻点定位，双指平移缩放，右键拖动旋转视角。金色手柄调整长宽和层高，Q / E 或旋转按钮转向。',
          'Open Design a home in V. Drag a footprint or tap to place. Pan and zoom with two fingers. Right-drag to orbit. Gold handles resize walls and storey height. Use Q / E or rotate.',
        ),
        tr(
          '选择户型与楼层。红色提示需要更大的地基、平地或更多贝壳。星球上请远离脚下、岸边和陡坡。费用按楼面与家具计算，创造模式新增部分免费。',
          'Choose a plan and floors. Red warnings indicate size, terrain or funds. On planets stay clear of your character, water and steep slopes. Floors and furniture cost shells. New additions are free in creative mode.',
        ),
        tr(
          '构件页可混搭、换款。手动调整的数值会锁定，点锁可解除。装修页选楼层和家具，再点平面图放置。不能保留的家具会自动收纳，选择它后可重新摆放。蓝图页可保存设计、载入 36 栋样板，或在其他地区复用。',
          'Mix styles and roll variations. Manual edits lock that field. Tap its lock to release it. Under Rooms choose a floor and item, then tap the plan. Items that no longer fit go into storage. Select to place them again. Save a plan, try 36 examples or reuse a design in another district under Plans.',
        ),
        tr(
          '确认后扣费或退差价。选择编辑点住宅可改建或复制。退出建造后从正门走入，沿左后方折返楼梯上楼。多层错层户型可从顶层走到两侧露台。按 F1 返回原设计。',
          'Confirm to settle the difference. Select a home to remodel or copy. Exit build mode and walk through the front door. The switchback stairs are at the back left. In stepped homes the top floor opens onto wing terraces. F1 returns to your draft.',
        ),
      ]
        .map((t) => '<p>' + t + '</p>')
        .join('') +
      button('close', tr('返回设计', 'Back to design'));
    this.dialog.showModal();
  }
  rotate(sign: number) {
    this.yaw += (sign * Math.PI) / 12;
    this.refresh();
  }
  begin(p: T.Vector3, ray: T.Raycaster) {
    ray.layers.enableAll();
    this.handles.updateWorldMatrix(true, true);
    const handle = ray.intersectObjects(this.handles.children)[0]?.object.name ?? '';
    this.start = { p: p.clone(), pos: this.pos.clone(), d: { ...this.d }, handle, dy: 0 };
  }
  drag(p: T.Vector3, dy: number) {
    const s = this.start;
    if (!s) return;
    const delta = p.clone().sub(s.p).applyQuaternion(this.root.quaternion.clone().invert());
    const patch: Partial<HouseDesign> = {};
    if (s.handle === 'height') {
      s.dy += dy;
      patch.height = s.d.height - s.dy * 0.022;
    } else if (s.handle.startsWith('x')) patch.width = s.d.width + 2 * Number(s.handle.slice(1)) * delta.x;
    else if (s.handle.startsWith('z')) patch.depth = s.d.depth + 2 * Number(s.handle.slice(1)) * delta.z;
    else if (this.drawing) {
      this.pos = this.host.ground(p.clone().lerp(s.p, 0.5));
      patch.width = Math.abs(delta.x);
      patch.depth = Math.abs(delta.z);
    } else this.pos = this.host.ground(s.pos.clone().add(p.clone().sub(s.p)));
    this.data.design = normalize({ ...s.d, ...patch });
    this.refresh(true);
  }
  end(p: T.Vector3, moved: boolean) {
    if (!this.start) return;
    if (!moved && !this.start.handle) this.pos = this.host.ground(p.clone());
    if (this.start.handle === 'height' && !this.d.locks.includes('height')) this.d.locks.push('height');
    this.start = undefined;
    this.drawing = false;
    this.refresh();
  }
  cancel() {
    if (!this.start) return;
    this.pos = this.start.pos;
    this.data.design = this.start.d;
    this.start = undefined;
    this.refresh();
  }
  private change(t: HTMLInputElement) {
    const key = t.dataset.key as keyof HouseDesign;
    if (!key || t.value === '') return;
    const value = t.type === 'checkbox' ? t.checked : Number(t.value);
    if (key === 'seed') {
      const next = normalize({ ...this.d, seed: +value });
      this.data.design = variant(next, 'all', next.seed);
    } else if (key === 'style') {
      const v = houseDefault(+value),
        d = this.d;
      this.data.design = {
        ...v,
        width: d.width,
        depth: d.depth,
        height: d.height,
        floors: d.floors,
        wing: d.wing,
        shape: d.shape,
        seed: d.seed,
        locks: d.locks,
      };
      for (const k of d.locks) Object.assign(this.data.design, { [k]: d[k as keyof HouseDesign] });
    } else this.data.design = normalize({ ...this.d, [key]: value, locks: [...this.d.locks, key] });
    this.refresh();
  }
  private action(op: string) {
    const [k, id] = op.split('/'),
      index = Number(id),
      d = this.d,
      life = this.host.life;
    this.note = '';
    if (k === 'help') return this.help();
    if (k === 'frame') {
      this.host.frame(this.pos, d.floors * d.height, Math.max(d.width, d.depth, d.height * d.floors + 4));
      return;
    }
    if (k === 'close') return this.close();
    if (k === 'rotate') return this.rotate(1);
    if (k === 'draw') this.drawing = !this.drawing;
    if (k === 'tab') {
      this.tab = index;
      this.panel.querySelector('article')!.scrollTop = 0;
    }
    if (k === 'lock') d.locks = d.locks.includes(id) ? d.locks.filter((v) => v !== id) : [...d.locks, id];
    if (k === 'unlock') d.locks = [];
    if (k === 'roll') {
      for (let i = 1; i <= 24; i++) {
        const next = variant(d, id, (d.seed + i) % 2147483646 || 1);
        this.data.design = next;
        if (JSON.stringify({ ...d, seed: 0 }) !== JSON.stringify({ ...next, seed: 0 })) break;
      }
    }
    if (k === 'floor') this.floor = index;
    if (k === 'select') {
      this.focus = index;
      if (!this.data.items[index].stored) this.floor = this.data.items[index].floor;
    }
    if (k === 'store' && this.focus >= 0) this.data.items[this.focus].stored = true;
    if (k === 'turn' && this.focus >= 0) {
      const f = this.data.items[this.focus],
        prev = f.turn;
      f.turn = (prev + 1) % 4;
      if (!f.stored && !fits(layout(d), this.data.items, f)) {
        f.turn = prev;
        this.note = tr('请先移至空地', 'Move to free space first');
      }
    }
    if (k === 'add') {
      const t = { kind: id, turn: 0, x: 0, z: 0, floor: this.floor, stored: true };
      this.focus = this.data.items.push(t) - 1;
      this.note = tr('点平面图放置家具', 'Tap the floor plan');
    }
    if (k === 'sell' && this.focus >= 0) {
      this.data.items.splice(this.focus, 1);
      this.focus = -1;
    }
    if (k === 'sample') {
      this.data.design = sampleDesign(Math.floor(index / 6), index % 6);
      this.focus = -1;
      this.floor = 0;
      this.tab = 0;
      this.drawing = false;
      const next = this.d;
      this.host.frame(
        this.pos,
        next.height * next.floors,
        Math.max(next.width, next.depth, next.floors * next.height + 4),
      );
    }
    if (k === 'save' && !minimum(d).bad) {
      (life.housePlans ??= []).push(structuredClone(this.data));
      this.host.save();
      this.tab = 3;
    }
    if (k === 'load' && life.housePlans?.[index]) {
      this.data = structuredClone(life.housePlans[index]);
      this.focus = -1;
      this.tab = 0;
      this.drawing = false;
    }
    if (k === 'remove') {
      life.housePlans?.splice(index, 1);
      this.host.save();
    }
    if (k === 'confirm') {
      const reason = this.issue(true);
      if (!reason) return this.close();
      this.note = reason;
    }
    this.refresh();
  }
  updateCamera() {
    if (this.tab === 2) this.preview?.group.userData.showHouse(this.host.camera.position, undefined, this.floor);
  }
  private refresh(fast = false) {
    const d = this.d,
      s = this.host.source,
      m = minimum(d);
    this.floor = clamp(this.floor, 0, d.floors - 1);
    this.root.position.copy(this.pos);
    this.root.quaternion.copy(this.host.orientation(this.pos));
    this.root.rotateY(this.yaw);
    this.preview?.dispose();
    this.preview = undefined;
    this.handles.clear();
    const lite = fast || m.bad;
    this.block.visible = lite;
    this.block.scale.set(d.width, d.height * d.floors, d.depth);
    this.block.position.y = (d.height * d.floors) / 2;
    if (!fast) this.host.mask?.(this.pos, d, this.yaw);
    const plan = m.bad ? null : layout(d);
    if (!lite && plan) {
      reconcile(this.data, plan);
      this.preview = houseVisual(this.data);
      this.root.add(this.preview.group);
      this.preview.group.userData.showHouse(
        this.host.camera.position,
        undefined,
        this.tab === 2 ? this.floor : undefined,
      );
    }
    const handle = (name: string, x: number, y: number, z: number) => {
      const h = new T.Mesh(this.mesh, this.marker);
      h.scale.setScalar(0.43);
      h.name = name;
      h.position.set(x, y, z);
      h.renderOrder = 999;
      this.handles.add(h);
    };
    for (const a of [-1, 1]) {
      handle('x' + a, (a * d.width) / 2, 0.45, 0);
      handle('z' + a, 0, 0.45, (a * d.depth) / 2);
    }
    handle('height', 0, d.height * d.floors + 0.65, 0);
    const summary = d.width + ' × ' + d.depth + ' m · ' + (plan ? plan.area : '—') + ' m²';
    if (fast) {
      const t = this.panel.querySelector('output');
      if (t) t.textContent = summary;
      return;
    }
    const issue = this.issue(),
      diff = this.paid - (s?.paid ?? 0),
      scroll = this.panel.querySelector('article')?.scrollTop ?? 0;
    this.marker.color.setHex(issue ? 0xf49862 : 0xffcb60);
    const field = (key: keyof HouseDesign, name: string, opts?: string[]) => {
      const val = d[key],
        r = ranges[key] ?? [];
      const input = opts
        ? '<select data-key="' +
          key +
          '">' +
          opts
            .map((n, i) => '<option value="' + i + '" ' + (i === val ? 'selected' : '') + '>' + n + '</option>')
            .join('') +
          '</select>'
        : typeof val === 'boolean'
          ? '<input type="checkbox" data-key="' + key + '" ' + (val ? 'checked' : '') + '>'
          : '<input type="number" data-key="' +
            key +
            '" min="' +
            r[0] +
            '" max="' +
            r[1] +
            '" step="' +
            (r[2] ?? 0.1) +
            '" value="' +
            val +
            '">';
      return (
        '<label><span>' +
        name +
        '</span>' +
        input +
        '</label>' +
        (key === 'style' || key === 'seed'
          ? '<i></i>'
          : button('lock/' + key, d.locks.includes(key) ? '🔒' : '○', d.locks.includes(key)))
      );
    };
    const fields = (html: string) => '<div class="hw-fields">' + html + '</div>';
    let page = '';
    if (this.tab === 0)
      page =
        fields(
          field('style', tr('风格', 'Style'), sty()) +
            field(
              'shape',
              tr('户型', 'Plan'),
              tr(
                '矩形|左翼 L|右翼 L|双翼 U|回字庭院|错层',
                'Rectangle|Left L|Right L|U wings|Courtyard|Stepped',
              ).split('|'),
            ) +
            field('width', tr('面宽 m', 'Width m')) +
            field('depth', tr('进深 m', 'Depth m')) +
            field('floors', tr('楼层', 'Floors')) +
            field('height', tr('层高 m', 'Height m')) +
            field('wing', tr('侧翼宽 m', 'Wing m')) +
            field('partition', tr('隔墙 % · 0 关闭', 'Divider % · 0 off')) +
            field('passage', tr('内门位置 %', 'Passage %')),
        ) + button('roll/yard', tr('换庭院', 'New yard'));
    if (this.tab === 1)
      page =
        button('roll/roof', tr('换屋顶', 'New roof')) +
        button('roll/face', tr('换立面', 'New front')) +
        fields(
          field(
            'roof',
            tr('屋顶', 'Roof'),
            tr('平顶|双坡|单坡|四坡|歇山|尖塔|弧顶', 'Flat|Gable|Shed|Hip|East Asian|Spire|Barrel').split('|'),
          ) +
            field('wall', tr('墙体', 'Walls'), sty()) +
            field('trim', tr('梁柱', 'Frames'), sty()) +
            field('window', tr('门窗', 'Openings'), sty()) +
            field('accent', tr('装饰', 'Details'), sty()) +
            field('hue', tr('色调', 'Hue')) +
            field('pane', tr('窗宽 m', 'Pane m')) +
            field('spacing', tr('窗距 m', 'Spacing m')) +
            field('sill', tr('窗台 m', 'Sill m')) +
            field('windows', tr('每段窗数上限 · 0 自动', 'Window limit · 0 auto')) +
            field('door', tr('门宽 m', 'Door m')) +
            field('offset', tr('正门偏移 %', 'Entry %')) +
            field('porch', tr('露台门廊', 'Porch')) +
            field('balcony', tr('阳台', 'Balcony')) +
            field('terrace', tr('错层翼顶露台', 'Stepped terraces')) +
            field('chimney', tr('烟囱', 'Chimney')) +
            field('tower', tr('塔楼', 'Tower')) +
            field('pergola', tr('花架', 'Pergola')) +
            field('gallery', tr('庭院连廊', 'Gallery')) +
            field('seed', tr('种子', 'Seed')),
        );
    const name = (kind: string) =>
      tr(
        furnishings[kind].name,
        (
          {
            bed: 'Bed',
            table: 'Table',
            nest: 'Nest',
            bowl: 'Bowl',
            chair: 'Chair',
            shelf: 'Shelf',
            chest: 'Chest',
            desk: 'Desk',
            screen: 'Screen',
            scrolls: 'Scrolls',
            cushions: 'Cushions',
            lamp: 'Lamp',
          } as Record<string, string>
        )[kind] ?? kind,
      );
    if (this.tab === 2)
      page =
        Array.from({ length: d.floors }, (_, i) => button('floor/' + i, i + 1 + 'F', i === this.floor)).join('') +
        '<canvas width="520" height="320"></canvas>' +
        tr('选家具后点图放置，橙色为楼梯。', 'Pick furniture and tap the plan. Orange marks stairs.') +
        '<div>' +
        this.data.items
          .map((t, i) =>
            button(
              'select/' + i,
              name(t.kind) + (t.stored ? tr(' · 收纳', ' · stored') : ' ' + (t.floor + 1) + 'F'),
              i === this.focus,
            ),
          )
          .join('') +
        '</div>' +
        (this.focus < 0
          ? ''
          : button('turn', tr('旋转', 'Turn')) +
            button('store', tr('收纳', 'Store')) +
            button('sell', tr('移除', 'Remove'))) +
        '<hr>' +
        Object.entries(furnishings)
          .map(([k, v]) => button('add/' + k, '+ ' + name(k) + ' ' + (lifeFree(this.host.life) ? 0 : v.price)))
          .join('');
    if (this.tab === 3)
      page =
        button('save', tr('保存当前设计', 'Save design')) +
        (this.host.life.housePlans ?? [])
          .map(
            ({ design: t }, i) =>
              '<p>' +
              button(
                'load/' + i,
                i + 1 + ' · ' + sty()[t.style] + ' ' + t.width + '×' + t.depth + ' ' + t.floors + 'F',
              ) +
              button('remove/' + i, tr('删除', 'Delete')) +
              '</p>',
          )
          .join('') +
        '<hr><strong>' +
        tr('样板住宅 · 选择风格展开', 'Sample homes · choose a style') +
        '</strong>' +
        sty()
          .map((label, style) => {
            const names = tr(
              '小屋|别墅|侧翼宅|双翼庭院|回字院落|错层庄园',
              'Cottage|Villa|L wing|Twin wings|Courtyard|Terraced manor',
            ).split('|');
            return (
              '<details ' +
              (style === d.style ? 'open' : '') +
              '><summary>' +
              label +
              '</summary>' +
              names
                .map((name, i) => {
                  const recipe = sampleDesign(style, i);
                  return (
                    '<div>' +
                    button(
                      'sample/' + (6 * style + i),
                      name + ' · ' + recipe.width + ' × ' + recipe.depth + ' m · ' + recipe.floors + 'F',
                    ) +
                    '</div>'
                  );
                })
                .join('') +
              '</details>'
            );
          })
          .join('');
    this.panel.innerHTML =
      '<header><strong>' +
      tr('自由建房', 'Design a home') +
      '</strong>' +
      button('frame', tr('看全', 'Fit')) +
      button('help', tr('F1 帮助', 'F1 Help')) +
      button('close', '×') +
      '</header><output>' +
      summary +
      '</output><nav>' +
      tico()
        .map((t, i) => button('tab/' + i, t, this.tab === i))
        .join('') +
      '</nav><article>' +
      page +
      '</article><footer>' +
      button('draw', this.drawing ? tr('拖出地基', 'Draw base') : tr('拖动搬迁', 'Move'), this.drawing) +
      button('rotate', tr('旋转', 'Rotate')) +
      button('roll/all', tr('换一款', 'Remix')) +
      button('unlock', tr('解锁', 'Unlock')) +
      '<div class="' +
      (issue ? 'problem' : '') +
      '"></div>' +
      button(
        'confirm',
        (s ? tr('确认改建', 'Remodel') : tr('确认建造', 'Build')) +
          ' · ' +
          (diff > 0 ? '-' : diff < 0 ? '+' : '') +
          Math.abs(diff) +
          ' 🐚',
        true,
      ) +
      '</footer>';
    this.panel.querySelector('article')!.scrollTop = scroll;
    this.panel.querySelector('footer div')!.textContent =
      issue || this.note || tr('可建造 · 余额 ', 'Ready · Balance ') + this.host.life.coins;
    this.panel.querySelector<HTMLButtonElement>('[data-op=confirm]')!.disabled = !!issue;
    const canvas = this.panel.querySelector('canvas');
    if (canvas && plan) {
      const ctx = canvas.getContext('2d')!,
        k = Math.min(492 / d.width, 298 / d.depth);
      ctx.translate(260, 160);
      ctx.scale(k, k);
      for (const r of plan.parts.filter((p) => p.level === this.floor)) {
        ctx.fillStyle =
          r.kind === 'floor'
            ? '#d5c3a3'
            : r.kind === 'step'
              ? '#de893b'
              : r.kind === 'deck'
                ? '#b9a78a'
                : '#564232';
        ctx.fillRect(r.x - r.w / 2, r.z - r.d / 2, r.w, r.d);
      }
      this.data.items.forEach((f, i) => {
        if (f.stored || f.floor !== this.floor) return;
        const t = furnishings[f.kind];
        ctx.save();
        ctx.translate(f.x, f.z);
        ctx.rotate((-f.turn * Math.PI) / 2);
        ctx.fillStyle = this.focus === i ? '#d15532' : '#267c72';
        ctx.fillRect(-t.width / 2, -t.depth / 2, t.width, t.depth);
        ctx.restore();
      });
      canvas.onclick = (e) => {
        const b = canvas.getBoundingClientRect(),
          f = this.data.items[this.focus];
        if (!f) return;
        const t = {
          ...f,
          x: (((e.clientX - b.left) * 520) / b.width - 260) / k,
          z: (((e.clientY - b.top) * 320) / b.height - 160) / k,
          floor: this.floor,
          stored: false,
        };
        if (
          fits(
            plan,
            this.data.items.filter((a) => a !== f),
            t,
          )
        ) {
          Object.assign(f, t);
          this.note = '';
        } else this.note = tr('请避开墙、楼梯和通道', 'Keep doors, walls and stairs clear');
        this.refresh();
      };
    }
  }
}
function lifeFree(l: LifeData) {
  return !!l.home?.creative;
}
