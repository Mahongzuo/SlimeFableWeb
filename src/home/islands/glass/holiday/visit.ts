import type { Vec } from '../../../../slime/types';
import type { SlimeCharacter } from '../../../../slime/character';
import type { LifeData } from '../../../../life/state';
import type { Interactable } from '../../../../zones/types';
import type { Build } from '../build';
import { localPoint, palace } from '../sites';
import { cues } from '../signals';
import { town } from './people';
import { Wildlife, dist, habitat, islandActive } from './wild';
import { scenery, flowers, fir, den, route, mirrors, pad, lamp, gust, clues } from './scenes';
import { Games } from './games';
import {
  label,
  l,
  titles,
  names,
  animals,
  medal,
  paid,
  finished,
  stamp,
  reward,
  note,
  read,
  stations,
  party,
  type Pair,
} from './diary';

const encounters: Pair[] = [
  ['拦住花车', 'Catch the runaway cart'],
  ['找回点心', 'Recover the picnic'],
  ['迎接蝶群', 'Welcome the butterflies'],
  ['关上水管', 'Close the hose'],
  ['和乐手合奏', 'Play along'],
  ['护送刺猬过路', 'See hedgehogs across'],
  ['追上遮阳伞', 'Catch the parasol'],
  ['引开海鸥', 'Distract the gulls'],
  ['给小蟹让路', 'Help the crab cross'],
  ['捞起彩球', 'Rescue the beach ball'],
  ['与海狮同跃', 'Leap with sea lions'],
  ['向海龟问好', 'Greet the turtle'],
];
const thanks: Pair[] = [
  ['这次我把名字绣在了丝带上。', 'I stitched their names on the ribbons this time.'],
  ['昨天树洞里多了两双小脚印。', 'Two tiny pairs of tracks appeared at the hollow.'],
  ['看，风也有了颜色。', 'Look, even the wind has colour.'],
  ['我给帽子缝了一根系带！', 'I sewed a strap on my hat!'],
  ['小家伙还认得你的水花。', 'The little one remembers your splash.'],
  ['海上的灯，今晚还会回答我们。', 'The lights at sea will answer us again tonight.'],
];
export class Visit {
  readonly s: ReturnType<typeof town>;
  readonly art: ReturnType<typeof scenery>;
  readonly wild: Wildlife;
  readonly n: number;
  readonly games: Games;
  active = -1;
  spots: Interactable[] = [];
  p: Vec = [0, 0, 0];
  speed = 0;
  t = 0;
  hint = '';
  target?: Vec;
  private wet = false;
  private clock = 7;
  private last = -1;
  private remaining = 0;
  constructor(
    public b: Build,
    public life: LifeData,
    public actor: SlimeCharacter,
    public save: () => void,
    public tell: (v: string) => void,
    public bell: (n: number) => void,
  ) {
    this.n = b.id === palace ? 0 : 1;
    this.s = town(b);
    this.art = scenery(b, life);
    this.wild = new Wildlife(b, life, actor, save, tell);
    this.games = new Games(this);
  }
  near(pos: Vec, r = 2.8, y = 2) {
    return dist(this.p, pos) < r && Math.abs(this.p[1] - pos[1]) < y;
  }
  action(pos: Vec, text: string, fn: () => void, r = 2.8) {
    if (!this.near(pos, r)) return;
    this.spots.push({
      id: 'holiday-' + this.n + '-' + this.spots.length,
      position: localPoint(this.b.id, ...pos),
      radius: r,
      prompt: () => ({ title: text, sub: l('F · 互动', 'F · Interact') }),
      act: () => {
        this.spots = [];
        fn();
      },
    });
  }
  aim(pos: Vec | undefined, text: string) {
    this.target = pos;
    this.hint = text;
  }
  clone(pos: Vec, r = 2.7) {
    const v = localPoint(this.b.id, ...pos),
      f = this.actor.latest;
    return (
      !!f &&
      f.generation === this.actor.generation &&
      f.shots.some((o) => o.phase === 'active' && dist(o.center, v) < r && Math.abs(o.center[1] - v[1]) < 1.65)
    );
  }
  keep(k: string, v = 1) {
    if (note(this.life, k, v)) this.save();
  }
  start(i: number) {
    this.active = i;
    this.games.reset();
    this.keep('step/' + i);
    this.bell(1);
  }
  stop() {
    this.active = -1;
    this.target = undefined;
    this.hint = '';
    this.wild.escort = false;
    this.spots = [];
  }
  fail() {
    this.stop();
    this.tell(l('回到起点即可重试，成绩已保留。', 'Try again at the start. Your best is safe.'));
  }
  win(score = 100) {
    const i = this.active;
    if (i < 0) return;
    const v = Math.max(1, Math.round(score)),
      gain = reward(this.life, i);
    if (i >= 6) note(this.life, 'score/' + i, v);
    else stamp(this.life, this.n * 12 + 8 + (i % 3));
    this.save();
    this.stop();
    this.bell(3);
    this.tell(
      (i < 6 ? label(thanks[i]) : label(titles[i]) + ' ' + medal(v) + ' ' + v) +
        (gain ? '  +' + gain + ' 🐚' : ''),
    );
  }
  private story() {
    const { active: i, s, art, life, wild, actor } = this;
    const key = 'step/' + i,
      j = Math.max(0, Math.min([3, 2, 0, 4, 4, 3][i], Math.floor(read(life, key)) - 1));
    const pass = () => {
      this.keep(key, j + 2);
      this.bell(j % 4);
    };
    const go = (v: Vec, msg: string, fn = pass, r = 2.8) => {
      this.aim(v, msg);
      this.action(v, msg, fn, r);
    };
    const home = () =>
      go(s.residents[i % 3], l('回去报个好消息', 'Return with the good news'), () => this.win());
    if (i === 0) {
      if (j === 3) return home();
      const msg = [
        l('粉花 · 爱在西花道散步', 'Pink · walks in the west garden'),
        l('蓝花 · 在东边写生', 'Blue · sketches to the east'),
        l('金花 · 在琴旁排练', 'Gold · rehearses by the organ'),
      ][j];
      this.aim(flowers[j], msg);
      flowers.forEach((p, k) =>
        this.action(p, l('摆好花束', 'Leave the bouquet'), () => (k === j ? pass() : this.tell(msg))),
      );
    } else if (i === 1) {
      if (j === 0) {
        this.aim(fir, l('跟上松鼠，在树下弹跳', 'Follow the squirrel and bounce under the tree'));
        if (this.near(fir, 3, 4) && actor.velocity[1] > 1.2) pass();
      } else if (j === 1) {
        this.aim(den, l('摊开身体钻入倒木', 'Flatten and slip into the log'));
        if (this.near(den, 1.94, 1) && actor.spread > 0.41) pass();
      } else home();
    } else if (i === 2) {
      const missing = Array.from({ length: 8 }, (_, k) => (k + 4) % 8).filter(
        (k) => !read(life, 'memory/' + k),
      );
      if (missing.length <= 5) return home();
      this.aim(
        habitat[missing.find(islandActive)!],
        l('静看三种特别动作，如', 'Watch three rare behaviours, e.g. ') +
          label(animals[missing.find(islandActive)!]) +
          ' ' +
          (8 - missing.length) +
          '/3',
      );
    } else if (i === 3) {
      art.loose.visible = j < gust.length;
      if (j === gust.length) return home();
      const v = gust[j];
      art.loose.position.set(v[0], v[1] + 0.26 + 0.19 * Math.sin(this.t * 4), v[2]);
      art.loose.rotation.y = this.t;
      const text = l('跳上高处追帽子', 'Climb after the hat') + ' ' + (j + 1) + '/4';
      this.aim(v, text);
      if (this.p[1] >= v[1] - 0.18) this.action(v, text, pass, 2);
    } else if (i === 4) {
      if (j === route.length) return home();
      wild.escort = true;
      wild.trail = route[j];
      const a = wild.list[0];
      const far = dist(this.p, a.p) > 8 || a.fear > 0;
      this.aim(
        far ? a.p : route[j],
        (far
          ? l('回到小海豹身旁，停一停', 'Wait beside the pup')
          : l('慢游过光环，让它跟上', 'Swim slowly, wait for the pup')) +
          ' ' +
          j +
          '/4',
      );
      if (!far && this.near(route[j], 3.2, 3) && dist(a.p, route[j]) < 4.45 && this.speed < 4.6) pass();
    } else if (i === 5) {
      if (j < 3) return go(mirrors[j], l('转动反光镜', 'Turn the mirror') + ' ' + (j + 1) + '/3');
      const on = this.clone(pad);
      go(
        lamp,
        on ? l('点亮归港灯', 'Light the beacon') : l('把分身送到西侧铜盘', 'Cast a clone to the west plate'),
        () => (this.clone(pad) ? this.win() : actor.launch(localPoint(this.b.id, ...pad))),
      );
    }
  }
  private encounter(dt: number) {
    const { s, n, art } = this;
    art.rolling.visible = art.beach.visible = art.breeze.visible = false;
    if (s.event < 0) {
      if (this.active >= 0 || s.fest > 0 || (this.clock -= dt) > 0) return;
      const candidates = clues
        .slice(n * 6, n * 6 + 6)
        .map((v, i) => ({ i, d: dist(this.p, v) }))
        .filter((o) => o.d < 43 && o.i !== this.last);
      if (!candidates.length) return;
      s.event = this.last = candidates[Math.floor(Math.random() * candidates.length)].i;
      this.remaining = 34;
      this.clock = 90 + Math.random() * 90;
    }
    const j = s.event,
      k = n * 6 + j;
    if ((this.remaining -= dt) <= 0 || this.active >= 0) {
      s.event = -1;
      return;
    }
    const v: Vec = [...clues[k]],
      u = 34 - this.remaining;
    if (j === 0 || k === 9) {
      const m = j === 0 ? art.rolling : art.beach;
      if (j === 0) v[0] += Math.sin(u * 0.64) * 5;
      else v[2] += u * 1.08;
      if (v[2] > 67) v[1] = Math.max(1.1, 2.57 - (v[2] - 67) * 0.086);
      m.visible = true;
      m.position.fromArray(v);
      m.rotation.y = u * 0.41;
    } else if (k === 3) {
      art.spray.visible = true;
      art.spray.scale.setScalar(1);
      art.spray.position.fromArray(v);
      art.spray.rotation.y = u;
    }
    if (k === 4 && Math.floor(this.t * 3) !== Math.floor((this.t - dt) * 3)) this.bell(Math.floor(u * 3) % 4);
    art.paper.visible=k===2&&!islandActive(4);
    art.paper.position.fromArray(v);
    art.paper.rotation.y=u*.6;
    art.breeze.position.fromArray(v);
    art.breeze.visible = true;
    art.breeze.rotation.y = u;
    const text = k===2&&!islandActive(4)?l('迎接纸蝶','Welcome the paper butterflies'):
      k===5&&!islandActive(3)?l('护送松鼠过路','Help the squirrel cross'):
      k===8&&!islandActive(11)?l('给海鸥让路','Make way for the gull'):label(encounters[k]);
    this.aim(v, text);
    this.action(
      v,
      text,
      () => {
        this.keep('encounter/' + k);
        this.remaining = 0;
        this.bell(3);
        this.tell(l('谢谢你停下脚步。', 'Thanks for stopping by.'));
      },
      4,
    );
  }
  celebrate() {
    this.s.fest = 78;
    stamp(this.life, 12 * this.n + 11);
    this.save();
    this.bell(2);
  }
  update(dt: number, sky: { daylight: number; east: number }, play: boolean) {
    const { b, actor, s, n, wild, life, art } = this;
    const pos = actor.position,
      base = b.root.position;
    this.p = [pos[0] - base.x, pos[1] - base.y, pos[2] - base.z];
    this.speed = Math.hypot(actor.velocity[0], actor.velocity[2]);
    this.spots = [];
    s.shift = sky.daylight < 0.17 ? 3 : sky.daylight > 0.82 ? 1 : sky.east > 0 ? 0 : 2;
    s.night = s.shift === 3;
    s.concert = !n && (cues(b.ctx).show > 0 || s.fest > 0 || (s.shift === 2 && this.t % 90 < 28));
    if (!play) {
      // Keep props and restored scenery coherent in the camera and map modes.
      for(const w of wild.list)if(!islandActive(w.n)){
        w.root.visible=w.visible=w.rare=false;
        w.score=w.watch=0;
      }
      if(islandActive(4))art.paper.visible=false;
      art.update(this.t, this.active, undefined);
      return;
    }
    this.hint = '';
    this.target = undefined;
    this.t += dt;
    if (s.fest > 0 || (s.concert && !cues(b.ctx).show)) {
      s.fest = Math.max(0, s.fest - dt);
      if (Math.floor(this.t * 2) !== Math.floor((this.t - dt) * 2))
        this.bell([0, 2, 1, 3, 2, 1, 0, 1][Math.floor(this.t * 2) % 8]);
    }
    if (dist(this.p, [0, 0, 0]) > 164) {
      this.stop();
      wild.follow = 0;
      s.event = -1;
    }
    wild.escort = false;
    art.paper.visible=false;
    art.spray.visible = false;
    this.encounter(dt);
    if (this.active >= 0 && this.active < 6) {
      if (paid(life, this.active)) this.stop();
      else this.story();
    }
    wild.update(dt, this.t, this.p, this.speed, b.ctx.camera, !this.wet && actor.swimming);
    this.wet = actor.swimming;
    if (this.active >= 6) this.games.update(dt);
    else {
      if (!wild.follow && paid(life, n ? 4 : 1) && this.active < 0)
        this.action(wild.list[0].p, l('一起走一小段', 'Travel together briefly'), () => wild.startFollow(), 4);
      if (this.active < 0 && finished(life, n) && !s.fest)
        this.action(party[n], n ? l('海滨晚会', 'Seaside soirée') : l('花园开放日', 'Garden open day'), () =>
          this.celebrate(),
        );
      for (let j = 0; j < (n ? 6 : 3); j++) {
        const i = n * 3 + j,
          who = label(names[6 * n + j]);
        if (j < 3) {
          if (this.active === i) continue;
          this.action(s.residents[j], who + ' · ' + label(titles[i]), () => {
            this.keep('met/' + (n * 6 + j));
            if (paid(life, i)) this.tell(label(thanks[i]));
            else this.start(i);
          });
        } else
          this.action(
            s.residents[j],
            who,
            () => {
              this.keep('met/' + (6 + j));
              this.tell(
                [
                  l('接力从东池开始。', 'Start the relay in the east pool.'),
                  l('礁岸上的海星要走近才能看清。', 'Get close to the sea star by the rocks.'),
                  l('海鸥又来偷冰淇淋了！', 'Those gulls are after my ice cream again!'),
                ][j - 3],
              );
            },
            2,
          );
      }
      for (let k = 6 + n * 3; k < 9 + n * 3; k++)
        this.action(stations[k], label(titles[k]), () => this.start(k));
    }
    art.update(this.t, this.active, this.target);
  }
}
