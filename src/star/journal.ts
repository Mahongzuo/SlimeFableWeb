import * as T from 'three';
import { clusters, planets } from './catalog';
import { animals, minerals, families, type Entry } from './species';
import { specimen, disposePieces } from './specimen';
import type { LifeData } from '../life/state';
import { beijingDay } from '../life/clock';
let renderer: any;
const thumbs = new Map<string, string>();
export function starJournal(parent: HTMLElement, l: LifeData, alien: boolean) {
  const list = alien ? animals : minerals;
  const box = document.createElement('section');
  box.className = 'ecology-list star-book';
  parent.append(box);
  const select = (names: string[], label: string) =>
    '<select aria-label="' +
    label +
    '"><option value="">全部' +
    label +
    '</option>' +
    names.map((n, i) => '<option value="' + i + '">' + n + '</option>').join('') +
    '</select>';
  box.innerHTML =
    '<h3>' +
    (alien ? '星球生物' : '星球采集物') +
    '　' +
    list.filter((e) => l.dex[e.id]).length +
    ' / ' +
    list.length +
    '</h3><div class="sb-filters">' +
    select(clusters, '星群') +
    select(
      planets.map((p) => p.name),
      '星球',
    ) +
    select(alien ? ['地栖', '巡游', '居民'] : families, '系列') +
    select(['已发现', '未发现'], '状态') +
    '</div><article></article><div class="sb-grid"></div>';
  const filters = Array.from(box.querySelectorAll('select')),
    grid = box.querySelector<HTMLElement>('.sb-grid')!,
    card = box.querySelector('article')!;
  renderer ??= new T.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setSize(220, 220);
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 12),
    sun = new T.DirectionalLight(0xffefd7, 2.3);
  sun.position.set(2, 4, 4);
  cam.position.set(0, 1.4, 4);
  cam.lookAt(0, 0.76, 0);
  scene.add(sun, new T.HemisphereLight(0xfffaff, 0xffdfc5, 1.8));
  let model: any,
    queue: { e: Entry; img: HTMLImageElement }[] = [];
  function show(e: Entry) {
    if (model) disposePieces(model);
    model = null;
    const d = l.dex[e.id],
      places = planets.filter((p) => l.stars?.[p.id]?.found[e.id]);
    card.innerHTML = d
      ? '<div><strong>' +
        e.name +
        '</strong><p>' +
        e.desc +
        '</p><small>首次发现 ' +
        beijingDay(d.first) +
        ' · ' +
        places.map((p) => p.name).join('、') +
        '<br>' +
        (alien ? '观察 ' + d.n + ' 次' : '采集 ' + d.n + ' 次 · 背包 ' + (l.bag[e.id] ?? 0)) +
        '</small></div>'
      : '尚未收录 · ' + (alien ? '靠近生物按 F 观察' : '找到发光标本，按 F 采集');
    if (d) {
      model = specimen(e);
      scene.add(model);
      card.prepend(renderer.domElement);
    }
  }
  function draw() {
    const [c, p, f, k] = filters.map((el) => el.value);
    grid.replaceChildren();
    queue = [];
    const matches = list.filter(
      (e) =>
        (!f || e.family === +f + (alien ? 10 : 0)) &&
        (!k || !!l.dex[e.id] === (k === '0')) &&
        ((!c && !p) ||
          planets.some(
            (v, i) =>
              (!p || i === +p) && (!c || v.cluster === +c) && (e.home === v.id || !!l.stars?.[v.id]?.found[e.id]),
          )),
    );
    if (matches.length) show(matches[0]);
    else {
      card.textContent = '这里还没有匹配的记录。采集物按实际发现地点筛选。';
      if (model) disposePieces(model);
      model = null;
    }
    for (const e of matches) {
      const b = document.createElement('button'),
        img = new Image();
      b.type = 'button';
      b.className = l.dex[e.id] ? '' : 'unknown';
      b.append(img, String(e.index + 1).padStart(3, '0') + ' · ' + (l.dex[e.id] ? e.name : '？？？'));
      b.onclick = () => {
        show(e);
        card.scrollIntoView({ block: 'nearest' });
      };
      grid.append(b);
      if (thumbs.has(e.id)) img.src = thumbs.get(e.id)!;
      else queue.push({ e, img });
    }
  }
  filters.forEach((el) => (el.onchange = draw));
  draw();
  function frame(t: number) {
    if (!box.isConnected || box.closest('.hidden')) {
      if (model) disposePieces(model);
      return;
    }
    if (model) model.visible = false;
    for (let i = 0; i < 2 && queue.length; i++) {
      const { e, img } = queue.shift()!,
        m = specimen(e);
      scene.add(m);
      m.rotation.y = 0.34;
      renderer.render(scene, cam);
      img.src = renderer.domElement.toDataURL('image/webp', 0.82);
      thumbs.set(e.id, img.src);
      disposePieces(m);
    }
    if (model) {
      model.visible = true;
      model.rotation.y = 0.7 * Math.sin(t * 0.0009);
      model.userData.animate(t / 1000);
      renderer.render(scene, cam);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
