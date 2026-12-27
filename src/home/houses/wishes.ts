import { L, tx } from '../../i18n/locale';
import type { LifeData } from '../../life/state';
const illustrations = [
  '<path d="M3 35q25-29 58 0M4 41q16-6 29 0t29 0M16 22h18l-2 7H18Z"/><path d="M21 16q-4-4 0-8m7 8q4-4 0-8"/>',
  '<path d="M12 30V6h40v24M32 6v23M11 32q11-5 21 1 10-6 21-1v11q-11-4-21 0-9-4-21 0Z"/><path d="M43 11a6 6 0 1 0 5 8q-7 2-5-8"/>',
  '<path d="M11 25 13 7l11 7q8-3 16 0L51 7l2 18Q33 46 11 25Zm10-2 5 1m12 0 5-1m-13 4h4"/><path d="M7 28q-6 14 25 14t25-14"/>',
];
export function wishes(l: LifeData) {
  const names = [
    L('隔溪喝茶', 'Across the stream'),
    L('窗前夜读', 'Night reading'),
    L('给伙伴安个窝', 'A cosy nest'),
  ];
  const tips = [
    L('让来客过桥后亲手斟茶', 'Pour tea for a guest who crossed a bridge'),
    L('夜里点亮窗边的灯，在书架旁读书', 'Read at a lit desk near books and a window at night'),
    L('让伙伴从食盆走进软窝', 'Guide a guest from bowl to nest'),
  ];
  return (
    '<section class="home-wishes" data-i18n-skip><b>' +
    tx(L('自建家园 · 心愿', 'Home wishes')) +
    ' · ' +
    tx(L('来访 ', 'Visits ')) +
    (Number(l.records['living-visits']) || 0) +
    '</b><div>' +
    names
      .map((n, i) => {
        const when = Number(l.records['living-wish-' + i]);
        const reached = Number.isFinite(when) && when > 0 && when < 8640000000000000;
        return (
          '<details ' +
          (reached ? 'class="met"' : '') +
          '><summary><svg viewBox="0 0 64 48" width="56" height="44" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linejoin="round">' +
          illustrations[i] +
          '</svg>' +
          tx(n) +
          '</summary>' +
          (reached ? '✓ ' + new Date(when).toISOString().slice(0, 10) + ' · ' : '') +
          tx(tips[i]) +
          '</details>'
        );
      })
      .join('') +
    '</div></section>'
  );
}
