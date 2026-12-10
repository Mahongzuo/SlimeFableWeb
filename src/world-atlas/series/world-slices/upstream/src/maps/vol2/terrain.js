import { chinaTerrain } from './layout/china.js';
import { franceTerrain } from './layout/france.js';
import { italyTerrain } from './layout/italy.js';
import { peruTerrain } from './layout/peru.js';
import { switzerlandTerrain } from './layout/switzerland.js';
import { greeceTerrain } from './layout/greece.js';
import { turkeyTerrain } from './layout/turkey.js';
import { mexicoTerrain } from './layout/mexico.js';

import { grade } from './sites.js';
export const TERRAINS = [
  chinaTerrain,
  franceTerrain,
  italyTerrain,
  peruTerrain,
  switzerlandTerrain,
  greeceTerrain,
  turkeyTerrain,
  mexicoTerrain,
].map((sample, w) => (x, z, o) => {
  sample(x, z, o);
  grade(w, x, z, o);
});
