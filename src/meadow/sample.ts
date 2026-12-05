// Loaded only for the isolated preview save. Production clocks and rewards are untouched.
import * as T from 'three';
import { score } from './sound';
import { models } from './models';
import { adult, minute, pen, tend } from './life';
import { station } from './stations';
import { openStation } from './panel';
import { planets } from '../star/catalog';
import { CROPS } from '../life/catalog';
import { stages } from '../life/farming';
function bar() {
  const el = document.createElement('div');
  el.id = 'orchard-preview';
  el.style.cssText =
    'position:fixed;top:10%;left:50%;transform:translateX(-50%);display:flex;flex-wrap:wrap;justify-content:center;width:max-content;max-width:95vw;z-index:2147483001;background:#244e47ef;border-radius:18px;padding:5px;color:white;font:14px/36px system-ui';
  const style = document.createElement('style');
  style.textContent =
    'body:has(.guide-modal,#meal) #orchard-preview{display:none!important} @media(max-height:480px){#orchard-preview{top:1%;max-width:48vw;max-height:34px;overflow:auto;flex-wrap:nowrap!important;justify-content:flex-start!important}#orchard-preview button{white-space:nowrap}#crop-boost{bottom:12px!important;font-size:12px!important;padding:5px 10px!important}}';
  document.head.append(style);
  document.body.append(el);
  return (label: string, f: () => void) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText =
      'background:#fff0cb;color:#214c40;border:none;border-radius:14px;padding:8px;margin:2px;cursor:pointer';
    b.onclick = f;
    el.append(b);
  };
}
export async function sample(game: any, mode: string) {
  game.slime.setMenuPointer('orchard', true);
  if (mode === 'gallery') return gallery(game);
  game.app.director.setTime(900);
  const l = game.save.data.life,
    v = game.stars,
    slime = game.slime,
    save = () => game.save.write(),
    star = mode === 'sun';
  l.home.creative = true;
  l.coins = Math.max(400, l.coins);
  for (const k of [
    'seed-corn',
    'seed-cabbage',
    'seed-tomato',
    'crop-tomato',
    'crop-corn',
    'prod-egg',
    'prod-chicken',
    'art-grain',
  ])
    l.bag[k] = Math.max(l.bag[k] ?? 0, 12);
  let field: any,
    coop = '',
    kitchen = 'public',
    plot = 'farm-1-0';
  if (star) {
    await v.pad.ready;
    v.open();
    await v.land(planets.find((p) => p.id === 'sun'));
    if (v.phase === 'landing') {
      v.elapsed = 6;
      v.arrive();
    }
    field = v.field;
    const b = field.builder;
    for (const item of ['meadow-coop', 'meadow-kitchen']) {
      let site = field.s.built.find((s) => s.asset === item);
      if (!site) {
        b.item = item;
        for (let j = 0; j < 4000; j++) {
          const n =
            j < 400
              ? new T.Vector3(
                  Math.cos(j * 2.4) * (6 + j * 0.11),
                  field.g.r,
                  Math.sin(j * 2.4) * (6 + j * 0.11),
                ).normalize()
              : new T.Vector3().setFromSphericalCoords(1, Math.acos(1 - (2 * (j - 400)) / 3600), j * 2.4);
          const next = b.candidate(n);
          if (typeof next !== 'string') {
            b.commit(next);
            site = next.at(-1);
            break;
          }
        }
      }
      if (!site) throw Error('无合适农牧地块');
      if (item === 'meadow-coop') coop = field.key(site);
      else kitchen = field.key(site);
    }
    plot = field.key(field.sites.find((s) => s.kind === '农田'));
  } else {
    const b = game.builder,
      h = b.host;
    let p = l.home.placed.find((x) => x.itemId === 'meadow-coop');
    const blocked = p?.id === 'preview-hens' && p.x === -33 && p.z === 8 ? p : undefined;
    if (!p || blocked) {
      for (let i = 0; i < 6000; i++) {
        const x = Math.round(-30 + Math.cos(i * 2.4) * Math.sqrt(i) * 1.5),
          z = Math.round(9 + Math.sin(i * 2.4) * Math.sqrt(i) * 1.5),
          y = h.ground(x, z);
        if (y == null) continue;
        const test = { id: 'preview-hens', itemId: 'meadow-coop', x, y, z, yaw: 0, scale: 1, paidShells: 0 };
        if (!b.placementProblem(test, [...h.nativeFootprints, ...l.home.placed.filter((o) => o !== blocked)])) {
          if (blocked) {
            b.unmount(blocked.id);
            Object.assign(blocked, { x, y, z });
            p = blocked;
          } else {
            p = test;
            l.home.placed.push(p);
          }
          b.mountProp(p);
          b.syncAfterMutation();
          break;
        }
      }
    }
    if (!p) throw Error('无合适鸡舍地块');
    coop = 'home/' + p.id;
  }
  const forms = star ? field.fight.forms : game.forms;
  const c = pen(l, coop, Date.now());
  if (!c.birds.length) {
    tend(l, coop, Date.now(), 'gift');
    for (let i = 0; i < 3; i++) tend(l, coop, Date.now(), 'buy');
    c.birds.forEach((b, i) => {
      b.age = [0, adult * 0.6, adult, adult, 0, adult][i];
      b.eggs = b.age >= adult ? 1 : 0;
      b.bond = 1;
    });
    c.feed = c.water = 720 * minute * c.birds.length;
  }
  function plant(id: string, k: string, g: number, giant = false) {
    const t = Date.now();
    l.plots[id] = {
      crop: 'seed-' + k,
      planted: t,
      wetFrom: t,
      watered: t + 1200000,
      grown: g * CROPS['seed-' + k].growMs,
      ripeSince: g === 1 ? t : undefined,
      giantKg: giant ? 21 : undefined,
    };
    save();
  }
  if (!l.plots[plot]) plant(plot, 'corn', 1);
  if (!star)
    for (const [i, k] of ['corn', 'cabbage', 'tomato'].entries())
      for (let j = 0; j < 3; j++) {
        const id = 'farm-' + (i + 1) + '-' + j;
        if (!l.plots[id]) plant(id, k, j === 2 ? 0.69 : 1, j === 1 && i < 2);
      }
  const go = () => {
    if (star) {
      const b = field.sites.find((s) => field.key(s) === plot);
      v.walker.reset(new T.Vector3(...b.n));
      v.zoom = 5;
    } else {
      const p = game.farmRegistry.plots.get(plot).spec;
      slime.teleport([p.x, p.y + 0.35, p.z - 2.15]);
      slime.yaw = Math.PI;
      slime.pitch = 0.47;
      slime.arm = 5;
    }
  };
  function visit(key: string) {
    const s = station(l, key);
    if (!s) return;
    const pt = s.group.localToWorld(new T.Vector3(0, 0.28, key === coop ? 2.21 : 1.4));
    if (star) v.walker.reset(pt.normalize());
    else slime.teleport(pt.toArray());
    openStation(l, key, save);
  }
  go();
  save();
  const add = bar();
  add('样板 · 农田', go);
  add('鸡舍', () => visit(coop));
  add('小厨', () => visit(kitchen));
  add('切换湫比 / 史莱姆', () => forms.choose(forms.combat.form === 'slime' ? 'phoebe' : 'slime'));
  add('催长 15 分钟', () => {
    c.at -= 15 * minute;
    pen(l, coop, Date.now());
    save();
  });
  add('重置成熟田', () => plant(plot, 'corn', 1));
  let demoStage = 0;
  add('田间切换阶段', () => {
    const ids = star ? [plot] : ['farm-1-0', 'farm-2-0', 'farm-3-0'];
    const kinds = ['corn', 'cabbage', 'tomato'];
    for (const [i, id] of ids.entries()) {
      plant(id, kinds[i], [0, 0.12, 0.29, 0.52, 0.82, 1, 1][demoStage]);
      if (demoStage === 6) l.plots[id].ripeSince = Date.now() - 25 * 3600000;
    }
    demoStage = (demoStage + 1) % 7;
    save();
    go();
  });
  add('阶段对照', () => location.assign('?meadow=gallery'));
  Object.assign(window, { meadowScore: score });
  document.body.dataset.meadow = 'ready';
}
async function gallery(game: any) {
  const lib = await models('garden');
  if (!lib) return;
  const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.shadowMap.enabled = true;
  r.shadowMap.type = T.PCFSoftShadowMap;
  r.toneMapping = T.ACESFilmicToneMapping;
  r.toneMappingExposure = 0.95;
  r.setPixelRatio(Math.min(2, devicePixelRatio));
  r.domElement.style.cssText = 'position:fixed;inset:0;z-index:99990';
  document.body.append(r.domElement);
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-5, 5, 2, -2, 0.1, 50);
  scene.background = new T.Color(0xeaf0d4);
  scene.add(new T.HemisphereLight(0xfff8de, 0xf4cfad, 1.9));
  const sun = new T.DirectionalLight(0xfff4dd, 2.15);
  sun.position.set(-4, 9, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.012;
  scene.add(sun);
  const row = new T.Group();
  scene.add(row);
  const text = document.createElement('div');
  text.style.cssText =
    'position:fixed;inset:0;pointer-events:none;z-index:99991;color:#284938;font:600 clamp(11px,1.4vw,26px) system-ui';
  document.body.append(text);
  const add = bar();
  let current = 'corn',
    yaw = 0;
  const floor = new T.Mesh(new T.BoxGeometry(30, 0.2, 38), new T.MeshStandardMaterial({ color: 0xeaf0d4 }));
  function show(k: string) {
    current = k;
    row.clear();
    const giant = k === 'giants',
      names = giant ? ['corn5', 'corn7', 'cabbage5', 'cabbage7'] : stages.map((_, i) => k + i),
      title = { corn: '玉米', cabbage: '卷心菜', tomato: '番茄', giants: '普通与巨型收成' }[k];
    text.innerHTML = '<div style="text-align:center;margin-top:2vh">凝露田园　 /　' + title + '</div>';
    names.forEach((n, i) => {
      const x = ((i - (names.length - 1) / 2) * 10) / names.length,
        plant = lib.getObjectByName(n).clone(),
        soil = lib.getObjectByName('mound').clone();
      plant.position.set(x, 0.05, 0);
      plant.rotation.y = yaw;
      plant.scale.setScalar(n === 'cabbage7' ? 1.75 : 1);
      soil.position.x = x;
      soil.scale.setScalar(giant ? 1.6 : 1.24);
      row.add(plant, soil);
      text.insertAdjacentHTML(
        'beforeend',
        '<span style="position:absolute;top:75%;left:' +
          ((i + 0.5) * 100) / names.length +
          '%;transform:translateX(-50%);white-space:nowrap">' +
          (giant ? ['普通玉米', '巨型玉米', '普通卷心菜', '巨型卷心菜'][i] : stages[i]) +
          '</span>',
      );
    });

    floor.receiveShadow = true;
    floor.position.y = -0.13;
    row.add(floor);
    r.setSize(innerWidth, innerHeight);
    cam.top = (5 * innerHeight) / innerWidth;
    cam.bottom = -cam.top;
    cam.position.set(0, 3.3, 9);
    cam.lookAt(0, 0.65, 0);
    cam.updateProjectionMatrix();
    r.render(scene, cam);
  }
  for (const [k, n] of Object.entries({ corn: '玉米', cabbage: '卷心菜', tomato: '番茄', giants: '巨型对照' }))
    add(n, () => show(k));
  add('转动', () => {
    yaw += Math.PI / 4;
    show(current);
  });
  add('回岛', () => location.assign('?meadow=island'));
  window.addEventListener('resize', () => show(current));
  show(current);
  document.body.dataset.meadow = 'ready';
}
