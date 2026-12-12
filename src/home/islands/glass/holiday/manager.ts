import type { SlimeCharacter } from '../../../../slime/character';
import type { LifeData } from '../../../../life/state';
import type { MapMarker } from '../../../people/map';
import { localPoint, cliff, palace } from '../sites';
import { names, label, l, stations, islandOf, titles, finished, party } from './diary';
import { Visit } from './visit';
import { mounted } from './mount';
import { dist } from './wild';
export class Holiday {
  private hud = document.createElement('button');
  private frame = document.createElement('div');
  here?: Visit;
  constructor(
    private ctx: object,
    private life: LifeData,
    private actor: SlimeCharacter,
    private save: () => void,
    private tell: (v: string) => void,
    private bell: (n: number) => void,
  ) {
    this.hud.style.cssText =
      'display:none;position:fixed;z-index:22;left:50%;top:14%;transform:translateX(-50%);max-width:68vw;padding:6px 12px;font:600 13px/1.4 system-ui;background:#fcf2dbee;color:#354c45;border:1px solid #99784e;border-radius:14px;cursor:pointer';
    this.hud.dataset.i18nSkip = '';
    this.hud.onclick = () => {
      const v = this.here;
      if (v) {
        v.stop();
        v.s.event = -1;
      }
      this.hide();
    };
    this.frame.style.cssText =
      'display:none;position:fixed;inset:25% 27%;pointer-events:none;border:1px solid #fff9;box-shadow:0 0 0 9999px #16202038;z-index:3';
    document.body.append(this.frame, this.hud);
  }
  hide() {
    this.hud.style.display = this.frame.style.display = 'none';
  }
  get spots() {
    return this.here?.spots ?? [];
  }
  update(dt: number, play: boolean, sky: { daylight: number; east: number }) {
    const b = mounted.get(this.ctx);
    if (this.here?.b !== b) {
      this.here = undefined;
      this.hide();
    }
    if (!b) return;
    if (dist(this.actor.position, [b.root.position.x, 0, b.root.position.z]) > 192) {
      if (this.here) {
        const h = this.here;
        h.stop();
        h.s.event = -1;
        h.wild.follow = h.s.fest = 0;
        h.art.update(h.t, -1, undefined);
        this.hide();
      }
      return;
    }
    const h = (this.here ??= new Visit(b, this.life, this.actor, this.save, this.tell, this.bell));
    h.update(dt, sky, play);
    if (!play || !h.hint) return this.hide();
    this.frame.style.display = h.active === 8 ? 'block' : 'none';
    this.hud.style.display = 'block';
    const v = h.target,
      arrow = v
        ? ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][
            (Math.round(((Math.atan2(v[0] - h.p[0], h.p[2] - v[2]) + this.actor.yaw) * 4) / Math.PI) + 16) % 8
          ] +
          ' ' +
          Math.round(dist(h.p, v)) +
          'm · '
        : '';
    const text = arrow + h.hint + '  ×';
    if (text !== this.hud.textContent) this.hud.textContent = text;
    this.hud.title = l('停止追踪或退出挑战', 'Stop tracking or leave this challenge');
  }
  markers(): MapMarker[] {
    const h = this.here;
    const all: MapMarker[] = stations.map((pt, i) => {
      const island = islandOf(i),
        j = i % 3;
      const pos = i < 6 && h?.b.id === island ? h.s.residents[j] : pt;
      return {
        id: 'holiday-start-' + i,
        position: localPoint(island, ...pos),
        label: (i < 6 ? label(names[Math.floor(i / 3) * 6 + j]) + ' · ' : '') + label(titles[i]),
        kind: 'activity',
        island,
        radius: 2.8,
      };
    });
    for (const [n, island] of [palace, cliff].entries())
      if (finished(this.life, n))
        all.push({
          id: 'holiday-party-' + n,
          island,
          position: localPoint(island, ...party[n]),
          label: n ? l('海滨晚会', 'Seaside soirée') : l('花园开放日', 'Garden open day'),
          kind: 'activity',
        });
    if (h?.target)
      all.push({
        id: 'holiday-goal',
        label: h.hint,
        position: localPoint(h.b.id, ...h.target),
        kind: 'activity',
        island: h.b.id,
        radius: 2,
      });
    return all;
  }
}
