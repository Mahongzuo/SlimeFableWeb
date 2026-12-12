import type { Vec } from '../slime/types';
import { locale } from '../i18n/locale';
import {glassIds,localPoint,quay,palace,cliff,type GlassId} from './islands/glass/sites';
import placed from './anchors.placed.json';

export type AnchorIsland = GlassId | 'home' | 'cangque' | 'atlantis' | 'four-harbors';
export type AnchorKind = 'main' | 'beacon';
export interface AnchorArt {
  glow: string;
  stone: string;
  sides: number;
  crest?: string;
}
export interface AnchorSpec {
  key: string;
  kind: AnchorKind;
  zh: string;
  en: string;
  island: AnchorIsland;
  /** Search center. Home is world XZ; outer islands are local XZ. */
  x: number;
  z: number;
  /** Radians in the same space as x/z. 0 is +X, positive turns toward +Z. */
  approach: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Accepted support height, world metres. */
  minY: number;
  maxY: number;
}
export interface PlacedAnchor {
  id: string;
  x: number;
  y: number;
  z: number;
  approach: number;
  land: Vec;
}

export const anchorArt: Record<AnchorIsland, AnchorArt> = {
  [palace]:{glow:'#ffec99',stone:'#317673',sides:8},
  [cliff]:{glow:'#ffa983',stone:'#924555',sides:6},
  home: { glow: '#80efd2', stone: '#2ca38e', sides: 8, crest: 'lotus' },
  cangque: { glow: '#ff6143', stone: '#a72219', sides: 7, crest: 'palace' },
  atlantis: { glow: '#9ad7ff', stone: '#1d6f9a', sides: 6 },
  'four-harbors': { glow: '#66bdff', stone: '#1374c6', sides: 7, crest: 'meander' },
};

const span = (
  key: string,
  kind: AnchorKind,
  zh: string,
  en: string,
  island: AnchorIsland,
  x: number,
  z: number,
  approach: number,
  reach: number,
  minY: number,
  maxY: number,
): AnchorSpec => ({
  key, kind, zh, en, island, x, z, approach,
  minX: x - reach, maxX: x + reach, minZ: z - reach, maxZ: z + reach, minY, maxY,
});

const homeY: [number, number] = [-0.4, 4.2];
const deckY: [number, number] = [8.2, 12.4];

export const anchorSpecs: AnchorSpec[] = [
  span('quay','main','花园港','Garden Pier',palace,2.15,89,Math.PI/2-.19,5,0,2),
  span('quay','main','海浴港','Baths Pier',cliff,-2.15,89,Math.PI/2+.19,5,0,2),
  span('gate', 'main', '时光广场东坪', 'Plaza lawn', 'home', 15, -1, 2.25, 9, ...homeY),
  span('park', 'beacon', '风车丘东', 'Windmill lawn', 'home', 13, 81, -0.983, 6, ...homeY),
  span('marsh', 'beacon', '芦影沼泽', 'Reed marsh', 'home', 16, 230, -Math.PI / 2, 12, ...homeY),
  span('farm', 'beacon', '西阶梯田', 'Upper terraces', 'home', -78, 8, 0, 5, ...homeY),
  span('woods', 'beacon', '松果西林', 'West pine wood', 'home', -95, 111, 0, 12, -0.2, 5.5),
  span('quay', 'main', '南港客码头', 'South quay', 'cangque', 7, 467, -.38, 8, ...deckY),
  span('gate', 'beacon', '照潮门外', 'Tide gate court', 'cangque', 20, 190, 0, 6, ...deckY),
  span('street', 'beacon', '南城路肩', 'South avenue', 'cangque', 18, 306, 0, 10, ...deckY),
  span('court', 'beacon', '殿前西庭', 'West palace court', 'cangque', -36, 142, Math.PI, 12, ...deckY),
  span('quay', 'main', '南港上层广场', 'Upper harbour', 'atlantis', 16, 438, Math.atan2(438, 16), 10, ...deckY),
  span('civic', 'beacon', '西市民环', 'West civic ring', 'atlantis', -160, 24, 0, 18, ...deckY),
  span('garden', 'beacon', '花园内缘', 'Inner gardens', 'atlantis', 199, 188, -2.36, 16, ...deckY),
  span('bridge', 'beacon', '莲座桥头', 'Lotus bridgehead', 'atlantis', 22, 144, Math.atan2(96, 24), 8, ...deckY),
  span('east', 'main', '东钟港草地', 'Bell harbour lawn', 'four-harbors', 377, 34, 0, 12, ...deckY),
  span('market', 'beacon', '西市路肩', 'West market shoulder', 'four-harbors', -224, 18, -Math.PI / 2, 14, ...deckY),
  span('bridge', 'beacon', '北市街口', 'North street', 'four-harbors', 13, -245, Math.PI, 16, ...deckY),
  span('court', 'beacon', '圣庭踏步前', 'Sanctuary steps', 'four-harbors', 108, 18, Math.PI, 12, 8.2, 19.5),
  span('south', 'beacon', '南拱院港草地', 'South harbour lawn', 'four-harbors', 25, 418, Math.PI, 18, ...deckY),
  span('west', 'beacon', '西石阶港草地', 'West harbour lawn', 'four-harbors', -372, 30, -Math.PI / 2, 18, ...deckY),
  span('north', 'beacon', '北林湾草地', 'North harbour lawn', 'four-harbors', -12, -386, -Math.PI / 2, 18, ...deckY),
];

const placedAnchors:PlacedAnchor[] = [...placed as PlacedAnchor[],...glassIds.map(id=>{
  const site=anchorSpecs.find(s=>s.island===id)!;
  const { approach }=site;
  const [x,y,z]=localPoint(id,site.x,quay,site.z);
  return {id:id+'/quay',x,y,z,approach,land:localPoint(id,site.x+4*Math.cos(approach),quay,site.z+4*Math.sin(approach))};
})];
const byId = new Map(placedAnchors.map(p => [p.id, p]));
export const anchorId = (s: AnchorSpec) => s.island + '/' + s.key;
export interface IslandAnchor extends AnchorSpec, PlacedAnchor {}
export const islandAnchors: IslandAnchor[] = anchorSpecs.flatMap(spec => {
  const site = byId.get(anchorId(spec));
  return site ? [{ ...spec, ...site }] : [];
});
export const anchorName = (s: AnchorSpec) => (locale() === 'en' ? s.en : s.zh);
export const anchorStep = (kind: AnchorKind) => (kind === 'main' ? 4 : 2.3);
export const anchorCamera = (kind: AnchorKind) => (kind === 'main' ? 10 : 6);
/** Player faces the crystal: forward is opposite the approach. */
export const anchorYaw = (approach: number) => Math.atan2(Math.cos(approach), Math.sin(approach));
