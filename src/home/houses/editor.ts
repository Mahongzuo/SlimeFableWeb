import {inWing} from './round-wing';
import { tx, L } from '../../i18n/locale';
import {
  layout,
  houseBoxes,
  type HouseData,
  type HouseLayout,
  type Furniture,
  type Rect,
  snap,
} from './design';
import type { LifeData } from '../../life/state';
import {
  suite,
  suiteEdges,
  turnRoom,
  draftProblem,
  emptyFloor,
  getFloor,
  inside,
  round,
  snapshotRoom,
  wallRect,
  available,
  type Cut,
  type Module,
  type Wall,
  type Suite,
} from './floor-plan';
import type { Vec } from '../../slime/types';
import { traceGuest, guestField } from './guest-path';
const tr = (a: string, b: string) => tx(L(a, b));
const btn = (key: string, name: string, on = false) =>
  '<button type="button" class="' + (on ? 'chosen' : '') + '" data-op="edit/' + key + '">' + name + '</button>';
type Point = { x: number; z: number };
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const label = (key: string) =>
  ({
    edge: tr('请在外墙内留出 0.25 米', 'Keep 0.25 m inside the outer walls'),
    cut: tr('开口离墙角或其他开口太近', 'Move the opening away from corners or other openings'),
    clash: tr('房间重叠或占用了楼梯', 'Rooms overlap or cover the stairs'),
    stairs: tr('请留出楼梯通道', 'Leave the stairs clear'),
    level: tr('先清空要拆掉的楼层', 'Clear the upper floor first'),
    entry: tr('至少保留一个入户门', 'Keep an entrance'),
    terrace: tr('两层以上矩形住宅，楼梯前须留空', 'Use a rectangular multi-storey home with clear stairs'),
    divider: tr(
      '与样板隔墙相交，先点「空白本层」再绘制',
      'Use Clear floor to remove the template divider before drawing here',
    ),
    support: tr('门外没有落脚面', 'A door needs a landing'),
    invalid: tr('超出精修范围', 'Outside editing limits'),
  })[key] ?? '';
