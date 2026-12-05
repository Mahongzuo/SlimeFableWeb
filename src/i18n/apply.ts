import {locale, onLocale, tx} from './locale';

const source = new WeakMap<Text, string>();
const output = new WeakMap<Text, string>();
const attrState = new WeakMap<Element, Map<string, {src: string; out: string}>>();
const attrs = ['title', 'aria-label', 'placeholder'] as const;
let applying = false;
let scheduled = false;

function skip(node: Node | null, attr = false) {
  const el = node instanceof Element ? node : node?.parentElement;
  if (!el || !!el.closest('[data-i18n-skip], script, style, canvas')) return true;
  return !attr && !!el.closest('textarea, input');
}

function hanCount(text: string) {
  return text.match(/[\u4e00-\u9fff]/g)?.length ?? 0;
}

/**
 * Keep surrounding spaces when a label is split around an icon or a number.
 * A pattern can also translate an untrimmed line only in part, because the
 * icon's leading space gets captured with the name. Prefer the trimmed line
 * when it leaves fewer Chinese characters, and put the original padding back.
 */
export function shownText(src: string) {
  const direct = tx(src);
  const trimmed = src.trim();
  if (!trimmed || trimmed === src) return direct;
  const inner = tx(trimmed);
  if (inner === trimmed || hanCount(inner) >= hanCount(direct)) return direct;
  const start = src.indexOf(trimmed);
  return src.slice(0, start) + inner + src.slice(start + trimmed.length);
}

function shown(src: string) {
  return shownText(src);
}

function applyText(node: Text) {
  if (skip(node)) return;
  const cur = node.nodeValue ?? '';
  if (!cur.trim()) return;
  const prev = source.get(node);
  const last = output.get(node);
  if (prev === undefined || (cur !== last && cur !== prev)) source.set(node, cur);
  const src = source.get(node) ?? cur;
  if (!/[\u4e00-\u9fff]/.test(src)) return;
  const next = shown(src);
  output.set(node, next);
  if (node.nodeValue !== next) node.nodeValue = next;
}

function applyAttr(el: Element, name: (typeof attrs)[number]) {
  if (skip(el, true)) return;
  const cur = el.getAttribute(name);
  if (cur == null || !cur.trim()) return;
  let bag = attrState.get(el);
  if (!bag) attrState.set(el, bag = new Map());
  const state = bag.get(name);
  if (!state || (cur !== state.out && cur !== state.src)) bag.set(name, {src: cur, out: cur});
  const src = bag.get(name)!.src;
  if (!/[\u4e00-\u9fff]/.test(src)) return;
  const next = shown(src);
  bag.set(name, {src, out: next});
  if (cur !== next) el.setAttribute(name, next);
}

export function applyTree(root: ParentNode) {
  if (applying || typeof document === 'undefined') return;
  applying = true;
  try {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node) {
      applyText(node as Text);
      node = walker.nextNode();
    }
    const scope = root instanceof Element || root instanceof Document ? root : document;
    for (const name of attrs) scope.querySelectorAll(`[${name}]`).forEach(el => applyAttr(el, name));
  } finally {
    applying = false;
  }
}

export function mountI18n() {
  const run = () => applyTree(document.body);
  if (locale() === 'en') run();
  onLocale(run);
  const obs = new MutationObserver(() => {
    if (locale() !== 'en' || applying || scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      if (locale() === 'en') run();
    });
  });
  obs.observe(document.body, {subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...attrs]});
}
