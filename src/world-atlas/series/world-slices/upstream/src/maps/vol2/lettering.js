// Map II signage, plaques, architectural mosaics, and subterranean fresco/mural textures.
import { rng, TAU } from '../../lib/math.js';

function romanFresco(g, w, h, seed) {
  const r = rng(seed);
  g.fillStyle = '#8e281d'; // Pompeian red
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#d4a652';
  g.fillRect(0, 0, w, h * 0.14);
  g.fillRect(0, h * 0.86, w, h * 0.14);
  g.strokeStyle = '#efe2c2';
  g.lineWidth = 4;
  for (let x = 24; x < w - 24; x += 128) {
    g.strokeRect(x, h * 0.2, 104, h * 0.6);
    g.fillStyle = '#244b66';
    g.beginPath();
    g.arc(x + 52, h * 0.5, 28, 0, TAU);
    g.fill();
    g.strokeStyle = '#e5be62';
    g.stroke();
    g.strokeStyle = '#efe2c2';
  }
  for (let i = 0; i < 1200; i++) {
    g.fillStyle = `rgba(180,150,110,${r.range(0.05, 0.22)})`;
    g.fillRect(r() * w, r() * h, r.range(2, 8), r.range(2, 8));
  }
}

function incaRelief(g, w, h) {
  g.fillStyle = '#b0862e';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#4e3512';
  g.lineWidth = 6;
  const cx = w / 2, cy = h / 2, rad = Math.min(w, h) * 0.34;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * rad * 0.6, cy + Math.sin(a) * rad * 0.6);
    g.lineTo(cx + Math.cos(a) * rad * 1.35, cy + Math.sin(a) * rad * 1.35);
    g.stroke();
  }
  g.fillStyle = '#e5b83c';
  g.beginPath(); g.arc(cx, cy, rad * 0.65, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#5c3c10';
  g.beginPath(); g.arc(cx - rad * 0.22, cy - rad * 0.1, rad * 0.08, 0, TAU); g.fill();
  g.beginPath(); g.arc(cx + rad * 0.22, cy - rad * 0.1, rad * 0.08, 0, TAU); g.fill();
  g.fillRect(cx - rad * 0.22, cy + rad * 0.18, rad * 0.44, rad * 0.09);
}

function sanMarcoMosaic(g, w, h) {
  g.fillStyle = '#d4a334';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#1d3c6a';
  g.beginPath();
  g.arc(w * 0.5, h, w * 0.42, Math.PI, 0);
  g.fill();
  g.strokeStyle = '#f8df86';
  g.lineWidth = 10;
  g.stroke();
  g.fillStyle = '#8b1e1b';
  g.beginPath();
  g.arc(w * 0.5, h * 0.62, w * 0.12, 0, TAU);
  g.fill();
  g.fillStyle = '#fce38a';
  g.beginPath();
  g.arc(w * 0.5, h * 0.42, w * 0.08, 0, TAU);
  g.fill();
}

function dogeDiamond(g, w, h) {
  g.fillStyle = '#eee6d6';
  g.fillRect(0, 0, w, h);
  const s = 32;
  g.fillStyle = '#d89b8d';
  for (let y = 0; y < h; y += s) {
    for (let x = 0; x < w; x += s) {
      g.beginPath();
      g.moveTo(x + s * 0.5, y);
      g.lineTo(x + s, y + s * 0.5);
      g.lineTo(x + s * 0.5, y + s);
      g.lineTo(x, y + s * 0.5);
      g.closePath();
      g.fill();
    }
  }
}

