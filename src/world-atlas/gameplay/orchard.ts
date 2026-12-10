import {
  TREE_SPECIES,
  buySapling,
  plantOnValidatedGround,
  fruitReady,
  harvestTree,
  treeStage,
  type TreeSpecies,
} from '../../life/orchard';
import { createOrchardTree } from '../../home/foliage/orchard-trees';
import { tx } from '../../i18n/locale';
import { tr as l } from '../core/catalog';
import { button, el } from '../ui/book';
import type { DistrictHome } from './home';
export class Orchard {
  trees = new Map<string, ReturnType<typeof createOrchardTree>>();
  dialog = el(document.body, 'dialog', '', 'wa-book');
  constructor(public h: DistrictHome) {
    this.dialog.onclose = () => h.a.lock(false);
    this.sync();
  }
  open() {
    const h = this.h,
      a = h.a,
      d = this.dialog;
    d.replaceChildren();
    a.lock(true);
    const top = el(d, 'header');
    el(top, 'strong', l('果园', 'Orchard'));
    button(top, '✕', () => d.close());
    const m = el(d, 'main');
    el(m, 'p', l('种在面前 3 米处。没有树苗时可购买。', 'Plant 3 m ahead. Buy a sapling if needed.'));
    for (const species of Object.keys(TREE_SPECIES) as TreeSpecies[]) {
      const spec = TREE_SPECIES[species],
        row = el(m, 'div', '', 'wa-row'),
        count = h.life.bag[spec.saplingId] ?? 0;
      el(row, 'b', spec.icon + ' ' + tx(spec.name) + ' × ' + count);
      button(row, l('购买', 'Buy') + ' · ' + spec.price, () => {
        if (buySapling(h.life, species, 1)) {
          h.persist();
          this.open();
        } else a.game.ui.toast(l('贝壳不足', 'Not enough shells'), 2200);
      });
      button(row, l('种植', 'Plant'), () => {
        const x = a.s.position[0] - 3 * Math.sin(a.s.yaw),
          z = a.s.position[2] - 3 * Math.cos(a.s.yaw),
          y = h.t.height(x, z),
          r = spec.crownRadius;
        const blocked =
          h.problem({ id: 'tree', itemId: '', x, y, z, scale: 1, yaw: 0 }, r * 2, r * 2) ||
          h.t.water(x, z) !== undefined ||
          h.data.home.placed.some((p) => Math.hypot(x - p.x, z - p.z) < r + 3) ||
          h.data.home.trees.some((q) => Math.hypot(x - q.x, z - q.z) < r + TREE_SPECIES[q.species].crownRadius);
        if (blocked) {
          a.game.ui.toast(l('请面向更宽敞的陆地', 'Face a wider patch of dry land'), 2400);
          return;
        }
        if (plantOnValidatedGround(h.life, species, h.t.r.id, x, z, Date.now())) {
          this.sync();
          h.persist();
          d.close();
        }
      }).disabled = !count;
    }
    if (!d.open) d.showModal();
  }
  sync() {
    const h = this.h,
      now = Date.now();
    for (const q of h.data.home.trees) {
      const spec = TREE_SPECIES[q.species],
        y = h.t.height(q.x, q.z);
      if (!this.trees.has(q.id)) {
        const tree = createOrchardTree(h.a.ctx, q.species, q.id);
        tree.group.position.set(q.x, y, q.z);
        h.scene.add(tree.group);
        this.trees.set(q.id, tree);
        const d = spec.trunkRadius;
        h.t.orchard.push({ name: q.id, min: [q.x - d, y, q.z - d], max: [q.x + d, y + 3, q.z + d], camera: true });
        h.dirty = true;
        h.patches.push({
          id: q.id,
          position: [q.x, y, q.z],
          radius: 3,
          prompt: () => (fruitReady(q, Date.now()) ? { title: tx(spec.name), sub: l('采摘', 'Harvest') } : null),
          act: () => {
            if (harvestTree(h.life, q.id, Date.now())) {
              h.persist();
              this.sync();
            }
          },
        });
      }
      this.trees.get(q.id)!.update(treeStage(q, now), fruitReady(q, now));
    }
  }
  dispose() {
    this.dialog.close();
    this.dialog.remove();
    for (const t of this.trees.values()) t.dispose();
    this.h.t.orchard = [];
  }
}
