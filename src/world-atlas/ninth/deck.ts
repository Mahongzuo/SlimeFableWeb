import { tr as l } from '../core/catalog';
import type { AtlasSave } from '../persistence/state';
import type { LifeData } from '../../life/state';
import { letters, stories } from './stories';
import { count, recorded, readTape, keys } from './progress';
import { playTape, sample, stopMusic } from './music';
import './deck.css';
const node = (root: HTMLElement, tag: string, text: string) => {
  const n = document.createElement(tag);
  n.textContent = text;
  root.append(n);
  return n;
};
function button(root: HTMLElement, text: string, fn: () => void) {
  const b = node(root, 'button', text) as HTMLButtonElement;
  b.type = 'button';
  b.onclick = () => {
    b.blur();
    fn();
  };
  return b;
}
export const trackLabel = () => l('第九轨', 'Track nine');
const legend = () =>
  l(
    '如果你听到了这段留言，替我去看看，这些城市现在是什么声音。',
    'If you hear this, go find out what these cities sound like now.',
  );
export function journal(el: HTMLElement, s: AtlasSave | undefined, life: LifeData, save: () => void) {
  const box = node(el, 'section', '');
  box.className = 'ninth-book';
  box.dataset.i18nSkip = '';
  const tape = s?.ninth;
  node(box, 'h2', '09  /  ' + l('八城随身听', 'Pocket player') + '   ' + (s ? count(s) : 0) + '/8');
  node(box, 'p', legend());
  const pages = node(box, 'details', '');
  node(pages, 'summary', l('磁带背面 · 伊莱的巡演日记', 'Side B · Eli’s tour diary'));
  letters.slice(0, 1 + (s ? count(s) : 0)).forEach((q, i) => node(pages, 'p', '0' + i + '  ' + l(...q)));
  if (tape?.edition) {
    button(box, '▶  ' + l('播放我的第九轨', 'Play my ninth track'), () => playTape(tape));
    button(box, '■ ' + l('停止', 'Stop'), stopMusic);
    const show = () =>
      l('凝露小院 · ', 'Courtyard · ') +
      (tape.display ? l('收起随身听', 'Put away') : l('陈列随身听', 'Display player'));
    const b = button(box, show(), () => {
      tape.display = !tape.display;
      life.records.ninthDeck = +tape.display;
      b.textContent = show();
      save();
    });
  } else
    node(
      box,
      'p',
      l(
        '集齐八段声音后，前往任一唱片亭写下结尾。',
        'Complete all eight stories and visit any record booth to write the ending.',
      ),
    );
  const list = node(box, 'div', '');
  list.className = 'ninth-list';
  stories.forEach((q, i) => {
    const card = node(list, 'article', ''),
      found = s && recorded(s, i);
    card.style.borderColor = q.color;
    node(card, 'b', '0' + (i + 1) + '  ' + l(...q.city) + ' · ' + l(...q.title));
    const steps = tape?.walks[i] ?? 0;
    node(card, 'small', (steps === 7 ? '✓ ' : '◉ ') + l('采音环线', 'Sound walk') + '  ' + steps + '/7');
    node(card, 'p', l(...(found ? q.ending : q.intro)));
    if (found)
      button(card, '▶  ' + l(...q.sound) + '  ' + Math.ceil(s.cities![keys[i]].best) + 's', () => sample(i));
    [...q.events.map(([, a, b]) => l(a, b)), ...q.secrets.map((v) => l(...v))].forEach((v, j) => {
      const n = tape?.visits[i + '-' + j] ?? 0;
      node(card, 'small', (n ? '✓ ' : '◇ ') + (j >= 3 && !n ? '???' : v) + (n ? '  ×' + n : ''));
    });
  });
}
export class Recorder {
  root = document.createElement('section');
  draft = readTape();
  onAir = 0;
  last = [false, false];
  constructor(
    private s: AtlasSave,
    private life: LifeData,
    private write: () => void,
    private help: () => void,
  ) {
    this.root.className = 'ninth-mix';
    this.root.hidden = true;
    this.root.dataset.i18nSkip = '';
    document.body.append(this.root);
  }
  get open() {
    return !this.root.hidden;
  }
  show() {
    this.draft = readTape(this.s.ninth);
    this.root.hidden = false;
    this.paint();
  }
  close() {
    this.root.hidden = true;
    this.root.replaceChildren();
  }
  pad(i: number) {
    if (!this.open || count(this.s) < 8) return;
    if (this.draft.beats.length >= 8) this.draft.beats = [];
    this.draft.beats.push(i);
    sample([4, 1, 5][i]);
    this.paint();
  }
  tick(dt: number, keys: Set<string>) {
    this.onAir = Math.max(0, this.onAir - dt);
    ['Space', 'KeyC'].forEach((k, i) => {
      const down = keys.has(k);
      if (down && !this.last[i]) this.pad(i);
      this.last[i] = down;
    });
  }
  paint() {
    const d = this.draft,
      r = this.root;
    r.replaceChildren();
    const bar = node(r, 'div', '');
    button(bar, '×', () => this.close());
    button(bar, l('F1 帮助', 'F1 Help'), this.help);
    node(
      bar,
      'b',
      '  09  /  ' + l('献给所有还没回家的人', 'For those still on the road') + '  ' + count(this.s) + '/8',
    );
    node(r, 'p', l(...letters[count(this.s)]));
    const full = count(this.s) === 8;
    const tracks = node(r, 'div', '');
    tracks.className = 'ninth-tracks';
    d.order.forEach((i, j) => {
      const has = recorded(this.s, i),
        q = stories[i];
      const b = button(tracks, (has ? '▶ ' : '· ') + l(...q.city), () => {
        sample(i);
        if (full) {
          d.order.splice(j, 1);
          d.order.unshift(i);
          this.paint();
        }
      });
      b.disabled = !has;
      b.style.borderBottom = '4px solid ' + q.trim;
    });
    if (!full) {
      node(
        r,
        'p',
        l(
          '店主递来一台旧随身听。流浪乐手录下了八城，却没写结尾。去 M 地图找带 ♪ 的故事。',
          'An old player. A busker taped eight cities but never wrote the ending. Find ♪ on the M map.',
        ),
      );
      return;
    }
    node(
      r,
      'p',
      l(
        '点城市试听并移到首位。最后八拍，留给你。',
        'Tap a city to preview and move it first. The last eight beats are yours.',
      ),
    );
    button(r, d.melody ? l('旋律 · 归途', 'Theme · Home') : l('旋律 · 出发', 'Theme · Away'), () => {
      d.melody = 1 - d.melody;
      this.paint();
    });
    button(r, d.bpm + ' BPM', () => {
      d.bpm = d.bpm === 88 ? 112 : 88;
      this.paint();
    });
    button(r, '↺', () => {
      d.beats = [];
      this.paint();
    });
    node(r, 'strong', Array.from({ length: 8 }, (_, j) => ['▲', '━', '●'][d.beats[j]] ?? '·').join('  '));
    [l('空格 跳', 'Space Jump'), l('C 摊开', 'C Flatten'), l('F 敲击', 'F Tap')].forEach((v, i) =>
      button(r, v, () => this.pad(i)),
    );
    button(r, l('▶ 播放并保存', '▶ Play & save'), () => {
      this.s.ninth = {
        ...readTape(d),
        visits: this.s.ninth!.visits,
        edition: this.s.ninth!.edition + 1,
        display: true,
      };
      this.life.records.ninthDeck = 1;
      this.write();
      this.onAir = playTape(d);
      this.close();
    }).disabled = d.beats.length !== 8;
  }
  dispose() {
    this.root.remove();
    if (this.onAir) stopMusic();
  }
}
