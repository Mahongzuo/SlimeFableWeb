import { Rig } from './guest-rig';
import { bird } from './guest-birds';
import { snail, mammal, crab } from './guest-small';
import { insect } from './guest-insects';
import { AnimalNavigation } from '../animal-navigation';
import type { EcologySpecies } from './catalog';
import type { EcologyModel } from './models';

export function guestModel(s: EcologySpecies, far: boolean, phase: number): EcologyModel {
  const r = new Rig(far),
    id = s.id;
  if (id === 'land-snail') snail(r);
  else if (id === 'fiddler-crab') crab(r);
  else if (['mountain-hare', 'striped-mouse', 'siberian-weasel'].includes(id)) mammal(r, id);
  else if (['citrus-swallowtail', 'hawk-moth', 'stick-insect', 'katydid'].includes(id)) insect(r, id);
  else bird(r, id);
  const height = id === 'little-egret' ? 1.08 : id === 'mountain-hare' ? 0.94 : s.motion === 'land' ? 0.51 : 0.64;
  return {
    ...r.finish(id, s.length, phase),
    height: s.length * height,
    radius: s.length * 0.45,
    navigation: new AnimalNavigation(),
    detailed: !far,
    recoverIn: 0,
  };
}
