import { tr as l, type Point, type Region } from '../core/catalog';
import type { Vec } from '../../slime/types';
import type { Tape } from './progress';
import { sample } from './music';

// POI order is the upstream volume-five catalog. Avoid isolated offshore landmarks.
const loops = [
  [10, 4, 6, 3, 7, 5],
  [9, 6, 8, 0, 2, 3],
  [8, 5, 4, 7, 0, 10],
  [1, 3, 2, 6, 0, 7],
  [1, 4, 7, 0, 3, 2],
  [2, 12, 5, 4, 7, 3],
  [4, 0, 9, 2, 8, 7],
  [2, 9, 6, 5, 0, 3],
];
export function stops(region: Region, booth: Vec) {
  const poi = region.points.filter((p) => p.kind === 'poi');
  const end: Point = { kind: 'poi', key: 'end', x: booth[0], z: booth[2], zh: '唱片亭', en: 'Record booth' };
  return [...loops[region.i].map((j) => poi[j]), end];
}
export class SoundWalk {
  private elapsed = 0;
  private path: Point[];
  private last?: Vec;
  private distance = 0;
  private replay?: number;
  readonly key: string;
  constructor(
    private region: Region,
    booth: Vec,
    private tape: Tape,
  ) {
    this.path = stops(region, booth);
    this.key = region.id + '/local-nine-walk';
  }
  get index() {
    return this.replay ?? this.tape.walks[this.region.i];
  }
  get progress() {
    return this.index + '/7';
  }
  get marker() {
    const q = this.path[this.index % 7],
      key = 'local-nine-walk',
      p = { ...q, key };
    return { key, x: p.x, z: p.z, p, label: l(q.zh, q.en), known: this.index === 7, symbol: '◉' };
  }
  get hint() {
    return (
      '◉ ' +
      this.progress +
      ' · ' +
      this.marker.label +
      ' · ' +
      (this.distance < 35
        ? l('步行', 'Walk') + ' ' + Math.ceil(35 - this.distance) + ' m'
        : l('近处按住 C 采音', 'Hold Flatten nearby'))
    );
  }
  start() {
    if (this.index === 7) this.replay = 0;
    this.last = undefined;
    this.distance = this.elapsed = 0;
  }
  update(pos: Vec, dt: number, walking: boolean, flat: boolean) {
    if (!walking) {
      this.last = undefined;
      this.elapsed = 0;
      return;
    }
    if (this.last) {
      const d = Math.hypot(pos[0] - this.last[0], pos[2] - this.last[2]);
      if (d < 0.3 + dt * 15) this.distance += d;
    }
    this.last = [...pos];
    const q = this.path[this.index];
    if (!q) return;
    const inside = Math.hypot(pos[0] - q.x, pos[2] - q.z) < (this.index === 6 ? 5 : 76);
    this.elapsed = inside && flat && this.distance >= 35 ? this.elapsed + dt : 0;
    if (this.elapsed < 0.9) return;
    this.elapsed = this.distance = 0;
    const title = l(q.zh, q.en),
      i = this.region.i;
    sample(i);
    if (this.replay !== undefined) this.replay++;
    else this.tape.walks[i]++;
    return this.index === 7
      ? l('采音环线完成 · 第九轨手账已盖章', 'Loop complete · Journal stamped')
      : title + ' ✓  ' + this.progress;
  }
}
