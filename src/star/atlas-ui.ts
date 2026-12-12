import * as T from 'three';
import { PlanetSurface, planets, clusters, V, Y, align, clamp } from './world';
import { contents, landmarks, village, type Site } from './settlement';
import type { StarTravel } from './travel';
import { animals } from './species';
import { onLocale, tx } from '../i18n/locale';
const cache = new Map<string, PlanetSurface>();
const css = (n: number) => '#' + n.toString(16).padStart(6, '0');
const thumbs = new Map<string, HTMLCanvasElement>();
function portrait(p: (typeof planets)[number]) {
  let canvas = thumbs.get(p.id);
  if (canvas) return canvas;
  const g = cache.get(p.id) ?? new PlanetSurface(p);
  cache.set(p.id, g);
  canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const c = canvas.getContext('2d')!,
    n = new V();
  for (let y = -48; y < 48; y++)
    for (let x = -48; x < 48; x++) {
      const d = 1 - (x * x + y * y) / 2304;
      if (d < 0) continue;
      n.set(x / 48, Math.sqrt(d), y / 48);
      const h = g.height(n);
      c.fillStyle = css(
        h < -0.8
          ? p.water.deep
          : h < 0
            ? p.water.shallow
            : h < 0.45
              ? p.terrain.shoreSand
              : h > 4
                ? 0xb79980
                : p.terrain.grassLight,
      );
      c.fillRect(x + 48, y + 48, 1, 1);
    }
  const shade = c.createRadialGradient(32, 27, 8, 45, 43, 58);
  shade.addColorStop(0, '#fff2c84a');
  shade.addColorStop(0.58, '#ffffff00');
  shade.addColorStop(1, '#20263988');
  c.fillStyle = shade;
  c.beginPath();
  c.arc(48, 48, 48, 0, 7);
  c.fill();
  thumbs.set(p.id, canvas);
  return canvas;
}
const opt = (s: string, v = s) => '<option value="' + v + '">' + s + '</option>';
export class AtlasUI {
  dialog = document.createElement('dialog');
  target = '';
  tracked = '';
  destination = '';
  group = '';
  search = '';
  filter = '';
  zoom = 1;
  dx = 0;
  dy = 0;
  q = new T.Quaternion();
  hits: { x: number; y: number; id: string }[] = [];
  sites: Site[] = [];
  g?: PlanetSurface;
  selected = '';
  help = false;
  constructor(readonly t: StarTravel) {
    const d = this.dialog;
    d.className = 'history-map-dialog orbit-map';
    d.setAttribute('aria-label', '星球地图');
    document.body.append(d);
    window.addEventListener('resize', () => {
      if (d.open) this.draw();
    });
    d.onclose = () => {
      if (!d.open && t.native.active) t.resumePlanetLook();
    };
    d.oncancel = (e) => {
      e.preventDefault();
      this.action('close');
    };
    onLocale(() => {
      if (d.open) this.draw();
    });
  }
  open(id = this.t.walker?.ground.p.id ?? '') {
    const d = this.dialog,
      t = this.t;
    this.target = id;
    this.selected = '';
    this.filter = '';
    this.help = false;
    this.dx = this.dy = 0;
    this.zoom = 1;
    if (!d.open) {
      t.clear();
      t.releasePlanetLook(true);
      if (!t.native.active) t.native.host.map().lockAtlas(true);
      d.showModal();
    }
    const p = planets.find((p) => p.id === id);
    if (p) {
      this.g = t.walker?.ground.p === p ? t.walker.ground : (cache.get(id) ?? new PlanetSurface(p));
      cache.set(id, this.g);
      this.sites = contents(
        t.walker?.ground === this.g && t.field ? t.field.base : landmarks(this.g),
        p,
        t.save.data.life,
      );
      if(t.walker?.ground===this.g&&t.field?.wildSite)this.sites.push({...t.field.wildSite,name:(window as any).__game.wild.title(p.id)});
      this.center();
    } else this.g = undefined;
    d.innerHTML =
      '<header><h2>' +
      (p?.name ?? '星露海航图') +
      '</h2><div><button data-a="help">F1 帮助</button><button data-a="close">关闭 M</button></div></header><nav><button data-a="all">星露海</button>' +
      (p
        ? '<select aria-label="标记类别">' +
          opt('全部标记', '') +
          [...new Set(this.sites.map((s) => s.kind))].map((x) => opt(x)).join('') +
          '</select><select aria-label="定位标记"></select>'
        : '<select aria-label="选择星群">' +
          opt('六大星群', '') +
          clusters.map((c, i) => opt(c, String(i))).join('') +
          '</select><input type="search" placeholder="查找星名" aria-label="查找星名">') +
      '</nav><div class="orbit-sheet"><canvas></canvas><aside><button data-a="+">＋</button><button data-a="-">−</button><button data-a="center">定位</button></aside></div><footer></footer>';
    const s = d.querySelector('select')!,
      input = d.querySelector('input'),
      canvas = d.querySelector('canvas')!;
    const populate = () => {
      if (p)
        d.querySelectorAll('select')[1].innerHTML =
          opt('选择标记…', '') +
          this.sites
            .filter((b) => !this.filter || b.kind === this.filter)
            .map((b) => opt(b.name, b.id))
            .join('');
    };
    populate();
    if (input) {
      input.value = this.search;
      input.oninput = () => {
        this.search = input.value;
        this.center();
        this.draw();
      };
      s.value = this.group;
    }
    s.onchange = () => {
      if (p) {
        this.filter = s.value;
        this.selected = '';
        populate();
      } else this.group = s.value;
      this.center();
      this.draw();
    };
    if (p) d.querySelectorAll('select')[1].onchange = (e) => this.pick((e.target as HTMLSelectElement).value);
    d.onclick = (e) => {
      const a = (e.target as HTMLElement).closest('button')?.dataset.a;
      if (a) this.action(a);
    };
    const fingers = new Map<number, [number, number]>();
    const gap = () => {
      const [a, b] = Array.from(fingers.values());
      return b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0;
    };
    let last: number[] = [];
    canvas.onpointerdown = (e) => {
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      canvas.setPointerCapture(e.pointerId);
      last = [e.clientX, e.clientY, 0];
    };
    canvas.onpointermove = (e) => {
      if (!canvas.hasPointerCapture(e.pointerId)) return;
      const prev = gap();
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (fingers.size > 1) {
        if (prev > 0) this.zoom = clamp((this.zoom * gap()) / prev, 0.6, 7);
        last = [e.clientX, e.clientY, 99];
        this.draw();
        return;
      }
      const x = e.clientX - last[0],
        y = e.clientY - last[1];
      last = [e.clientX, e.clientY, last[2] + Math.hypot(x, y)];
      if (p)
        this.q.premultiply(
          new T.Quaternion().setFromEuler(new T.Euler((y * 0.009) / this.zoom, (x * 0.009) / this.zoom, 0)),
        );
      else {
        this.dx += x;
        this.dy += y;
      }
      this.draw();
    };
    canvas.onlostpointercapture = (e) => {
      fingers.delete(e.pointerId);
      const a = fingers.values().next().value;
      if (a) last = [...a, 99];
    };
    canvas.onpointerup = (e) => {
      if (last[2] > 7) return;
      const r = canvas.getBoundingClientRect(),
        h = this.hits
          .slice()
          .reverse()
          .find((h) => Math.hypot(e.clientX - r.left - h.x, e.clientY - r.top - h.y) < 25);
      if (h) this.pick(h.id);
    };
    canvas.onwheel = (e) => {
      e.preventDefault();
      this.action(e.deltaY < 0 ? '+' : '-');
    };
    this.draw();
  }
  center() {
    this.dx = this.dy = 0;
    this.zoom = 1;
    const w = this.t.walker;
    this.face(w?.ground.p.id === this.target ? w.n : Y);
  }
  face(n: any) {
    this.q.setFromUnitVectors(n, new V(0, 0, 1));
  }
  pick(id: string) {
    if (!this.g) return this.open(id);
    const b = this.sites.find((s) => s.id === id);
    if (!b) return;
    this.selected = id;
    this.face(new V(...b.n));
    this.draw();
  }
  action(a: string) {
    const d = this.dialog,
      t = this.t;
    if (a === 'close') {
      if (!t.native.active) t.native.host.map().lockAtlas(false);
      d.close();
      return;
    }
    if (a === 'all') return this.open('');
    if (a === 'help') this.help = !this.help;
    if (a === 'center') this.center();
    if (a === '+' || a === '-') this.zoom = clamp(this.zoom * (a === '+' ? 1.35 : 1 / 1.35), 0.6, 7);
    if (a === 'go') {
      this.destination = this.target;
      this.action('close');
      if (t.native.active) void t.action('chart');
      else t.native.host.map().track('star-pad');
      return;
    }
    if (a === 'track') {
      this.tracked = this.tracked === this.selected ? '' : this.selected;
      this.action('close');
      return;
    }
    this.draw();
  }
  draw() {
    const d = this.dialog;
    if (!d.open) return;
    const canvas = d.querySelector('canvas')!,
      ctx = canvas.getContext('2d')!,
      w = canvas.clientWidth,
      h = canvas.clientHeight,
      x = w / 2,
      y = h / 2,
      l = this.t.save.data.life;
    canvas.width = w * 2;
    canvas.height = h * 2;
    ctx.scale(2, 2);
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px system-ui';
    this.hits = [];
    const disc = (a: number, b: number, r: number, c: string) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(a, b, r, 0, 7);
      ctx.fill();
    };
    const foot = d.querySelector('footer')!,
      g = this.g;
    if (!g) {
      const q = this.search.trim().toLowerCase();
      const list = planets
        .filter((p) => (!this.group || p.cluster === +this.group) && (!q || p.name.toLowerCase().includes(q) || tx(p.name).toLowerCase().includes(q)))
        .sort((a, b) => a.cluster - b.cluster);
      const cols = w < 520 ? 3 : 5,
        cell = Math.max(94, w / (cols + 0.35)) * this.zoom,
        row = Math.max(68, h / Math.max(1, Math.ceil(list.length / cols))) * this.zoom;
      for (let i = 0; i < 160; i++) disc((i * 117.4) % w, (i * i * 11.3) % h, (i % 3) * 0.55, '#fff6d6');
      list.forEach((p, i) => {
        const a = x + this.dx + ((i % cols) - (cols - 1) / 2) * cell,
          b = this.dy + row * (Math.floor(i / cols) + 0.44),
          r = Math.min(cell * 0.19, row * 0.23);
        if (i % cols && list[i - 1].cluster === p.cluster) {
          ctx.strokeStyle = '#e9e0c08c';
          ctx.beginPath();
          ctx.moveTo(a - cell + r, b);
          ctx.lineTo(a - r, b);
          ctx.stroke();
        }
        disc(a, b, r + 2, this.t.walker?.ground.p === p ? '#ffcb50' : '#fdf1d5');
        ctx.drawImage(portrait(p), a - r, b - r, 2 * r, 2 * r);
        if (cols === 5 && i % 5 === 0) {
          ctx.fillStyle = '#f6dfad';
          ctx.font = '12px system-ui';
          ctx.fillText(tx(clusters[p.cluster]), a + cell * 0.49, b - 11);
          ctx.font = 'bold 13px system-ui';
        }
        if (p.rings) {
          ctx.beginPath();
          ctx.ellipse(a, b, r * 1.55, r * 0.32, -0.33, 0, 7);
          ctx.strokeStyle = '#ffe4a2';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        ctx.fillStyle = '#fff9e9';
        ctx.fillText((this.t.data.visits[p.id] ? '✓ ' : '') + tx(p.name), a, b + r + 17);
        {
          const done=(window as any).__game.wild.title(p.id).startsWith('✓');
          disc(a+r*.79,b-r*.79,10,done?'#236659':'#913728');
          ctx.fillStyle='#fff6cd';ctx.fillText(done?'✓':'!',a+r*.79,b-r*.79+4);
        }
        this.hits.push({ x: a, y: b, id: p.id });
      });
      foot.textContent =
        '拖动航图 · 点击星球查看地表与收藏　✓ 已到访　' +
        (this.t.walker ? '当前在 ' + this.t.walker.ground.p.name : '当前在凝露岛');
    } else {
      const r = Math.min(x, y) * 0.91 * this.zoom,
        inv = this.q.clone().invert(),
        n = new V(),
        res = Math.min(210, Math.ceil(r)),
        step = r / res;
      disc(x, y, r + 2, '#fff3d0');
      const previous = new Float32Array(res * 2).fill(NaN);
      for (let j = Math.max(-res, Math.floor(-y / step)); j < Math.min(res, y / step); j++) {
        let west = NaN;
        for (let i = Math.max(-res, Math.floor(-x / step)); i < Math.min(res, x / step); i++) {
          const z = 1 - (i * i + j * j) / res ** 2;
          if (z < 0) continue;
          n.set(i / res, -j / res, Math.sqrt(z)).applyQuaternion(inv);
          const a = g.height(n);
          const north = previous[i + res];
          const slope = (Number.isFinite(west) ? a - west : 0) + (Number.isFinite(north) ? a - north : 0);
          previous[i + res] = west = a;
          const base =
            a < -0.9
              ? g.p.water.deep
              : a < 0
                ? g.p.water.shallow
                : a < 0.55
                  ? g.p.terrain.shoreSand
                  : a > 4
                    ? 0xb09c82
                    : g.p.terrain.grassLight;
          // Shade neighbouring samples in map space so the light stays at the upper left while spinning.
          const light = clamp(1 + (slope * res) / (g.r * 5), 0.73, 1.16);
          const channel = (v: number) => Math.min(255, Math.round((v & 255) * light));
          ctx.fillStyle = css((channel(base >> 16) << 16) | (channel(base >> 8) << 8) | channel(base));
          ctx.fillRect(x + i * step, y + j * step, step + 0.7, step + 0.7);
        }
      }
      const shade = ctx.createRadialGradient(x - r * 0.34, y - r * 0.39, r * 0.08, x, y, r);
      shade.addColorStop(0, '#ffefd52e');
      shade.addColorStop(0.6, '#ffe5ac00');
      shade.addColorStop(1, '#1a344755');
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      const project = (n: any) => {
        n.applyQuaternion(this.q);
        return [x + n.x * r, y - n.y * r, n.z];
      };
      for (const tree of g.trees) {
        const [a, b, z] = project(tree.n.clone());
        if (z <= 0) continue;
        disc(a, b, Math.min(3, 1.2 * this.zoom), '#31594e66');
      }
      for (const f of g.features) {
        const [a, b, z] = project(f.n.clone());
        if (z > 0 && f.block) {
          disc(a, b, 3.5, '#ffefd1');
          disc(a, b, 2.3, '#905934');
        }
      }
      const here = this.t.walker?.ground.p === g.p ? this.t.walker : undefined,
        b = this.sites.find((s) => s.id === this.selected),
        goal = b ?? this.sites.find((s) => s.id === this.tracked);
      if (here && goal) {
        const rot = new T.Quaternion().setFromUnitVectors(here.n, new V(...goal.n));
        for (let k = 0; k <= 50; k++) {
          const [a, b, z] = project(here.n.clone().applyQuaternion(new T.Quaternion().slerp(rot, k / 50)));
          if (z >= 0) disc(a, b, 2.2, '#ffcc55');
        }
      }
      for (const m of this.sites) {
        if (this.filter && this.filter !== m.kind) continue;
        const [a, b, z] = project(new V(...m.n));
        if (z < 0) continue;
        disc(a, b, 11, '#fff1cc');
        disc(a, b, 9, m.id === this.selected ? '#cf7827' : '#315e57');
        ctx.fillStyle = 'white';
        ctx.fillText(m.name.startsWith('未知') ? '?' : m.id === 'dock' ? '⚓' : tx(m.kind).slice(0, 1), a, b + 4);
        this.hits.push({ x: a, y: b, id: m.id });
      }
      if (here) {
        const [a, b, z] = project(here.n.clone());
        if (z >= 0) {
          const v = new V(Math.sin(here.heading), 0, Math.cos(here.heading))
            .applyQuaternion(here.q)
            .applyQuaternion(this.q);
          ctx.save();
          ctx.translate(a, b);
          ctx.rotate(Math.atan2(v.x, v.y));
          disc(0, 0, 10, '#ffdb81');
          ctx.fillStyle = '#372b22';
          ctx.fillText('▲', 0, 4);
          ctx.restore();
        }
      }
      const s = village(l, g.p.id);
      foot.innerHTML =
        '<strong>' +
        clusters[g.p.cluster] +
        ' · ' +
        g.p.name +
        '</strong>　' +
        ('<img alt="" src="/models/invasion/'+(window as any).__game.wild.currentBoss(g.p.id)+'.webp" width="29" height="29" style="vertical-align:middle"> '+(window as any).__game.wild.title(g.p.id)+'　') +
        (this.t.data.visits[g.p.id] ? '已到访' : '未到访') +
        ' · 建设 ' +
        s.built.length +
        ' · 采集 ' +
        Object.keys(s.found).filter((k) => k.startsWith('space-')).length +
        ' 种 · 生物 ' +
        animals.filter((e) => e.home === g.p.id && l.dex[e.id]).length +
        '/3　' +
        (here
          ? b
            ? b.name + ' <button data-a="track">' + (this.tracked === b.id ? '取消追踪' : '追踪') + '</button>'
            : '选择标记查看路线'
          : '<button data-a="go">' + (this.t.native.active ? '前往银河星图' : '导航至发射台') + '</button>');
    }
    if (this.help)
      foot.textContent =
        '拖动浏览，＋／− 缩放，定位回到当前位置。选星后前往摘星发射台，按 F 登船。落地后选择标记追踪，虚线表示球面方向，遇障碍需绕行。再次按 F1 返回。';
  }
}
