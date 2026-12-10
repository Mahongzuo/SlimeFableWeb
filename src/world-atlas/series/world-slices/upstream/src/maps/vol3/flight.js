import { COUNTRIES, CAVITIES } from './meta.js';
import { gapAt, offsetAt, HALF_ANGLE } from '../../config.js';

export const HERO_WEDGE = {};

export const VIEWS = [
  [
    [1070, 99, -115],
    [1270, 19, 0],
  ],
  [
    [1015, 125, -340],
    [1760, 212, 42],
  ],
  [
    [1195, 134, -292],
    [1620, 253, 52],
  ],
  [
    [1480, 73, 5],
    [1570, 17, 160],
  ],
  [
    [1640, 67, 181],
    [1980, 26, 383],
  ],
  [
    [1420, 68, 132],
    [1780, 53, -306],
  ],
  [
    [1190, 86, -234],
    [1510, 82, -38],
  ],
  [
    [773, 145, 164],
    [1550, 178, 18],
  ],
];

export const PLACES = [5.8, 19.8, 28.6, 42.4, 50.6, 64.2, 71.4, 84.4].map((t, i) => [t, COUNTRIES[i]]);

const COS_HALF = Math.cos(HALF_ANGLE);
const cavR = (x, t) => x / COS_HALF + offsetAt(t) * COS_HALF;
const safeSide = (t, pref = 11) => Math.max(0, Math.min(pref, gapAt(t) * 0.5 - 12.2));

const K = [];
function shot(t, frame, pos, look, fov = 56) {
  K.push([t, [frame, ...pos], [frame, ...look], fov]);
}

// Smooth Vol.1-style diagonal chasm plunge sweeping both opposing underground cavities.
// dir = +1 travels radially outward (+r); dir = -1 travels radially inward (-r).
function gapDive(t0, i, dir, yIn, yOut, exitLook, prefSide = 11) {
  const cB = CAVITIES[i];     // wedge i, Face B (side < 0)
  const cA = CAVITIES[i + 1]; // wedge i+1, Face A (side > 0)
  const r0First = dir > 0 ? Math.min(cB.x, cA.x) : Math.max(cB.x, cA.x);
  const a = r0First === cB.x ? { c: cB, wall: -1 } : { c: cA, wall: 1 };
  const b = a.c === cB ? { c: cA, wall: 1 } : { c: cB, wall: -1 };

  const t1 = t0;
  const t2 = t0 + 0.9;
  const t3 = t0 + 1.8;
  const t4 = t0 + 2.9;
  const t5 = t0 + 3.8;
  const t6 = t0 + 4.6;

  const s2 = -a.wall * safeSide(t2, prefSide);
  const s3 = -a.wall * safeSide(t3, prefSide);
  const s4 = -b.wall * safeSide(t4, prefSide);
  const lookA = (t) => a.wall * (gapAt(t) * 0.5 + 10);
  const lookB = (t) => b.wall * (gapAt(t) * 0.5 + 10);

  K.push(
    [t1, ['G', i, cavR(a.c.x, t1) - dir * 105, yIn, 0], ['G', i, cavR(a.c.x, t1) + dir * 8, -24, a.wall * 18], 58],
    [t2, ['G', i, cavR(a.c.x, t2) - dir * 46, yIn > 150 ? 32 : -2, s2], ['G', i, cavR(a.c.x, t2) + dir * 4, a.c.y, lookA(t2)], 60],
    [t3, ['G', i, cavR(a.c.x, t3) - dir * 14, a.c.y + 2, s3], ['G', i, cavR(a.c.x, t3) + dir * 4, a.c.y, lookA(t3)], 54],
    [t4, ['G', i, cavR(b.c.x, t4) - dir * 10, b.c.y + 2, s4], ['G', i, cavR(b.c.x, t4) + dir * 8, b.c.y, lookB(t4)], 56],
    [t5, ['G', i, cavR(b.c.x, t5) + dir * 56, 32, 0], ['G', i, cavR(b.c.x, t5) + dir * 124, 46, 18], 58],
    [t6, ['G', i, cavR(b.c.x, t6) + dir * 108, yOut, 0], exitLook, 56],
  );
}

