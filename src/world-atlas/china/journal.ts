import { tr } from '../core/catalog';
import { ending } from './keepsakes';
import { books, say } from './stories';
import { cityKeys, readShadows } from './progress';
import type { AtlasSave } from '../persistence/state';
export const journalTitle = () => tr('八城游记', 'City diary');
export function shadowJournal(root: HTMLElement, s?: AtlasSave) {
  const pages = document.createElement('section');
  pages.className = 'shadow-pages';
  root.append(pages);
  const d = readShadows(s?.shadows),
    total = cityKeys.filter((k) => s?.cities?.[k]?.completions).length;
  const line = (parent: HTMLElement, text: string, title = false) => {
    const item = document.createElement(title ? 'h3' : 'p');
    item.textContent = text;
    parent.append(item);
  };
  const head = document.createElement('article');
  pages.append(head);
  line(head, tr('八城借影', 'Borrowed shadows') + ' · ' + total + '/8', true);
  line(
    head,
    d.final === 3
      ? tr(
          '八城走马灯已悬挂在凝露小院。与婆婆交谈可重看灯戏。',
          'The lamp hangs in your courtyard. Speak to the artist to replay the show.',
        )
      : total === 8
        ? tr('在最后一城寻找婆婆 · ', 'Look for the artist in ') + say(books[d.last].name)
        : tr(
            '八座城，八扇灯纸。每张纸的角落里都出现了同一个木箱。',
            'Eight cities, eight panels. The very same wooden box appears on each.',
          ),
  );
  line(
    head,
    tr(
      '落地后按 M 乘街区接驳。找寻红签、金环和藏在屋后的故事。',
      'Use M on arrival to take the shuttle. Look for red tags, rings and stories behind the shops.',
    ),
  );
  books.forEach((b, i) => {
    const p = d.pages[i],
      run = s?.cities?.[cityKeys[i]],
      card = document.createElement('article');
    pages.append(card);
    line(card, say(b.name) + ' · ' + say(b.title), true);
    line(
      card,
      (run?.completions ? '◆ ' : '◇ ') + say(b.main) + (run?.best ? ' · ' + run.best.toFixed(1) + ' s' : ''),
    );
    if (run?.completions) line(card, tr('灯纸 · ', 'Panel · ') + say(b.gift));
    b.sides.forEach((v, n) => {
      line(card, say(v[0]) + ' ' + p.side[n] + '/3');
      if (p.side[n]) line(card, p.side[n] === 3 ? ending(i, n, p.choice, say(v[3])) : say(v[p.side[n]]));
    });
    line(card, tr('藏景 ', 'Secrets ') + b.secrets.map((v, j) => (p.found & (1 << j) ? say(v) : '◇')).join(' · '));
    line(card, tr('街头 ', 'Street ') + b.fun.map((v, j) => (p.fun & (1 << j) ? say(v) : '○')).join(' · '));
    if (p.service) line(card, tr('连续上桌 ', 'Streak ') + p.service);
    if (p.ghost) line(card, tr('屋顶赛 ', 'Rooftop ') + p.ghost.time.toFixed(2) + ' s');
  });
}
