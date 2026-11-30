/**
 * Watercolor Field Journal (Direction A) procedural SVG assets.
 * Provides crisp 9-slice dip-pen frames, cold-press paper texture, pastel washi tape,
 * vermilion wax seal silhouettes, torn-paper edges, and brass pushpin accents
 * as URL-encoded SVG data URIs with zero external network dependencies.
 */

export function svgDataUri(svg: string): string {
  const compact = svg.replace(/\s+/g, ' ').replace(/>\s+</g, '><').trim();
  const encoded = compact
    .replace(/"/g, "'")
    .replace(/%/g, '%25')
    .replace(/#/g, '%23')
    .replace(/</g, '%3C')
    .replace(/>/g, '%3E');
  return `url("data:image/svg+xml,${encoded}")`;
}

// Seamless cold-press cotton watercolor paper fiber + subtle mineral speckles
const PAPER_GRAIN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180">
  <filter id="g" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="3" seed="7" stitchTiles="stitch"/>
    <feColorMatrix type="matrix" values="0 0 0 0 0.42  0 0 0 0 0.33  0 0 0 0 0.22  0 0 0 0.065 0"/>
  </filter>
  <rect width="180" height="180" filter="url(#g)"/>
  <g fill="#7c6348" opacity="0.065">
    <circle cx="18" cy="29" r="0.9"/><circle cx="74" cy="14" r="0.7"/><circle cx="132" cy="41" r="1.1"/>
    <circle cx="46" cy="88" r="0.8"/><circle cx="109" cy="77" r="0.7"/><circle cx="163" cy="96" r="1"/>
    <circle cx="28" cy="142" r="1.1"/><circle cx="92" cy="126" r="0.8"/><circle cx="148" cy="161" r="0.9"/>
  </g>
  <g stroke="#8e7456" stroke-width="0.6" stroke-linecap="round" opacity="0.06" fill="none">
    <path d="M12 52q9-2 16 1"/><path d="M98 24q7 2 14-1"/><path d="M138 118q8-3 15 1"/>
    <path d="M36 164q11 2 19-2"/><path d="M64 106q6-2 11 1"/>
  </g>
</svg>`;

// 9-slice hand-inked sepia dip-pen card border (120x120, slice 22)
const FRAME_CARD_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
  <path d="M15 3.6C38 2.4 82 4.3 105.5 3.2C113.2 3.1 116.8 7.2 116.9 14.8C117.7 39 115.9 81 116.8 105.4C116.9 112.9 112.7 116.7 105.2 116.8C80 117.6 39 115.8 14.8 116.7C7.1 116.8 3.2 112.9 3.2 105.1C2.5 80 4.2 39 3.3 15C3.2 7.4 7.3 3.8 15 3.6Z"
    fill="none" stroke="#3a2e25" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M17 6.1C42 5.4 79 6.6 103.5 5.8C110.2 5.8 114.1 9.4 114.2 16.5C114.6 41 113.5 79 114.1 103.5C114 110.1 110.2 113.9 103.3 114C78 114.5 41 113.4 16.6 114.1C9.8 114 6 110.4 6 103.4C5.6 79 6.7 41 6.1 16.7C6.2 9.8 9.9 6.2 17 6.1Z"
    fill="none" stroke="#7a624a" stroke-width="0.95" stroke-linecap="round" opacity="0.42"/>
</svg>`;

// 9-slice lighter single-stroke fine-nib border for inner rows, notes, cells (120x120, slice 20)
const FRAME_NOTE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
  <path d="M14 3.4C41 2.7 79 3.9 106 3.1C112.8 3 116.7 6.9 116.8 13.8C117.3 40 116.1 80 116.9 106.2C116.8 112.8 112.9 116.7 106 116.8C79 117.4 41 116.1 13.9 116.8C7 116.8 3.2 112.9 3.2 106C2.7 80 3.9 40 3.2 13.9C3.3 7.1 7.1 3.5 14 3.4Z"
    fill="none" stroke="#5b4a3a" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" opacity="0.72"/>
</svg>`;

// 9-slice hand-drawn organic button outline (120x52, slice 18 22)
const FRAME_BTN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="52" viewBox="0 0 120 52">
  <path d="M16 3.5C40 2.3 80 4.2 104 3.1C112.5 3 116.9 9.8 116.8 25.8C116.9 41.9 112.2 48.7 103.8 48.6C79 49.4 41 47.7 16.2 48.8C7.7 48.8 3.2 42 3.3 26.2C3.2 10.2 7.8 3.7 16 3.5Z"
    fill="none" stroke="#3a2e25" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M18 6.2C44 5.6 77 6.5 102 5.9" fill="none" stroke="#fff9ec" stroke-width="1.2" stroke-linecap="round" opacity="0.55"/>
</svg>`;

// Pastel translucent washi tape strip with hand-torn ends
function washiTapeSvg(fill: string, edge: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="28" viewBox="0 0 96 28">
    <path d="M6 3L2 7L5 11L1.5 16L5.5 21L3 25L90 24.2L94 20L90.5 15L94.5 10L90.5 5.5L93 2.5Z"
      fill="${fill}" fill-opacity="0.76" stroke="${edge}" stroke-width="0.9" stroke-opacity="0.45"/>
    <path d="M9 7.5H86M11 13.5H84M9 19.5H86" stroke="#ffffff" stroke-width="0.9" stroke-opacity="0.28" stroke-dasharray="9 6"/>
  </svg>`;
}

// Hand-inked brass pushpin tack for pinned objective notes
const BRASS_PIN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="30" viewBox="0 0 28 30">
  <ellipse cx="15.5" cy="24.5" rx="6.2" ry="2.4" fill="#3a2e25" opacity="0.22"/>
  <path d="M14 14L14.5 24" stroke="#5a4938" stroke-width="2.1" stroke-linecap="round"/>
  <circle cx="14" cy="10.5" r="7.2" fill="#e5b856" stroke="#3a2e25" stroke-width="1.8"/>
  <circle cx="14" cy="10.5" r="4.5" fill="#f3d27d" stroke="#9e7426" stroke-width="0.9"/>
  <path d="M10.8 8.2a4.3 4.3 0 0 1 4.2-2" fill="none" stroke="#fffaf0" stroke-width="1.6" stroke-linecap="round"/>
</svg>`;

// Organic scalloped vermilion wax seal backdrop for primary reward/CTA buttons
const WAX_SEAL_BTN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="54" viewBox="0 0 180 54" preserveAspectRatio="none">
  <defs>
    <radialGradient id="w" cx="42%" cy="30%" r="68%">
      <stop offset="0%" stop-color="#d45c43"/>
      <stop offset="65%" stop-color="#b53f2b"/>
      <stop offset="100%" stop-color="#8b2b1c"/>
    </radialGradient>
  </defs>
  <path d="M22 4.5C39 2.6 58 5.1 78 3.6C101 2.2 126 4.8 148 3.4C162 2.8 175 11.2 175.5 26.8C176 42.5 164 50.6 149 49.8C127 48.8 103 51.3 80 49.9C58 48.6 38 51.2 21 49.6C8.5 48.4 3.5 39.2 4.2 26.8C4.8 13.8 10.5 5.8 22 4.5Z"
    fill="url(#w)" stroke="#4c1f16" stroke-width="2"/>
  <path d="M24 9C55 7.6 125 7.8 156 9.2C165 9.8 170 16.4 170 26.8C170 37.6 164.5 44.2 155 44.8C124 46.2 55 46 24 44.6C14.5 44 9.8 37.4 9.8 26.8C9.8 16.4 14.5 9.6 24 9Z"
    fill="none" stroke="#f7c8b4" stroke-width="1.15" stroke-opacity="0.52"/>
</svg>`;

// Hand-drawn stitched thread seam for center of open journal spreads
const STITCH_SEAM_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="44" viewBox="0 0 16 44">
  <path d="M8 4v10M8 24v10" stroke="#6d5642" stroke-width="1.4" stroke-linecap="round" opacity="0.55"/>
  <circle cx="8" cy="4" r="1.2" fill="#3a2e25" opacity="0.45"/>
  <circle cx="8" cy="14" r="1.2" fill="#3a2e25" opacity="0.45"/>
  <circle cx="8" cy="24" r="1.2" fill="#3a2e25" opacity="0.45"/>
  <circle cx="8" cy="34" r="1.2" fill="#3a2e25" opacity="0.45"/>
</svg>`;

// Hand-drawn watercolor brush stroke horizontal rule
const INK_RULE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="8" viewBox="0 0 240 8" preserveAspectRatio="none">
  <path d="M2 4.4C48 2.9 108 5.2 164 3.6C198 2.8 222 4.6 238 3.9" fill="none" stroke="#6f5b49" stroke-width="1.5" stroke-linecap="round" opacity="0.55"/>
</svg>`;

export const WATERCOLOR_ASSETS = {
  paperGrain: svgDataUri(PAPER_GRAIN_SVG),
  frameCard: svgDataUri(FRAME_CARD_SVG),
  frameNote: svgDataUri(FRAME_NOTE_SVG),
  frameBtn: svgDataUri(FRAME_BTN_SVG),
  tapeRose: svgDataUri(washiTapeSvg('#e9c2ba', '#b98276')),
  tapeMint: svgDataUri(washiTapeSvg('#b8dad1', '#69998d')),
  tapeOchre: svgDataUri(washiTapeSvg('#ebd49a', '#b09149')),
  brassPin: svgDataUri(BRASS_PIN_SVG),
  waxSealBtn: svgDataUri(WAX_SEAL_BTN_SVG),
  stitchSeam: svgDataUri(STITCH_SEAM_SVG),
  inkRule: svgDataUri(INK_RULE_SVG),
} as const;

let initialized = false;

/**
 * Injects watercolor theme CSS custom properties onto :root.
 * Idempotent and safe to call in SSR/Node test environments.
 */
export function initWatercolorTheme(): void {
  if (initialized || typeof document === 'undefined') return;
  initialized = true;
  const style = document.documentElement.style;
  style.setProperty('--wc-paper-grain', WATERCOLOR_ASSETS.paperGrain);
  style.setProperty('--wc-frame-card', WATERCOLOR_ASSETS.frameCard);
  style.setProperty('--wc-frame-note', WATERCOLOR_ASSETS.frameNote);
  style.setProperty('--wc-frame-btn', WATERCOLOR_ASSETS.frameBtn);
  style.setProperty('--wc-tape-rose', WATERCOLOR_ASSETS.tapeRose);
  style.setProperty('--wc-tape-mint', WATERCOLOR_ASSETS.tapeMint);
  style.setProperty('--wc-tape-ochre', WATERCOLOR_ASSETS.tapeOchre);
  style.setProperty('--wc-brass-pin', WATERCOLOR_ASSETS.brassPin);
  style.setProperty('--wc-wax-seal', WATERCOLOR_ASSETS.waxSealBtn);
  style.setProperty('--wc-stitch-seam', WATERCOLOR_ASSETS.stitchSeam);
  style.setProperty('--wc-ink-rule', WATERCOLOR_ASSETS.inkRule);
  document.documentElement.classList.add('wc-theme');
}
