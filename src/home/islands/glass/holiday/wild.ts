import {nearby} from '../../../../audio/close-wildlife';
import {activeAnimal,field} from '../../../ecology/seasons';
import { snowAt } from '../../../../world/snow/field';
import * as T from 'three';
import type { Vec } from '../../../../slime/types';
import type { SlimeCharacter } from '../../../../slime/character';
import { EcologyModels, type EcologyModel } from '../../../ecology/models';
import { ecologyById, ecologyLogKey, trackEcology, trackedEcology } from '../../../ecology/catalog';
import { record, type LifeData } from '../../../../life/state';
import { changeShells } from '../../../../life/shell-wallet';
import { addHomeXp } from '../../../../life/unlocks';
import { recordRoutineAction } from '../../../../life/daily-routine';
import { Build } from '../build';
import { bedHeight } from '../coast';
import { palace } from '../sites';
import { turn } from '../stroll';
import { animals, species, note, label, l, paid, stamp, moments } from './diary';
import { Atelier, portrait } from './fauna';
import { Craft, oak, foam, cos, sin, pi } from './craft';
import { town } from './people';

export const habitat: Vec[] = [
  [-84, 2.4, 24],
  [-87, 2.4, 19],
  [-63, 2.4, 46],
  [-30, 2.4, 47],
  [39, 3.47, 52],
  [46, 3.34, 42],
  [63, 4.19, 50],
  [40, 4.8, 29],
  [-114, 0, 4],
  [-119, 0, -14],
  [-118, 0, 11],
  [-92, 2.72, 9],
  [-122, -0.35, 18],
  [4.8, 1.6, 80],
  [-91, 2.65, 11],
  [-101, 2.4, 24],
];
export const dist = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const winged = [4, 5, 6, 13];
export type Animal = {
  n: number;
  origin: Vec;
  p: Vec;
  root: T.Group;
  model?: EcologyModel;
  portrait?: ReturnType<typeof portrait>;
  phase: number;
  fear: number;
  rare: boolean;
  watch: number;
  score: number;
  moving: boolean;
  timer: number;
  detail: boolean;
  visible: boolean;
};
// The sheltered garden has year-round sightings for the three-behaviour story.
export const islandActive=(n:number)=>n===0||n===2||(n===3?field.season!==3&&!field.snow:activeAnimal(species[n]));
export class Wildlife {
  list: Animal[] = [];
  private models = new EcologyModels();
  private disposed = false;
  private probe = new T.Vector3();
  private eyes = new T.Vector3();
  private nearest: Animal[] = [];
  private group = new T.Group();
  private family: T.Group[] = [];
  private guide: T.Mesh;
  follow = 0;
  escort = false;
  trail: Vec = [-104, 1, 4];
  private greeted = false;
  private pulse = 0;
  constructor(
    private b: Build,
    private life: LifeData,
    private actor: SlimeCharacter,
    private save: () => void,
    private tell: (v: string) => void,
  ) {
    const garden = b.id === palace;
    this.group.name = 'Island wildlife';
    b.root.add(this.group);
    const studio = new Atelier();
    const spawn = (n: number, origin: Vec, j: number) => {
      const root = new T.Group();
      root.name = 'Wild ' + species[n];
      root.visible = false;
      root.userData.walkThrough = true;
      this.group.add(root);
      const a: Animal = {
        n,
        portrait: portrait(studio, root, n),
        origin,
        p: [...origin],
        root,
        phase: j * 1.72,
        fear: 0,
        rare: false,
        watch: 0,
        score: 0,
        moving: false,
        timer: 0,
        detail: false,
        visible: false,
      };
      this.list.push(a);
      const cat = ecologyById.get(species[n]);
      if (cat && !a.portrait)
        this.models
          .create(cat, false, j * 0.148)
          .then((model) => {
            if (this.disposed) {
              model.dispose();
              return;
            }
            a.model = model;
            root.add(model.root);
          })
          .catch(() => {
            if (this.disposed) return;
            const shade = n === 11 ? 0x9b453c : n >= 8 ? 0x87949a : oak;
            const k = new Craft().ball(shade, 0, 0.22, 0, 0.53, 0.42, 0.76).ball(shade, 0, 0.39, 0.35, 0.344);
            for (const d of [-1, 1]) k.ball(0x211b1b, d * 0.103, 0.42, 0.474, 0.056);
            k.mesh(root);
          });
      return a;
    };
    const base = garden ? 0 : 8;
    for (let i = 0; i < 8; i++) spawn(base + i, habitat[base + i], i);
    if (garden) {
      for (let i = 0; i < 7; i++) spawn(4, [34 + 2.24 * i, 3.4, 52.5], 9 + i);
      for (let i = 0; i < 2; i++) this.family.push(spawn(0, [-86 + i * 3, 2.4, 25.6], 18 + i).root);
    } else {
      for (let i = 0; i < 2; i++) spawn(8, [-114 - i * 1.74, 0, -8 + i * 2], 9 + i);
      for (let i = 0; i < 3; i++) spawn(13, [3 - i * 2, 2.81, 72 + i * 4], 13 + i);
    }
    this.nearest = this.list.slice();
    this.guide = new Craft()
      .add('ring', foam, 0, 0, 0, 1.45, 1.45, 0.34, 0, 0, pi / 2)
      .mesh(this.group, [0, 0, 0], true);
    this.guide.visible = false;
    b.cleanup.push(() => {
      this.disposed = true;
      for (const a of this.list) {
        a.model?.root.removeFromParent();
        a.model?.dispose();
      }
      this.models.dispose();
    });
  }
  startFollow() {
    this.follow = 90;
  }
  private observe(a: Animal) {
    const { life } = this,
      cat = ecologyById.get(species[a.n]);
    let fresh = note(life, 'seen/' + a.n);
    if (cat && !life.dex[ecologyLogKey(cat)] && record(life, ecologyLogKey(cat))) {
      if (trackedEcology() === cat.id) trackEcology(null);
      changeShells(life, 2, 'earn', 'ecology');
      addHomeXp(life, 4);
      recordRoutineAction(life, 'ecology_spot');
      fresh = true;
    }
    const index = (a.n >= 8 ? 12 : 0) + (a.n % 8);
    if (a.rare && stamp(life, index)) {
      this.tell('✦ ' + label(moments[index]));
      fresh = true;
    } else if (fresh) this.tell(l('发现 ', 'Spotted ') + label(animals[a.n]));
    if (fresh) this.save();
  }
  update(dt: number, t: number, p: Vec, speed: number, camera: T.Camera, wet: boolean) {
    const b = this.b,
      garden = b.id === palace,
      s = town(b),
      low = b.ctx.U.uGrassDensity.value < 0.45;
    this.pulse -= dt;
    if (this.pulse <= 0) {
      this.pulse = 0.25;
      this.nearest.sort((a, b) => dist(p, a.p) - dist(p, b.p));
      this.nearest.forEach((a, i) => (a.detail = islandActive(a.n) && this.nearest.slice(0,i).filter(v=>islandActive(v.n)).length < (low ? 6 : 12)));
    }
    const buddy = this.list[0],
      unlocked = paid(this.life, garden ? 1 : 4);
    if (!garden && unlocked && !this.escort && !this.follow) {
      const near = dist(p, buddy.p);
      if (!this.greeted && near < 6 && speed < 3.2) {
        this.greeted = true;
        this.startFollow();
        this.tell(l('小海豹听出了你的水花声。', 'The pup recognised your splash.'));
      }
      if (near > 27) this.greeted = false;
    }
    if (this.follow > 0) {
      this.follow = Math.max(0, this.follow - dt);
      if (dist(buddy.origin, p) > 33 || dist(buddy.p, p) > 20) this.follow = 0;
      if (!this.follow) this.tell(l('朋友回家了。', 'Your friend returned home.'));
    }
    this.guide.visible = this.escort;
    if (this.escort) this.guide.position.fromArray(this.trail);
    camera.getWorldPosition(this.eyes);
    for (const a of this.list) {
      const { root, n, origin: o } = a,
        j = a.phase,
        u = t * (n === 3 && !s.night ? 0.45 : 1) + j;
      const d = dist(p, a.p),
        friend = a === buddy && (this.follow > 0 || this.escort);
      const sea = (n >= 8 && n <= 10) || n === 12;
      const air = winged.includes(n);
      const family = this.family.includes(root);
      a.visible = false;
      a.score = 0;
      if(!islandActive(n)){
        root.visible=false;a.watch=0;a.rare=false;a.fear=0;
        continue;
      }
      root.visible =
        (d < 72 ||
          Math.hypot(this.eyes.x - b.root.position.x - o[0], this.eyes.z - b.root.position.z - o[2]) < 42) &&
        (!family || unlocked);
      if (!root.visible) continue;
      const alarm =
        d < 4.4 && Math.abs(p[1] - a.p[1]) < 4 && (speed > 4.5 || wet || this.actor.velocity[1] > 3.6);
      a.fear = alarm ? 2.7 : Math.max(0, a.fear - dt);
      const scared = a.fear > 0,
        r = (u % 14) / 14;
      a.rare = !scared && r < 0.31;
      let x = o[0],
        y = o[1],
        z = o[2],
        tilt = 0,
        roll = 0,
        scale = family ? 0.63 : 1;
      if (air) {
        const flight = a.rare ? 0 : 1,
          range = n === 13 ? 9 : 1.67;
        x += range * flight * sin(u * 0.87);
        z += range * 0.51 * flight * cos(u * 0.71);
        y += flight * (n === 13 ? 3.6 + 2 * cos(u) : 0.63 + 0.4 * sin(u * 2));
        if (n === 4 && s.event === 2) {
          x = 27 + ((u * 2) % 29);
          y = 5 + sin(j + t);
        }
        // Match the pier's actual slope so perching birds stand on the planks.
        if (n === 13 && a.rare) y = 1.1 + (Math.max(0, 84 - o[2]) * 1.47) / 17;
        if (n === 13 && s.flash > 0.78) y += 1.25;
        if (n === 13 && s.event === 1) {
          x = 4 + 2 * cos(u);
          z = 86 + 2 * sin(u);
          y = 4.5 + sin(u);
        }
      } else if (sea) {
        const leap = n === 9 && (a.rare || s.event === 4);
        const bask = n === 8 && a.rare && !friend;
        x += bask ? 0 : n === 8 ? sin(u * 0.5) * 1.8 : cos(u * 0.51) * 3;
        z += bask ? 0 : sin(u * 0.82) * 2.6;
        y =
          n === 12
            ? a.rare || s.event === 5
              ? -0.08
              : -1.2 + 0.45 * sin(u)
            : n === 10
              ? 0.02
              : n === 8
                ? -0.18
                : -0.34;
        if (leap) {
          y += Math.max(0, 2.6 * sin(u * 2));
          tilt = -0.68 * cos(u * 2);
        }
        if (n === 10 && a.rare) roll = 0.12 * sin(5 * t);
        if (bask) y = a === buddy ? 0.54 : 0.12;
        if (n === 8 && s.flash > 0.78) y += 0.29;
      } else if (n === 14) {
        y += 0.012 * sin(u);
        roll = 0.08 * sin(0.66 * u);
      } else if (n === 7 || n === 15) {
        if (n === 7) y = 4.81;
        else y = bedHeight(b.id, x, z);
        x += 1.52 * sin(u * 0.4);
        z += 0.52 * sin(u * 0.6);
        if ((n === 7 && a.rare) || scared) {
          y += 2.9 + sin(u);
          tilt = 0.21;
        } else tilt = 0.38 * Math.max(0, sin(4 * u));
      } else {
        const still = a.rare;
        const range = n === 11 ? 1.42 : n === 1 ? 1.13 : n === 3 ? 0.73 : 2.8;
        if (!still) {
          x += range * cos(u * 0.53);
          z += range * 0.78 * sin(u * 0.93);
        }
        if (n === 0 && r < 0.31 && !family) {
          x = -82.72;
          z = 25.18;
        }
        if (n === 1 && still) {
          z = 19.18;
          tilt = -0.37;
        }
        if (n === 0 && r > 0.65 && !family && !friend) {
          x = -84;
          z = 24.62;
          y += 2.8 * sin((pi * (r - 0.65)) / 0.35);
          tilt = -1.14;
        }
        if (n === 2) {
          if (still) tilt = -0.76;
          else y += 0.29 * Math.abs(sin(u * 5));
        }
        if (n === 3 && scared) {
          scale = 0.72;
          roll = 0.76;
        }
        if (n === 11 && s.event === 2) {
          x = -3 + (u % 6);
          z = 93;
          y = 1.13;
        }
        if (n === 0 && s.event === 1) {
          x = -64 + sin(u);
          z = 58 + cos(u);
          y = 2.58;
        }
        if (n === 3 && s.event === 5) {
          x = -29;
          z = 43 + (u % 8);
        }
      }
      if (scared) {
        const dx = a.p[0] - p[0],
          dz = a.p[2] - p[2],
          span = Math.max(0.2, d);
        if (n !== 3 && n !== 14) {
          x += (2.47 * dx) / span;
          z += (2.47 * dz) / span;
        }
        if (air) y += 1.5;
        if (sea) y -= 0.75;
      }
      if (friend) {
        const lure = this.escort;
        const chase = (!lure || d < 10) && !scared;
        if (chase && d > 2) {
          x = p[0];
          z = p[2];
          y = garden ? 2.4 : Math.min(0.1, p[1]);
        } else if (!scared) {
          x = a.p[0];
          z = a.p[2];
          y = a.p[1];
        }
        if (!garden) {
          x = Math.min(x, -111);
          y = Math.max(-3, y);
        }
      }
      const dx = x - a.p[0],
        dz = z - a.p[2],
        distance = Math.hypot(dx, dz);
      const step = Math.min(
        1,
        (dt * (scared ? 4.1 : friend ? 3.45 : air ? 4.8 : sea ? 2.21 : n === 14 ? 0.028 : 1.34)) /
          Math.max(0.001, distance),
      );
      let ax = a.p[0] + step * dx,
        az = a.p[2] + step * dz;
      if (n < 4 && Math.abs(tilt) < 1) {
        const wx = b.root.position.x + ax,
          wz = b.root.position.z + az;
        if (
          b.boxes.some(
            (v) =>
              v.max[1] > 2.75 + b.root.position.y &&
              v.min[1] < 3.11 + b.root.position.y &&
              wx > v.min[0] - 0.16 &&
              wx < v.max[0] + 0.16 &&
              wz > v.min[2] - 0.16 &&
              wz < v.max[2] + 0.16,
          )
        ) {
          ax = a.p[0];
          az = a.p[2] - 0.6 * dt;
        }
        y = Math.max(y, bedHeight(b.id, ax, az));
      }
      if (sea) y = Math.max(y, bedHeight(b.id, ax, az) + 0.38);
      a.p[0] = ax;
      a.p[2] = az;
      a.p[1] += (y - a.p[1]) * Math.min(1, dt * 5);
      a.moving = distance > 0.12;
      root.position.fromArray(a.p);
      // The snow field already accounts for local footprints. Keep quest coordinates
      // in terrain space and raise only the rendered feet, never swimming animals.
      const field = this.actor.world?.definition.snow;
      if (field && !sea && (!air || (n === 13 && a.rare))) {
        const base = b.root.position;
        root.position.y += snowAt(field, base.x + ax, base.z + az, base.y + a.p[1]);
      }
      if (!air) root.scale.setScalar(scale);
      root.rotation.set(
        tilt,
        turn(root.rotation.y, a.moving ? Math.atan2(dx, dz) : Math.atan2(p[0] - ax, p[2] - az), dt),
        roll,
        'YXZ',
      );
      a.timer += dt;
      if (a.model && a.timer >= (a.detail ? 0.03 : 0.27)) {
        a.model.update(a.timer, t, a.moving);
        a.timer = 0;
      }
      if (a.portrait && (a.detail || a.timer >= 0.13 || !root.children.length)) {
        const cameraRange = Math.hypot(
          this.eyes.x - b.root.position.x - ax,
          this.eyes.y - b.root.position.y - a.p[1],
          this.eyes.z - b.root.position.z - az,
        );
        a.portrait(
          Math.min(d, cameraRange),
          a.detail,
          u,
          a.rare,
          a.moving,
          scared,
          n === 13 ? s.event === 1 || s.flash > 0.78 : a === buddy && (garden || unlocked),
        );
        a.timer = 0;
      }
      if (d > 11 || Math.abs(a.p[1] - p[1]) > 5) {
        a.watch = 0;
        continue;
      }
      if(root.children.length)nearby(species[n],root.position,p,camera,sea);
      this.probe.copy(root.position).add(b.root.position);
      this.probe.y += air ? 0 : n === 14 ? 0.035 : 0.16;
      this.probe.project(camera);
      const center = Math.hypot(this.probe.x, this.probe.y);
      a.visible =
        this.probe.z > 0 && this.probe.z < 1 && Math.abs(this.probe.x) < 0.94 && Math.abs(this.probe.y) < 0.93;
      if (a.visible)
        a.score = Math.round(
          35 + Math.max(0, 25 - center * 23) + Math.max(0, 19 - 3 * Math.abs(d - 3)) + (a.rare ? 21 : 0),
        );
      a.watch = a.visible && d < 6.2 ? a.watch + dt : 0;
      if (a.watch >= 0.65) {
        a.watch = 0;
        this.observe(a);
      }
    }
  }
}