// ---- Opening: high cloud-sea overview plunging toward Beijing ----------------
shot(0.0, 'W', [-1180, 2720, 4280], [0, -330, 120], 44);
shot(2.2, 'W', [-640, 1600, 2240], [-20, -120, -580], 46);
shot(4.2, 'W', [-220, 540, 340], [-20, 24, -1260], 50);

// ---- Wedge 0: 北京 (Forbidden City, Golden Water River & Jingshan) -----------
shot(5.8, 0, [780, 74, -36], [1180, 26, 0], 54);
shot(6.8, 0, [930, 54, -28], [1250, 28, 0], 56);
shot(7.8, 0, [1020, 20, -24], [1250, 26, 0], 58);
shot(8.8, 0, [1104, 38, -44], [1250, 24, 0], 56);
shot(9.8, 0, [1168, 28, -16], [1258, 28, 2], 54);
shot(11.0, 0, [1285, 60, -60], [1460, 24, 8], 52);
shot(12.4, 0, [1525, 68, -42], [1980, 46, 0], 54);
shot(13.4, 0, [1440, 96, 360], [1420, 20, 520], 56);

// ---- Gap 0: Beijing Dragon-Head Canal (Face B) -> Shanghai Bund Metro (Face A)
gapDive(14.5, 0, 1, 98, 96, [1, 1340, 32, -160], 11);

// ---- Wedge 1: 上海 (Huangpu River skim -> Lujiazui supertall spiral climb) ---
shot(20.2, 1, [1350, 48, -415], [1460, 45, -140], 56);
shot(21.2, 1, [1300, 18, -265], [1540, 88, -120], 58);
shot(22.3, 1, [1330, 17, -110], [1650, 135, -35], 58);
shot(23.4, 1, [1455, 42, 18], [1790, 210, 68], 56);
shot(24.4, 1, [1575, 132, 95], [1850, 325, 118], 54);
shot(25.4, 1, [1635, 255, 185], [1865, 395, 145], 50);
shot(26.5, 1, [1615, 345, 330], [1835, 275, 200], 52);
K.push([27.6, [1, 1520, 245, 515], [2, 1380, 75, -240], 56]);

// ---- Wedge 2: 广州 (Pearl River skim -> Canton Tower vertical climb) ---------
shot(28.8, 2, [1390, 128, -420], [1340, 30, -140], 56);
shot(29.9, 2, [1330, 26, -245], [1390, 48, -30], 58);
shot(31.0, 2, [1315, 17, -105], [1545, 125, 35], 58);
shot(32.1, 2, [1385, 22, 15], [1630, 195, 55], 56);
shot(33.2, 2, [1465, 112, 95], [1630, 275, 55], 52);
shot(34.2, 2, [1495, 230, 168], [1630, 325, 55], 50);
shot(35.2, 2, [1580, 195, 325], [1620, 95, 495], 54);
shot(36.1, 2, [1665, 135, 515], [1620, 20, 680], 56);

// ---- Gap 2: Guangzhou Nanyue Water Garden (Face B) -> Nanjing Vault (Face A) -
gapDive(37.1, 2, -1, 102, 104, [3, 1280, 18, -40], 11);

// ---- Wedge 3: 南京 (Qinhuai River lantern skim -> Zhonghua Gate Barbican) ----
shot(42.8, 3, [1270, 54, -260], [1290, 12, -25], 56);
shot(43.9, 3, [1205, 17, -36], [1380, 12, -4], 58);
shot(45.1, 3, [1345, 16, -14], [1525, 16, 48], 58);
shot(46.2, 3, [1485, 22, 22], [1570, 26, 175], 56);
shot(47.3, 3, [1568, 48, 118], [1570, 20, 225], 52);
shot(48.4, 3, [1575, 68, 265], [1640, 22, 410], 54);
K.push([49.4, [3, 1510, 108, 490], [4, 1250, 25, -180], 56]);

