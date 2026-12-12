import items from './items.json';
import keepsakes from './keepsakes.json';
export type Specialty = typeof items[number];
export const foodSpecialties: readonly Specialty[] = items;
export const souvenirSpecialties: readonly Specialty[] = keepsakes;
export const specialties: readonly Specialty[] = [...items,...keepsakes];
export const isKeepsake=(id:string)=>id.startsWith('local-keepsake-');
export const specialtyById = new Map(specialties.map(item=>[item.id,item]));
export const specialtyEffects = {
  fishing_bar: ['垂钓绿区加宽','Wider fishing zone'],
  artisan_speed: ['工坊加工加快','Faster workshop production'],
  rare_encounter: ['稀有牧场来客概率提高','Better rare ranch encounters'],
} as const;
export function specialtyEffect(item:Specialty):keyof typeof specialtyEffects {
  if(['bowl','porridge','cup','glass','goblet','stew'].includes(item.shape))return 'fishing_bar';
  if(['cake','cookies','tarts','cone','pudding','fruit','coils','rings','waffles'].includes(item.shape))return 'rare_encounter';
  return 'artisan_speed';
}