export const planWarning = (data: HouseData) => label(draftProblem(data, layout(data.design)));
type Changed = (d: HouseData, note?: string) => void;
type Selected = { room?: Suite; wall?: Wall; side?: number };
const numbered = (a: number) => String(Math.round(a * 100) / 100);
export class FloorEditor {
  tool = 'select';
  selected = '';
  hint = '';
  size = 1.3;
  start?: Point;
  clip?: Module;
  route = false;
  pending = '';
  reset() {
    this.selected = '';
    this.tool = 'select';
    this.start = undefined;
    this.clip = undefined;
    this.hint = '';
    this.pending = '';
    this.route = false;
  }
  panel(data: HouseData, level: number, life: LifeData) {
    const f = data.design.draft?.levels[level],
      r = f?.rooms.find((a) => a.id === this.selected),
      w = f?.walls.find((a) => a.id === this.selected);
    const tools = tr('选择|画房间|画墙|门|窗|通道|封口', 'Select|Room|Wall|Door|Window|Passage|Fill').split(
      '|',
    );
    const name = r ? numbered(r.w) + ' × ' + numbered(r.d) + ' m' : w ? numbered(w.hi - w.lo) + ' m' : '';
    const message =
      this.hint ||
      (this.start
        ? tr('再点一下，确定终点', 'Tap again to finish')
        : this.clip
          ? tr('点一下放置房间和家具', 'Tap to paste the furnished room')
          : tr(
              '拖动或点两端绘制。选中后拖墙边调整大小。',
              'Drag or tap both ends. Select and drag an edge to resize.',
            ));
    return (
      '<div class="room-tools">' +
      ['select', 'room', 'line', 'door', 'window', 'arch', 'fill']
        .map((t, i) => btn(t, tools[i], t === this.tool))
        .join('') +
      btn('test', tr('露珠试走', 'Test route'), this.route) +
      '</div>' +
      '<div class="room-width">'+
      (['door', 'window', 'arch'].includes(this.tool)
        ? btn('minus', '−') +
          numbered(this.size) +
          ' m' +
          btn('plus', '+') +
          tr('点墙定位，覆盖处换新', 'Tap a wall to replace an opening')
        : '') +
      '</div><canvas class="room-grid" width="520" height="320"></canvas><div class="room-message">' +
      message +
      '</div></div>' +
      (name
        ? '<div class="room-actions">' +
          name +
          (r
            ? btn('copy', tr('复制', 'Copy')) +
              btn('turn', tr('转 90°', 'Turn 90°')) +
              btn('collect', tr('收藏房间', 'Save room')) +
              btn('merge', tr('合并邻室', 'Merge'))
            : '') +
          btn('paint', tr('换墙色', 'Paint')) +
          btn('delete', tr('拆除', 'Remove')) +
          '</div>'
        : '') +
      btn(
        'clear',
        this.pending === 'clear' ? tr('确认清空本层', 'Confirm clear') : tr('空白本层', 'Clear floor'),
      ) +
      btn('color', tr('本层墙色', 'Wall finish')) +
      btn('roof', tr('独立屋顶', 'Roof style')) +
      (level > 0 && level === data.design.floors - 1 && !data.design.shape && !data.design.round
        ? btn('terrace', tr('顶层退台', 'Setback') + ' ' + (data.design.draft?.retreat ?? 0) + 'm')
        : '') +
      (life.roomPlans?.length
        ? '<div>' +
          tr('已收藏', 'Saved') +
          life.roomPlans
            .map(
              (m, i) =>
                btn('paste' + i, i + 1 + ' · ' + numbered(m.room.w) + '×' + numbered(m.room.d)) +
                btn('remove' + i, '×'),
            )
            .join('') +
          '</div>'
        : '')
    );
  }
  act(key: string, source: HouseData, level: number, life: LifeData, save: () => void, done: Changed) {
    const data = structuredClone(source),
      f = getFloor(data, level),
      r = f.rooms.find((r) => r.id === this.selected),
      w = f.walls.find((w) => w.id === this.selected);
    this.start = undefined;
    this.hint = '';
    if (key === 'clear' && this.pending !== 'clear') {
      this.pending = key;
      this.hint = tr(
        '仅重置本层的墙和开口，家具保留。',
        'Reset walls and openings on this floor. Keep furniture.',
      );
      return done(source);
    }
    this.pending = '';
    if (key === 'clear') {
      data.design.draft!.levels[level] = { ...emptyFloor(), blank: true };
      this.reset();
    } else if (key === 'test') {
      this.route = !this.route;
      return done(source);
    } else if (key === 'minus' || key === 'plus')
      this.size = Math.max(0.6, Math.min(4, snap(this.size + (key === 'plus' ? 0.1 : -0.1))));
    else if (key === 'terrace')
      data.design.draft!.retreat = { 0: 1.2, 1.2: 1.8, 1.8: 2.4, 2.4: 0 }[data.design.draft!.retreat ?? 0] ?? 0;
    else if (key === 'roof') f.roof = ((f.roof ?? data.design.roof) + 1) % 8;
    else if (key === 'color') f.paint = ((f.paint ?? data.design.wall) + 1) % 6;
    else if (key === 'paint' && (r || w)) {
      const q = (r || w)!;
      q.color = ((q.color ?? 0) + 1) % 6;
    } else if (key === 'delete') {
      f.rooms = f.rooms.filter((a) => a !== r);
      f.walls = f.walls.filter((a) => a !== w);
      this.reset();
    } else if (key === 'merge' && r) {
      const other = f.rooms.find(
        (a) =>
          a !== r &&
          ((a.x === r.x && a.w === r.w && Math.abs(Math.abs(a.z - r.z) - (a.d + r.d) / 2) < 0.01) ||
            (a.z === r.z && a.d === r.d && Math.abs(Math.abs(a.x - r.x) - (a.w + r.w) / 2) < 0.01)),
      );
      if (!other) return done(source, tr('选择整边贴合的两个房间', 'Align the full side of the adjacent room'));
      const x = Math.min(r.x - r.w / 2, other.x - other.w / 2),
        z = Math.min(r.z - r.d / 2, other.z - other.d / 2);
      const width = Math.max(r.x + r.w / 2, other.x + other.w / 2) - x,
        depth = Math.max(r.z + r.d / 2, other.z + other.d / 2) - z;
      f.rooms = f.rooms.filter((a) => a !== other);
      Object.assign(r, suite(r.id, x + width / 2, z + depth / 2, width, depth));
    } else if (r && key === 'turn') {
      const m = snapshotRoom(data, level, r),
        items = data.items.filter((t) => !t.stored && t.floor === level && inside(r, t));
      turnRoom(m);
      Object.assign(r, { ...m.room, x: r.x, z: r.z });
      items.forEach((p, i) =>
        Object.assign(p, m.items[i], { x: m.items[i].x + r.x, z: m.items[i].z + r.z, floor: level }),
      );
    } else if (r && key === 'collect') {
      (life.roomPlans ??= []).push(snapshotRoom(data, level, r));
      save();
      this.hint = tr('已收藏，可跨地区复用', 'Saved for reuse across regions');
      return done(source);
    } else if (key.startsWith('remove')) {
      life.roomPlans?.splice(+key.slice(6), 1);
      save();
      return done(source);
    } else if (key.startsWith('paste') || key === 'copy') {
      this.clip = r && key === 'copy' ? snapshotRoom(data, level, r) : life.roomPlans?.[+key.slice(5)];
      this.tool = 'paste';
      return done(source);
    } else {
      this.tool = key;
      this.clip = undefined;
      this.route = false;
      return done(source);
    }
    done(data);
  }
  private gesture(source: HouseData, level: number, p: Point, q: Point, done: Changed) {
    const data = structuredClone(source),
      plan = layout(data.design),
      f = getFloor(data, level);
    const id = () => crypto.randomUUID(),
      tool = this.tool;
    this.hint = '';
    this.start = undefined;
    this.pending = '';
    this.route = false;
    const near = (line: Wall) => inside(wallRect(line), p, -0.25);
    const room = f.rooms.find((r) => inside(r, p, -0.19)),
      wall = f.walls.find(near);
    const hit = room && suiteEdges(room).findIndex(near);
    if (tool === 'room' || tool === 'line') {
      if (tool === 'room') {
        const w = snap(Math.abs(p.x - q.x)),
          d = snap(Math.abs(p.z - q.z));
        if (Math.min(w, d) < 1.6) return done(source, tr('房间每边至少 1.6 米', 'Minimum side 1.6 m'));
        f.rooms.push(suite((this.selected = id()), round((p.x + q.x) / 2), round((p.z + q.z) / 2), w, d));
      } else {
        const hor = Math.abs(q.x - p.x) > Math.abs(q.z - p.z),
          a = hor ? p.x : p.z,
          b = hor ? q.x : q.z;
        if (Math.abs(b - a) < 0.4) return done(source, tr('墙段过短', 'Wall too short'));
        f.walls.push({
          id: (this.selected = id()),
          axis: hor ? 'x' : 'z',
          at: hor ? p.z : p.x,
          lo: Math.min(a, b),
          hi: Math.max(a, b),
          cuts: [],
        });
      }
      this.tool = 'select';
    } else if (tool === 'paste' && this.clip) {
      const m = structuredClone(this.clip);
      f.rooms.push({ ...m.room, id: (this.selected = id()), x: q.x, z: q.z });
      data.items.push(...m.items.map((t) => ({ ...t, x: q.x + t.x, z: q.z + t.z, id: id(), floor: level })));
      this.tool = 'select';
      this.clip = undefined;
    } else if (tool === 'select') {
      this.selected = wall?.id ?? room?.id ?? '';
      const dx = snap(q.x - p.x),
        dz = snap(q.z - p.z);
      if (!dx && !dz) return done(source);
      if (wall) {
        wall.at = snap(wall.at + (wall.axis === 'x' ? dz : dx));
      } else if (room) {
        if (hit !== undefined && hit >= 0) {
          const axis = hit % 2 ? 'x' : 'z',
            size = hit % 2 ? 'w' : 'd',
            delta = hit % 2 ? dx : dz,
            sign = hit < 2 ? 1 : -1;
          const line = suiteEdges(room)[hit];
          for (const a of f.rooms) {
            if (a !== room) {
              const b = suiteEdges(a)[(hit + 2) % 4];
              if (b.at !== line.at || b.lo >= line.hi || b.hi <= line.lo) continue;
            }
            a[axis] = round(a[axis] + delta / 2);
            a[size] = round(a[size] + sign * delta * (a === room ? 1 : -1));
          }
        } else {
          for (const t of data.items)
            if (t.floor === level && !t.stored && inside(room, t)) {
              t.x += dx;
              t.z += dz;
            }
          room.x += dx;
          room.z += dz;
        }
      }
    } else {
      const edge =
        wall ??
        (room && hit !== undefined && hit >= 0
          ? suiteEdges(room)[hit]
          : plan.edges.find((a) => a.level === level && a.id.startsWith('edge') && near(a)));
      if (!edge) return done(source, tr('请点在墙线上', 'Tap a wall'));
      const position = edge.axis === 'x' ? q.x : q.z,
        old = edge.axis === 'x' ? p.x : p.z;
      const remaining = edge.cuts.filter(
        (c) =>
          Math.abs(c.at - old) > c.size / 2 + 0.15 &&
          (tool === 'fill' || Math.abs(c.at - position) > (c.size + this.size) / 2 + 0.24),
      );
      if (tool !== 'fill') {
        const cut: Cut = {
          at: position,
          size: this.size,
          kind: tool as Cut['kind'],
          style: data.design.window,
        };
        if (!available(cut, edge.lo, edge.hi, remaining)) return done(source, label('cut'));
        if (
          tool !== 'window' &&
          level > 0 &&
          edge.id.startsWith('edge') &&
          'face' in edge &&
          'inside' in edge &&
          !edge.inside
        ) {
          const offset = (edge.face as number) >= 2 ? -0.4 : 0.4;
          if (
            !plan.parts.some(
              (t) =>
                t.level === level &&
                ['deck', 'floor'].includes(t.kind) &&
                inside(
                  t,
                  edge.axis === 'x'
                    ? { x: position, z: edge.at + offset }
                    : { x: edge.at + offset, z: position },
                ),
            )
          )
            return done(source, label('support'));
        }
        remaining.push(cut);
      }
      if (wall) wall.cuts = remaining;
      else if (room && hit !== undefined && hit >= 0)
        room.open[hit] = remaining.map((c) => ({ ...c, at: c.at - (hit % 2 ? room.z : room.x) }));
      else f.changes[edge.id] = remaining;
    }
    done(data);
  }
  bind(
    canvas: HTMLCanvasElement,
    ctx: CanvasRenderingContext2D,
    k: number,
    data: HouseData,
    level: number,
    plan: HouseLayout,
    done: Changed,
    selectFurniture: (index: number) => void,
  ) {
    const f = data.design.draft?.levels[level],
      w = data.design.width,
      h = data.design.depth;
    ctx.save();
    ctx.lineWidth = 1 / k;
    ctx.strokeStyle = '#fff6';
    for (let x = Math.ceil(-w / 2); x <= w / 2; x++) ctx.strokeRect(x, -h / 2, 0, h);
    for (let z = Math.ceil(-h / 2); z <= h / 2; z++) ctx.strokeRect(-w / 2, z, w, 0);
    for (const r of [...(f?.rooms ?? []), ...(f?.walls ?? []).map((a) => ({ ...wallRect(a), id: a.id }))]) {
      if (r.id === this.selected) {
        ctx.fillStyle = '#228a9440';
        ctx.strokeStyle = '#006d6b';
        ctx.lineWidth = 3 / k;
        ctx.fillRect(r.x - r.w / 2, r.z - r.d / 2, r.w, r.d);
        ctx.strokeRect(r.x - r.w / 2, r.z - r.d / 2, r.w, r.d);
      }
    }
    for (const p of plan.holes)
      if (p.level === level) {
        ctx.fillStyle = p.door ? '#fff7db' : '#40afca';
        ctx.fillRect(p.x - p.w / 2, p.z - p.d / 2, p.w, p.d);
      }
    let marker: { x: number; z: number; index: number } | undefined;
    if (this.route) {
      const floorY = plan.rise + level * data.design.height;
      const boxes = houseBoxes({ id: 'preview', house: data, yaw: 0, x: 0, y: 0, z: 0 } as any);
      const start = plan.holes.find((a) => a.level === level && a.door && a.exterior),
        goal = data.items.find((t) => t.floor === level && !t.stored && ['cushions', 'nest'].includes(t.kind));
      if (start && goal) {
        const initial: [number, number, number] = [start.x, floorY, start.z];
        const site = { ground: () => floorY, fluid: () => null, boxes };
        const pieces = data.items.filter((t) => !t.stored);
        const seat = 'preview-furniture' + (plan.parts.length + pieces.indexOf(goal));
        const trail = traceGuest(
          initial,
          [goal.x, floorY, goal.z],
          guestField(site, initial, 0.32, new Set([seat])),
        );
        const station = pieces.find(
          (t) => t.floor === level && t.kind === (goal.kind === 'nest' ? 'bowl' : 'table'),
        );
        const player = guestField(site, initial, 0.36);
        const target = station ?? goal;
        const stops: Vec[] = [
          [0, 1.26],
          [-1.26, 0],
          [1.26, 0],
          [0, -1.26],
        ].map(([dx, dz]) => [target.x + dx, floorY, target.z + dz] as Vec);
        const end = stops.find(
          ([x, y, z]) =>
            player(x, z, y).point && (plan.rooms.some((r) => r.level === level && inside(r, { x, z }, 0.36))||inWing(plan.wing,x,z,.36)),
        );
        const path = end && traceGuest(initial, end, player);
        for (const [route, colour] of [
          [path, '#3355a5'],
          [trail, '#03655e'],
        ] as const) {
          if (!route) continue;
          ctx.fillStyle = route.arrived ? colour : '#aa3926';
          for (const [x, , z] of route.points) {
            ctx.beginPath();
            ctx.arc(x, z, route === path ? 0.13 : 0.077, 0, Math.PI * 2);
            ctx.fill();
          }
          if (!route.arrived) {
            const point = route.points.at(-1) ?? initial;
            const index = data.items.indexOf(
              pieces[Number(route.blocker?.split('-furniture')[1]) - plan.parts.length],
            );
            marker = { x: point[0], z: point[2], index };
            ctx.beginPath();
            ctx.arc(marker.x, marker.z, 0.23, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        this.hint =
          tr('蓝 · 玩家 ', 'Blue · Player ') +
          (path?.arrived ? '✓' : '×') +
          tr('　绿 · 伙伴 ', '  Green · Guest ') +
          (trail.arrived ? '✓' : '×') +
          (marker && marker.index >= 0
            ? tr('　点红点调整家具', '  Tap red dot to move furniture')
            : marker
              ? tr('　检查墙、门与家具', '  Check doors, walls and furniture')
              : tr('　邀约时复查院外', '  Yard checked on invite'));
      } else
        this.hint = tr('需要同层入口和坐垫或软窝', 'Place an entrance and a cushion or nest on this floor');
      canvas.parentElement!.querySelector('.room-message')!.textContent = this.hint;
    }
    const dot = (p: Point) => {
      ctx.fillStyle = '#bb5426';
      ctx.beginPath();
      ctx.arc(p.x, p.z, 5 / k, 0, Math.PI * 2);
      ctx.fill();
    };
    if (this.start) dot(this.start);
    ctx.restore();
    const point = (e: PointerEvent) => {
      const b = canvas.getBoundingClientRect();
      return {
        x: snap((((e.clientX - b.left) * 520) / b.width - 260) / k),
        z: snap((((e.clientY - b.top) * 320) / b.height - 160) / k),
      };
    };
    const image = ctx.getImageData(0, 0, 520, 320);
    let down: Point | undefined;
    canvas.onpointerdown = (e) => {
      if (!e.isPrimary) {
        down = undefined;
        this.start = undefined;
        ctx.putImageData(image, 0, 0);
        return;
      }
      canvas.setPointerCapture(e.pointerId);
      down = point(e);
    };
    canvas.onpointercancel = () => {
      down = undefined;
      this.start = undefined;
      ctx.putImageData(image, 0, 0);
    };
    canvas.onpointermove = (e) => {
      const a = this.start ?? down;
      if (!a || !e.isPrimary) return;
      const b = point(e);
      ctx.putImageData(image, 0, 0);
      ctx.save();
      ctx.strokeStyle = '#0d7365';
      ctx.lineWidth = 3 / k;
      if (this.tool === 'room') ctx.strokeRect(a.x, a.z, b.x - a.x, b.z - a.z);
      else {
        ctx.beginPath();
        ctx.moveTo(a.x, a.z);
        const horizontal = Math.abs(b.x - a.x) > Math.abs(b.z - a.z);
        ctx.lineTo(
          this.tool === 'line' && !horizontal ? a.x : b.x,
          this.tool === 'line' && horizontal ? a.z : b.z,
        );
        ctx.stroke();
      }
      ctx.restore();
      dot(a);
      dot(b);
      canvas.parentElement!.querySelector('.room-message')!.textContent =
        numbered(Math.abs(b.x - a.x)) + ' × ' + numbered(Math.abs(b.z - a.z)) + ' m';
    };
    canvas.onpointerup = (e) => {
      if (!down || !e.isPrimary) return;
      const a = this.start ?? down,
        b = point(e);
      down = undefined;
      if (marker && marker.index >= 0 && dist(a, marker) < 0.45 && dist(a, b) < 0.2)
        return selectFurniture(marker.index);
      if (dist(a, b) < 0.2 && !this.start && ['room', 'line'].includes(this.tool)) {
        this.start = a;
        this.hint = '';
        return done(data);
      }
      this.gesture(data, level, a, dist(a, b) < 0.2 ? a : b, done);
    };
  }
}