// ---- Wedge 4: 济南 (Baotu Spring -> Qushuiting Canal -> Daming Lake & Chaoran)
shot(50.8, 4, [1280, 74, -320], [1180, 6, 0], 56);
shot(51.9, 4, [1138, 24, -48], [1180, 4, 0], 54);
shot(52.9, 4, [1170, 15, 8], [1185, 2, -6], 52);
shot(53.9, 4, [1265, 28, 8], [1460, 12, 35], 58);
shot(55.0, 4, [1525, 16, 75], [1780, 26, 130], 58);
shot(56.0, 4, [1735, 18, 165], [1980, 44, 383], 56);
shot(57.0, 4, [1830, 56, 315], [1980, 48, 383], 52);
shot(57.9, 4, [1735, 98, 495], [1660, 20, 640], 56);

// ---- Gap 4: Hangzhou Stone Grotto (Face A) -> Jinan Karst Spring Cavern (Face B)
gapDive(58.8, 4, -1, 104, 114, [5, 1690, 44, -250], 13);

// ---- Wedge 5: 杭州 (Leifeng Pagoda -> Broken Bridge -> West Lake & Three Pools)
shot(64.5, 5, [1595, 58, -285], [1790, 56, -313], 54);
shot(65.6, 5, [1545, 20, -135], [1740, 20, -135], 56);
shot(66.6, 5, [1485, 12, 18], [1515, 3, 35], 56);
shot(67.6, 5, [1418, 18, 128], [1340, 14, 240], 58);
shot(68.6, 5, [1395, 58, 285], [1420, 32, 480], 56);
shot(69.6, 5, [1390, 145, 480], [1350, 55, 620], 56);
K.push([70.6, [5, 1355, 215, 550], [6, 1360, 48, -145], 56]);

// ---- Wedge 6: 重庆 (Jialing Canyon -> Hongyadong -> under Qiansimen -> Raffles)
shot(71.5, 6, [1300, 215, -420], [1410, 48, -65], 56);
shot(72.6, 6, [1305, 52, -165], [1420, 46, -45], 58);
shot(73.7, 6, [1415, 28, -148], [1440, 52, -32], 58);
shot(74.7, 6, [1555, 34, -162], [1744, 155, 22], 60);
shot(75.7, 6, [1720, 68, -172], [1744, 245, 26], 56);
shot(76.7, 6, [1875, 205, -125], [1744, 305, 26], 52);
shot(77.7, 6, [1935, 315, 35], [1744, 295, 26], 50);
shot(78.5, 6, [1620, 315, 525], [1710, 110, 680], 56);

// ---- Gap 6: Shenzhen Mangrove Cavern (Face A) -> Chongqing Shelter (Face B) --
gapDive(79.4, 6, -1, 265, 118, [7, 1340, 62, -160], 11);

// ---- Wedge 7: 深圳 (Shenzhen Bay skim -> Spring Bamboo -> Ping An skyline) ---
shot(84.9, 7, [1115, 44, -310], [1380, 75, -100], 56);
shot(85.8, 7, [1130, 16, -155], [1430, 125, -95], 58);
shot(86.7, 7, [1225, 22, 15], [1590, 185, 85], 56);
shot(87.6, 7, [1375, 82, 150], [1790, 290, 186], 52);
shot(88.5, 7, [1485, 198, 295], [1790, 320, 186], 50);
K.push([89.3, [7, 1420, 152, 480], ['G', 7, 1080, -35, 0], 56]);

// ---- Grand Molten Core Dive & Cloud-Sea Pullback Finale ----------------------
K.push(
  [90.1, ['G', 7, 1340, 102, 0], ['G', 7, 860, -110, 0], 58],
  [91.1, ['G', 7, 1020, -28, 0], ['W', 0, -240, 0], 62],
  [92.2, ['G', 7, 620, -118, 0], ['W', 0, -310, 0], 62],
  [93.2, ['G', 7, 300, -155, 0], ['W', 0, -330, 0], 60],
  [94.2, ['G', 7, 145, -110, 0], ['W', 0, -330, 0], 58],
  [95.2, ['W', -82, 55, -198], ['W', 0, -330, 0], 56],
  [96.4, ['W', -280, 660, -740], ['W', 0, -320, 20], 52],
  [98.0, ['W', -690, 1600, -2300], ['W', 0, -300, 30], 46],
  [100.0, ['W', -1160, 2560, -3960], ['W', 0, -320, -40], 44],
);

export const KEYS = K;
