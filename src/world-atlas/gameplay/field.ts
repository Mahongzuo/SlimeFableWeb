import { addItem } from '../../life/state';
import { approachDistance, tr as l, inside, type Site } from '../core/catalog';
import type { DistrictHome } from './home';
import { beijingDay } from '../../life/clock';
import { ITEMS } from '../../life/catalog';
import { tx } from '../../i18n/locale';

export function clearing(h: DistrictHome): Site | undefined {
  const t = h.t,
    origin = t.sites[0];
  const preferred = t.r.building?.plots ?? [];
  for (let i = 1 - preferred.length; i <= 3200; i++) {
    const candidate = preferred[1 - i],
      half = (candidate?.size ?? 10) / 2,
      a = i * 2.4,
      d = 20 + 4 * Math.max(0, i) ** 0.68,
      x = candidate?.x ?? origin.x + d * Math.cos(a),
      z = candidate?.z ?? origin.z + d * Math.sin(a),
      y = t.height(x, z);
    if (!inside(t.r, x, z, 20) || t.trees(x, z, half * 1.6).length) continue;
    let ok = true;
    for (const u of [-half, 0, half])
      for (const v of [-half, 0, half]) {
        const floor = t.height(x + u, z + v);
        if (Math.abs(floor - y) > 0.5 || (t.water(x + u, z + v) ?? -Infinity) > floor - 0.2) ok = false;
      }
    if (!ok || h.problem({ id: '', itemId: '', x, y, z, yaw: 0, scale: 1 }, 2 * half, 2 * half)) continue;
    return {
      p: { kind: 'poi', key: 'homestead', zh: '推荐家园空地', en: 'Suggested homestead', x, z },
      x,
      y,
      z,
      land: [x, y + 0.1, z],
      valid: true,
    };
  }
}
export function forage(h: DistrictHome) {
  const { t, a } = h,
    T = a.ctx.THREE,
    items = t.r.ecology?.forage ?? ['crop-strawberry', 'crop-blueberry', 'crop-sunflower', 'crop-tomato'];
  const patches: any[] = [];
  for (const [i, q] of t.sites.entries()) {
    if (!q.valid || q.p.kind === 'poi') continue;
    const item = items[(i + t.r.i + t.r.n) % items.length],
      key = 'plant/' + q.p.key;
    for (let j = 0; j < 40; j++) {
      const x = q.x + Math.cos(j * 2.4) * (8 + j * 0.35),
        z = q.z + Math.sin(j * 2.4) * (8 + j * 0.35),
        y = t.height(x, z);
      if (
        // Keep the entire arrival sightline clear of harvestable shrubs.
        t.sites.some((site) => {
          if (site.p.kind === 'poi') return false;
          return approachDistance(x, z, site.x, site.z, site.p.approach ?? 0, site.p.kind === 'main') < 2.4;
        }) ||
        !inside(t.r, x, z, 3) ||
        (t.water(x, z) ?? -Infinity) > y - 0.1 ||
        t.top(x, z, y) > y + 0.12 ||
        t.trees(x, z, 1).length
      )
        continue;
      const root = new T.Group();
      root.position.set(x, y, z);
      h.scene.add(root);
      const leaf = new T.MeshStandardMaterial({ color: 0x4a955b }),
        fruit = new T.MeshStandardMaterial({
          color: [0xe64f57, 0x6866e2, 0xffba25, 0xf26343][items.indexOf(item)],
          roughness: 0.32,
        });
      const sphere = new T.SphereGeometry(1, 10, 8);
      for (let k = 0; k < 8; k++) {
        const o = new T.Mesh(sphere, leaf),
          b = (k * Math.PI) / 4;
        o.scale.set(0.15, 0.39, 0.1);
        o.position.set(0.26 * Math.cos(b), 0.26, 0.26 * Math.sin(b));
        o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), o.position.clone().normalize());
        root.add(o);
      }
      for (let k = 0; k < 5; k++) {
        const o = new T.Mesh(sphere, fruit);
        o.scale.setScalar(0.13);
        o.position.set(0.19 * Math.cos(k * 1.4), 0.52 + 0.08 * Math.sin(k * 3), 0.19 * Math.sin(k * 1.4));
        root.add(o);
      }
      const ready = () => h.data.harvest[key] !== Number(beijingDay().replaceAll('-', ''));
      root.visible = ready();
      patches.push({
        id: key,
        position: [x, y, z],
        radius: 2.6,
        prompt: () =>
          ready()
            ? { title: tx(ITEMS[item].name), sub: l('采集 · 每日恢复', 'Gather · refreshes daily') }
            : null,
        act: () => {
          if (!ready()) return;
          h.data.harvest[key] = Number(beijingDay().replaceAll('-', ''));
          addItem(h.life, item, 1);
          root.visible = false;
          h.persist();
          a.game.life.refresh(a.save.data.life);
          a.game.ui.toast(tx(ITEMS[item].name) + ' +1', 1800);
        },
      });
      break;
    }
  }
  return patches;
}
