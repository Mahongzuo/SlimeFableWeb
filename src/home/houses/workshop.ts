import * as T from 'three';
import { drawWing } from './round-wing';
import { stamps } from './room-recipes';
import { postcard } from './postcard';
import { fairy } from '../../audio/fairy';
import {
  pickFacade,
  changeFacade,
  wallError,
  cutAt,
  opening,
  type WallTool,
  type WallHit,
} from './scene-edit';
import { wallRect } from './floor-plan';
import { FloorEditor, planWarning } from './editor';
import { showcase } from './examples';
import { L, tx, onLocale } from '../../i18n/locale';
import type { LifeData } from '../../life/state';
import {
  houseDefault,
  sampleDesign,
  minimum,
  layout,
  previewArea,
  normalize,
  variant,
  ranges,
  quote,
  price,
  reconcile,
  clamp,
  fits,
  sillAnchor,
  type HouseData,
  type HouseDesign,
} from './design';
import { furnishings } from './furniture';
import { houseVisual } from './visual';
const tr = (a: string, b: string) => tx(L(a, b));
const furnitureName = (kind: string) =>
  tr(
    furnishings[kind].name,
    furnishings[kind].en ??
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
      )[kind] ??
      kind
  );
type Host = {
  life: LifeData;
  scene: T.Object3D;
  camera: T.Camera;
  canvas?: HTMLCanvasElement;
  previewContext?: Parameters<typeof houseVisual>[2];
  dragPreview?: (root?: T.Object3D, floors?: number) => void;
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
        ['F1', 'Escape', 'KeyV', 'KeyQ', 'KeyE', 'KeyR', 'Delete', 'Backspace', 'KeyZ', 'KeyY'].includes(
          e.code
        )
      ) {
        e.stopImmediatePropagation();
        if (input && !['F1', 'Escape'].includes(e.code)) {
          if (e.code === 'Enter') (e.target as HTMLElement).blur();
          return;
        }
        e.preventDefault();
        if (e.repeat) return;
        if ((e.metaKey || e.ctrlKey) && ['KeyY', 'KeyZ'].includes(e.code))
          active.history(e.code === 'KeyY' || e.shiftKey);
        if (e.code === 'F1') active.help();
        if (e.code === 'Escape' || e.code === 'KeyV') active.back();
        if (e.code === 'KeyQ' || e.code === 'KeyE') active.rotate(e.code === 'KeyQ' ? 1 : -1);
      }
    },
    true
  );
const sty = () =>
  tr(
    '江南徽派|北欧木屋|欧式石堡|现代玻璃宅|地中海别墅|奇幻树屋',
    'Jiangnan|Nordic|Castle|Modern|Mediterranean|Tree house'
  ).split('|');
const button = (action: string, label: string, on = false) =>
  '<button type="button" data-op="' +
  action +
  '" class="' +
  (on ? 'chosen' : '') +
  '">' +
  label +
  '</button>';
