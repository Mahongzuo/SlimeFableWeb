import * as T from 'three';
import type { Box, Vec } from '../../slime/types';
import { L, tx, onLocale } from '../../i18n/locale';
import { addItem, type LifeData } from '../../life/state';
import { grantBuff } from '../../life/cooking';
import { ISLAND_SECRETS, isSecretSolved } from '../island-secrets';
import type { Interactable } from '../../zones/types';
import { themeAt, roomTitle } from './room-recipes';
import type { Neighborhood } from '../neighbors/runtime';
import { roster } from '../neighbors/roster';
import type { RanchRuntime } from '../ranch-runtime';
import { spawnPackModel, type SpawnedPackModel } from '../model-pack';
import { activities, canInteract, nearby, pour, type Fixture } from './activities';
import { gap, guestField, guestPath, type Probe, type Trail } from './guest-path';
import { wishes } from './wishes';
const tr = (a: string, b: string) => tx(L(a, b));
export type LivingSite = {
  teaGuest?: Neighborhood['borrowTeaGuest'];
  day?: () => string;
  boxes: () => Box[];
  hour: () => number;
  setHour: (h: number) => void;
  enabled: () => boolean;
};
type Host = {
  life: LifeData;
  save: () => void;
  toast: (s: string, ms?: number) => void;
  ground: (x: number, z: number) => number | null;
  fluid: (x: number, z: number) => number | null;
};
type Visit = {
  actor: Pick<SpawnedPackModel, 'group' | 'dispose' | 'setPose'>;
  neighbor?: ReturnType<Neighborhood['borrowTeaGuest']>;
  id?: string;
  following?: boolean;
  spot: Fixture;
  seat: Fixture;
  stage: 'search' | 'walk' | 'bowl' | 'sit' | 'tea' | 'return' | 'sleep';
  probe: Probe;
  search: Generator<void, Trail>;
  index: number;
  time: number;
  route: Vec[];
  bridge: boolean;
  history: Vec[];
};
const labels = () => ({
  table: tr('开一席茶', 'Host tea'),
  bowl: tr('安顿伙伴', 'Settle a pet'),
  nest: tr('安顿伙伴', 'Settle a pet'),
  bed: tr('枕畔小憩', 'Rest'),
  lamp: tr('点灯换色', 'Lantern colour'),
  desk: tr('窗下读书', 'Read at desk'),
});
export class LivingHomes {
  private list: Fixture[] = [];
  private active?: Visit;
  private readonly visitor = new T.Vector3();
  get visitorPosition() {
    return this.active?.actor.group.getWorldPosition(this.visitor);
  }
  private dialog = document.createElement('dialog');
  private focus?: Fixture;
  private help = false;
  private interval = 4;
  private streetInterval = 6;
  private get guestDay() {
    return this.site.day?.() ?? new Date().toISOString().slice(0, 10);
  }
  private theme(f: Fixture) {
    return f.home?.house && f.item ? themeAt(f.home.house, f.item, f.plan) : '';
  }
  private dots = new T.Group();
  private effects = new T.Group();
  private light = new T.PointLight(0xffbf75, 0, 6.5);
  private bulbs: { node: T.Mesh; source: Fixture }[] = [];
  private off: () => void;
  private get life() {
    return this.host.life;
  }
  get open() {
    return this.dialog.open;
  }
  constructor(
    private site: LivingSite,
    private ranch: RanchRuntime,
    private root: T.Group,
    private host: Host
  ) {
    this.light.visible = false;
    this.root.add(this.dots, this.effects, this.light);
    this.dialog.className = 'house-guide home-invite';
    this.dialog.dataset.i18nSkip = '';
    document.body.append(this.dialog);
    this.dialog.oncancel = (e) => {
      e.preventDefault();
      this.back();
    };
    this.dialog.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === 'F1' || e.key === 'Escape') {
        e.preventDefault();
        if (e.repeat) return;
        if (e.key === 'F1') {
          this.help = !this.help;
          this.paint();
        } else this.back();
      }
    };
    this.dialog.onclick = (e) => {
      const k = (e.target as HTMLElement).closest('button')?.dataset.visitHome;
      if (k) this.action(k);
    };
    this.off = onLocale(() => {
      if (this.open) this.paint();
    });
  }
  private back() {
    if (this.help) {
      this.help = false;
      this.paint();
    } else this.dialog.close();
  }
  private notice(s: string) {
    this.host.toast(s, 3200);
  }
  private resetGroup(g: T.Group) {
    for (const o of g.children)
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    g.clear();
  }
  clear() {
    if (this.open) this.dialog.close();
    const v = this.active;
    this.active = undefined;
    this.interval = 18;
    if (v?.id) this.ranch.setGuest();
    else if (v) v.actor.dispose();
    this.resetGroup(this.dots);
  }
  dispose() {
    this.clear();
    this.off();
    this.dialog.remove();
    this.resetGroup(this.effects);
    this.root.remove(this.light, this.dots, this.effects);
  }
  checkScene() {
    if ((this.active || this.open) && !this.site.enabled()) this.clear();
  }
  load() {
    this.clear();
    this.list = activities(this.life, this.host.ground);
    this.resetGroup(this.effects);
    this.bulbs = [];
    for (const source of this.list.filter((s) => s.kind === 'lamp')) {
      const node = new T.Mesh(
        new T.SphereGeometry(0.19, 12, 8),
        new T.MeshBasicMaterial({ color: 0xffdf89, transparent: true, opacity: 0.78 })
      );
      node.position.fromArray(source.point);
      node.position.y += 1.24;
      this.effects.add(node);
      this.bulbs.push({ source, node });
    }
    this.light.visible = false;
    this.light.intensity = 0;
  }
  private lights(p: Vec) {
    if (!this.bulbs.length) return;
    let min = 24;
    this.light.intensity = 0;
    for (const { source, node } of this.bulbs) {
      const n = source.item?.light ?? 0,
        d = Math.hypot(gap(source.point, p), (source.point[1] - p[1]) * 1.7);
      node.visible = !!n && d < 45;
      if (!node.visible) continue;
      const color = [0, 0xffbf73, 0xb1e5ff, 0xff99a6][n];
      node.material.color.setHex(color);
      if (d < min) {
        min = d;
        this.light.position.copy(node.position);
        this.light.color.setHex(color);
        this.light.intensity = this.night ? 9 : 3.6;
      }
    }
    // Zero intensity alone still adds a point light to every lit material.
    this.light.visible = this.light.intensity > 0;
  }
  spots(player: Vec): Interactable[] {
    if (!this.site.enabled()) return [];
    const titles = labels();
    return this.list
      .filter(
        (s) =>
          titles[s.kind] &&
          gap(player, s.point) < 3 &&
          Math.abs(s.point[1] - player[1]) < 1.65 &&
          canInteract(player, s)
      )
      .map((s) => ({
        id: 'living-' + s.id,
        position: s.point,
        radius: 2.3,
        prompt: () => ({
          title:
            this.active?.spot === s && this.active.stage === 'sit' ? tr('斟茶', 'Pour tea') : titles[s.kind],
          sub: tr('按 F 或点按 · 自建家园', 'F or tap · Your home'),
        }),
        act: () => {
          this.focus = s;
          this.help = false;
          this.paint();
          this.dialog.showModal();
        },
      }));
  }
  private wish(i: number) {
    this.life.records['living-wish-' + i] ??= Date.now();
  }
  private get night() {
    return this.site.hour() >= 18 || this.site.hour() < 6;
  }
  private paint() {
    const f = this.focus!,
      v = this.active;
    const button = (k: string, t: string) =>
      '<button type="button" data-visit-home="' + k + '">' + t + '</button>';
    let html = '';
    if (this.help)
      html =
        '<p>' +
        tr(
          '从 V 的自由建房选择水岸茶舍。退出建造后靠近桌边按 F 或点提示。一楼或庭院的茶桌旁要有一个空垫，门、桥和座位间留出通路。伙伴到座后再按 F 斟茶，可免费喝清茶。',
          'Pick Tea house in Design a home. Exit build mode, approach the table and press F or tap. Keep a cushion on the ground floor or in the yard, with clear doors, bridge and aisle. Press F again when seated. Plain tea is free.'
        ) +
        '</p><p>' +
        tr(
          '茶桌、坐垫和灯或屏风同室可挂门牌。欢迎街坊后，白天在家附近等候，每天一位空闲街坊来访。挡路时进建造模式移开屏风，重新邀请。食盆和软窝放在一起可请伙伴留宿。点灯后去书案读线索。三条心愿都可以跳过。',
          'Keep a tea table, cushion and lamp or screen in one room. Turn on the welcome sign and stay nearby in daylight for one available neighbour per day. Move screens in build mode and invite again. Pair bowl and nest for pets. Light a lamp and read at a desk. All three wishes are optional.'
        ) +
        '</p>';
    else if (f.kind === 'lamp')
      html = [tr('熄灯', 'Off'), tr('琥珀', 'Amber'), tr('月白', 'Moonlight'), tr('桃花', 'Peach')]
        .map((a, i) => button('lamp' + i, a))
        .join('');
    else if (f.kind === 'bed')
      html = nearby(this.list, f, 'lamp').length
        ? button('rest', tr('小憩，保持时段', 'Rest now')) +
          button('day', tr('睡到清晨', 'Sleep until dawn')) +
          button('night', tr('休息到夜晚', 'Rest until night'))
        : tr('请在床边摆一盏灯', 'Add a bedside lamp');
    else if (f.kind === 'desk')
      html = nearby(this.list, f, 'shelf').length
        ? button('read', tr('翻阅凝露秘录', 'Read the island almanac'))
        : tr('在书案旁放一个藏书格', 'Place a bookcase near the desk');
    else if (f.floor)
      html = tr(
        '伙伴只到一楼和庭院，请将茶席或软窝搬到一楼。',
        'Move the tea service or nest to the ground floor or courtyard.'
      );
    else if (v) {
      html =
        v.spot === f && v.stage === 'sit'
          ? button('plain', tr('斟清茶 · 免费', 'Plain tea · Free')) +
            button('crop-tea', tr('茶叶 × 1', 'Tea leaf × 1')) +
            button('forage-lotus-dew', tr('莲露 × 1', 'Lotus dew × 1'))
          : tr('已有伙伴赴约', 'A guest is visiting');
      html += button('leave', tr('送客', 'See guest out'));
    } else {
      const opt = this.life.records['living-auto'];
      html =
        button('invite', tr('邀请附近的伙伴', 'Invite nearby companion')) +
        button('demo', tr('请小狐狸来体验', 'Invite a visiting fox')) +
        button(
          'auto',
          opt ? tr('关闭附近来访', 'Disable nearby visits') : tr('允许附近来访', 'Allow nearby visits')
        );
    }
    const theme = this.theme(f);
    if (f.home && f.kind === 'table' && !f.floor && this.site.teaGuest && !this.help) {
      const seat = nearby(this.list, f, 'cushions', 2.25)[0] ?? nearby(this.list, f, 'chair', 2.25)[0];
      if (!seat || theme !== 'tea')
        html +=
          '<p>' +
          (!seat
            ? tr('茶室还缺茶桌旁的坐垫或椅子。', 'Place a cushion or chair next to the tea table.')
            : tr('在同一间房添一盏灯或一扇屏风。', 'Add a lamp or screen in this room.')) +
          '</p>';
      else {
        const opt = this.life.records['welcome-' + f.home.id],
          last = this.life.records['guestbook-' + f.home.id];
        html += button(
          'welcome',
          opt
            ? tr('门牌 · 暂停街坊来访', 'Sign · Pause neighbour visits')
            : tr('门牌 · 欢迎街坊', 'Sign · Welcome neighbours')
        );
        if (last && roster[(last % 100) - 1])
          html +=
            '<p>' +
            tx(roster[(last % 100) - 1].name) +
            tr(' · 窗边这杯茶，喝得真舒心。', ' · That tea by the window made my day.') +
            '</p>';
      }
    }
    this.dialog.innerHTML =
      '<h2>' +
      (theme ? roomTitle(theme) + ' · ' : '') +
      labels()[f.kind] +
      '</h2><div>' +
      html +
      '</div>' +
      wishes(this.life) +
      button('help', this.help ? tr('返回', 'Back') : tr('F1 帮助', 'F1 Help')) +
      button('close', tr('关闭', 'Close'));
    // Replacing the controls otherwise leaves the next F1 on document.body.
    if (this.open)
      this.dialog.querySelector<HTMLButtonElement>('[data-visit-home=help]')?.focus({ preventScroll: true });
  }
  private action(key: string) {
    const f = this.focus!,
      v = this.active;
    if (key === 'help') {
      this.help = !this.help;
      this.paint();
      return;
    }
    if (key === 'welcome' && f.home) {
      const name = 'welcome-' + f.home.id;
      this.life.records[name] = this.life.records[name] ? 0 : 1;
      this.host.save();
      this.paint();
      return;
    }
    if (key === 'auto') {
      this.life.records['living-auto'] = this.life.records['living-auto'] ? 0 : 1;
      this.host.save();
      this.paint();
      return;
    }
    this.dialog.close();
    if (key === 'invite' || key === 'demo') return this.invite(f, key === 'demo');
    if (key === 'leave') return this.leave();
    if (key === 'close') return;
    if (['plain', 'crop-tea', 'forage-lotus-dew'].includes(key) && v?.spot === f && v.stage === 'sit') {
      if (!pour(this.life, v.id, key === 'plain' ? '' : key, Date.now()))
        return this.notice(tr('材料不足，可选清茶', 'Missing ingredients. Try plain tea.'));
      v.stage = 'tea';
      v.time = 0;
      v.actor.setPose?.('sniff');
      if (v.bridge) this.wish(0);
      this.notice(tr('清茶入盏 · 垂钓与滑翔祝福', 'Tea served · Fishing and gliding boost'));
      this.resetGroup(this.dots);
      for (let i = 0; i < 6; i++) {
        const puff = new T.Mesh(
          new T.SphereGeometry(0.045, 6, 5),
          new T.MeshBasicMaterial({ color: 0xfffbe3, transparent: true, opacity: 0.48, depthWrite: false })
        );
        this.dots.add(puff);
      }
    } else if (key.startsWith('lamp') && f.item) f.item.light = Number(key.at(-1));
    else if (key === 'read') {
      if (this.night && f.windows && nearby(this.list, f, 'lamp', 4).some((a) => a.item?.light)) this.wish(1);
      const next = ISLAND_SECRETS.find((s) => !isSecretSolved(this.life, s.id));
      this.notice(
        next
          ? tx(next.name) + ' · ' + tx(next.hint)
          : tr('六相奇境已全部解开', 'All island secrets discovered')
      );
    } else if (['rest', 'night', 'day'].includes(key)) {
      if (key !== 'rest') this.site.setHour(key === 'night' ? 21 : 7);
      grantBuff(this.life, 'move_speed', '🛏️ 安眠充沛', 900000, 'cottage-bed', Date.now());
      this.notice(tr('安眠充沛 · 移速提升 15 分钟', 'Rested · Speed boost for 15 minutes'));
    }
    this.host.save();
  }
  invite(f: Fixture, demo = false, auto = false, street = false) {
    if (this.active || f.floor || !this.site.enabled()) return;
    const fail = (s: string) => {
      if (!auto) this.notice(s);
    };
    const tea = f.kind === 'table',
      spot = tea ? f : f.kind === 'nest' ? nearby(this.list, f, 'bowl', 4)[0] : f;
    const seat =
      spot &&
      (nearby(this.list, spot, tea ? 'cushions' : 'nest', tea ? 2.25 : 4)[0] ??
        (street && tea ? nearby(this.list, spot, 'chair', 2.25)[0] : undefined));
    if (!seat)
      return fail(
        tea
          ? tr('请在茶桌旁留一个坐垫', 'Place a cushion by the table')
          : tr('请将软窝和食盆放在一起', 'Pair a nest with a bowl')
      );
    const candidates =
      demo || street
        ? []
        : this.ranch
            .availableGuests()
            .filter((p) => gap(p.position, spot.point) < (auto ? 8 : 32) && (!auto || !p.animal.following))
            .sort(
              (a, b) =>
                Number(b.animal.following) - Number(a.animal.following) ||
                gap(a.position, spot.point) - gap(b.position, spot.point)
            );
    const pet = candidates.find((a) => !f.home || a.body.radius <= 0.64) ?? candidates[0];
    if (!street && !demo && !pet)
      return fail(
        tr('附近没有空闲伙伴，可以邀请体验小狐狸', 'No free companion nearby. Try the visiting fox.')
      );
    if (pet && pet.body.radius > 0.64 && f.home)
      return fail(tr('伙伴体型较大，试试院子里的茶席', 'This guest needs a courtyard setting'));
    const boxes = this.site.boxes(),
      probe = guestField(
        { ...this.host, boxes },
        spot.point,
        pet?.body.radius ?? 0.29,
        new Set([seat.blockedBy, ...(tea ? [] : [spot.blockedBy])])
      );
    let start = pet?.position;
    if (!start) {
      const ends: Vec[] = [];
      for (const box of boxes)
        if (box.name.startsWith('drawn-footbridge-')) {
          const x = (box.min[0] + box.max[0]) / 2,
            z = (box.min[2] + box.max[2]) / 2;
          const p: Vec = [x, box.max[1], z];
          if (gap(p, spot.point) < 23 && gap(p, spot.path) < 14) ends.push(p);
        }
      ends.sort((a, b) => gap(b, spot.point) - gap(a, spot.point));
      const from = ends[0];
      if (from) {
        const d = Math.max(1, gap(from, spot.point)),
          x = from[0] + (1.4 * (from[0] - spot.point[0])) / d,
          z = from[2] + (1.4 * (from[2] - spot.point[2])) / d;
        ends.unshift([x, this.host.ground(x, z) ?? from[1], z]);
      }
      ends.push(spot.path);
      for (const candidate of ends) {
        const p = probe(candidate[0], candidate[2], candidate[1]).point;
        if (p) {
          start = p;
          break;
        }
      }
    }
    if (!start) return fail(tr('院外没有空地，请检查门前位置', 'Clear space outside the entrance'));
    const neighbor = street ? this.site.teaGuest?.(this.life.records['living-visits'] ?? 0) : undefined;
    if (street && !neighbor) return;
    const actor =
      neighbor ??
      pet?.model ??
      spawnPackModel(T, 'ranch-fox', 0.66, { companion: true, outline: false, placeholder: false });
    if (!pet) {
      this.root.add(actor.group);
      actor.group.position.fromArray(start);
    } else this.ranch.setGuest(pet.animal.id);
    this.active = {
      actor,
      neighbor,
      id: pet?.animal.id,
      following: pet?.animal.following,
      spot,
      seat,
      probe,
      stage: 'search',
      search: guestPath(start, tea ? seat.point : spot.point, probe),
      index: 0,
      time: 0,
      route: [],
      bridge: false,
      history: [start],
    };
    if (!auto) this.notice(tr('正在找路 · 沿露珠查看路线', 'Finding a path · Follow the dew drops'));
  }
  private leave() {
    const v = this.active;
    if (!v) return;
    this.resetGroup(this.dots);
    if (v.history.length < 2) return this.clear();
    v.route = [...v.history].reverse();
    v.index = 0;
    v.stage = 'return';
    v.time = 0;
  }
  private showRoute(trail: Trail) {
    this.resetGroup(this.dots);
    for (const [i, p] of trail.points.entries())
      if (i % 3 === 0 || i === trail.points.length - 1) {
        const drop = new T.Mesh(
          new T.SphereGeometry(0.063, 7, 6),
          new T.MeshBasicMaterial({ color: trail.arrived ? 0x7cebd9 : 0xef7643 })
        );
        drop.position.fromArray(p);
        drop.position.y += 0.12;
        this.dots.add(drop);
      }
  }
  update(dt: number, player: Vec) {
    this.lights(player);
    const v = this.active;
    if (!v) {
      if (this.site.teaGuest && !this.open && (this.streetInterval -= dt) <= 0) {
        this.streetInterval = 40;
        const hour = this.site.hour(),
          day = this.guestDay;
        if (hour >= 8 && hour < 19 && !this.life.records['street-tea-' + day]) {
          const room = this.list.find(
            (t) =>
              !t.floor &&
              t.kind === 'table' &&
              t.home &&
              this.life.records['welcome-' + t.home.id] &&
              gap(t.point, player) < 20 &&
              this.theme(t) === 'tea'
          );
          if (room) {
            this.invite(room, false, true, true);
            if (this.active) return;
          }
        }
      }
      if (this.life.records['living-auto'] && !this.open && (this.interval -= dt) < 0) {
        this.interval = 18;
        const f = this.list.find(
          (t) => !t.floor && ['table', 'bowl'].includes(t.kind) && gap(t.point, player) < 11
        );
        if (f) this.invite(f, false, true);
      }
      return;
    }
    if (
      (v.id &&
        !this.ranch
          .availableGuests()
          .some((p) => p.animal.id === v.id && p.animal.following === v.following && p.model === v.actor)) ||
      gap(player, v.spot.point) > 40
    )
      return this.clear();
    v.neighbor?.advance(
      dt,
      v.stage === 'walk' || v.stage === 'return',
      v.stage === 'sit' || v.stage === 'tea',
      v.seat.kind === 'chair'
    );
    const g = v.actor.group;
    const position = () => g.position.toArray() as Vec;
    v.time += dt;
    if (v.stage === 'search') {
      const step = v.search.next();
      if (!step.done) return;
      this.showRoute(step.value);
      if (!step.value.arrived) {
        if (v.neighbor) return this.clear();
        const blocked = step.value.blocker ?? '';
        this.notice(
          blocked === 'water'
            ? tr('水路不通，请画路接桥', 'Water blocks the path. Draw a bridge.')
            : blocked.includes('furniture')
            ? tr('家具挡住路线，请移动后再试', 'Furniture in the way. Move it and retry.')
            : tr('通路受阻，请检查院门、房门和家具', 'Blocked. Check both gates, doors and furniture.')
        );
        v.stage = 'return';
        v.time = -3;
        v.route = [];
        return;
      }
      v.route = step.value.points;
      v.index = 0;
      v.stage = 'walk';
      v.time = 0;
    }
    if (v.stage === 'tea') {
      this.dots.children.forEach((o, i) => {
        const a = (v.time * 0.67 + i / 6) % 1;
        o.position.fromArray(v.spot.point);
        o.position.add(new T.Vector3(0.12 * Math.sin(5 * a), 1 + a * 0.52, 0.075 * Math.cos(8 * a)));
        o.scale.setScalar(Math.sin(Math.PI * a));
      });
      if (v.time > 1.6) v.actor.setPose?.('happy');
      if (v.time > 4) this.leave();
      return;
    }
    if (v.stage === 'bowl') {
      if (v.time > 2) {
        v.stage = 'search';
        v.time = 0;
        v.search = guestPath(position(), v.seat.point, v.probe);
      }
      return;
    }
    if (v.stage === 'sit' || v.stage === 'sleep') {
      if (!this.open && v.time > (v.stage === 'sleep' ? 9 : v.neighbor ? 22 : 90)) this.leave();
      return;
    }
    if (v.time < 0) return;
    let budget = 2.15 * Math.min(0.1, dt);
    while (v.index < v.route.length && budget > 0) {
      const p = v.route[v.index],
        here = position(),
        d = gap(p, here);
      if (d > 0.001 && !v.probe(p[0], p[2], here[1]).point) {
        // Topology changes rebuild the site. Check moving obstacles again before every step.
        if (v.stage === 'return') return this.clear();
        v.stage = 'search';
        v.search = guestPath(here, v.route.at(-1)!, v.probe);
        v.time = 0;
        return;
      }
      if (d > 0.001) {
        g.rotation.y = Math.atan2(p[0] - here[0], p[2] - here[2]);
        v.actor.setPose?.('walk', 2);
      }
      g.position.lerp(new T.Vector3(...p), d > 0.001 ? Math.min(1, budget / d) : 1);
      if (d <= budget + 0.0001) {
        if (v.stage === 'walk') {
          v.history.push(p);
          if (v.probe(p[0], p[2], p[1]).bridge) v.bridge = true;
        }
        v.index++;
      }
      budget -= d;
    }
    if (v.index < v.route.length) return;
    if (v.stage === 'return') return this.clear();
    v.time = 0;
    this.resetGroup(this.dots);
    if (v.spot.kind === 'bowl' && gap(position(), v.spot.point) < 0.28) {
      v.stage = 'bowl';
      v.actor.setPose?.('eat');
      return;
    }
    const tea = v.spot.kind === 'table';
    v.stage = tea ? 'sit' : 'sleep';
    g.position.y += v.neighbor && v.seat.kind === 'chair' ? 0.04 : tea ? 0.14 : 0.19;
    g.rotation.y = Math.atan2(v.spot.point[0] - g.position.x, v.spot.point[2] - g.position.z);
    v.actor.setPose?.(tea ? 'sit' : 'sleep');
    if (!tea) this.wish(2);
    if (v.neighbor && v.spot.home) {
      const dayKey = 'street-tea-' + this.guestDay;
      if (!this.life.records[dayKey]) addItem(this.life, 'crop-tea');
      this.life.records[dayKey] = 1;
      const key = 'guestbook-' + v.spot.home.id;
      this.life.records[key] =
        (Math.floor((this.life.records[key] || 0) / 100) + 1) * 100 + v.neighbor.index + 1;
    }
    this.life.records['living-visits'] = (this.life.records['living-visits'] ?? 0) + 1;
    this.host.save();
    this.notice(
      v.neighbor
        ? v.neighbor.name +
            tr(' 带来茶叶 × 1，靠近茶桌按 F 斟茶', ' brought a tea leaf. Press F by the table to pour.')
        : tea
        ? tr('伙伴已就座，靠近茶桌按 F 斟茶', 'Your guest is seated. Press F by the table to pour.')
        : tr('伙伴在新窝睡着了', 'Your guest is asleep in the nest')
    );
  }
}