export function paintMapAtlas({ add, board, fill }) {
  add('romanFresco', 1020, 384, (g, w, h) => romanFresco(g, w, h, 17));
  add('incaSun', 384, 384, (g, w, h) => incaRelief(g, w, h));
  add('sanMarcoMosaic', 256, 256, (g, w, h) => sanMarcoMosaic(g, w, h));
  add('dogeDiamond', 256, 256, (g, w, h) => dogeDiamond(g, w, h));

  // China
  board('cnTown', '桂林古镇', { bg: '#1e1916', ink: '#f2c968', w: 384, h: 96, frame: '#b42b1c', size: 0.62 });
  board('cnTea', '茶楼', { bg: '#7f1b16', ink: '#ffe59e', w: 256, h: 96, frame: '#e0b24c', size: 0.66 });
  board('cnWall', '长城', { bg: '#3c3630', ink: '#f2ead8', w: 256, h: 96, size: 0.66 });
  board('cnPavilion', '山水亭', { bg: '#1a2d24', ink: '#f5dd98', w: 320, h: 96, frame: '#c9a04c', size: 0.62 });
  board('cnWine', '古镇酒家', { bg: '#5e1a14', ink: '#f7e5b4', w: 96, h: 384, vertical: true });
  board('cnRiver', '江山茶店', { bg: '#1e2736', ink: '#f2dfb0', w: 96, h: 384, vertical: true });
  board('cnInn', '云水客栈', { bg: '#261a14', ink: '#f5d278', w: 384, h: 96, frame: '#c9933c', size: 0.60 });

  // France
  board('frCafe', 'CAFÉ DE PARIS', { bg: '#7f1618', ink: '#f7e5b6', w: 512, h: 96, frame: '#d8b464', size: 0.50 });
  board('frBoulangerie', 'BOULANGERIE', { bg: '#182b4a', ink: '#f7ecd0', w: 448, h: 96, frame: '#d9b96b', size: 0.50 });
  board('frBistro', 'BISTRO SEINE', { bg: '#193d2e', ink: '#f4e8ca', w: 448, h: 96, size: 0.50 });
  board('frBrasserie', 'BRASSERIE', { bg: '#5a1218', ink: '#f8e2a6', w: 448, h: 96, frame: '#d8b464', size: 0.52 });
  board('frPatisserie', 'PÂTISSERIE', { bg: '#22385c', ink: '#fff2cf', w: 448, h: 96, frame: '#e0c070', size: 0.50 });
  board('frMetro', 'MÉTRO', { bg: '#1d4d3a', ink: '#f4d97c', w: 320, h: 96, frame: '#f4d97c', size: 0.56 });
  board('frCatacomb', 'CATACOMBES', { bg: '#2c2824', ink: '#e7dfd0', w: 448, h: 96, size: 0.50 });
  board('frEiffel', 'LAPLACE  ·  LAVOISIER  ·  AMPÈRE  ·  GAY-LUSSAC  ·  FIZEAU', { bg: '#4e3f32', ink: '#e5be62', w: 1024, h: 64, size: 0.42 });

  // Italy
  board('itTrattoria', 'TRATTORIA', { bg: '#7b281c', ink: '#f5e8cc', w: 448, h: 96, frame: '#d6b064', size: 0.52 });
  board('itGelato', 'GELATERIA', { bg: '#20557c', ink: '#fff4d4', w: 448, h: 96, size: 0.52 });
  board('itCaffe', 'CAFFÈ FLORIAN', { bg: '#1c2b22', ink: '#f4d682', w: 512, h: 96, frame: '#d8b464', size: 0.48 });
  board('itGondola', 'GONDOLA', { bg: '#1a1d24', ink: '#e9c462', w: 384, h: 96, frame: '#e9c462', size: 0.52 });
  board('itPiazza', 'SAN MARCO', { bg: '#eee5d2', ink: '#2c241d', w: 448, h: 96, frame: '#2c241d', size: 0.52 });

  // Peru
  board('peTrail', 'MACHU PICCHU', { bg: '#4e341f', ink: '#f5e4bc', w: 512, h: 96, frame: '#c9a25e', size: 0.48 });
  board('peMarket', 'ARTESANÍA', { bg: '#8a1e24', ink: '#ffe59c', w: 448, h: 96, size: 0.50 });
  board('peStation', 'AGUAS CALIENTES', { bg: '#1d3c5c', ink: '#f7efe0', w: 576, h: 96, size: 0.44 });

  // Switzerland
  board('chStation', 'ZERMATT  1620M', { bg: '#193a6b', ink: '#ffffff', w: 512, h: 96, frame: '#ffffff', size: 0.48 });
  board('chHotel', 'ALPINE CHALET', { bg: '#5a351e', ink: '#f6e7c6', w: 512, h: 96, size: 0.48 });
  board('chBakery', 'BÄCKEREI', { bg: '#6e2318', ink: '#fff0cc', w: 384, h: 96, frame: '#e0b868', size: 0.54 });
  board('chExpress', 'GLACIER EXPRESS', { bg: '#b01820', ink: '#ffffff', w: 576, h: 96, size: 0.46 });
  add('chFlag', 160, 160, (g, w, h) => {
    fill('#cc1b22', w, h);
    g.fillStyle = '#ffffff';
    g.fillRect(w * 0.40, h * 0.18, w * 0.20, h * 0.64);
    g.fillRect(w * 0.18, h * 0.40, w * 0.64, h * 0.20);
  });

  // Greece
  board('grTaverna', 'TAVERNA', { bg: '#155094', ink: '#ffffff', w: 384, h: 96, frame: '#ffffff', size: 0.54 });
  board('grOia', 'OIA  ·  SANTORINI', { bg: '#f5f4f0', ink: '#144c8a', w: 576, h: 96, frame: '#144c8a', size: 0.46 });
  board('grAcropolis', 'ACROPOLIS', { bg: '#e8e0cf', ink: '#2b2620', w: 448, h: 96, size: 0.52 });
  board('grCafe', 'KAFENEIO', { bg: '#1c64a8', ink: '#ffffff', w: 384, h: 96, frame: '#ffffff', size: 0.52 });

  // Turkey
  board('trBazaar', 'GRAND BAZAAR', { bg: '#8a1c1c', ink: '#f7da88', w: 512, h: 96, frame: '#e6b84c', size: 0.48 });
  board('trCarpets', 'CARPETS & LAMPS', { bg: '#183f52', ink: '#ffe39a', w: 576, h: 96, size: 0.46 });
  board('trTea', 'ÇAY BAHÇESİ', { bg: '#1c4d3a', ink: '#ffe8a8', w: 448, h: 96, frame: '#d9b45a', size: 0.48 });
  board('trGoreme', 'GÖREME VALLEY', { bg: '#5b3922', ink: '#f6ebd2', w: 512, h: 96, size: 0.48 });

  // Mexico
  board('mxMercado', 'MERCADO', { bg: '#c41d58', ink: '#fff2b8', w: 384, h: 96, frame: '#ffd23c', size: 0.54 });
  board('mxTaco', 'TAQUERÍA', { bg: '#157a6e', ink: '#fff5d6', w: 384, h: 96, frame: '#ff9f1c', size: 0.54 });
  board('mxCantina', 'CANTINA DEL SOL', { bg: '#b83c18', ink: '#fff0c4', w: 512, h: 96, frame: '#ffd04c', size: 0.48 });
  board('mxChichen', 'CHICHÉN ITZÁ', { bg: '#4f3520', ink: '#f4e3be', w: 512, h: 96, frame: '#d9a441', size: 0.48 });
  board('mxCenote', 'CENOTE AZUL', { bg: '#0f5c78', ink: '#e8fbff', w: 448, h: 96, frame: '#6fe0eb', size: 0.50 });

  // Generic solar / utility tile
  add('solar', 128, 128, (g, w, h) => {
    fill('#101c33', w, h);
    g.strokeStyle = '#8fa4c8'; g.lineWidth = 2;
    for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo((i * w) / 4, 0); g.lineTo((i * w) / 4, h); g.stroke(); g.beginPath(); g.moveTo(0, (i * h) / 4); g.lineTo(w, (i * h) / 4); g.stroke(); }
  });
}