const tico = () => tr('尺寸|构件|装修|蓝图|改户型', 'Plan|Style|Items|Plans|Layout').split('|');
export class Workshop {
  private tool: WallTool = 'window';
  private hit?: WallHit;
  private moving?: ReturnType<typeof cutAt>;
  private picking = false;
  private facadePlan?: ReturnType<typeof layout>;
  private originalPrice = 0;
  private night = false;
  private endPhoto?: () => void;
  private leavePhoto = () => {
    this.endPhoto?.();
    this.endPhoto = undefined;
    this.panel.classList.remove('photo-hidden');
    this.refresh();
  };
  private outline = new T.Box3Helper(new T.Box3(), 0x34ffcd);
  private previewWall(ray: T.Raycaster, begin = false) {
    if (!this.facadePlan) return;
    this.root.updateWorldMatrix(true, false);
    const h = pickFacade(ray.ray, this.root.matrixWorld, this.facadePlan, this.floor, this.d.height);
    if (begin) {
      this.picking = true;
      const c = h && cutAt(h);
      this.moving = c?.kind === this.tool ? c : undefined;
    }
    if (this.moving && this.hit?.edge !== h?.edge && !begin) return;
    this.hit = h;
    this.outline.visible = !!h;
    let error = '';
    if (h) {
      const e = h.edge,
        c = this.tool === 'fill' ? cutAt(h) : opening(h, this.tool, this.moving);
      error = wallError(h, this.tool, this.moving);
      const along = e.axis === 'x',
        paint = this.tool === 'paint',
        span = paint ? e.hi - e.lo : c?.size ?? 0.45,
        a = paint ? (e.lo + e.hi) / 2 : c?.at ?? h.at,
        sill = c?.kind === 'window' && !paint ? this.d.sill : 0,
        top = c?.kind === 'window' || paint ? this.d.height - 0.36 : 2.35;
      this.outline.box.setFromCenterAndSize(
        new T.Vector3(
          along ? a : e.at,
          this.facadePlan.rise + this.floor * this.d.height + (top + sill) / 2,
          along ? e.at : a
        ),
        new T.Vector3(along ? span : 0.38, top - sill, along ? 0.38 : span)
      );
      (this.outline.material as T.LineBasicMaterial).color.setHex(error ? 0xff4623 : 0x26ffb8);
    }
    const apply = this.panel.querySelector<HTMLButtonElement>('[data-op=applyWall]');
    if (apply) apply.disabled = !h || !!error;
    const hint = this.panel.querySelector('small.wall-hint');
    if (hint)
      hint.textContent = !h
        ? tr('点选本层外墙', 'Tap an exterior wall')
        : error === 'empty'
        ? tr('请点门窗封口', 'Pick an opening')
        : error === 'door'
        ? tr('保留入户门，请移到空位', 'Keep the door clear')
        : error
        ? tr('离墙角或开口太近', 'Too close to an edge or opening')
        : tr('位置可用 · 点应用写入草稿', 'Fits · Apply to draft');
  }
  private clearWall() {
    this.picking = false;
    this.moving = undefined;
    this.hit = undefined;
    this.outline.visible = false;
  }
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
    new T.MeshBasicMaterial({ color: 0x6fcab0, transparent: true, opacity: 0.57, depthWrite: false })
  );
  private off: () => void;
  private drawing: boolean;
  private editor = new FloorEditor();
  private undo: string[] = [];
  private redo: string[] = [];
  private last = '';
  private approveStorage = '';
  private track() {
    const state = JSON.stringify([this.data, this.yaw, this.pos.toArray()]);
    if (this.last && this.last !== state) {
      this.undo.push(this.last);
      if (this.undo.length > 50) this.undo.shift();
      this.redo = [];
      this.approveStorage = '';
    }
    this.last = state;
  }
  history(forward = false) {
    if (this.endPhoto) return;
    const state = (forward ? this.redo : this.undo).pop();
    if (!state) return;
    (forward ? this.undo : this.redo).push(this.last);
    const [data, yaw, p] = JSON.parse(state);
    this.data = data;
    this.pos.fromArray(p);
    this.yaw = yaw;
    this.focus = -1;
    this.last = state;
    this.editor.reset();
    this.note = '';
    this.approveStorage = '';
    this.refresh();
  }
  private edited = (next: HouseData, note = '') => {
    const problem = planWarning(next);
    if (!problem) this.data = next;
    this.note = problem || note;
    this.refresh();
  };
  constructor(private host: Host) {
    active?.close();
    active = this;
    this.data = structuredClone(host.source?.house ?? host.initial ?? { design: houseDefault(), items: [] });
    this.pos = host.source ? host.point.clone() : host.ground(host.point.clone());
    this.yaw = host.source?.yaw ?? host.initialYaw ?? 0;
    this.drawing = !host.source;
    if (host.source) {
      host.source.node.visible = false;
      this.originalPrice = price(host.source.house);
    }
    host.scene.add(this.root);
    this.outline.visible = false;
    this.root.add(this.handles, this.block, this.outline);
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
    const problem = planWarning(this.data);
    if (problem) return problem;
    if (this.paid - (this.host.source?.paid ?? 0) > this.host.life.coins)
      return tr('贝壳不足', 'Not enough shells');
    return this.host.apply(this.data, this.pos, this.yaw, this.paid, commit);
  }
  close() {
    if (active !== this) return;
    active = undefined;
    this.endPhoto?.();
    this.endPhoto = undefined;
    this.framePortrait(false);
    this.host.dragPreview?.();
    this.off();
    this.panel.remove();
    this.dialog.remove();
    this.preview?.dispose();
    this.root.removeFromParent();
    this.outline.dispose();
    this.mesh.dispose();
    this.marker.dispose();
    this.block.material.dispose();
    if (this.host.source) this.host.source.node.visible = true;
    this.host.close();
  }
  back() {
    if (this.dialog.open) {
      this.dialog.close();
      return;
    }
    if (this.endPhoto) {
      this.leavePhoto();
      return;
    }
    this.close();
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
          'Open Design a home in V. Drag a footprint or tap to place. Pan and zoom with two fingers. Right-drag to orbit. Gold handles resize walls and storey height. Use Q / E or rotate.'
        ),
        tr(
          '选择户型与楼层。红色提示需要更大的地基、平地或更多贝壳。星球上请远离脚下、岸边和陡坡。费用按楼面与家具计算，创造模式新增部分免费。',
          'Choose a plan and floors. Red warnings indicate size, terrain or funds. On planets stay clear of your character, water and steep slopes. Floors and furniture cost shells. New additions are free in creative mode.'
        ),
        tr(
          '构件页可混搭、换款。手动调整的数值会锁定，点锁可解除。装修页选楼层和家具，再点平面图放置。不能保留的家具会自动收纳，选择它后可重新摆放。蓝图页可保存设计、载入 36 栋样板，或在其他地区复用。',
          'Mix styles and roll variations. Manual edits lock that field. Tap its lock to release it. Under Rooms choose a floor and item, then tap the plan. Items that no longer fit go into storage. Select to place them again. Save a plan, try 36 examples or reuse a design in another district under Plans.'
        ),
        tr(
          '装修里将茶具、花盆等点在长餐桌、花几、玄关案或矮茶几中心。每桌一件，跟随搬动，桌子移除后收纳。挂画请点空白墙内侧。茶桌、坐垫和灯或屏风放在同一间，装修页会显示茶室。',
          'In Items place one small object on a dining table, stand, console or low table. It moves with the table and goes to storage if removed. Tap a clear inside wall for a scroll. A tea table, cushion and lamp or screen in one room earn the tea stamp.'
        ),
        tr(
          '在扩建地让矩形住宅的前廊朝下坡，开启坡地基。外沿需比屋心低 0.23–0.55 米，门前不可有水。平地请关闭。',
          'On an expanded lot face the rectangular porch downhill. For Slope base the outer step needs dry ground 0.23–0.55 m below the centre. Turn off on flat ground.'
        ),
        tr(
          '尺寸页的户型可选弧墙花厅或圆塔住宅，调整半径后从正门进屋，再走右侧通道。弧面自带环窗，直墙仍可手动开窗。若原右墙有手绘开口或顶层退台，请先撤销该改动或换用空白设计。构件页屋顶选组合屋顶，可给矩形房加交叉山墙，也可为双翼、回字庭院合顶。确认前检查总价。',
          'Choose Curved bay or Round tower under Plan. Adjust the radius, enter the front door and take the passage on the right. Curved windows are automatic. Straight walls remain editable. Undo custom right-wall openings or setbacks first, or start a new plan. Under Style choose Joined roofs for a cross gable or connected wings. Check the total before building.'
        ),
        tr(
          '在构件拖动屋脊高度，矩形房可调挑檐。场景编辑里点花木可加窗下花箱。明信片可选时段、天气和焦距，右拖环视，点 PNG 下载，返回草稿还原预览。',
          'Drag Roof height under Style. Rectangular homes also have an eaves slider. Use Garden for window boxes. In Postcard choose light, weather and lens, orbit with right drag, save PNG, then return to the draft.'
        ),
        tr(
          '场景编辑选楼层和工具，点外墙或拖动同类门窗，绿框时应用到草稿。红框请避开墙角和入口。墙漆循环换色，封口可移除开口。按撤销回退，平面图可精调，最后确认整屋。',
          'In Edit in 3D pick a floor and tool. Tap a façade or drag a matching opening. Apply green outlines to the draft. Avoid corners and doors in red. Paint cycles finishes. Fill closes openings. Undo or fine-tune in the floor plan, then confirm the home.'
        ),
        tr(
          '确认后扣费或退差价。选择编辑点住宅可改建或复制。退出建造后，靠近正门或房门会自动开门，无需按键。门口停留时保持开启，离开后稍等会自动关上。通道始终敞开。游玩时屋顶和墙面保持完整，镜头遇到遮挡会自动拉近。装修时可分层查看。沿左后方折返楼梯上楼。多层错层户型可从顶层走到两侧露台。按 F1 返回原设计。',
          'Confirm to settle the difference. Select a home to remodel or copy. Exit build mode. Approach an entrance or interior door from either side to open it automatically. Doors stay open while you are nearby and close shortly after you leave. Passages stay open. Walls and roofs stay in place during play. The camera moves closer to avoid obstructions. Use Rooms for a cutaway view. The switchback stairs are at the back left. In stepped homes the top floor opens onto wing terraces. F1 returns to your draft.'
        ),
      ]
        .map((t) => '<p>' + t + '</p>')
        .join('') +
      '<p>' +
      tr(
        '改户型可选空白本层，再点两端画房间或直墙。选择后拖边推墙，拖中心搬房。先点门、窗或通道，再点墙；封口去除开口。蓝色为窗，浅色缺口为门。顶层退台需要矩形多层住宅。',
        'Under Layout, clear a floor and tap two endpoints to draw rooms or walls. Select and drag edges to resize, or drag the centre to move. Pick Door, Window or Passage and tap a wall. Fill closes it. Blue marks glass, pale gaps mark doors. Setbacks require a rectangular multi-storey home.'
      ) +
      '</p>' +
      '<p>' +
      tr(
        '水岸茶舍里按露珠试走检查首层。退出建造，走到茶桌旁按 F 或点提示，等伙伴坐下再斟茶。挡路时挪开家具。主岛扩建地的地形装饰里可画院墙、栈台和石径，路穿墙自动开门。手账里的心愿可以不做。',
        'Use Test route on the tea house ground floor. Exit building, approach the table, press F or tap, and pour tea after your guest settles. Move obstacles if needed. On harbour lots draw garden walls, platforms and paths. Paths cut gates. Wishes are optional.'
      ) +
      '</p>' +
      button('close', tr('返回设计', 'Back to design'));
    this.dialog.showModal();
  }
  rotate(sign: number) {
    if (this.endPhoto) return;
    this.yaw += (sign * Math.PI) / 12;
    this.refresh();
  }
  begin(p: T.Vector3, ray: T.Raycaster) {
    if (this.endPhoto) return;
    if (this.tab === 5) {
      this.previewWall(ray, true);
      return;
    }
    ray.layers.enableAll();
    this.handles.updateWorldMatrix(true, true);
    const handle = ray.intersectObjects(this.handles.children)[0]?.object.name ?? '';
    this.start = { p: p.clone(), pos: this.pos.clone(), d: { ...this.d }, handle, dy: 0 };
  }
  drag(p: T.Vector3, dy: number, ray?: T.Raycaster) {
    if (this.picking && ray) {
      this.previewWall(ray);
      return;
    }
    const s = this.start;
    if (!s) return;
    const delta = p.clone().sub(s.p).applyQuaternion(this.root.quaternion.clone().invert());
    const patch: Partial<HouseDesign> = {};
    if (s.handle === 'pitch' || s.handle === 'eave') {
      s.dy += dy;
      if (s.handle === 'pitch') patch.pitch = (s.d.pitch ?? 1) - s.dy * 0.006;
      else patch.eave = (s.d.eave ?? 0.29) + delta.z;
    } else if (s.handle === 'height') {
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
    if (this.picking) {
      this.picking = false;
      return;
    }
    if (!this.start) return;
    if (!moved && !this.start.handle) this.pos = this.host.ground(p.clone());
    if (this.start.handle === 'height' && !this.d.locks.includes('height')) this.d.locks.push('height');
    this.start = undefined;
    this.drawing = false;
    this.refresh();
  }
  cancel() {
    if (this.picking) {
      this.clearWall();
      this.refresh();
      return;
    }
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
    this.note = '';
    if (key === 'shape' || key === 'radius') {
      const d = this.d;
      const shape = key === 'shape' ? +value : d.round ? 5 + d.round : d.shape;
      const next = normalize({
        ...d,
        shape: shape > 5 ? 0 : shape,
        round: shape === 6 ? 1 : shape === 7 ? 2 : undefined,
        radius: key === 'radius' ? +value : d.radius,
        locks: [...d.locks, 'shape'],
      });
      if (
        next.round &&
        !d.round &&
        (d.slope ||
          d.draft?.retreat ||
          Object.values(d.draft?.levels ?? {}).some((f) => f.changes.edge2 || f.facades?.edge2 !== undefined))
      ) {
        this.note = tr(
          '已保留当前设计。请先取消坡地基、顶层退台或右墙的自定义开口和涂色。',
          'Plan kept. Remove the slope base, setback or custom right-wall edits first.'
        );
        this.refresh();
        return;
      }
      if (next.round) {
        const min = minimum(next);
        next.width = Math.max(next.width, min.width);
        next.depth = Math.max(next.depth, min.depth);
      }
      this.data.design = next;
      this.refresh();
      return;
    }
    if (key === 'pitch' || key === 'eave') {
      this.data.design = normalize({ ...this.d, [key]: value });
      this.refresh();
      return;
    }
    if (key === 'seed') {
      const next = normalize({ ...this.d, seed: +value });
      this.data.design = variant(next, 'all', next.seed);
    } else if (key === 'style') {
      const v = houseDefault(+value),
        d = this.d;
      this.data.design = {
        ...v,
        draft: d.draft,
        partition: d.partition,
        passage: d.passage,
        balcony: d.balcony,
        terrace: d.terrace,
        width: d.width,
        depth: d.depth,
        height: d.height,
        floors: d.floors,
        wing: d.wing,
        shape: d.shape,
        round: d.round,
        radius: d.radius,
        ...(d.roof === 7 ? { roof: 7 } : {}),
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
    if (k === 'photo' && this.host.canvas) {
      this.framePortrait(false);
      this.panel.classList.add('photo-hidden');
      this.clearWall();
      this.handles.visible = false;
      this.preview?.group.userData.showHouse(this.host.camera.position);
      this.endPhoto = postcard(
        this.host.canvas,
        this.host.camera as T.PerspectiveCamera,
        (v) => this.preview?.group.userData.lightWindows(v),
        this.leavePhoto
      );
      return;
    }
    if (k === 'wallTool') this.tool = id as WallTool;
    if (k === 'night') this.night = !this.night;
    if (k === 'slope') d.slope = !d.slope;
    if (k === 'garden') d.garden = !d.garden;
    if (k === 'applyWall' && this.hit) {
      const next = changeFacade(this.data, this.hit, this.tool, this.moving);
      if (next) {
        fairy('wood', 0.65);
        this.edited(next, tr('已写入草稿', 'Draft updated'));
        return;
      }
      this.note = tr('请保留首层入口、门外平台和开口间距', 'Keep a ground entrance, landing and clearance');
    }
    if (k === 'undo' || k === 'redo') return this.history(k === 'redo');
    if (k === 'edit') return this.editor.act(id, this.data, this.floor, life, this.host.save, this.edited);
    if (k === 'living') {
      this.data = showcase(index);
      this.tab = 4;
      this.floor = 0;
      this.focus = -1;
      this.drawing = false;
      this.editor.reset();
      this.host.frame(this.pos, this.d.height * this.d.floors, 14);
      this.panel.querySelector('article')!.scrollTop = 0;
      return this.refresh();
    }
    if (k === 'help') return this.help();
    if (k === 'frame') {
      this.host.frame(this.pos, d.floors * d.height, Math.max(d.width, d.depth, d.height * d.floors + 4));
      return;
    }
    if (k === 'close') return this.close();
    if (k === 'rotate') return this.rotate(1);
    if (k === 'draw') this.drawing = !this.drawing;
    if (k === 'tab') {
      this.editor.reset();
      this.tab = index;
      if (index === 5)
        this.host.frame(this.pos, d.height * d.floors, Math.max(8, d.width * 0.8, d.depth * 0.8));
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
    if (k === 'floor') {
      this.floor = index;
      this.editor.reset();
    }
    if (k === 'select') {
      this.focus = index;
      if (!this.data.items[index].stored) this.floor = this.data.items[index].floor;
    }
    if (k === 'store' && this.focus >= 0) {
      const f = this.data.items[this.focus];
      f.stored = true;
      delete f.support;
    }
    if (k === 'hang' && this.data.items[this.focus]?.kind === 'painting') {
      const t = this.data.items[this.focus];
      t.hanging = clamp((t.hanging ?? 0.86) + index, 0.35, Math.min(1.28, d.height - 1.4));
    }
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
      const t = { id: crypto.randomUUID(), kind: id, turn: 0, x: 0, z: 0, floor: this.floor, stored: true };
      this.focus = this.data.items.push(t) - 1;
      this.note = tr('点平面图放置家具', 'Tap the floor plan');
    }
    if (k === 'sell' && this.focus >= 0) {
      const item = this.data.items[this.focus],
        children = item.id && this.data.items.filter((f) => f.support === item.id);
      if (
        children?.length &&
        !window.confirm(tr('桌上物件将被收纳。继续移除？', 'Store the tabletop item and remove this table?'))
      )
        return;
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
        Math.max(next.width, next.depth, next.floors * next.height + 4)
      );
    }
    if (k === 'save' && !minimum(d).bad && !planWarning(this.data)) {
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
      const stored = this.data.items.filter((t) => t.stored).length;
      if (stored && this.approveStorage !== this.last) {
        this.approveStorage = this.last;
        this.note =
          tr('以下家具将收纳，再点确认继续 · ', 'Store these items? Confirm again · ') +
          this.data.items
            .filter((t) => t.stored)
            .map((t) => furnitureName(t.kind))
            .join('、');
        return this.refresh();
      }
      const reason = this.issue(true);
      if (!reason) return this.close();
      this.note = reason;
    }
    this.refresh();
  }
  private shifted = false;
  private framePortrait(on: boolean) {
    const c = this.host.camera as T.PerspectiveCamera;
    if (!c.isPerspectiveCamera) return;
    const w = innerWidth,
      h = innerHeight;
    if (on && w < h && w < 760 && (!c.view?.enabled || this.shifted)) {
      if (!this.shifted || c.view?.fullWidth !== w || c.view?.fullHeight !== h)
        c.setViewOffset(w, h, 0, Math.round(h * 0.19), w, h);
      this.shifted = true;
    } else if (this.shifted) {
      c.clearViewOffset();
      this.shifted = false;
    }
  }
  get dragging() {
    return this.block.visible;
  }
  updateCamera() {
    if (this.endPhoto) return;
    this.framePortrait(this.tab === 5);
    if (this.tab === 5)
      this.preview?.group.userData.showHouse(this.host.camera.position, undefined, undefined, this.floor);
    else
      this.preview?.group.userData.showHouse(
        this.host.camera.position,
        undefined,
        this.tab === 2 || this.tab === 4 ? this.floor : undefined
      );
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
    this.clearWall();
    this.handles.visible = this.tab !== 5;
    if (!fast) this.handles.clear();
    const lite = fast || m.bad;
    this.root.userData.gesture = fast ? this.start : undefined;
    this.host.dragPreview?.(fast ? this.root : undefined, d.floors);
    this.block.visible = lite;
    this.block.scale.set(d.width, d.height * d.floors, d.depth);
    this.block.position.y = (d.height * d.floors) / 2;
    if (!fast) this.host.mask?.(this.pos, d, this.yaw);
    const plan = lite ? null : layout(d);
    this.facadePlan = this.tab === 5 && plan ? plan : undefined;
    if (!lite && plan) {
      reconcile(this.data, plan);
      this.preview = houseVisual(this.data, plan, this.host.previewContext);
      this.preview.group.userData.lightWindows(this.night ? 1 : 0);
      this.root.add(this.preview.group);
      this.preview.group.userData.showHouse(
        this.host.camera.position,
        undefined,
        this.tab === 2 || this.tab === 4 ? this.floor : undefined
      );
    }
    const handle = (name: string, x: number, y: number, z: number) => {
      const h = this.handles.getObjectByName(name) ?? new T.Mesh(this.mesh, this.marker);
      h.scale.setScalar(0.43);
      h.name = name;
      h.position.set(x, y, z);
      h.renderOrder = 999;
      if (!h.parent) this.handles.add(h);
    };
    for (const a of [-1, 1]) {
      handle('x' + a, (a * d.width) / 2, 0.45, 0);
      handle('z' + a, 0, 0.45, (a * d.depth) / 2);
    }
    handle('height', 0, d.height * d.floors + 0.65, 0);
    if (this.tab === 1 && d.roof) {
      handle(
        'pitch',
        d.width * 0.21,
        d.height * d.floors + 0.65 + Math.min(3.4, Math.min(d.width, d.depth) * 0.37) * (d.pitch ?? 1),
        0
      );
      if (!d.shape && !d.round) handle('eave', 0, d.height * d.floors + 0.22, d.depth / 2 + (d.eave ?? 0.29));
    }
    if (!fast && this.tab === 4 && plan && this.editor.selected) {
      const level = d.draft?.levels[this.floor],
        wall = level?.walls.find((w) => w.id === this.editor.selected);
      const selection = wall ? wallRect(wall) : level?.rooms.find((r) => r.id === this.editor.selected);
      if (selection) {
        const highlight = new T.Mesh(this.mesh, this.block.material);
        highlight.position.set(selection.x, plan.rise + d.height * this.floor + 0.055, selection.z);
        highlight.scale.set(selection.w, 0.06, selection.d);
        this.handles.add(highlight);
      }
    }
    const area = m.bad ? undefined : plan?.area ?? previewArea(d);
    const summary = d.width + ' × ' + d.depth + ' m · ' + (area ?? '—') + ' m²';
    if (fast) {
      const t = this.panel.querySelector('output');
      if (t) {
        const fee =
          area !== undefined
            ? Math.max(
                0,
                Math.ceil(area) +
                  this.data.items.reduce((v, f) => v + furnishings[f.kind].price, 0) -
                  (s ? this.originalPrice : 0)
              )
            : 0;
        t.textContent =
          summary +
          ' · ' +
          (this.host.life.home?.creative ? 0 : fee) +
          ' 🐚' +
          (this.tab === 1
            ? ' · ' +
              tr('脊高', 'Pitch') +
              ' ×' +
              (d.pitch ?? 1).toFixed(2) +
              ' · ' +
              (d.eave ?? 0.29).toFixed(2) +
              ' m'
            : '');
      }
      return;
    }
    this.track();
    const issue = this.issue(),
      diff = this.paid - (s?.paid ?? 0),
      scroll = this.panel.querySelector('article')?.scrollTop ?? 0;
    this.marker.color.setHex(issue ? 0xf49862 : 0xffcb60);
    const field = (key: keyof HouseDesign, name: string, opts?: string[]) => {
      const val = key === 'shape' && d.round ? d.round + 5 : d[key],
        r = ranges[key] ?? [];
      const input = opts
        ? '<select data-key="' +
          key +
          '">' +
          opts
            .map(
              (n, i) => '<option value="' + i + '" ' + (i === val ? 'selected' : '') + '>' + n + '</option>'
            )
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
    const examples =
      '<div class="house-picks">' +
      tr('水岸茶舍|林间小院|观星书楼', 'Tea house|Woodland|Stargazer')
        .split('|')
        .map((s, i) => button('living/' + i, s))
        .join('') +
      '</div>';
    let page = '';
    if (this.tab === 4)
      page =
        '<div class="room-layout"><div class="room-floors">' +
        Array.from({ length: d.floors }, (_, i) => button('floor/' + i, i + 1 + 'F', i === this.floor)).join(
          ''
        ) +
        '</div>' +
        this.editor.panel(this.data, this.floor, this.host.life);
    if (this.tab === 5) {
      page =
        '<div class="wall-controls">' +
        Array.from({ length: d.floors }, (_, i) => button('floor/' + i, i + 1 + 'F', i === this.floor)).join(
          ''
        ) +
        button('night', tr('暖窗', 'Warm glow'), this.night) +
        button('garden', tr('花木', 'Garden'), !!d.garden) +
        (this.host.canvas && !d.shape && !d.round && d.porch
          ? button('slope', tr('坡地基', 'Slope base'), !!d.slope)
          : '') +
        (this.host.canvas ? button('photo', tr('明信片', 'Postcard')) : '') +
        '</div><div class="wall-controls">' +
        ['window', 'door', 'arch', 'fill', 'paint']
          .map((t, i) =>
            button(
              'wallTool/' + t,
              tr('窗|门|通道|封口|墙漆', 'Window|Door|Arch|Fill|Paint').split('|')[i],
              this.tool === t
            )
          )
          .join('') +
        '</div><small class="wall-hint">' +
        (d.round
          ? tr('点直墙编辑，弧窗随半径自动排列', 'Edit straight walls. Curved windows follow the radius.')
          : tr('点外墙或拖动已有同类开口', 'Tap a wall or drag a matching opening')) +
        '</small>' +
        button('applyWall', tr('应用到草稿', 'Apply to draft'), true) +
        button('tab/4', tr('平面图', 'Floor plan'));
    }
    if (this.tab === 0)
      page =
        examples +
        fields(
          field('style', tr('风格', 'Style'), sty()) +
            field(
              'shape',
              tr('户型', 'Plan'),
              tr(
                '矩形|左翼 L|右翼 L|双翼 U|回字庭院|错层|弧墙花厅|圆塔住宅',
                'Rectangle|Left L|Right L|U wings|Courtyard|Stepped|Curved bay|Round tower'
              ).split('|')
            ) +
            (d.round
              ? '<label>' +
                tr('弧墙半径 m', 'Radius m') +
                '<input type="number" min="1.6" max="4.5" step="0.1" data-key="radius" value="' +
                (d.radius ?? 2.2) +
                '"></label><i></i>'
              : '') +
            field('width', tr('面宽 m', 'Width m')) +
            field('depth', tr('进深 m', 'Depth m')) +
            field('floors', tr('楼层', 'Floors')) +
            field('height', tr('层高 m', 'Height m')) +
            field('wing', tr('侧翼宽 m', 'Wing m')) +
            field('partition', tr('隔墙 % · 0 关闭', 'Divider % · 0 off')) +
            field('passage', tr('内门位置 %', 'Passage %'))
        ) +
        button('roll/yard', tr('换庭院', 'New yard'));
    if (this.tab === 1)
      page =
        button('roll/roof', tr('换屋顶', 'New roof')) +
        button('roll/face', tr('换立面', 'New front')) +
        fields(
          field(
            'roof',
            tr('屋顶', 'Roof'),
            tr(
              '平顶|双坡|单坡|四坡|歇山|尖塔|弧顶|组合屋顶',
              'Flat|Gable|Shed|Hip|East Asian|Spire|Barrel|Joined roofs'
            ).split('|')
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
            '<label>' +
            tr('屋脊高度倍率', 'Roof height') +
            '<input data-key="pitch" type="range" min=".45" max="1.45" step=".05" value="' +
            (d.pitch ?? 1) +
            '"></label><i></i>' +
            (!d.shape && !d.round
              ? '<label>' +
                tr('挑檐 m', 'Eaves m') +
                '<input data-key="eave" type="range" min=".15" max=".75" step=".05" value="' +
                (d.eave ?? 0.29) +
                '"></label><i></i>'
              : '') +
            field('chimney', tr('烟囱', 'Chimney')) +
            (d.round ? '' : field('tower', tr('塔楼', 'Tower'))) +
            field('pergola', tr('花架', 'Pergola')) +
            field('gallery', tr('庭院连廊', 'Gallery')) +
            field('seed', tr('种子', 'Seed'))
        );
    if (this.tab === 2)
      page =
        Array.from({ length: d.floors }, (_, i) => button('floor/' + i, i + 1 + 'F', i === this.floor)).join(
          ''
        ) +
        '<strong>' +
        stamps(this.data, this.floor) +
        '</strong>' +
        '<canvas width="520" height="320"></canvas>' +
        tr(
          '点图摆家具，橙色是楼梯。茶杯点餐桌，盆景点窗边，挂画点实墙。',
          'Tap the plan. Orange marks stairs. Tap a dining table for cups, a window for plants or a solid wall for scrolls.'
        ) +
        '<div>' +
        this.data.items
          .map((t, i) =>
            button(
              'select/' + i,
              furnitureName(t.kind) + (t.stored ? tr(' · 收纳', ' · stored') : ' ' + (t.floor + 1) + 'F'),
              i === this.focus
            )
          )
          .join('') +
        '</div>' +
        (this.focus < 0
          ? ''
          : (this.data.items[this.focus]?.kind === 'painting'
              ? button('hang/0.1', tr('上移', 'Raise')) + button('hang/-0.1', tr('下移', 'Lower'))
              : button('turn', tr('旋转', 'Turn'))) +
            button('store', tr('收纳', 'Store')) +
            button('sell', tr('移除', 'Remove'))) +
        '<hr>' +
        Object.entries(furnishings)
          .map(([k, v]) =>
            button('add/' + k, '+ ' + furnitureName(k) + ' ' + (lifeFree(this.host.life) ? 0 : v.price))
          )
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
                i + 1 + ' · ' + sty()[t.style] + ' ' + t.width + '×' + t.depth + ' ' + t.floors + 'F'
              ) +
              button('remove/' + i, tr('删除', 'Delete')) +
              '</p>'
          )
          .join('') +
        '<hr><strong>' +
        tr('样板住宅 · 选择风格展开', 'Sample homes · choose a style') +
        '</strong>' +
        sty()
          .map((label, style) => {
            const names = tr(
              '小屋|别墅|侧翼宅|双翼庭院|回字院落|错层庄园',
              'Cottage|Villa|L wing|Twin wings|Courtyard|Terraced manor'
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
                      name + ' · ' + recipe.width + ' × ' + recipe.depth + ' m · ' + recipe.floors + 'F'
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
      button('undo', '↶') +
      button('redo', '↷') +
      button('frame', tr('看全', 'Fit')) +
      button('help', tr('F1 帮助', 'F1 Help')) +
      button('close', '×') +
      '</header><output>' +
      summary +
      '</output><nav>' +
      tico()
        .map((t, i) => button('tab/' + i, t, this.tab === i))
        .join('') +
      '</nav>' +
      button('tab/5', tr('场景编辑 · 3D', 'Edit in 3D'), this.tab === 5) +
      '<article>' +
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
        true
      ) +
      '</footer>';
    this.panel.classList.toggle('scene-open', this.tab === 5);
    if (this.tab === 5) this.panel.querySelector<HTMLButtonElement>('[data-op=applyWall]')!.disabled = true;
    this.panel.classList.toggle('floor-open', this.tab === 4);
    this.panel.querySelector<HTMLButtonElement>('[data-op=undo]')!.disabled = !this.undo.length;
    this.panel.querySelector<HTMLButtonElement>('[data-op=redo]')!.disabled = !this.redo.length;
    this.panel.querySelector('article')!.scrollTop = scroll;
    this.panel.querySelector('footer div')!.textContent =
      this.note ||
      issue ||
      (this.data.recovery
        ? tr(
            '已恢复原户型，异常的手改数据保留在存档',
            'Original layout restored. Unreadable edits kept in save'
          )
        : '') ||
      tr('可建造 · 余额 ', 'Ready · Balance ') + this.host.life.coins;
    this.panel.querySelector<HTMLButtonElement>('[data-op=confirm]')!.disabled = !!issue;
    const canvas = this.panel.querySelector('canvas');
    if (canvas && plan) {
      const ctx = canvas.getContext('2d')!,
        k = Math.min(492 / d.width, 298 / d.depth);
      ctx.translate(260, 160);
      ctx.scale(k, k);
      if (plan.wing) drawWing(ctx, plan.wing);
      for (const r of plan.parts.filter((p) => p.level === this.floor && !p.curved)) {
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
      if (plan.wing) {
        ctx.fillStyle = '#d5c3a3';
        for (const h of plan.holes)
          if (h.level === this.floor && h.arch && Math.abs(h.x - plan.wing.seam + 0.08) < 1e-6)
            ctx.fillRect(h.x - h.w / 2, h.z - h.d / 2, h.w + 0.08, h.d);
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
      if (this.tab === 4) {
        this.editor.bind(canvas, ctx, k, this.data, this.floor, plan, this.edited, (i) => {
          this.focus = i;
          this.tab = 2;
          this.refresh();
        });
        return;
      }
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
        delete t.support;
        delete t.sill;
        if (furnishings[t.kind].small) {
          const table = this.data.items.find(
            (p) =>
              !p.stored &&
              p.floor === this.floor &&
              furnishings[p.kind].surface &&
              Math.abs(t.x - p.x) <= furnishings[p.kind][p.turn % 2 ? 'depth' : 'width'] / 2 &&
              Math.abs(t.z - p.z) <= furnishings[p.kind][p.turn % 2 ? 'width' : 'depth'] / 2
          );
          if (table)
            Object.assign(t, {
              support: (table.id ??= crypto.randomUUID()),
              turn: table.turn,
              x: table.x,
              z: table.z,
            });
          else {
            const anchor = sillAnchor(plan, t, 0.89);
            if (anchor) Object.assign(t, { x: anchor.x, z: anchor.z, turn: anchor.turn, sill: true });
          }
        }
        if (t.kind === 'painting') {
          const edge = plan.edges
            .filter((a) => !a.inside && a.level === t.floor)
            .find((a) => {
              const u = t[a.axis],
                v = t[a.axis === 'x' ? 'z' : 'x'];
              return (
                Math.abs(a.at - v) < 0.85 &&
                u > a.lo + 0.65 &&
                u < a.hi - 0.65 &&
                !a.cuts.some((c) => Math.abs(c.at - u) < c.size / 2 + 0.65)
              );
            });
          if (!edge) {
            this.note = tr('请点无门窗的外墙内侧', 'Tap a clear wall inside the home');
            this.refresh();
            return;
          }
          t.turn = (edge.face + 2) % 4;
          t[edge.axis === 'x' ? 'z' : 'x'] = edge.at + (edge.face < 2 ? -0.17 : 0.17);
        }
        if (
          fits(
            plan,
            this.data.items.filter((a) => a !== f),
            t
          )
        ) {
          delete f.support;
          delete f.sill;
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
