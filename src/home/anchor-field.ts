import {report as reportLesson} from '../journey/signals';
import type { Scene } from 'three';
import type { Box, Vec } from '../slime/types';
import { ensureHome, type LifeData } from '../life/state';
import { BEACON_REWARD_PREFIX, BEACON_SHELLS, unlockBeacon } from '../life/shell-wallet';
import type { MapMarker } from './people/locations';
import { L, tx } from '../i18n/locale';
import { anchorArt, anchorName, islandAnchors } from './anchors';
import { islandCrystal } from './anchor-crystal';
import { anchorCollisionBoxes } from '../world-atlas/anchors/colliders';

export class IslandAnchors {
  private models = new Map<string, ReturnType<typeof islandCrystal>>();
  private burst = new Map<string, number>();
  readonly boxes: Box[] = [];
  constructor(private host: {
    scene: Scene;
    life: LifeData;
    player: () => { position: Vec; grounded: boolean; swimming: boolean; submerged: boolean };
    busy: () => boolean;
    toast: (text: string) => void;
    save: () => void;
  }) {
    for (const site of islandAnchors) {
      this.models.set(site.id, islandCrystal(host.scene, anchorArt[site.island], site.kind, site.x, site.y, site.z, site.approach));
      this.boxes.push(...anchorCollisionBoxes({
        x: site.x,
        y: site.y,
        z: site.z,
        kind: site.kind,
        approach: site.approach,
        name: 'anchor:' + site.id,
      }));
    }
  }
  byId(id: string) { return islandAnchors.find(site => site.id === id); }
  unlocked(id: string) {
    const site = this.byId(id);
    const { home, records } = this.host.life;
    return !!site && (site.kind === 'main' || !!home?.anchorsLit?.includes(id) ||
      records[BEACON_REWARD_PREFIX + id] === BEACON_SHELLS);
  }
  markers(): MapMarker[] {
    return islandAnchors.map(site => ({
      id: site.id,
      label: anchorName(site),
      position: [site.x, site.y, site.z],
      kind: 'travel',
      island: site.island,
      radius: 2,
      warp: site.kind,
      warpLit: this.unlocked(site.id),
      detail: this.unlocked(site.id)
        ? tx(L('已点亮。点「传送至此」直接落到锚前。', 'Lit. Choose Travel here to land in front of the gate.'))
        : tx(L(`双脚着地走近，首次点亮可获 ${BEACON_SHELLS} 贝壳并解锁传送。`, `Stand on the ground beside this beacon. Lighting it for the first time opens travel and earns ${BEACON_SHELLS} shells.`)),
    }));
  }
  update(t: number, dt: number) {
    // ensureHome rebuilds anchorsLit. Hold a single live list through this frame.
    const player = this.host.player(), home = this.host.life.home ?? ensureHome(this.host.life);
    const lit = home.anchorsLit ??= [];
    let changed = false;
    for (const site of islandAnchors) {
      const d = Math.hypot(site.x - player.position[0], site.y - player.position[1], site.z - player.position[2]);
      const model = this.models.get(site.id)!;
      model.distance(d);
      if (site.kind === 'beacon' && !lit.includes(site.id)) {
        if (this.host.life.records[BEACON_REWARD_PREFIX + site.id] === BEACON_SHELLS) {
          // Recover a previously rewarded visit without paying or toasting twice.
          lit.push(site.id);
          changed = true;
        } else if (d < 7 && !this.host.busy() && player.grounded && !player.swimming && !player.submerged &&
            unlockBeacon(this.host.life, lit, site.id)) {
          reportLesson(this.host.life,'anchor');
          const name = anchorName(site);
          this.burst.set(site.id, 1);
          this.host.toast(tx(L(`${name}已点亮 · 贝壳 +${BEACON_SHELLS}`, `${name} lit · +${BEACON_SHELLS} shells`)));
          changed = true;
        }
      }
      const flare = this.burst.get(site.id) ?? 0;
      if (flare > 0) this.burst.set(site.id, Math.max(0, flare - dt));
      model.update(t, site.kind === 'main' || lit.includes(site.id), d < 80, d < 12 ? (this.burst.get(site.id) ?? 0) : 0);
    }
    if (changed) this.host.save();
  }
}
