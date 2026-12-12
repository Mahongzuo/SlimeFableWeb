import * as T from 'three';
import { crystal } from '../world-atlas/anchors/crystal';
import type { AnchorArt, AnchorKind } from './anchors';

const stage = {
  T,
  autoExposure: true,
  sculptures: new Map<string, unknown>(),
  world: {
    shadows: { register(mesh: { castShadow?: boolean }) { mesh.castShadow = true; } },
    wedges: [] as { group: T.Object3D }[],
  },
};

/** Same crystal as the five atlas volumes, parented into the home scene. */
export function islandCrystal(parent: T.Object3D, art: AnchorArt, kind: AnchorKind, x: number, y: number, z: number, approach: number) {
  const group = new T.Group();
  parent.add(group);
  stage.world.wedges[0] = { group };
  const model = crystal(stage, { i: 0, art } as never, { x, y, z, p: { kind, approach } } as never);
  return {
    root: model.root as T.Object3D,
    distance(d: number) {
      model.distance(d);
      model.root.visible = d < 280;
    },
    update(t: number, on: boolean, near: boolean, burst: number) {
      if (!model.root.visible) return;
      model.update(t, on, near, burst, parent.userData.anchorShade ?? 0);
    },
  };
}
